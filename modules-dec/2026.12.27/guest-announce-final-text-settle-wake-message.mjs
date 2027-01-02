// Keep upstream read-result summaries, pause notices and pending children.
import { contains, countExactly, replaceOnce } from "../../lib/patch-helpers.mjs";
import { HOTFIX_GUEST_ANNOUNCE_CONST_LINE, HOTFIX_GUEST_PRIVATE_COMPLETION_CONST_LINE } from "../../modules/guest-announce-instruction.shared.mjs";

export const label = "guest-announce-final-text-settle-wake-message";
const fn = "function buildRequesterSettleWakeMessage(params) {";
const outcome = '		...params.parentOnly ? [] : [`[Subagent Context] ${SUBAGENT_COMPLETION_OUTCOME_INSTRUCTION}`],';
const upstream = '		params.parentOnly ? `[Subagent Context] ${buildSubagentPrivateCompletionInstruction(params.requesterOrigin)}` : params.yieldedFinalDeliverable ?';
export const target = { key: "subagentRequesterSettleMessage", label, needles: [fn, outcome] };
const definitions = HOTFIX_GUEST_ANNOUNCE_CONST_LINE + HOTFIX_GUEST_PRIVATE_COMPLETION_CONST_LINE + fn;
const branch = [
  '		params.guestRequester ? "[Subagent Context] " +',
  '			(params.parentOnly ? HOTFIX_GUEST_PRIVATE_COMPLETION_INSTRUCTION + " " : "") +',
  '			HOTFIX_GUEST_ANNOUNCE_INSTRUCTION : // hotfix: guest-announce-final-text-settle-wake-message',
  upstream,
].join("\n");

export function patch(source) {
  if (source.includes(definitions)) return source;
  source = replaceOnce(source, fn, definitions, label);
  return replaceOnce(source, upstream, branch, label);
}

export const check = { gate: "required", assertions: [
  contains(definitions, label), contains(branch, "guest-only completion instruction"), contains(outcome),
  contains("as SUBAGENT_COMPLETION_OUTCOME_INSTRUCTION }"), countExactly(fn, 1),
  contains("if (child && pauseNotice) return ["), contains("...coversOnlyReadResults ? [describeReadResults(deliveredChildren)] : deliveredChildren.length ? ["),
] };
