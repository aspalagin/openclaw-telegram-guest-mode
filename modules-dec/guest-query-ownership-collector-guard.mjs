// The aggregate's source run is chosen separately from the items in the mailbox.
import { defineEdits } from "./guest-query-ownership-edits.mjs";
export const label = "guest-query-ownership-collector-guard";
const start = "function resolveCollectedRun(items, source) {";
export const { target, patch, check } = defineEdits(label, [start], [[start, start + `
	// hotfix: guest-query-ownership-collector-guard
	if (source.sessionKey?.includes(":guest:") || items.some(({ run }) => run.sessionKey?.includes(":guest:"))) {
		if (!source.guestQueryId || items.some(({ run }) => run.sessionKey !== source.sessionKey || run.guestQueryId !== source.guestQueryId)) {
			throw new Error("guest query collection ownership mismatch");
		}
	}`]]);
