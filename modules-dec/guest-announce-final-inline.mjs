// The December delivery helper takes strictFailure as its third argument.
// Keep it intact and pass per-item guest receipt payloads as a fourth argument.
import { contains, countExactly } from "../lib/patch-helpers.mjs";
import { defineEdits } from "./guest-query-ownership-edits.mjs";

export const label = "guest-announce-final-inline";
const fn = "async function deliverAgentCommandResult(params) {";
const key = "const effectiveSessionKey = outboundSession?.key ?? opts.sessionKey;";
const complete = "const completeDelivery = (status, deliverySucceeded, strictFailure = false) => {";
const payload = "			payloads: normalizedPayloads,\n			meta: result.meta,";
const noDelivery = "	if (!deliver) {\n		for (const payload of deliveryPayloads) printPayload(payload);";
const guest = `	// hotfix: guest-announce-final-inline
	const guestInlineSession = [effectiveSessionKey, opts.sessionKey].some(key => typeof key === "string" && key.includes(":guest:"));
	const guestAnnounceRun = typeof opts.runId === "string" && opts.runId.startsWith("announce:") && !opts.runId.startsWith("announce:sessions-send:");
	if (guestInlineSession && !suppressAutomaticDelivery && (deliveryRequested || guestAnnounceRun)) {
		const registry = globalThis.__openclawHotfixGuestAck;
		let guestAppend;
		try {
			if (effectiveSessionKey?.includes(":guest:") && (!opts.sessionKey || effectiveSessionKey === opts.sessionKey)) {
				guestAppend = await registry?.deliverPayloads?.(effectiveSessionKey, deliveryPayloads, {
					runId: opts.runId,
					assertCurrent: params.assertDeliveryCurrent
				});
			}
		} catch (error) {
			guestAppend = { delivered: false, attempted: true, ambiguous: true, reason: String(error) };
		}
		for (const payload of deliveryPayloads) printPayload(payload);
		const status = registry?.deliveryStatus?.(guestAppend, normalizedPayloads) ?? {
			requested: true, attempted: false, status: "failed", succeeded: false,
			resultCount: 0, error: true, reason: "guest_inline_failed"
		};
		return completeDelivery(status, guestAppend?.delivered === true, false, guestAppend?.evidencePayloads);
	}
`;

export const { target, patch, check } = defineEdits(label, [fn, key], [
  [complete, "const completeDelivery = (status, deliverySucceeded, strictFailure = false, receiptPayloads = normalizedPayloads) => {"],
  [payload, payload.replace("normalizedPayloads", "receiptPayloads")],
  [noDelivery, guest + noDelivery],
], [
  contains('const deliver = deliveryRequested && !suppressAutomaticDelivery;'),
  contains('const deliveryPayloads = projectOutboundPayloadPlanForOutbound(outboundPayloadPlan);'),
  contains('completeDelivery(deliveryStatus, void 0, true);'),
  countExactly("send = await sendDurableMessageBatchCore({", 1),
  countExactly("deliverPayloads?.(", 1, "single guest delivery"),
  source => {
    const start = source.indexOf(fn);
    const print = source.indexOf("const printPayload = (payload) => {", start);
    const guard = source.indexOf(guest, start);
    const send = source.indexOf("send = await sendDurableMessageBatchCore({", start);
    return start >= 0 && start < print && print < guard && guard < send ? null : "guest delivery must precede the platform sender";
  },
]);
