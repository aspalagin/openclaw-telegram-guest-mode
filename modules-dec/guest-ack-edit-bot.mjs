// The December Telegram dispatcher creates reply options in a separate function.
// Keep the handle local to the dispatch and settle in its outer finally.
import { replaceOnce, contains, countExactly } from "../lib/patch-helpers.mjs";
export const label = "guest-ack-edit-bot";
export const target = {
  key: "bot",
  label: "Telegram bot-message dispatch",
  needles: [
    "async function runTelegramDispatchTurn(turn) {",
    "async function handleToolStart(turn, payload) {",
    "function createDeliveryBaseOptions(turn) {",
  ],
};

const entry = "\tconst endDeliveryCorrelation = beginDeliveryCorrelation();\n";
const arm = `${entry}	// hotfix: guest-ack-edit
	const guestAckHandle = context.ctxPayload.GuestQueryId ? globalThis.__openclawHotfixGuestAck?.arm?.({
		bot: turn.bot,
		token: turn.opts.token,
		runtime: turn.runtime,
		richMessages: turn.richMessages,
		tableMode: turn.tableMode,
		mediaLocalRoots: turn.mediaLocalRoots,
		guestQueryId: context.ctxPayload.GuestQueryId,
		sessionKey: context.ctxPayload.SessionKey
	}) : void 0;
`;
const outcome = '\t\tturn.agentRunFailed = readAgentRunTerminalOutcome(turnResult.dispatchResult) === "failed";\n';
const finallyStart = "\t} finally {\n\t\tendDeliveryCorrelation();\n";
const tool = "async function handleToolStart(turn, payload) {\n\tconst toolName = payload.name?.trim();\n";
const changes = [
  [entry, arm],
  [outcome, outcome + '\t\tif (guestAckHandle) guestAckHandle.runCompleted = readAgentRunTerminalOutcome(turnResult.dispatchResult) === "completed";\n'],
  [finallyStart, finallyStart + `		if (guestAckHandle) await guestAckHandle.settle({
			admissionOnly: true,
			completed: guestAckHandle.runCompleted === true,
			denied: turn.sendPolicyDenied === true,
			failed: turn.agentRunFailed === true
		}).catch(() => logVerbose("telegram: could not settle guest reply"));
`],
  [tool, tool + `	if (toolName && turn.context?.ctxPayload?.GuestQueryId) globalThis.__openclawHotfixGuestAck?.resolve?.(turn.context.ctxPayload.GuestQueryId)?.handle?.noteTool(toolName);
`],
];

export function patch(source) {
  for (const [before, after] of changes) {
    if (!source.includes(after)) source = replaceOnce(source, before, after, label);
  }
  return source;
}
export const check = { gate: "required", assertions: [
  ...changes.map(([, after]) => countExactly(after, 1, label)),
  countExactly("endDeliveryCorrelation();", 1),
  contains("r as logVerbose,", "verbose logger"),
  contains("turn.sendPolicyDenied = turnResult.dispatchResult.sendPolicyDenied === true;", "denial signal"),
  contains("mediaLocalRoots: turn.mediaLocalRoots,", "media restrictions"),
  (source) => {
    const fn = source.indexOf("async function runTelegramDispatchTurn(turn) {");
    const start = source.indexOf(arm);
    const stop = source.indexOf("await guestAckHandle.settle(");
    const end = source.indexOf("\nfunction createTelegramDispatchReplyOptions(", fn);
    return fn >= 0 && fn < start && start < stop && stop < end ? null : "guest arm/settle scope";
  },
] };
