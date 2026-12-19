// The previous inbound info logger is no longer present in this bundle.
import { replaceOnce, countExactly } from "../lib/patch-helpers.mjs";
export { target } from "./telegram-guest-mode-bot.2.mjs";
export const label = "guest-inbound-log-sender";
const before = '\t\tif (!context) return { kind: "skipped" };\n';
const after = before + '\t\tif (context.ctxPayload.GuestQueryId) logVerbose("telegram: guest query by " + (context.ctxPayload.SenderId ?? "unknown"));\n';
export function patch(source) {
  return source.includes(after) ? source : replaceOnce(source, before, after, label);
}
export const check = { gate: "required", assertions: [countExactly(after, 1, label)] };
