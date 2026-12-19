// The December coordinator delegates private completion wording to a helper.
// Keep that helper intact; only the guest recipient needs the inline wording.
import { contains, countExactly, replaceOnce } from "../lib/patch-helpers.mjs";
import { HOTFIX_GUEST_ANNOUNCE_CONST_LINE, HOTFIX_GUEST_PRIVATE_COMPLETION_CONST_LINE } from "../modules/guest-announce-instruction.shared.mjs";

export const label = "guest-announce-final-text-instruction";
const fn = "function buildAnnounceReplyInstruction(params) {";
const call = "			const replyInstruction = buildAnnounceReplyInstruction({\n				requesterIsSubagent,";
export const target = { key: "subagentAnnounce", label, needles: [fn, "async function runSubagentAnnounceFlowBound(params) {"] };

const wrapper = HOTFIX_GUEST_ANNOUNCE_CONST_LINE + HOTFIX_GUEST_PRIVATE_COMPLETION_CONST_LINE + [
  fn,
  '	if (!params.guestRequester) return buildNonGuestAnnounceReplyInstruction(params);',
  '	const instruction = params.completionTarget === "parent" ? HOTFIX_GUEST_PRIVATE_COMPLETION_INSTRUCTION : buildNonGuestAnnounceReplyInstruction(params);',
  '	return instruction + " " + HOTFIX_GUEST_ANNOUNCE_INSTRUCTION;',
  '}',
  'function buildNonGuestAnnounceReplyInstruction(params) {',
].join("\n");
const markedCall = call + '\n				guestRequester: typeof targetRequesterSessionKey === "string" && targetRequesterSessionKey.includes(":guest:"), // hotfix: guest-announce-final-text-instruction';

export function patch(source) {
  if (source.includes(wrapper)) return source;
  source = replaceOnce(source, fn, wrapper, label);
  return replaceOnce(source, call, markedCall, label);
}

export const check = { gate: "required", assertions: [
  contains(wrapper, label), contains(markedCall, "guest requester flag"),
  contains('if (params.completionTarget === "parent") return buildSubagentPrivateCompletionInstruction(params.requesterOrigin);'),
  contains("as SUBAGENT_COMPLETION_OUTCOME_INSTRUCTION }"),
  countExactly(fn, 1), countExactly("buildAnnounceReplyInstruction({", 1),
  source => {
    const key = source.indexOf("let targetRequesterSessionKey = params.requesterSessionKey;");
    return key >= 0 && key < source.indexOf(markedCall) ? null : "requester session must be resolved first";
  },
] };
