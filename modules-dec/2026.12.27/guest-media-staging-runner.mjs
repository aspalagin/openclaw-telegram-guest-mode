// Guest actions may only attach authorized local files to their own query. Exclude recommendation lookups.
import { replaceOnce, contains, countExactly } from "../../lib/patch-helpers.mjs";
export { target } from "../message-inbound-turn-kind-normalize.mjs";
export const label = "guest-media-staging-runner";

function guestActionContext(input) {
  const keys = [input.sourceReplySessionKey, input.sessionKey, input.messageActionAuthorization?.sessionKey];
  return keys.some(key => typeof key === "string" && key.includes(":guest:"))
    || !!input.guestQueryId || input.inboundEventKind === "guest_message"
    || !!(input.runId && globalThis.__openclawHotfixGuestAck?.byRun?.has(input.runId));
}

async function deliverGuestAttachments(ctx, to, thread, prepared, toolAccess) {
  const { input, channel, accountId, dryRun } = ctx;
  const { sessionKey, runId, messageActionAuthorization: auth } = input;
  const registry = globalThis.__openclawHotfixGuestAck;
  const owner = registry?.resolveOwner?.(sessionKey, { runId });
  const origin = owner?.guestMediaOrigin;
  const dest = /^(?:telegram:)?(-?\d+)(?::(?:topic:)?(\d+))?$/.exec(to);
  const threadId = thread == null ? dest?.[2] ?? null : String(thread);
  if (!origin || !runId || !sessionKey?.includes(":guest:") || channel !== "telegram"
      || !accountId || accountId !== origin.accountId || !dest || dest[1] !== origin.chatId
      || threadId !== origin.threadId || (dest[2] && dest[2] !== threadId)
      || (input.requesterAccountId && input.requesterAccountId !== accountId)
      || (input.sourceReplySessionKey && input.sourceReplySessionKey !== sessionKey)
      || (auth?.sessionKey && auth.sessionKey !== sessionKey)
      || (input.guestQueryId && input.guestQueryId !== owner.guestQueryId)
      || auth?.scheduled || input.gatewayOwnedDelivery || input.requireQueuePersistence) {
    throw new Error("guest_inline_unavailable: expected the current guest route");
  }
  const files = Array.from(new Set(prepared.mediaUrls ?? []));
  if (!Array.isArray(toolAccess?.localRoots) || !files.length ||
      files.some(file => typeof file !== "string" || !path.isAbsolute(file))) {
    throw new Error("guest_inline_unavailable: only authorized local attachments are supported");
  }
  const guestQueryId = owner.guestQueryId;
  const assertCurrent = () => {
    assertMessageDeliveryCurrent(input);
    if (registry.resolveOwner(sessionKey, { runId }) !== owner ||
        registry.resolveOwner(sessionKey, { guestQueryId }) !== owner ||
        origin !== owner.guestMediaOrigin) throw new Error("guest media authorization expired");
  };
  assertCurrent();
  const result = { kind: "send", action: "send", handledBy: "core", channel, accountId, to, dryRun };
  if (dryRun) return { ...result, payload: { dryRun: true } };
  const items = [];
  for (const file of files) {
    assertCurrent();
    const receipt = await registry.stageAndAttachMedia(sessionKey, {
      guestQueryId, runId, toolAccess, assertCurrent, path: file, caption: prepared.message,
      forceDocument: prepared.forceDocument === true
    });
    if (!receipt?.delivered) {
      const problem = receipt?.ambiguous ? "outcome unknown; do not retry" : "attachment unavailable";
      throw new Error("guest_inline_unavailable: " + problem + "; already delivered: " + items.length);
    }
    items.push({ delivered: true, mode: receipt.mode, kind: receipt.kind });
  }
  return { ...result, payload: { ok: true, guestMediaDelivery: { delivered: true, mode: "direct", items } } };
}

const start = "async function executeMessageSend(ctx, appendedReplyText) {";
const broadcast = 'if (action === "broadcast") return handleBroadcastAction({';
const internal = [
  "\t}, params)) return handleInternalSourceReplySendAction({",
  "\t\t...input,",
  "\t\tagentId: resolvedAgentId",
  "\t}, params);"
].join("\n");
const guarded = [
  "\t}, params)) {",
  '\t\tif (guestActionContext(input)) throw new Error("guest_inline_unavailable: cannot use the internal reply sink");',
  "\t\treturn handleInternalSourceReplySendAction({",
  "\t\t\t...input,",
  "\t\t\tagentId: resolvedAgentId",
  "\t\t}, params);",
  "\t}"
].join("\n");
const handoff = "const requiresCoreDelivery = input.forceCoreDelivery === true || input.requireQueuePersistence === true;";
const edits = [
  [start, [guestActionContext, deliverGuestAttachments, start].join("\n")],
  [broadcast, 'if (guestActionContext(input) && (action !== "send" || params.clawhub !== void 0)) throw new Error("guest_inline_unavailable: only direct send without recommendations is supported");\n\t' + broadcast],
  [internal, guarded],
  [handoff, "if (guestActionContext(input)) return deliverGuestAttachments(ctx, to, resolvedThreadId, sendPayload, mediaAccess);\n\t" + handoff]
];
export function patch(source) {
  for (const [before, after] of edits) {
    if (!source.includes(after)) source = replaceOnce(source, before, after, label);
  }
  return source;
}
export const check = { assertions: [
  ...edits.map(([, after]) => contains(after, label)),
  contains('import path from "node:path";'),
  contains('await beforeMessageDeliveryAttempt(context.input, offer === void 0 ? "send" : "lookup");'),
  contains('return executeMessageSend(context, recommendations?.notice ?? recommendations?.text);'),
  contains("input.messageActionAuthorization?.deliveryAttempt?.assertCurrent();"),
  countExactly("return deliverGuestAttachments(", 1),
  countExactly("return handleInternalSourceReplySendAction(", 1)
] };
