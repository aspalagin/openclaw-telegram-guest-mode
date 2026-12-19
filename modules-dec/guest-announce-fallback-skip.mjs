// A guest completion belongs to one query, never to the session's last chat.
// Do not enqueue media under a new delivery identity or steer an unrelated run.
// The normal in-process completion can still edit the bound inline message.
import { contains, countExactly } from "../lib/patch-helpers.mjs";
import { defineEdits } from "./guest-query-ownership-edits.mjs";

export const label = "guest-announce-fallback-skip";
const direct = "async function sendSubagentAnnounceDirectlyBound(params) {";
const dispatch = "async function deliverSubagentAnnouncementBound(params) {";
const session = "	const canonicalRequesterSessionKey = resolveRequesterStoreKey(cfg, params.targetRequesterSessionKey, params.requesterAgentId);";
const predicate = `function isGuestAnnounceRecipient(params, canonicalKey) {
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
const queue = "const durableGeneratedMediaHandoff = expectedMedia.expectedMediaUrls.length > 0 &&";
const typing = 'typing: sourceToolId === "subagent_settle" && shouldDeliverAgentFinal &&';

export const { target, patch, check } = defineEdits(label, [direct, dispatch], [
  [direct, predicate + direct],
  [session, session + "\n" + guard],
  [fallback, fallback + "\n			if (guestRecipient) return;"],
  [steer, steer.replace("if (", "if (!guestRecipient && ")],
  [queue, queue.replace(" = ", " = !isGuestAnnounceRecipient(params) && ")],
  [typing, typing.replace("typing: ", "typing: !guestRecipient && ")],
], [
  contains("if (delivery) return delivery;\n		next = next.unavailable;"),
  countExactly("deliverCompletionDirect({", 1),
  countExactly("submitSessionControllerSteer({", 1),
  contains("idempotencyKey: params.directIdempotencyKey"),
]);
