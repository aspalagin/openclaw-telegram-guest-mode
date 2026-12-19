// Never spend the one guest answer on a verbose tool update. Keep the native
// controller alive so its disposal and run-verbosity bookkeeping still work.
import { contains, countExactly, notContains, replaceOnce } from "../lib/patch-helpers.mjs";

export const label = "guest-suppress-inrun-progress";
const controller = "	const verboseProgress = createShouldEmitVerboseProgress({\n		agentId: sessionAgentId,\n		sessionKey: acpDispatchSessionKey,";
const gather = "async function gatherDispatchRequest(";
export const target = { key: "dispatch", label, needles: [gather, controller] };
const guarded = `	const isGuestDispatchSession = typeof acpDispatchSessionKey === "string" && acpDispatchSessionKey.includes(":guest:"); // hotfix: guest-suppress-inrun-progress
` + controller;
const before = `			shouldEmitVerboseProgress: verboseProgress.shouldEmit,
			shouldEmitFullVerboseProgress: verboseProgress.shouldEmitFull,
			shouldEmitVerboseProgressAsync: verboseProgress.shouldEmitAsync,
			shouldEmitFullVerboseProgressAsync: verboseProgress.shouldEmitFullAsync,`;
const after = `			shouldEmitVerboseProgress: isGuestDispatchSession ? () => false : verboseProgress.shouldEmit,
			shouldEmitFullVerboseProgress: isGuestDispatchSession ? () => false : verboseProgress.shouldEmitFull,
			shouldEmitVerboseProgressAsync: isGuestDispatchSession ? async () => false : verboseProgress.shouldEmitAsync,
			shouldEmitFullVerboseProgressAsync: isGuestDispatchSession ? async () => false : verboseProgress.shouldEmitFullAsync,`;

export function patch(source) {
  if (source.includes(guarded)) return source;
  source = replaceOnce(source, controller, guarded, label);
  return replaceOnce(source, before, after, label);
}

export const check = { gate: "required", assertions: [
  contains(guarded, label), contains(after, "four gated progress readers"), notContains(before),
  contains("onDispose?.(verboseProgress.release);"), contains("noteRunVerbosity: verboseProgress.noteRunVerbosity,"),
  countExactly("verboseProgress.", 6), countExactly("createShouldEmitVerboseProgress(", 1),
  source => {
    const start = source.indexOf(gather);
    const end = source.indexOf("\n}\n", start);
    const flag = source.indexOf(guarded);
    const state = source.indexOf(after);
    return start >= 0 && start < flag && flag < state && state < end ? null : "guest progress guard outside dispatch scope";
  },
] };
