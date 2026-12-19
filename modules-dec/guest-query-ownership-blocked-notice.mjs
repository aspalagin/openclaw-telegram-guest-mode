// Resolving an outstanding completion from history is not proof of inline delivery.
import { contains, notContains } from "../lib/patch-helpers.mjs";
import { defineEdits } from "./guest-query-ownership-edits.mjs";
export const label = "guest-query-ownership-blocked-notice";
const start = "function prepareHistorySettledCompletion(expected, now, subagent) {";
const cleanup = "\n\tObject.assign(ensureDeliveryState(subagent), { queueId: void 0 });";
export const { target, patch, check } = defineEdits(label, [start], [[
  "\tmarkDelivered(subagent, now);" + cleanup,
  `	// hotfix: guest-query-ownership-blocked-notice
	if (!subagent.requesterSessionKey?.includes(":guest:")) {
		markDelivered(subagent, now);
	} else {
		const guestDelivery = ensureDeliveryState(subagent);
		guestDelivery.status = "suspended";
		guestDelivery.disposition = guestDelivery.suspendedReason = "permanent_failure";
		guestDelivery.suspendedAt ??= now;
		guestDelivery.lastError ??= "Guest inline completion was not confirmed.";
		guestDelivery.nextAttemptAt = guestDelivery.deliveredAt = guestDelivery.announcedAt = void 0;
		if (subagent.requesterSettleWake?.requesterYieldBatch !== true) {
			subagent.suppressCompletionDelivery = true;
			subagent.requesterSettleWake = void 0;
		}
	}` + cleanup,
]], [
  contains('subagent.delivery?.status === "delivered" || (subagent.delivery?.generation ?? 1) !== (expected.delivery?.generation ?? 1)'),
  notContains("enqueueSystemEvent", "unreviewed blocked notice path"),
]);
