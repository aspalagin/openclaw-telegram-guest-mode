// OpenClaw 2026.12.21 moved sendSubagentAnnounceDirectlyBound into its own
// bundle; the function body is unchanged. This part carries the direct-delivery
// edits of the 2026.12.15 module. The generated-media handoff stayed in the
// announce-delivery bundle: see guest-announce-fallback-skip.2.
import { contains, countExactly } from "../../lib/patch-helpers.mjs";
import { defineEdits } from "../guest-query-ownership-edits.mjs";

export const label = "guest-announce-fallback-skip";
const direct = "async function sendSubagentAnnounceDirectlyBound(params) {";
const session = "	const canonicalRequesterSessionKey = resolveRequesterStoreKey(cfg, params.targetRequesterSessionKey, params.requesterAgentId);";
// Bundles do not export helpers to each other; part 2 injects its own copy.
export const predicate = `function isGuestAnnounceRecipient(params, canonicalKey) {
	return [params.requesterSessionKey, params.targetRequesterSessionKey, params.preparedRequester?.binding?.sessionKey, canonicalKey]
		.some(key => typeof key === "string" && key.includes(":guest:"));
}
`;
const guard = `	// hotfix: guest-announce-fallback-skip
	const guestRecipient = isGuestAnnounceRecipient(params, canonicalRequesterSessionKey);
	if (guestRecipient && (!canonicalRequesterSessionKey?.includes(":guest:") ||
		!globalThis.__openclawHotfixGuestAck?.resolveOwner?.(canonicalRequesterSessionKey, { runId: params.directIdempotencyKey }))) {
		return { delivered: false, path: "none", reason: "completion_handoff_unavailable", error: "guest query unavailable" };
	}`;
const fallback = "		const tryTextCompletionDirectDelivery = (agentResult) => {";
const steer = "if (!participating && !parentOnly && !params.requireDirectDelivery && params.expectsCompletionMessage && params.controllerInput) {";
const typing = 'typing: sourceToolId === "subagent_settle" && shouldDeliverAgentFinal &&';

export const { target, patch, check } = defineEdits(label, [direct, fallback], [
  [direct, predicate + direct],
  [session, session + "\n" + guard],
  [fallback, fallback + "\n			if (guestRecipient) return;"],
  [steer, steer.replace("if (", "if (!guestRecipient && ")],
  [typing, typing.replace("typing: ", "typing: !guestRecipient && ")],
], [
  contains("if (delivery) return delivery;\n		next = next.unavailable;"),
  countExactly("deliverCompletionDirect({", 1),
  countExactly("submitSessionControllerSteer({", 1),
  contains("idempotencyKey: params.directIdempotencyKey"),
]);
