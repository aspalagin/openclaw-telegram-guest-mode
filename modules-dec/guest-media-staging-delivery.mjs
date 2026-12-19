// December media access is a capability, not just a list of path prefixes.
// Keep the public renderer and bot transport. Only the guest's own bot may
// upload, and a staging receipt must match the configured numeric chat.
import { replaceOnce, contains, countExactly, notContains } from "../lib/patch-helpers.mjs";
import { patch as ackPatch, target } from "../modules/guest-ack-edit-delivery.mjs";
export { target };
export const label = "guest-media-staging-delivery";

const dependencies = [
  'import guestPath from "node:path";',
  'import { readFileHandleBounded as readGuestHandle } from "@openclaw/fs-safe/advanced";',
  'import { n as captureGuestReadScope } from "./channel-read-authority-Dsl-AzIe.mjs";',
  'import { n as readGuestToolFile } from "./bounded-read-file-CRupQ8BN.mjs";'
].join("\n") + "\n";

// The following functions are injected into the Telegram delivery bundle.
function installGuestMedia() {
  const registry = hotfixGuestAckRegistry;
  registry.captureMediaOrigin = (handle, key, query, bot, origin) => {
    const entry = handle?.entry;
    if (!entry || entry !== registry.resolve(query) || entry.mediaBlocked) return;
    const known = entry.guestMediaOrigin;
    if (!origin?.accountId || !/^-?[1-9]\d*$/.test(origin.chatId) ||
        typeof origin.access !== "function" || entry.sessionKey !== key || entry.bot !== bot ||
        (known && ["chatId", "threadId", "accountId"].some(k => known[k] !== origin[k]))) {
      entry.mediaBlocked = true;
      delete entry.guestMediaOrigin;
    } else if (!known) {
      entry.guestMediaOrigin = Object.freeze({ ...origin });
    }
  };

  function stagingPolicy() {
    const config = JSON.parse(fs.readFileSync(HOTFIX_GUEST_ACK_FILE, "utf8"));
    const chat = String(config.mediaStagingChatId ?? config.media?.stagingChatId ?? "").trim();
    if (config.enabled === false || config.media?.enabled === false ||
        !/^-?[1-9]\d*$/.test(chat) || !Number.isSafeInteger(Number(chat))) {
      throw new Error("Missing or invalid guest staging chat");
    }
    return { chat, limit: hotfixGuestAckNumber(config.media?.maxBlocks, 10, 1, 20) };
  }

  async function requireCanonicalRoot(file, roots) {
    if (Array.isArray(roots)) for (const root of roots) {
      if (typeof root !== "string" || !guestPath.isAbsolute(root)) continue;
      const base = guestPath.resolve(root);
      if (base === guestPath.parse(base).root) continue;
      const relative = guestPath.relative(base, file);
      if (!relative || relative === ".." || relative.startsWith(".." + guestPath.sep) ||
          guestPath.isAbsolute(relative)) continue;
      if (await fs.promises.realpath(root).catch(() => undefined) === base) return;
    }
    throw new Error("Guest media root not allowed");
  }

  async function loadAuthorizedFile(entry, origin, item, current) {
    const file = item.path;
    if (typeof file !== "string" || !guestPath.isAbsolute(file) ||
        file !== guestPath.resolve(file) || await fs.promises.realpath(file) !== file) {
      throw new Error("Guest media requires a canonical absolute path");
    }
    const capability = origin.access(file);
    await requireCanonicalRoot(file, entry.mediaLocalRoots);
    await requireCanonicalRoot(file, capability.localRoots);
    if (item.toolAccess) await requireCanonicalRoot(file, item.toolAccess.localRoots);
    const maxBytes = Math.min(HOTFIX_GUEST_MEDIA_MAX_UPLOAD_BYTES, origin.maxBytes);
    if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) throw new Error("Missing upload limit");
    current();
    const opened = await capability.openFile(file, { maxBytes });
    if (!opened) throw new Error("Guest file access denied");
    try {
      current();
      const { stat, handle, realPath } = opened;
      if (!stat.isFile() || stat.nlink !== 1 || realPath !== file || stat.size > maxBytes || stat.size < 1) {
        throw new Error("Invalid guest attachment");
      }
      const bytes = await readGuestHandle(handle, maxBytes);
      if (!Buffer.isBuffer(bytes) || bytes.length !== stat.size) throw new Error("Guest attachment changed");
      if (item.toolAccess?.readFile) {
        current();
        const fromTool = await readGuestToolFile(item.toolAccess.readFile, file, { maxBytes });
        if (!Buffer.isBuffer(fromTool) || !bytes.equals(fromTool)) throw new Error("Tool media mismatch");
      }
      return bytes;
    } finally {
      await opened[Symbol.asyncDispose]();
    }
  }

  // Distinct from mediaQueue: the public append path already owns that queue.
  async function serializeEdit(entry, operation) {
    const pending = (entry.inlineEdits ?? Promise.resolve()).catch(() => {}).then(operation);
    entry.inlineEdits = pending;
    try { return await pending; }
    finally { if (entry.inlineEdits === pending) delete entry.inlineEdits; }
  }

  const originalEdit = hotfixGuestAckEditInline;
  hotfixGuestAckEditInline = (entry, content) => serializeEdit(entry, async () => {
    if (entry.mediaUncertain) throw new Error("An earlier guest edit was not confirmed");
    if (!entry.media?.length) return originalEdit(entry, content);
    if (registry.resolveOwner(entry.sessionKey, { guestQueryId: entry.guestQueryId }) !== entry) {
      throw new Error("Guest query no longer active");
    }
    const markup = content.replyMarkup ? { reply_markup: content.replyMarkup } : {};
    const body = { inline_message_id: entry.inlineMessageId, ...markup };
    let method;
    if (entry.mediaReplaced) {
      if (typeof content.text !== "string" || content.text.length > HOTFIX_GUEST_MEDIA_CAPTION_LIMIT) {
        throw new Error("A plain guest media caption is required");
      }
      method = "editMessageCaption";
      body.caption = content.text;
    } else {
      method = "editMessageText";
      body.rich_message = hotfixGuestMediaRichWithBlocks(entry, content, entry.media);
      if (!body.rich_message) throw new Error("Cannot preserve guest attachments");
    }
    try {
      const confirmed = await hotfixGuestMediaRawApi(entry, method, body);
      if (confirmed !== true) throw new Error("Unconfirmed guest media edit");
      return confirmed;
    } catch (error) {
      if (!HOTFIX_GUEST_ACK_EDIT_UNCHANGED_RE.test(formatErrorMessage(error))) entry.mediaUncertain = true;
      throw error;
    }
  });

  registry.stageAndAttachMedia = async (sessionKey, item) => {
    const entry = item?.runId && registry.resolveOwner(sessionKey, { runId: item.runId });
    const origin = entry?.guestMediaOrigin;
    if (!entry || !origin || !sessionKey?.includes(":guest:") || !item.guestQueryId) {
      return { delivered: false, reason: "Guest attachment owner missing" };
    }
    const scope = captureGuestReadScope();
    return serializeEdit(entry, async () => {
      const cache = entry.mediaReceipts ??= new Map();
      const id = JSON.stringify([item.runId, item.path]);
      const intent = JSON.stringify([item.caption ?? "", item.forceDocument === true]);
      let attempted = false;
      let editing = false;
      try {
        const { chat, limit } = stagingPolicy();
        const current = () => {
          scope?.assertCurrent();
          item.assertCurrent?.();
          const policy = stagingPolicy();
          if (policy.chat !== chat || policy.limit !== limit || chat === origin.chatId ||
              entry.mediaUncertain || entry.guestMediaOrigin !== origin ||
              registry.resolveOwner(sessionKey, { runId: item.runId }) !== entry ||
              registry.resolveOwner(sessionKey, { guestQueryId: item.guestQueryId }) !== entry) {
            throw new Error("Guest attachment authorization changed");
          }
          origin.access(item.path);
        };
        current();
        if (cache.has(id)) {
          const previous = cache.get(id);
          if (previous.intent !== intent) throw new Error("Guest attachment intent changed");
          return previous.receipt;
        }
        if (entry.mediaReplaced || cache.size >= limit || (entry.media?.length ?? 0) >= limit) {
          throw new Error("Guest attachment limit reached");
        }
        const buffer = await loadAuthorizedFile(entry, origin, item, current);
        if (entry.inflight) await entry.inflight;
        current();
        if (entry.state === "armed") {
          hotfixGuestAckClearTimers(entry);
          await hotfixGuestAckSendPlaceholder(entry);
        }
        const inlineMessageId = entry.inlineMessageId;
        if (!inlineMessageId || !["answered", "placeholder"].includes(entry.state)) {
          throw new Error("Guest inline reply is missing");
        }
        const rich = entry.richMessages === true && entry.rules.richEnabled === true;
        const fileName = guestPath.basename(item.path);
        const mime = hotfixGuestMediaMime(fileName);
        const plan = hotfixGuestMediaUploadPlan(mime, buffer.length, item.forceDocument === true);
        const content = hotfixGuestMediaCurrentContent(entry);
        const caption = entry.lastSource || entry.lastText || hotfixGuestMediaCaption(item.caption) || "";
        if (!rich && (entry.media?.length || caption.length > HOTFIX_GUEST_MEDIA_CAPTION_LIMIT)) {
          throw new Error("Guest media cannot preserve this message");
        }
        current();
        attempted = true;
        const staged = await hotfixGuestMediaUploadViaBotApi(entry, plan.method, {
          chatId: chat, field: plan.field, fileName, mime, buffer, assertCurrent: current
        });
        current();
        const file = hotfixGuestMediaDescriptorFromMessage(staged);
        if (String(staged?.chat?.id) !== chat || !Number.isSafeInteger(staged?.message_id) ||
            !file?.fileId || file.kind !== plan.kind || inlineMessageId !== entry.inlineMessageId) {
          throw new Error("Guest staging receipt mismatch");
        }
        const block = hotfixGuestMediaBlock({ ...file, caption: item.caption });
        if (!block) throw new Error("Unsupported guest media");
        const media = [...(entry.media ?? []), { ...file, block }];
        const body = { inline_message_id: inlineMessageId };
        if (rich) {
          body.rich_message = hotfixGuestMediaRichWithBlocks(entry, content, media);
          if (!body.rich_message) throw new Error("Missing rich guest document");
        } else {
          body.media = { type: file.kind, media: file.fileId, caption };
        }
        current();
        editing = true;
        const edited = await hotfixGuestMediaRawApi(entry, rich ? "editMessageText" : "editMessageMedia", body);
        if (edited !== true) throw new Error("Guest media edit was not confirmed");
        current();
        entry.media = media;
        entry.mediaReplaced = !rich;
        const receipt = {
          delivered: true, attempted, inlineMessageId, guestQueryId: entry.guestQueryId,
          kind: file.kind, mode: rich ? "rich" : "media", stagingMessageId: String(staged.message_id)
        };
        cache.set(id, { intent, receipt });
        return receipt;
      } catch {
        if (editing) entry.mediaUncertain = true;
        const receipt = {
          delivered: false, attempted, ambiguous: attempted,
          reason: editing ? "Guest edit unconfirmed" : attempted ? "Staging incomplete" : "Guest media denied"
        };
        if (attempted) cache.set(id, { intent, receipt });
        return receipt;
      }
    });
  };
}

