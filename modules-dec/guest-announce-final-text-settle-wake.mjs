// The wake coordinator and the prompt builder are in different bundles.
// Pass the guest flag only when composing fresh input; preserve cached input.
import { contains, countExactly, replaceOnce } from "../lib/patch-helpers.mjs";

export const label = "guest-announce-final-text-settle-wake";
const call = "const liveMessage = buildRequesterSettleWakeMessage({";
const recipient = "const requesterSessionKey = params.requesterSessionKey.trim();";
export const target = { key: "subagentRequesterSettleWake", label, needles: [call, recipient] };
const marked = call + '\n			guestRequester: requesterSessionKey.includes(":guest:"), // hotfix: guest-announce-final-text-settle-wake';

export function patch(source) {
  return source.includes(marked) ? source : replaceOnce(source, call, marked, label);
}

export const check = { gate: "required", assertions: [
  contains(marked, label), countExactly("buildRequesterSettleWakeMessage({", 1),
  contains(recipient), contains("targetRequesterSessionKey: requesterSessionKey,"),
  contains("const wakeMessage = state.privateInput?.runId === directIdempotencyKey ? state.privateInput.message : liveMessage;"),
  contains("triggerMessage: wakeMessage,"), contains('sourceTool: "subagent_settle",'),
] };
