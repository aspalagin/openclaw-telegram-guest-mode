// The December runner builds the gateway action one level higher than in 11.3.
import { replaceOnce, contains, notContains, countExactly } from "../lib/patch-helpers.mjs";
export const label = "message-inbound-turn-kind-normalize";
export const target = {
  key: "messageActionRunner", label: "Message action send + gateway handoff",
  needles: ["async function executeMessageSend(ctx) {", "async function executeGatewayAction(ctx, params) {"]
};

// The guest context already emits user_request. Do not silently promote
// arbitrary values from another source into the same user-authorized kind.
function normalizedGuestActionKind(kind) {
  switch (kind) {
    case undefined:
    case null: return undefined;
    case "room_event":
    case "user_request": return kind;
    default: throw new Error("Unrecognized message action turn kind");
  }
}
const anchor = "async function executeGatewayAction(ctx, params) {";
const helper = normalizedGuestActionKind.toString() + "\n";
const before = "inboundTurnKind: ctx.input.inboundEventKind,";
const after = "inboundTurnKind: normalizedGuestActionKind(ctx.input.inboundEventKind),";
export function patch(source) {
  let next = source;
  if (!next.includes(helper)) next = replaceOnce(next, anchor, helper + anchor, label);
  return next.includes(after) ? next : replaceOnce(next, before, after, label);
}
export const check = { assertions: [
  contains(helper), contains(after), notContains(before), countExactly("inboundTurnKind:", 1)
] };
