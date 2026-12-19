// Portable OpenClaw 2026.12.15: telegram-guest-mode-bot.2.
import { replaceOnce, insertBefore, contains, notContains } from "../lib/patch-helpers.mjs";
export const label = "telegram-guest-mode-bot";
export const verdict = "rewrite";
export const target = { key: "bot", label: "Telegram bot-message bundle (message context + dispatch)", needles: ["async function buildTelegramInboundContextPayload(params) {", "const sendRecordVoice = async () => {", "function createDraftState(params) {"] };
export function patch(source) {
  if (source.includes("normalizeTelegramGuestSessionScope")) return source;
  let next = source;
  next = insertBefore(
    next,
    "//#region extensions/telegram/src/bot-message-context.session.ts\n",
    `function normalizeTelegramGuestSessionScope(value) {
\tconst normalized = String(value ?? "").trim().toLowerCase(); // 2026-09-19: self-contained; 9.4 bot-message no longer imports normalizeLowercaseStringOrEmpty
\tconst safe = normalized.replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
\treturn safe.slice(0, 96) || "unknown";
}
function resolveTelegramGuestSessionKey(baseSessionKey, msg) {
\tconst guestQueryId = typeof msg.guest_query_id === "string" && msg.guest_query_id.trim() ? msg.guest_query_id.trim() : "";
\tif (!guestQueryId) return baseSessionKey;
\tconst callerChatId = msg.guest_bot_caller_chat?.id != null ? String(msg.guest_bot_caller_chat.id) : "";
\tconst callerUserId = msg.guest_bot_caller_user?.id != null ? String(msg.guest_bot_caller_user.id) : msg.from?.id != null ? String(msg.from.id) : "";
\tconst scope = callerChatId || callerUserId || guestQueryId;
\treturn \`\${baseSessionKey}:guest:\${normalizeTelegramGuestSessionScope(scope)}\`;
}
function resolveTelegramGuestQueryIdFromPayload(ctxPayload) {
\tconst value = ctxPayload?.GuestQueryId;
\treturn typeof value === "string" && value.trim() ? value.trim() : void 0;
}
`,
    "Telegram guest session helpers",
  );
  next = replaceOnce(
    next,
    `\tconst msg = primaryCtx.message;
\tconst chatId = msg.chat.id;
\tconst isGroup = msg.chat.type === "group" || msg.chat.type === "supergroup";
\tconst senderId = msg.from?.id ? String(msg.from.id) : "";
\tconst isForum = msg.chat.is_direct_messages === true ? false : await resolveTelegramForumFlag({`,
    `\tconst msg = primaryCtx.message;
\tconst chatId = msg.chat.id;
\tconst guestQueryId = typeof msg.guest_query_id === "string" && msg.guest_query_id.trim() ? msg.guest_query_id.trim() : void 0;
\tconst isGuest = Boolean(guestQueryId);
\tconst isGroup = !isGuest && (msg.chat.type === "group" || msg.chat.type === "supergroup");
\tconst senderId = msg.from?.id ? String(msg.from.id) : msg.guest_bot_caller_user?.id != null ? String(msg.guest_bot_caller_user.id) : "";
\tconst isForum = isGuest || msg.chat.is_direct_messages === true ? false : await resolveTelegramForumFlag({`,
    "Telegram guest message-context header",
  );
  // A changed DM policy must not issue a pairing challenge into a guest chat.
  next = replaceOnce(next,
    'if (access.decision === "pairing") {\n\t\ttry {\n\t\t\tawait createChannelPairingChallengeIssuer({',
    'if (access.decision === "pairing") {\n\t\tif (msg.guest_query_id) return false;\n\t\ttry {\n\t\t\tawait createChannelPairingChallengeIssuer({',
    "guest pairing suppression");
  next = replaceOnce(
    next,
    `\tconst shouldSendAckReaction = Boolean(ackReaction && shouldAckReaction({`,
    `\tconst shouldSendAckReaction = !isGuest && Boolean(ackReaction && shouldAckReaction({`,
    "Telegram guest reaction suppression (shouldSendAckReaction)",
  );
  next = replaceOnce(
    next,
    `\tconst senderUsername = msg.from?.username ?? "";`,
    `\tconst senderUsername = msg.from?.username ?? msg.guest_bot_caller_user?.username ?? "";`,
    "Telegram guest sender username",
  );
  next = next.replaceAll(
    `\t\tif (threadSpec.scope === "direct-messages") return;`,
    `\t\tif (isGuest || threadSpec.scope === "direct-messages") return;`,
  );
  // The target-session resolver must run first, then apply our private suffix.
  const routeAnchor = "\tconst { sessionKey } = route;\n\tconst activationOverride = await resolveGroupActivation({";
  next = replaceOnce(next, routeAnchor,
    '\tif (isGuest) route = { ...route, sessionKey: resolveTelegramGuestSessionKey(route.sessionKey, msg), lastRoutePolicy: "session" };\n' + routeAnchor,
    "guest target session");
  next = replaceOnce(
    next,
    `\tconst ctxPayload = await sessionRuntime.buildChannelInboundEventContext({`,
    `\tconst effectiveInboundEventKind = msg.guest_query_id ? "guest_message" : inboundEventKind;
\tconst guestModeDeliveryHint = msg.guest_query_id ? "Telegram Guest Mode: deliver the final reply as concise plain text only. Do not use message delivery tools, TTS, voice, audio, files, media, reactions, or typing cues. You may use available tools, including longer-running tools, when needed to complete the user's request; do not refuse only because this is Guest Mode." : void 0;
\tconst ctxPayload = await sessionRuntime.buildChannelInboundEventContext({`,
    "Telegram guest delivery hint",
  );
  next = replaceOnce(
    next,
    `\t\tmessage: {
\t\t\tinboundEventKind,
\t\t\tbody,
\t\t\trawBody,
\t\t\tbodyForAgent: appendMediaUnavailableNotice(shouldRenderBufferedBody ? visibleBodyText : bodyText),`,
    `\t\tmessage: {
\t\t\tinboundEventKind: effectiveInboundEventKind,
\t\t\tbody,
\t\t\trawBody,
\t\t\tbodyForAgent: guestModeDeliveryHint ? \`\${appendMediaUnavailableNotice(shouldRenderBufferedBody ? visibleBodyText : bodyText)}\\n\\n\${guestModeDeliveryHint}\` : appendMediaUnavailableNotice(shouldRenderBufferedBody ? visibleBodyText : bodyText),`,
    "Telegram guest inbound payload",
  );
  next = replaceOnce(
    next,
    `\t\t\tForwardedFromMessageId: visibleForwardOrigin?.fromMessageId,
\t\t\tWasMentioned: isGroup ? effectiveWasMentioned : void 0,
\t\t\tSticker: allMedia[0]?.stickerMetadata,`,
    `\t\t\tForwardedFromMessageId: visibleForwardOrigin?.fromMessageId,
\t\t\tWasMentioned: isGroup ? effectiveWasMentioned : void 0,
\t\t\tGuestMode: msg.guest_query_id ? true : void 0,
\t\t\tGuestDeliveryHint: guestModeDeliveryHint,
\t\t\tGuestQueryId: typeof msg.guest_query_id === "string" ? msg.guest_query_id : void 0,
\t\t\tGuestBotCallerUserId: msg.guest_bot_caller_user?.id != null ? String(msg.guest_bot_caller_user.id) : void 0,
\t\t\tGuestBotCallerChatId: msg.guest_bot_caller_chat?.id != null ? String(msg.guest_bot_caller_chat.id) : void 0,
\t\t\tSticker: allMedia[0]?.stickerMetadata,`,
    "Telegram guest context extras",
  );
  next = replaceOnce(
    next,
    `\tconst streamDeliveryEnabled = !isRoomEvent && params.streamMode !== "off";`,
    `\tconst isGuestQuery = Boolean(resolveTelegramGuestQueryIdFromPayload(params.context.ctxPayload));
\tconst streamDeliveryEnabled = !isRoomEvent && !isGuestQuery && params.streamMode !== "off";`,
    "Telegram guest stream suppression",
  );
  next = replaceOnce(
    next,
    `\t\tlinkPreview: turn.telegramCfg.linkPreview,
\t\treplyQuoteMessageId: turn.replyQuoteMessageId,`,
    `\t\tlinkPreview: turn.telegramCfg.linkPreview,
\t\tguestQueryId: resolveTelegramGuestQueryIdFromPayload(turn.context.ctxPayload),
\t\treplyQuoteMessageId: turn.replyQuoteMessageId,`,
    "Telegram guest delivery option",
  );
  next = replaceOnce(
    next,
    `\tif (options?.durable && projectionSequence.isFresh()) {`,
    `\tif (options?.durable && projectionSequence.isFresh() && !resolveTelegramGuestQueryIdFromPayload(turn.context.ctxPayload)) {`,
    "Telegram guest durable suppression",
  );
  // Reasoning drafts have a separate preview flag from normal text drafts.
  next = replaceOnce(next,
    'const canStreamReasoningDraft = params.allowProviderPreview && !isRoomEvent && streamReasoningDraft',
    'const canStreamReasoningDraft = params.allowProviderPreview && !isRoomEvent && !isGuestQuery && streamReasoningDraft',
    "guest reasoning draft suppression");
  next = replaceOnce(next,
    'if (!spooledReplay) try {\n\t\t\t\t\tawait bot.api.sendMessage(context.chatId,',
    'if (!spooledReplay && !context.ctxPayload.GuestQueryId) try {\n\t\t\t\t\tawait bot.api.sendMessage(context.chatId,',
    "guest handler failure suppression");
  return next;
}
export const check = { gate: "required", assertions: [
  contains("resolveTelegramGuestSessionKey", "guest session key helper"),
  contains("const isGuest = Boolean(guestQueryId);", "guest mode flag"),
  contains("\tconst shouldSendAckReaction = !isGuest && Boolean(ackReaction && shouldAckReaction({", "guest reaction suppression"),
  (c) => (c.split("bot.api.setMessageReaction(").length - 1) === 2 ? null : "expected exactly 2 bot.api.setMessageReaction( call sites in bot-message (new reaction path may bypass guest gate)",
  (c) => c.includes("const statusReactionsEnabled = ctxPayload.InboundEventKind !== \"room_event\" && statusReactionsConfig?.enabled === true && shouldSendAckReaction;") ? null : "status reactions no longer gated by shouldSendAckReaction (guest reaction gate)",
  (c) => (c.split("sendChatActionHandler.sendChatAction(").length - 1) === 2 ? null : "expected exactly 2 sendChatActionHandler.sendChatAction( call sites (new chat-action path may bypass isGuest)",
  (c) => c.includes("\tif (threadSpec === params.context.threadSpec || threadSpec.scope !== \"forum\") {") ? null : "recovered chat-action sender no longer forum-only (resolveDispatchTelegramContext)",
  contains("GuestMode: msg.guest_query_id ? true : void 0", "GuestMode context flag"),
  contains("GuestQueryId", "GuestQueryId context field"),
  contains('if (isGuest || threadSpec.scope === "direct-messages") return;', "guest typing/voice cue suppression"),
  contains("guestModeDeliveryHint", "guest delivery hint"),
  contains("guestQueryId: resolveTelegramGuestQueryIdFromPayload(turn.context.ctxPayload),", "guest delivery option"),
  contains("!isGuestQuery && params.streamMode", "guest stream suppression"),
  contains('if (isGuest) route = { ...route, sessionKey: resolveTelegramGuestSessionKey(route.sessionKey, msg), lastRoutePolicy: "session" };', "guest session applied to the route"),
  notContains('\tif (threadSpec.scope === "direct-messages") return;', "unguarded chat-action path"),
  contains('const isForum = isGuest || msg.chat.is_direct_messages === true ? false : await resolveTelegramForumFlag({', "no guest forum lookup"),
  contains('if (msg.guest_query_id) return false;', "no guest pairing reply"),
  contains('!isGuestQuery && streamReasoningDraft', "no guest reasoning draft"),
  contains('if (!spooledReplay && !context.ctxPayload.GuestQueryId) try {', "no guest fallback send"),
  // December calls the imported durable sender directly, bypassing inline delivery.
  (source) => {
    const guard = "if (options?.durable && projectionSequence.isFresh() && !resolveTelegramGuestQueryIdFromPayload(turn.context.ctxPayload)) {";
    const invoke = "await deliverStructuredInboundReplyWithMessageSendContext(";
    const start = source.indexOf(guard);
    const call = source.indexOf(invoke);
    if (start < 0 || call <= start || call !== source.lastIndexOf(invoke)) return "unexpected durable sender path";
    if (/\n\t\}\n/.test(source.slice(start, call))) return "durable sender outside guest guard";
    return null;
  },
] };
