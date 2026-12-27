// OpenClaw 2026.12.21 no longer keeps one snapshot of the requester's runs:
// readRequesterRuns(runIds) reads the settled entry, a frozen batch and the
// current batch separately. The owner filter stays on the same two selections
// as in 2026.12.15; only their anchors moved.
import { contains } from "../../lib/patch-helpers.mjs";
import { defineEdits } from "../guest-query-ownership-edits.mjs";
export const label = "guest-query-ownership-settle";
const boundary = "\tconst frozenBatchRunIds = currentState.batchRunIds;";
const select = "readRequesterRuns().filter((entry) => hasCurrentWake(entry) && isRequesterSettleMemberReady(entry))";
const ready = "\tif (settledBatch.length === 0 || settledBatch.some";
const refresh = "\t\tcurrentRuns: readRequesterRuns(batchRunIds),\n\t\trearmGeneration: currentRearmGeneration,";
const identity = "\t\tconst directIdempotencyKey = identity.runId;";
const ownership = `	// hotfix: guest-query-ownership-settle
	const guestWake = requesterSessionKey.includes(":guest:");
	const guestRegistry = globalThis.__openclawHotfixGuestAck;
	const lookupGuest = (entry) => guestRegistry?.resolveOwner?.(requesterSessionKey, { runId: entry.runId });
	const guestQuery = guestWake && lookupGuest(currentSettledEntry);
	if (guestWake && !guestQuery) return false;
	const sameQuery = (entry) => !guestWake || lookupGuest(entry) === guestQuery;
`;

// A frozen batch is retained as a whole; never truncate it to the currently
// visible owner. An explicit pause notice refers only to the paused run.
export const { target, patch, check } = defineEdits(label, [boundary, identity], [
  [boundary, ownership + boundary],
  [select, select.replace("=> hasCurrentWake", "=> sameQuery(entry) && hasCurrentWake")],
  [ready, `	if (guestWake) {
		if (!settledBatch.every(sameQuery)) return false;
		if (frozen && !pause && frozenBatchRunIds.length !== settledBatch.length) return false;
	}
` + ready],
  [refresh, refresh.replace("readRequesterRuns(batchRunIds)", "readRequesterRuns(batchRunIds).filter(sameQuery)")],
  [identity, identity + "\n\t\tif (guestWake && !guestRegistry.bindBatch(requesterSessionKey, directIdempotencyKey, batchRunIds)) return false;"],
], [
  contains("readRequesterRuns(frozenBatchRunIds).filter(hasCurrentWake)", "frozen batch read"),
  contains("const batchRunIds = settledBatch.map((entry) => entry.runId).toSorted();", "batch run ids"),
]);
