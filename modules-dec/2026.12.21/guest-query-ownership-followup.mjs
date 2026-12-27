// Same edits as the 2026.12.15 module with one correction in the queued
// follow-up branch. That module calls operatorAuthority.assertCurrent(), but
// the authority object has no such method: the call throws a TypeError and the
// answer of a queued guest run is lost before inline delivery. Upstream
// revokes a queued run through the authority's abort signal; check that.
import { contains, notContains } from "../../lib/patch-helpers.mjs";
import { defineEdits } from "../guest-query-ownership-edits.mjs";

export const label = "guest-query-ownership-followup";
const execute = "async function executeAgentTurn(params) {";
const deliver = "async function deliverFollowupDecision(params) {";
const createRun = "\tconst runId = params.opts?.runId ?? crypto.randomUUID();";
const prepareQueued = "\t\t\tObject.assign(turn.queued.run, resolveTurnPersonalProfiles(";
const dispatch = "\tif (turn.queued.run.internalEventExecution || deliverQueuedBatch?.ownsCompletion?.(originatingChannel)) {";
const tool = "\t\tonToolResult: async (payload) => {\n\t\t\treturn await enqueueProgressResult";
const allow = "const progressAllowed = () => isFollowupProgressAllowed(turn, defaults, terminalReplyExpectation);";

// Intercept after source suppression and channel preparation become available,
// before any path can hand a guest payload to the ordinary dispatcher.
const inlineOnly = `	// hotfix: guest-query-ownership-followup
	if (turn.queued.run.sessionKey?.includes(":guest:")) {
		const consumed = { kind: "completed", payloads: [] };
		if (kind !== "final") return consumed;
		const inlinePayloads = [];
		for (const item of payloads) {
			const route = deliveryPlan.resolveFollowupRoute({
				payload: item, originatingChannel, originatingTo, originRoutable, dispatcherAvailable: true
			});
			if (route?.route === "drop") continue;
			const ready = prepareFailureForChannel(item, originatingChannel);
			const policies = turn.queued.deliveryCorrelations?.filter((p) => p.shouldSuppressReply);
			if (policies?.length && policies.every((p) => p.shouldSuppressReply(ready))) continue;
			inlinePayloads.push(ready);
		}
		if (!inlinePayloads.length) return consumed;
		const { sessionKey, guestQueryId } = turn.queued.run;
		const guest = globalThis.__openclawHotfixGuestAck;
		const assertCurrent = () => {
			turn.operation.abortSignal.throwIfAborted();
			turn.queued.operatorAuthority?.signal?.throwIfAborted();
			turn.queued.run.internalEventExecution?.assertCurrent?.();
			const owner = guest?.resolveOwner?.(sessionKey, { runId });
			if (!guestQueryId || owner?.guestQueryId !== guestQueryId) {
				throw new Error("guest_inline_unavailable: no matching owner for this run");
			}
		};
		assertCurrent();
		const result = await guest.deliverPayloads(sessionKey, inlinePayloads, { runId, kind, guestQueryId, assertCurrent });
		if (!result?.delivered) throw new Error("guest_inline_unavailable: " + (result?.reason ?? "missing inline receipt"));
		await onObservedReplyDelivery?.();
		return consumed;
	}
`;

export const { target, patch, check } = defineEdits(label, [execute, deliver], [
  [createRun, createRun + "\n\tglobalThis.__openclawHotfixGuestAck?.bindRun?.(params.followupRun.run.sessionKey, runId, params.followupRun.run.guestQueryId);"],
  [prepareQueued, "\t\t\tglobalThis.__openclawHotfixGuestAck?.bindRun?.(turn.queued.run.sessionKey, turn.runId, turn.queued.run.guestQueryId);\n" + prepareQueued],
  [allow, allow.replace("() => ", '() => !turn.queued.run.sessionKey?.includes(":guest:") && ')],
  [tool, tool.replace("return await", 'if (turn.queued.run.sessionKey?.includes(":guest:")) return false;\n\t\t\treturn await')],
  [dispatch, inlineOnly + dispatch],
], [
  contains('const sourceDisposition = turn.queued.queuedFollowupReplyDisposition;\n\tif (sourceDisposition?.kind === "drop")'),
  contains('terminalPayloads = delivery.kind === "source-retry" ? [] : delivery.payloads;'),
  contains("payloads: terminalPayloads,"),
  notContains("operatorAuthority?.assertCurrent(", "authority method that does not exist"),
  contains("\t\t\tqueued.operatorAuthority?.signal?.throwIfAborted();", "upstream authority revocation"),
]);
