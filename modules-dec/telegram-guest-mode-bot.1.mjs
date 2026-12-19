// Telegram ingress in OpenClaw 2026.12.15. Keep the native authorization,
// dispatch deduplication and media hydration paths; never batch guest queries.
import { replaceOnce, contains, countExactly } from "../lib/patch-helpers.mjs";

export const label = "telegram-guest-mode-bot";
export const target = {
  key: "bot",
  label: "Telegram inbound pipeline",
  needles: [
    "function createTelegramInboundPipeline({ params: handlerParams, message: messageRuntime, authorization: authorizationRuntime })",
    "function registerTelegramInboundHandlers({ bot, pipeline })",
    "await inboundDebouncer.enqueue(debounceEntry);",
  ],
};

const head = `	const handleMessage = async (ctx, kind) => {
		const isChannelPost = kind === "channel_post";
		const msg = isChannelPost ? ctx.channelPost : ctx.message;
		if (!msg) return { kind: "ignored" };
		const isGroup = isChannelPost || msg.chat.type === "group" || msg.chat.type === "supergroup";
		const isForum = isChannelPost ? false : await resolveForumFlag(msg, isGroup);`;
const guestHead = `	// hotfix: telegram-guest-mode-bot
	const normalizeGuestUpdate = (ctx) => {
		const message = ctx.guestMessage ?? ctx.update?.guest_message;
		if (typeof message?.guest_query_id !== "string" || !message.guest_query_id.trim()) return;
		// A chat acting as caller does not establish a user identity.
		if (message.guest_bot_caller_chat && !message.guest_bot_caller_user) return;
		const from = message.guest_bot_caller_user ?? message.from;
		if (!Number.isSafeInteger(from?.id) || from.id <= 0 || from.is_bot) return;
		return { ...message, from, guest_query_id: message.guest_query_id.trim() };
	};
	const handleMessage = async (ctx, kind) => {
		const isChannelPost = kind === "channel_post";
		const isGuestMessage = kind === "guest_message";
		const msg = isGuestMessage ? normalizeGuestUpdate(ctx) : isChannelPost ? ctx.channelPost : ctx.message;
		if (!msg) return { kind: "ignored" };
		const isGroup = !isGuestMessage && (isChannelPost || msg.chat.type === "group" || msg.chat.type === "supergroup");
		const isForum = isGuestMessage || isChannelPost ? false : await resolveForumFlag(msg, isGroup);`;

const changes = [
  [head, guestHead],
  ['requireConfiguredGroup: isChannelPost,\n\t\t\t\tdmAccess: "challenge"',
   'requireConfiguredGroup: isChannelPost,\n\t\t\t\tdmAccess: isGuestMessage ? "silent" : "challenge"'],
  ["const bypassTextBuffer = isTelegramControlLaneText({",
   "const bypassTextBuffer = isGuestMessage || isTelegramControlLaneText({"],
  ["const cancelledQueuedCount = await (isAbortControlMessage && senderId ?",
   "const cancelledQueuedCount = await (!isGuestMessage && isAbortControlMessage && senderId ?"],
  ["if (handleMediaGroup({", "if (!isGuestMessage && handleMediaGroup({"],
  ['if (!isChannelPost && mediaDisposition !== "silent-ingest") await sendMediaWarning(mediaInput,',
   'if (!isGuestMessage && !isChannelPost && mediaDisposition !== "silent-ingest") await sendMediaWarning(mediaInput,'],
  ['if (mediaDisposition !== "silent-ingest") await sendMediaWarning(mediaInput,',
   'if (!isGuestMessage && mediaDisposition !== "silent-ingest") await sendMediaWarning(mediaInput,'],
  ['if (spooledReplay) return { kind: "ignored" };\n\t\t\t\tawait withTelegramApiErrorLogging({',
   'if (isGuestMessage || spooledReplay) return { kind: "ignored" };\n\t\t\t\tawait withTelegramApiErrorLogging({'],
  ["if (participants.length > 0) return;\n\t\t\tconst chatId = items[0]?.msg.chat.id;",
   "if (participants.length > 0 || items.some((item) => item.msg.guest_query_id)) return;\n\t\t\tconst chatId = items[0]?.msg.chat.id;"],
  ['if (ctx.message) return await handleMessage(ctx, "message");',
   'if (ctx.guestMessage ?? ctx.update?.guest_message) return await handleMessage(ctx, "guest_message");\n\t\tif (ctx.message) return await handleMessage(ctx, "message");'],
  ['"edited_channel_post"\n\t], pipeline.handle);',
   '"edited_channel_post",\n\t\t"guest_message"\n\t], pipeline.handle);'],
];

export function patch(source) {
  for (const [before, after] of changes) {
    if (!source.includes(after)) source = replaceOnce(source, before, after, label);
  }
  return source;
}

export const check = { gate: "required", assertions: [
  ...changes.map(([, after]) => countExactly(after, 1, label)),
  contains("debounceKey: bypassTextBuffer ? null : debounceKey,", "guest buffer bypass"),
  contains("const pendingAlbums = !bypassTextBuffer && pendingMediaGroups(mediaInput);", "guest album bypass"),
  contains("await isTelegramDmAccessAllowed({", "silent authorization gate"),
  (source) => {
    const start = source.indexOf(guestHead);
    const end = source.indexOf("const handleEditedMessage =", start);
    const body = source.slice(start, end);
    const gate = body.indexOf("const gate = await authorizeInboundMessage({");
    const denied = body.indexOf('if (!gate.allowed) return { kind: "ignored" };');
    const enqueue = body.indexOf("await inboundDebouncer.enqueue(debounceEntry);");
    return end > start && gate >= 0 && denied > gate && enqueue > denied ? null : "guest ingress lost authorization";
  },
] };
