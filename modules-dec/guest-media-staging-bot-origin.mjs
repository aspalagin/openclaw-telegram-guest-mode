// Bind local-media authorization to the actual inbound sender and account.
// Resolve capabilities on demand; never grant a file just because the path
// was present in the prompt or the current process can open it.
import { contains, countExactly, replaceOnce } from "../lib/patch-helpers.mjs";
export { target } from "./guest-ack-edit-bot.mjs";
export const label = "guest-media-staging-bot-origin";
const imports = `import { t as resolveGuestFileAccess } from "./read-capability-CNgol7aD.mjs";
import { h as readGuestRuntimeConfig } from "./runtime-snapshot-DiEq4MFk.mjs";
import { isDeepStrictEqual as guestPolicyMatches } from "node:util";
`;
const anchor = "\t\tconst { onModelSelected, ...replyPipeline } = createChannelReplyPipeline({";
const capture = `		if (guestAckHandle) {
			const { SessionKey, GuestQueryId, SenderId, SenderName, SenderUsername } = context.ctxPayload;
			const { agentId, accountId } = context.route;
			const origin = Object.freeze({
				accountId,
				chatId: String(context.chatId),
				threadId: context.threadSpec.id == null ? null : String(context.threadSpec.id),
				maxBytes: (turn.opts.mediaMaxMb ?? turn.telegramCfg.mediaMaxMb ?? 100) * 1024 * 1024,
				access(file) {
					const cfg = readGuestRuntimeConfig();
					if (!SenderId || !SessionKey || !guestPolicyMatches(turn.cfg, cfg)) {
						throw new Error("Cannot establish guest media authorization");
					}
					return resolveGuestFileAccess({
						cfg, agentId, accountId, sessionKey: SessionKey, messageProvider: "telegram",
						requesterSenderId: SenderId, requesterSenderName: SenderName,
						requesterSenderUsername: SenderUsername, mediaSources: [file]
					});
				}
			});
			globalThis.__openclawHotfixGuestAck?.captureMediaOrigin?.(guestAckHandle, SessionKey, GuestQueryId, turn.bot, origin);
		}
`;
export function patch(source) {
  const withImports = source.includes(imports) ? source : imports + source;
  return withImports.includes(capture) ? withImports : replaceOnce(withImports, anchor, capture + anchor, label);
}
export const check = { gate: "required", assertions: [
  contains(imports, "guest host file policy dependencies"),
  countExactly(capture + anchor, 1, label),
  contains("const guestAckHandle = context.ctxPayload.GuestQueryId ?", "guest ack handle"),
] };
