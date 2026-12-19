// The same pipeline serves normal turns, handoffs, tool listings and admission
// for delayed invocations. Append a deny step; never relax an upstream rule.
import { contains, countExactly, replaceOnce } from "../lib/patch-helpers.mjs";

export const label = "guest-deny-delivery-tools";
const policy = "function createEmbeddedMessageInvocationPolicy(params) {";
const call = "const messageInvocationPolicy = createEmbeddedMessageInvocationPolicy({";
export const target = { key: "agentTools", label, needles: [policy, call] };

const context = call + `
		guestSessionKey: options?.sessionKey,
		guestRunId: options?.runId,`;
const catalog = "		const { tools, declaredToolAllowlist, unavailableCoreToolReason } = params.catalog();";
const guarded = catalog + `
		// hotfix: guest-deny-delivery-tools
		const guestKey = params.guestSessionKey;
		const guestRun = params.guestRunId;
		const projectedKey = currentProfile.policy.sessionKey;
		const guestScope = [guestKey, projectedKey].some(key => typeof key === "string" && key.includes(":guest:"));
		const guestCompletion = typeof guestRun === "string" && guestRun.startsWith("announce:") && !guestRun.startsWith("announce:sessions-send:");
		const allowGuestMessage = guestScope && !guestCompletion &&
			typeof guestKey === "string" && guestKey.includes(":guest:") &&
			(!projectedKey || projectedKey === guestKey) && typeof guestRun === "string" && guestRun.length > 0 &&
			globalThis.__openclawHotfixGuestAck?.resolveOwner?.(guestKey, { runId: guestRun });
		const guestDenySteps = guestScope ? [{
			policy: { deny: allowGuestMessage ? ["gateway"] : ["gateway", "message"] },
			source: { kind: "session" },
			label: "guest session tools.deny",
			unavailableCoreToolReason
		}] : [];`;
const start = "steps: buildConversationToolPolicyPipelineSteps({";
const end = "				includeParticipation,\n				unavailableCoreToolReason\n			}),";
const edits = [
  [call, context],
  [catalog, guarded],
  [start, "steps: [...buildConversationToolPolicyPipelineSteps({"],
  [end, end.slice(0, -1) + ", ...guestDenySteps],"],
];

export function patch(source) {
  if (source.includes(guarded)) return source;
  for (const [before, after] of edits) source = replaceOnce(source, before, after, label);
  return source;
}

export const check = { gate: "required", assertions: [
  ...edits.map(([, after]) => contains(after, label)),
  countExactly("messageInvocationPolicy.filter(", 3, "turn, session and pre-participation filters"),
  contains("messageInvocationPolicy.filter(capabilityProfile, onPolicyFilter)"),
  contains('messageInvocationPolicy.filter(capabilityProfile, void 0, handoff ? "session" : "turn", fixedListing, participationCeiling === void 0)'),
  contains('messageInvocationPolicy.filter(capabilityProfile, void 0, "turn", void 0, false)'),
  contains('isAvailable: () => turnAuthorized({ name: "message" })'),
  contains('return params.isAvailable() && filter(currentProfile).some((tool) => tool.name === "message");'),
] };
