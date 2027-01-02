// Pass the dist directory of a disposable, checked 2026.12.27 installation.
// Exercise installed functions with the existing in-memory Telegram transport.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import vm from "node:vm";
import { networkCalls, registry, S, source } from "./guest-ownership-fixture.mjs";

const plan = JSON.parse(readFileSync(new URL("../lib/plan-2026.12.27.json", import.meta.url), "utf8"));
function fragment(id, start, end) {
  const files = Object.keys(plan).filter(name => name.startsWith(id + "-") && plan[name].modules);
  assert.equal(files.length, 1, id);
  const text = readFileSync(path.join(process.argv[2], files[0]), "utf8");
  const a = text.indexOf(start), b = text.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, start);
  return text.slice(a, b);
}

// Chat-only callers and bots never reach the DM gate. Denied users and link
// starts must stop before hydration, pairing, buffering or a platform send.
const gates = [];
const handle = vm.runInNewContext(fragment("transport-status", "const normalizeGuestUpdate =", "const handleEditedMessage =") + "handleMessage", {
  withResolvedTelegramForumFlag: msg => msg, resolveBotUserId: () => 99,
  buildSyntheticContext: () => ({}), shouldSkipUpdate: () => false,
  authorizeInboundMessage: async gate => { gates.push(gate); return { allowed: gate.senderId === "2" }; },
  isTelegramLinkStart: text => text === "/start link",
});
for (const msg of [
  { guest_bot_caller_chat: { id: 5 } }, { from: { id: 3, is_bot: true } },
  { guest_bot_caller_user: { id: 1 } }, { from: { id: 2 }, text: "/start link" },
]) {
  const guestMessage = { guest_query_id: "query", chat: { id: 10, type: "group" }, ...msg };
  assert.equal((await handle({ update: { guest_message: guestMessage } }, "guest_message")).kind, "ignored");
}
assert.deepEqual(gates.map(g => [g.senderId, g.dmAccess, g.isGroup]), [["1", "silent", false], ["2", "silent", false]]);
console.log("PASS guest identity, silent denial and native link-start rule");

const h = registry();
const first = h.arm("A");
h.answered(first);
h.answered(h.arm("B"));
assert.ok(h.r.bindRun(S, "one", "A"));
assert.ok(h.r.bindRun(S, "two", "B"));
assert.equal(h.r.bindBatch(S, "mixed", ["one", "two"]), false);
assert.equal(h.r.bindBatch(S, "missing", ["one", "unknown"]), false);
assert.ok(h.r.bindBatch(S, "announce:one", ["one"]));

const selection = fragment("subagent-announce.requester-settle-wake", "const guestWake =", "if (subagentRuns.isCompletionAuthorityRetired");
const choose = vm.runInContext(`(batchRunIds) => {
  const requesterSessionKey = S, currentState = { batchRunIds }, pause = false, pauseNotice = undefined;
  const rows = ["one", "two"].map(runId => ({ runId, requesterSettleWake: currentState }));
  const currentSettledEntry = rows[0], readRequesterRuns = () => rows;
  const subagentRuns = { selectCompletionAuthorityBatch: entries => entries };
  const selectConnectedSettledSubagentWave = entries => entries;
  const isRequesterSettleMemberReady = () => true, isClaimedByLiveRequesterTurn = () => false;
  ${selection}
  return settledBatch.map(row => row.runId);
}`, Object.assign(h.box, { S, isDeepStrictEqual }));
assert.deepEqual([...choose(undefined)], ["one"]);
assert.equal(choose(["one", "two"]), false);
console.log("PASS same-query selection and refusal of mixed or missing owners");

const command = source("command-delivery");
const begin = command.indexOf("// hotfix: guest-announce-final-inline");
const end = command.indexOf("if (!deliver) {", begin);
assert.ok(begin >= 0 && end > begin);
const inline = command.slice(begin, end);
const send = vm.runInContext(`(async (runId, automaticDeliverySuppression) => {
  const opts = { sessionKey: S, runId }, params = {}, effectiveSessionKey = S, deliveryRequested = true;
  const deliveryPayloads = [{ text: "answer" }], normalizedPayloads = deliveryPayloads;
  const printPayload = () => {}, completeDelivery = (_, ok) => ok;
  ${inline}
  return "upstream";
})`, h.box);
assert.equal(await send("announce:one", "message_tool_only"), "upstream");
assert.equal(await send("mixed"), false);
assert.equal(h.calls.length, 0);
assert.equal(await send("announce:one"), true);
assert.equal(h.calls.length, 1);
assert.equal(h.calls[0].edit.inline_message_id, "inline-A");
console.log("PASS suppressed, unbound and late inline delivery without chat fallback");

const runner = fragment("message-action-runner", "function guestActionContext(", "async function executeMessageSend(");
const attach = vm.runInContext(runner + "\ndeliverGuestAttachments", Object.assign(h.box, { path: path.posix, assertMessageDeliveryCurrent() {} }));
// Use a synthetic file handle and multipart transport. No disk reads or bot calls.
const bytes = Buffer.from("synthetic harmless file");
Object.assign(h.box, {
  guestPath: path.posix, captureGuestReadScope() {}, readGuestHandle: async handle => handle,
  fetch: h.r.__uploadTransport,
});
h.box.fs.promises = { realpath: async file => file };
const access = () => ({
  localRoots: ["/fixture"],
  openFile: async realPath => ({
    realPath, handle: bytes, stat: { isFile: () => true, nlink: 1, size: bytes.length },
    async [Symbol.asyncDispose]() {},
  }),
});
h.r.captureMediaOrigin(first, S, "A", first.entry.bot, { accountId: "test", chatId: "10", threadId: null, maxBytes: 1024, access });
const ctx = { channel: "telegram", accountId: "test", dryRun: true, input: { sessionKey: S, runId: "one" } };
const attempt = (to, file) => attach(ctx, to, undefined, { mediaUrls: [file] }, { localRoots: ["/fixture"] });
await assert.rejects(attempt("11", "/fixture/a.txt"), /current guest route/);
await assert.rejects(attempt("10", "https://example.invalid/a.txt"), /local attachments/);
assert.equal((await attempt("10", "/fixture/a.txt")).payload.dryRun, true);
assert.equal(h.calls.length, 1);
ctx.dryRun = false;
await assert.rejects(attempt("10", "/outside/a.txt"), /attachment unavailable/);
assert.equal(h.calls.length, 1);
for (let i = 0; i < 2; i++) {
  const sent = await attempt("10", "/fixture/a.txt");
  assert.equal(sent.payload.guestMediaDelivery.delivered, true);
}
assert.equal(h.calls.length, 3, "one upload and one edit across retries");
assert.equal(h.calls[1].chat, "1");
assert.equal(h.calls[1].bytes, bytes.toString());
assert.equal((h.calls[2].edit ?? h.calls[2].media).inline_message_id, "inline-A");
assert.equal(networkCalls, 0);
console.log("PASS media route, allowed roots, dry-run, staging and deduplication");
