// Do not inject a DM or room transcript into a guest session.
import { replaceOnce, contains, countExactly } from "../lib/patch-helpers.mjs";
export { target } from "./telegram-guest-mode-bot.2.mjs";
export const label = "guest-context-isolation";
const body = `{
			chatWindow: true,
			...sessionTranscriptDeliveryOnly ? { deliveryOnly: true } : {},
			historyLimit: isGroup ? historyLimit : dmHistoryLimit,`;
const before = "sessionTranscript: " + body;
const after = 'sessionTranscript: msg.guest_query_id ? void 0 : ' + body;
export function patch(source) {
  return source.includes(after) ? source : replaceOnce(source, before, after, label);
}
export const check = { gate: "required", assertions: [
  contains(after, "guest transcript exclusion"),
  countExactly("sessionTranscript:", 1, "session transcript injection"),
] };
