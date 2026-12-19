// The December guest runner only accepts local files on the original route.
import { replaceOnce, countExactly, notContains } from "../lib/patch-helpers.mjs";
import { patch as basePatch, target } from "./telegram-guest-mode-bot.2.mjs";
export { target };
export const label = "guest-plain-bot-hint";
const previous = "Telegram Guest Mode: deliver the final reply as concise plain text only. Do not use message delivery tools, TTS, voice, audio, files, media, reactions, or typing cues. You may use available tools, including longer-running tools, when needed to complete the user's request; do not refuse only because this is Guest Mode.";
const hint = [
  "Telegram Guest Mode: reply once with concise final text (up to 4096 characters; Markdown supported).",
  "Do not include internal metadata, startup banners or status headers. A placeholder may be shown automatically.",
  "When a file is requested and authorized, use the message tool with action 'send', final:false and an absolute local path in 'media'.",
  "Only the current guest chat and thread are supported; do not change targets or pass remote URLs.",
  "The file is uploaded via the configured staging chat, which retains a copy.",
  "Confirm delivery only from guestMediaDelivery.delivered=true. Do not retry an uncertain delivery.",
  "After sending a file, still provide your final text. Do not send standalone text, voice, TTS or reactions through tools."
].join(" ");
export function patch(source) {
  const next = basePatch(source);
  return next.includes(hint) ? next : replaceOnce(next, previous, hint, label);
}
export const check = { gate: "required", assertions: [
  countExactly('const guestModeDeliveryHint = msg.guest_query_id ? "' + hint + '" : void 0;', 1, label),
  notContains(previous, "legacy guest rules"),
] };
