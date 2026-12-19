import { defineEdits } from "./guest-query-ownership-edits.mjs";
export const label = "guest-query-ownership-route";
const start = "async function routeReplyOperation(params, operation, assertGatewayCurrent) {";
export const { target, patch, check } = defineEdits(label, [start], [[start, start + `
	// hotfix: guest-query-ownership-route — no ordinary delivery without a query.
	if (params.sessionKey?.includes(":guest:")) return {
		ok: false, delivered: false, suppressed: true,
		error: "guest_inline_unavailable: query-bound delivery required"
	};`]]);