// Shared render/transport templates from the public 1.5.5 kit.
const media = [
  "//#region hotfix: guest-media-staging (2026.12.15)",
  "const HOTFIX_GUEST_MEDIA_CAPTION_LIMIT = 1024;",
  "function hotfixGuestMediaCaption(text) {",
  "\tconst clean = typeof text === \"string\" ? text.replace(/\\s+/g, \" \").trim() : \"\";",
  "\tif (!clean) return;",
  "\treturn clean.length > HOTFIX_GUEST_MEDIA_CAPTION_LIMIT ? `${clean.slice(0, HOTFIX_GUEST_MEDIA_CAPTION_LIMIT - 1)}…` : clean;",
  "}",
  "// InputRichBlock{Photo,Document,Video,Animation,Audio,VoiceNote}: { type, <type>: InputMedia*{type, media: file_id}, caption?: RichBlockCaption{text} }.",
  "// video_note/sticker are neither rich blocks nor InputMedia → unsupported (the caller reports the reason).",
  "function hotfixGuestMediaBlock(item) {",
  "\tconst fileId = typeof item?.fileId === \"string\" ? item.fileId.trim() : \"\";",
  "\tif (!fileId) return;",
  "\tconst caption = hotfixGuestMediaCaption(item.caption);",
  "\tconst withCaption = (block) => caption ? { ...block, caption: { text: caption } } : block;",
  "\tswitch (item.kind) {",
  "\t\tcase \"photo\": return withCaption({ type: \"photo\", photo: { type: \"photo\", media: fileId } });",
  "\t\tcase \"document\": return withCaption({ type: \"document\", document: { type: \"document\", media: fileId } });",
  "\t\tcase \"video\": return withCaption({ type: \"video\", video: { type: \"video\", media: fileId } });",
  "\t\tcase \"animation\": return withCaption({ type: \"animation\", animation: { type: \"animation\", media: fileId } });",
  "\t\tcase \"audio\": return withCaption({ type: \"audio\", audio: { type: \"audio\", media: fileId } });",
  "\t\tcase \"voice\": return withCaption({ type: \"voice_note\", voice_note: { type: \"voice_note\", media: fileId } });",
  "\t\tdefault: return;",
  "\t}",
  "}",
  "// Rich document of the current edit + attached media blocks. Plain text becomes rich through the same pipeline as guest replies.",
  "function hotfixGuestMediaRichWithBlocks(entry, content, media) {",
  "\tif (entry?.richMessages !== true || !entry?.rules?.richEnabled) return;",
  "\tlet base = content?.richMessage && Array.isArray(content.richMessage.blocks) ? content.richMessage : void 0;",
  "\tconst text = typeof content?.text === \"string\" ? content.text : \"\";",
  "\tif (!base && text.trim()) {",
  "\t\ttry {",
  "\t\t\tconst pages = planTelegramTextDeliveryPages({ text, maxChars: TELEGRAM_GUEST_TEXT_LIMIT, chunkMode: \"length\", tableMode: entry.tableMode, richMessages: true, skipEntityDetection: content.linkPreview === false });",
  "\t\t\tbase = pages[0]?.richMessage && Array.isArray(pages[0].richMessage.blocks) ? pages[0].richMessage : void 0;",
  "\t\t} catch (err) {",
  "\t\t\thotfixGuestAckLog(entry, `rich plan for media edit failed, using a single paragraph: ${formatErrorMessage(err)}`);",
  "\t\t}",
  "\t\tif (!base) base = { blocks: [{ type: \"paragraph\", text: truncateTelegramGuestText(text) }] };",
  "\t}",
  "\treturn { ...(base ?? {}), blocks: [...(base?.blocks ?? []), ...media.map((item) => item.block)] };",
  "}",
  "// JSON Bot API call: bot.api.raw when available, else a direct HTTP call against the configured apiRoot (hotfixTelegramApiRoot).",
  "async function hotfixGuestMediaRawApi(entry, method, body) {",
  "\tconst api = entry.bot?.api;",
  "\tif (typeof api?.raw?.[method] === \"function\") return await api.raw[method](body);",
  "\tif (!entry.token?.trim()) throw new Error(`telegram ${method} fallback unavailable: missing bot token`);",
  "\tconst res = await fetch(`${hotfixTelegramApiRoot(entry.bot)}/bot${entry.token}/${method}`, { method: \"POST\", headers: { \"content-type\": \"application/json\" }, body: JSON.stringify(body) });",
  "\tconst data = await res.json().catch(() => null);",
  "\tif (!res.ok || !data?.ok) throw new Error(`telegram ${method} failed: ${typeof data?.description === \"string\" ? data.description : `HTTP ${res.status}`}`);",
  "\treturn data.result;",
  "}",
  "function hotfixGuestMediaCurrentContent(entry) {",
  "\tif (entry.state === \"placeholder\") return { text: hotfixGuestAckPlaceholderText(entry, true), linkPreview: false };",
  "\tconst source = String(entry.lastSource ?? entry.lastText ?? \"\").trim();",
  "\tif (!source) return { text: \"\" };",
  "\tconst doc = hotfixGuestAckPlanDocument(entry, source, void 0);",
  "\treturn { richMessage: doc.richMessage, text: truncateTelegramGuestText(doc.plainText) };",
  "}",
  "const HOTFIX_GUEST_MEDIA_MAX_UPLOAD_BYTES = 50 * 1024 * 1024;",
  "const HOTFIX_GUEST_MEDIA_MAX_PHOTO_BYTES = 10 * 1024 * 1024;",
  "const HOTFIX_GUEST_MEDIA_MIME_BY_EXT = Object.freeze({ jpg: \"image/jpeg\", jpeg: \"image/jpeg\", png: \"image/png\", webp: \"image/webp\", gif: \"image/gif\", heic: \"image/heic\", bmp: \"image/bmp\", mp4: \"video/mp4\", mov: \"video/quicktime\", webm: \"video/webm\", mkv: \"video/x-matroska\", mp3: \"audio/mpeg\", m4a: \"audio/mp4\", aac: \"audio/aac\", ogg: \"audio/ogg\", oga: \"audio/ogg\", opus: \"audio/ogg\", wav: \"audio/wav\", flac: \"audio/flac\", pdf: \"application/pdf\", md: \"text/markdown\", txt: \"text/plain\", csv: \"text/csv\", json: \"application/json\", html: \"text/html\", docx: \"application/vnd.openxmlformats-officedocument.wordprocessingml.document\", xlsx: \"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\", pptx: \"application/vnd.openxmlformats-officedocument.presentationml.presentation\", zip: \"application/zip\" });",
  "function hotfixGuestMediaMime(fileName, explicit) {",
  "\tif (typeof explicit === \"string\" && /^[a-z]+\\/[a-z0-9.+-]+$/i.test(explicit.trim())) return explicit.trim().toLowerCase();",
  "\tconst ext = String(fileName ?? \"\").toLowerCase().match(/\\.([a-z0-9]+)$/)?.[1];",
  "\treturn (ext && HOTFIX_GUEST_MEDIA_MIME_BY_EXT[ext]) || \"application/octet-stream\";",
  "}",
  "// Upload method by MIME/size: photos ≤ 10 MB (jpeg/png/webp) → sendPhoto; gif → sendAnimation; video/* → sendVideo; audio/* → sendAudio; else sendDocument.",
  "function hotfixGuestMediaUploadPlan(mime, size, forceDocument) {",
  "\tif (forceDocument) return { method: \"sendDocument\", field: \"document\", kind: \"document\" };",
  "\tif (mime === \"image/gif\") return { method: \"sendAnimation\", field: \"animation\", kind: \"animation\" };",
  "\tif ((mime === \"image/jpeg\" || mime === \"image/png\" || mime === \"image/webp\") && size <= HOTFIX_GUEST_MEDIA_MAX_PHOTO_BYTES) return { method: \"sendPhoto\", field: \"photo\", kind: \"photo\" };",
  "\tif (mime.startsWith(\"video/\")) return { method: \"sendVideo\", field: \"video\", kind: \"video\" };",
  "\tif (mime.startsWith(\"audio/\")) return { method: \"sendAudio\", field: \"audio\", kind: \"audio\" };",
  "\treturn { method: \"sendDocument\", field: \"document\", kind: \"document\" };",
  "}",
  "// Take file_id directly from this bot’s staging receipt; never look up ordinary sends.",
  "function hotfixGuestMediaDescriptorFromMessage(message) {",
  "\tif (!message || typeof message !== \"object\") return;",
  "\tif (message.animation?.file_id) return { kind: \"animation\", fileId: message.animation.file_id, fileName: message.animation.file_name, mimeType: message.animation.mime_type, size: message.animation.file_size };",
  "\tif (Array.isArray(message.photo) && message.photo.length > 0) { const best = message.photo[message.photo.length - 1]; if (best?.file_id) return { kind: \"photo\", fileId: best.file_id, size: best.file_size }; }",
  "\tif (message.document?.file_id) return { kind: \"document\", fileId: message.document.file_id, fileName: message.document.file_name, mimeType: message.document.mime_type, size: message.document.file_size };",
  "\tif (message.video?.file_id) return { kind: \"video\", fileId: message.video.file_id, fileName: message.video.file_name, mimeType: message.video.mime_type, size: message.video.file_size };",
  "\tif (message.audio?.file_id) return { kind: \"audio\", fileId: message.audio.file_id, fileName: message.audio.file_name, mimeType: message.audio.mime_type, size: message.audio.file_size };",
  "\tif (message.voice?.file_id) return { kind: \"voice\", fileId: message.voice.file_id, mimeType: message.voice.mime_type, size: message.voice.file_size };",
  "}",
  "// grammy InputFile, loaded lazily from the same grammy instance the bot uses (the send chunk imports it statically, so the dynamic import",
  "// resolves the cached module); null when grammy is unavailable → HTTP fallback.",
  "let hotfixGuestMediaInputFileCtor;",
  "async function hotfixGuestMediaInputFile() {",
  "\tif (hotfixGuestMediaInputFileCtor !== void 0) return hotfixGuestMediaInputFileCtor;",
  "\ttry {",
  "\t\tconst grammy = await import(\"grammy\");",
  "\t\thotfixGuestMediaInputFileCtor = typeof grammy?.InputFile === \"function\" ? grammy.InputFile : null;",
  "\t} catch (err) {",
  "\t\tlogVerbose(`[hotfix][guest-ack] grammy InputFile unavailable, staging uploads use the direct Bot API fallback: ${formatErrorMessage(err)}`);",
  "\t\thotfixGuestMediaInputFileCtor = null;",
  "\t}",
  "\treturn hotfixGuestMediaInputFileCtor;",
  "}",
  "// Prefer the bot client and its transport settings; use the configured apiRoot for multipart fallback.",
  "async function hotfixGuestMediaUploadViaBotApi(entry, method, upload) {",
  "\tconst api = entry.bot?.api;",
  "\tif (typeof api?.raw?.[method] === \"function\") {",
  "\t\tconst InputFile = await hotfixGuestMediaInputFile();",
  "\t\tupload.assertCurrent();",
  "\t\tif (InputFile) return await api.raw[method]({ chat_id: upload.chatId, [upload.field]: new InputFile(upload.buffer, upload.fileName), ...(upload.caption ? { caption: upload.caption } : {}) });",
  "\t}",
  "\tconst token = entry.token;",
  "\tif (!token?.trim()) throw new Error(`telegram ${method} fallback unavailable: missing bot token`);",
  "\tconst form = new FormData();",
  "\tform.set(\"chat_id\", upload.chatId);",
  "\tform.set(upload.field, new Blob([upload.buffer], { type: upload.mime }), upload.fileName);",
  "\tif (upload.caption) form.set(\"caption\", upload.caption);",
  "\tupload.assertCurrent();",
  "\tconst res = await fetch(`${hotfixTelegramApiRoot(entry.bot)}/bot${token}/${method}`, { method: \"POST\", body: form });",
  "\tconst data = await res.json().catch(() => null);",
  "\tif (!res.ok || !data?.ok) throw new Error(`telegram ${method} failed: ${typeof data?.description === \"string\" ? data.description : `HTTP ${res.status}`}`);",
  "\treturn data.result;",
  "}",
  installGuestMedia.toString(),
  "installGuestMedia();",
  "//#endregion",
  ""
].join("\n");

