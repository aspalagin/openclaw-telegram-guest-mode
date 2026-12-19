import { defineEdits } from "./guest-query-ownership-edits.mjs";
export const label = "guest-query-ownership-terminal";
const start = "function resolveDirectAnnounceResponse(context, directAnnounceResponse) {";
const privateBranch = "\tif (parentOnly) {\n\t\tconst delivery = resolvePrivateCompletionDeliveryResult(";
export const { target, patch, check } = defineEdits(label, [start], [[
  privateBranch,
  `	// hotfix: guest-query-ownership-terminal — a successful turn can still fail delivery.
	if (params.requesterSessionKey?.includes(":guest:") || params.targetRequesterSessionKey?.includes(":guest:")) {
		const guestResult = getGatewayAgentResult(directAnnounceResponse);
		const guestError = guestResult && getAgentCommandDeliveryFailure(guestResult);
		if (guestError) return {
			path: "direct", delivered: false, error: guestError,
			...(getAutomaticDeliveryEvidence(guestResult).mayHaveSent ? { disposition: "ambiguous" } : {})
		};
		const receipt = guestResult?.deliveryStatus;
		if (!parentOnly && !params.requesterIsSubagent && receipt?.reason === "guest_inline_receipt" &&
			receipt.status === "sent" && receipt.succeeded === true) {
			return buildRequesterCompletionDeliveryResult(true, guestResult.meta?.finalAssistantVisibleText);
		}
	}
` + privateBranch,
]]);