const anchor = "function createReplyDeliverer(config, sender, progress) {";
const pin = "pin: reply.delivery?.pin,";
const noGuestPin = "pin: params.guestQueryId ? false : reply.delivery?.pin,";
const reaction = 'if (reactionEmoji && typeof targetId === "number") {';
const noGuestReaction = 'if (!params.guestQueryId && reactionEmoji && typeof targetId === "number") {';
export function patch(source) {
  let next = ackPatch(source);
  if (!next.includes(dependencies)) next = dependencies + next;
  if (!next.includes(media)) next = replaceOnce(next, anchor, media + anchor, label);
  if (!next.includes(noGuestPin)) next = replaceOnce(next, pin, noGuestPin, label);
  if (!next.includes(noGuestReaction)) next = replaceOnce(next, reaction, noGuestReaction, label);
  return next;
}
export const check = { assertions: [
  contains(dependencies, "guest file access imports"),
  contains(media, "guest media support"),
  contains(noGuestPin),
  contains(noGuestReaction, "no ordinary chat reactions on a guest reply"),
  contains("installGuestQueryOwnership();"),
  contains("function hotfixTelegramApiRoot(bot) {"),
  notContains("https://api.telegram.org/bot", "unconfigured Bot API fallback"),
  countExactly("registry.stageAndAttachMedia =", 1),
  countExactly("registry.captureMediaOrigin =", 1)
] };
