# Stable port: 1.5.5 / OpenClaw 2026.10.9, 2026.11.1, and 2026.11.3

The stable kit supports 2026.10.9, 2026.11.1, and 2026.11.3. Earlier builds discussed below are
historical. Content locators/assertions follow the new ingress, reply-deliverer,
follow-up, command-delivery and spawn layouts. Upstream allowed updates,
owner-context forwarding and Ultrafast value normalization need no old patches.

Original query ownership follows admission, actual runs, spawn, child followup, announce and
settle. Collection/overflow/dedupe preserve ownership. Public grammy/apiRoot,
portable rules paths and no-default-staging behavior remain. R2 adds captured
media roots, serialized attachment-preserving edits and per-payload receipts.
Timeouts are unknown, not success; only a definitive 400 media-format rejection
permits document fallback.

Verification: syntax, disposable pristine-package apply/check, repeat apply and
dry-run, and bounded network-free regressions. No live Telegram E2E or restart
recovery is claimed. Bindings/receipts remain process-local; missing ownership
and pre-frozen mixed-query cohorts fail closed. No new authority or persistence.

`guest-query-ownership-child-followup` binds the accepted `sessions_send` run ID
to the calling turn before `registerSubagentRun` can publish a completion. The
previously finished child's query is not reused. Existing-run steering retains
its original owner. Tests execute the bundled dispatcher with mocked admission
and the real guest registry, including a newer query arriving before delivery.

## December 2026 compatibility checks

### 2026.12.27 — 1.8.0-beta.1

The [versioned installer](scripts/guest-2026-12-27.mjs) retains the December
plan format and the 2026.12.21 follow-up fix. Eight of the 39 steps use
[2026.12.27 modules](modules-dec/2026.12.27/).

- Ingress keeps both DM access checks and the new native link-start rule.
- The command sender respects `automaticDeliverySuppression`. Guest replies
  use the bound inline message and keep the original receipt handling.
- The settle wake binds the final upstream turn ID. It refuses mixed or
  incomplete frozen batches and excludes guest turns from shared yield wakes.
  The message builder preserves read-result summaries. The announce guard
  still precedes durable queueing when the direct sender runs in a callback.
- The new message action runner can look up recommendations before sending.
  Guest actions reject these requests before lookup. Plain local attachments
  still require the original chat, thread, account and an active file grant.
  Three helper filenames changed. `bounded-read-file` stayed byte-identical.

The offline checks exercise installed code with synthetic callers, file
handles and Telegram responses. They do not cover a live bot, crash recovery,
or installing multiple kits on shared files. The stable test suite targets
the earlier stable media path. Use `test:12.27` for the December staging path.

### 2026.12.21 — 1.7.0-beta.1 (installer checks only)

Use [the versioned commands](README.md#openclaw-20261221--170-beta1). The
installer, manifest format and limits are those of the 2026.12.15 beta below;
`scripts/guest-2026-12-21.mjs` differs from the 12.15 entry point only in the
release it accepts. Of the 39 module steps, 33 are the 2026.12.15 modules and
produce the same edits. Six steps use `modules-dec/2026.12.21/`:

- `guest-announce-fallback-skip` and `guest-announce-fallback-skip.2`. Upstream
  moved `sendSubagentAnnounceDirectlyBound` into `subagent-announce-direct-delivery`;
  `deliverSubagentAnnouncementBound` stayed in `subagent-announce-delivery`.
  Both bodies are unchanged. The edits are split the same way and each bundle
  gets its own copy of the recipient predicate.
- `guest-query-ownership-settle`. The settle wake no longer keeps one snapshot
  of the requester's runs. The same-query filter now sits on
  `readRequesterRuns()` for an unfrozen wave and on
  `readRequesterRuns(batchRunIds)` for the current batch. A frozen batch is
  still read whole and rejected when it is mixed or incomplete.
- `guest-media-staging-bot-origin` and `guest-media-staging-delivery`. Three
  imported helper bundles were renamed (`read-capability`, `runtime-snapshot`,
  `channel-read-authority`); the imported exports are the same.
  `bounded-read-file` is byte-identical in both releases.
- `guest-query-ownership-followup`. One corrected line. The queued follow-up
  branch of the 2026.12.15 module calls `operatorAuthority.assertCurrent()`,
  which the authority object does not provide, so the answer of a queued guest
  run failed with a `TypeError` before inline delivery. The 2026.12.21 module
  checks the authority's abort signal instead, as upstream does.

Upstream changes inside the other touched functions were read against each
edit and needed no module change. Among them: edit refresh of buffered and
queued messages, separate command text in ingress, the media rejection notice
in the durable Telegram send (guest replies skip that branch), the origin flag
of the follow-up failure renderer, and the session route check for `message`
with `run: true`, which runs before the guest attachment path.

Not covered: 2026.12.21 adds late command completions
(`announce:late-exec:…`). They go through the guarded direct delivery without
a query binding, so for a guest requester they are refused and stay
undelivered; nothing is sent to another chat.

Checked offline on a pristine copy of the npm package: dry run, apply, check
(fails before, passes after), a repeated apply with no writes and a restore
from the backup. The 22 rebuilt bundles pass `node --check` and load against
the release's own dependencies in a sandbox without network. No functional,
live Telegram or CI runs: isolation, child delivery and attachment permissions
remain unverified on this build. A live deployment is not recommended.

### 2026.12.15 — 1.6.0-beta.1 (static review only)

Use [the versioned commands](README.md#openclaw-20261215--160-beta1),
not the legacy plan. The new installer targets the minified npm build
by exact file hashes. It applies the ordered edits to pinned, unminified
OpenClaw source inputs and backs up the actual npm bytes. It refuses to
merge third-party changes. All modules are prepared before the first
installation write. Files are replaced individually, not in one filesystem
transaction. An interrupted install requires a full restore.

The new ingress uses sendMediaWarning and inboundDebouncer.enqueue. Guest
queries retain authorization but skip batching and ordinary-chat errors.
Registration and sessions_send follow-up now live in separate bundles.
Queue admission, settlement and the announce path track the original query.
Media receipts come from the originating bot rather than a global hook on
outbound sends. The optional service tier patch is not part of this plan.

No functional or installation checks have been run on this beta. In particular,
isolation, child delivery, attachment permissions, repeat application and
rollback are unverified. A live deployment is not recommended. Known defect,
fixed for 2026.12.21 only: the answer of a queued guest follow-up run fails
before inline delivery (see `guest-query-ownership-followup` above).

### 2026.12.10 and 2026.12.3 — unsupported (npm package checks)

On the pristine npm packages for 2026.12.10 and 2026.12.3, the default installer
returns `status=refused` with zero planned writes. A diagnostic dry run against
each minified build fails at target discovery for all 18 default patch groups,
including guest ingress, reply delivery and child follow-up.

To reproduce the check on a disposable unpacked package of either of these two versions, run
`npm run test:unsupported -- /path/to/package`. The test hashes the runtime
JavaScript before and after each dry run. It exercises ordinary apply only on
a temporary fixture with a single sentinel file.

For a new port, review the Telegram ingress and delivery paths together with
query ownership, session isolation and child follow-up. Move the version from
the guard checks into the supported CI matrix once the full `test:kit` suite
passes on the pristine release. Keep the tests for existing builds.

## 2026.11.3 changes

The command-delivery template uses the declared upstream output helper:
`printPayload` on 11.3, `logPayload` on 10.9/11.1. Guest ownership, per-item
receipts and the private `sessions_send` completion exclusion are unchanged.

## 2026.11.1 changes

- Guest tool denial stays in the shared policy filter for both turn and session
  projections; upstream owner-only gating and scheduled-message admission remain.
- The guest session suffix is applied after upstream target-route resolution.
- Follow-up and admission anchors, blocked notices and nested announce calls track
  the new upstream layout. Existing query ownership and native receipts are retained.
- Progress disposal is allowed only through the reviewed `onDispose` registration.
- Owner child dispatch remains inside upstream's source-execution scope wrapper.
- Optional Ultrafast resolves the actual imported logger alias on each baseline.

The CI matrix applies the kit and optional set to all three pristine npm tarballs,
checks a non-writing dry run and idempotent reapply, and executes mocked ownership,
policy and Ultrafast regressions. No live transport or server configuration is used.

## Historical notes (earlier kit versions)

# Hotfix notes

Tested baseline: OpenClaw `2026.9.7` (grammy 1.46.0, Bot API 10.3 types).

## Module inventory and apply order

`lib/plan.mjs` maps a target key to an ordered module list. Chunks are located
by content needles (`target.needles` in each module); the hashed chunk file
names below are the 2026.9.7 names and are informational only.

| Target key | Chunk (2026.9.7) | Modules (in order) | Version |
| --- | --- | --- | --- |
| `telegram-ingress` | `transport-status-*.mjs` | `telegram-guest-mode-bot.1` | 9.7 re-anchor |
| `telegram-bot-message` | `bot-message-*.mjs` | `telegram-guest-mode-bot.2`, `guest-plain-bot-hint` (v5: file sends with final:false), `guest-inbound-kind-user-request`, `guest-ack-edit-bot` (arm v3, settle-completed), `guest-session-per-chat`, `guest-context-isolation`, `guest-inbound-log-sender` | v1.2.1 |
| `telegram-delivery` | `delivery-*.mjs` | `telegram-guest-mode-delivery` (apiRoot helper, English strings), `guest-plain-delivery-normalize`, `guest-single-answer-guard`, `guest-no-chat-fallback`, `guest-ack-edit-delivery` (registry v4: strings in rules), `guest-media-staging-delivery` (v4: uploads through the bot client) | v1.2.1 |
| `telegram-allowed-updates` | `allowed-updates-*.mjs` | `telegram-guest-allowed-update` (conditional) | n/a on grammy ≥ 1.46 |
| `telegram-send` | `send-*.mjs` | `telegram-sent-media-file-ids` (v3, rich hook conditional) | v1.2.1 |
| `agent-tools` | `agent-tools-*.mjs` | `guest-deny-delivery-tools` (v3) | 2026-10-04 |
| `agent-runner` | `agent-runner.runtime-*.mjs` | `guest-suppress-verbose-payloads` | 9.7 re-anchor |
| `auto-reply-dispatch` | `dispatch-from-config-*.mjs` | `guest-suppress-inrun-progress` | unchanged |
| `agent-command-delivery` | `delivery.runtime-*.mjs` | `guest-announce-final-inline` (v3) | v1.2.1 |
| `subagent-announce` | `subagent-announce-*.mjs` | `guest-announce-final-text-instruction` (v3) | v1.2.1 |
| `subagent-settle-wake` | `subagent-announce.requester-settle-wake-*.mjs` | `guest-announce-final-text-settle-wake` (v3) | v1.2.1 |
| `subagent-announce-delivery` | `subagent-announce-delivery-*.mjs` | `guest-announce-fallback-skip` (conditional) | 2026-10-04 |
| `message-action-runner` | `message-action-runner-*.mjs` | `message-inbound-turn-kind-normalize`, `guest-media-staging-runner` (v4: realpath allowlist) | v1.2.1 |
| `openclaw-tools` | `openclaw-tools-*.mjs` | `subagent-inherit-owner-scope.callsite` | v1.3.0 |
| `sessions-spawn-tool` | `sessions-spawn-tool-*.mjs` | `subagent-inherit-owner-scope` | v1.3.0 |
| optional `openai-fast-mode` | `minimax-fast-mode-*.mjs` | `openai-ultrafast-tier.1` | 2026-09-29 |
| optional `builtin-openclaw` | `builtin-openclaw-*.mjs` | `guest-ultrafast-service-tier` (v2) | v1.2.1 (comments) |
| optional `ai-openai-responses-params` | `node_modules/@openclaw/ai/dist/openai-responses-prompt-observer-internal-*.mjs` | `openai-ultrafast-tier.2` | v1.2.1 (comment) |

Version bumps in v1.2.1 change only comments, user-facing default strings and
the two security fixes (realpath, apiRoot); the runtime logic of every module
is otherwise the same as v1.2.0. A v1.2.0 install is upgraded in place (nine
entries rewritten, result byte-identical to a fresh v1.2.1 apply).

v1.3.0 adds the two `sessions_spawn` entries only; every other module is
byte-identical to v1.2.1. A v1.2.1 install is upgraded in place by writing
exactly those two chunks (result byte-identical to a fresh v1.3.0 apply).

Cascades: modules that extend code inserted by an earlier module import and
call that module's `patch()` first (`guest-plain-bot-hint`,
`guest-inbound-kind-user-request`, `guest-session-per-chat` over
`telegram-guest-mode-bot.2`; `guest-plain-delivery-normalize`,
`guest-single-answer-guard` over `telegram-guest-mode-delivery`;
`guest-ack-edit-delivery` over the whole delivery cascade;
`guest-media-staging-delivery` over `guest-ack-edit-delivery`). The apply
computes each target in memory, re-runs the whole cascade a second time
(must be a no-op), runs every module's assertions on the result and
`node --check`s it before anything is written. Older module revisions found on
an already-patched install (v1/v2 of the registry, arm, deny list, hint,
announce guard, staging runner) are recognized and upgraded in place.

## Runtime model

- **Registry** `globalThis.__openclawHotfixGuestAck` (delivery chunk) is shared
  with the bot-message chunk (which imports delivery statically) and with core
  chunks (`delivery.runtime`, `message-action-runner`) through `globalThis`;
  no new chunk exports. Entry per guest query: `armed → inflight → placeholder
  → answered` (or `claimed` when the final arrives before the placeholder,
  `closed`/`failed`). `bySession` index serves late appends and media.
- **arm** in `runTelegramDispatchTurn` right after `beginDeliveryCorrelation`,
  **settle** in its `finally`; **claimFinal / markAnswered / appendToAnswered**
  in the guest branch of `deliverTextReply`; **appendLater** at the head of
  `deliverReplyPlan` before the no-chat-fallback guard; **appendBySession**
  from `deliverAgentCommandResult` (core) before `if (!deliver)`;
  **attachMediaBySession / stageAndAttachMedia / mediaRules** from
  `executeMessageSend` (message action runner).
- **Rules** are read with an mtime+size cache (one `statSync` per access).
- **Rich**: `chunk.richMessage` of the planned page is sent as
  `InputRichMessageContent`; edits use `editMessageText{rich_message}`; any
  rich error → plain retry (the query is still unanswered / the edit not
  applied). Media blocks are carried along in every later edit (wrapper over
  `hotfixGuestAckEditInline`), otherwise the final would erase the attachment.
- **Media**: `InputRichBlock{Photo,Video,Animation,Audio,VoiceNote}` with
  `InputMedia{media: file_id}`; `InputRichBlockDocument` is rejected by Bot
  API for inline messages in practice → `editMessageMedia` fallback
  (`mediaReplaced` mode: text edits → `editMessageCaption` ≤ 1024).
- **Sent-media registry** `globalThis.__openclawHotfixTelegramSentMedia`
  (bounded Map, 300 entries) records the `file_id` of every outgoing Telegram
  media message (`acceptMany` in the send chunk); the runner looks it up by
  `chatId:messageId` from the send result (both the flat plugin form and the
  core `{result:{chatId,messageId,receipt}}` form).
- **Staging direct mode**: local files from a guest session are uploaded by
  the registry itself (`sendPhoto/Video/Animation/Audio/Document`, 50 MB,
  photos ≤ 10 MB, document retry), bypassing the outbound pipeline — a
  rich-enabled account embeds text+local media into a rich send whose
  `file_id` would not reach the registry. The runner resolves every local
  path with `fs.realpathSync` **before** the allowlist check
  (`ctx.mediaAccess.localRoots`, `isPathInside` on the canonical path,
  fail-closed; realpath failure = denied) and hands the realpath to the
  registry; the `message-action-runner` chunk gets `import fs from "node:fs"`
  for that. The upload itself goes through `bot.api.raw.<method>` with a
  grammy `InputFile` (grammy is imported lazily with `import("grammy")` from
  the delivery chunk — the send chunk already imports it, so the same module
  instance is used and `instanceof InputFile` holds); the bot client applies
  `apiRoot`, proxy fetch and the account throttler. Fallback (no raw API /
  grammy unavailable): multipart `fetch` against `hotfixTelegramApiRoot(bot)`
  = `bot.clientConfig.apiRoot` or `https://api.telegram.org`. The same helper
  (inserted by `telegram-guest-mode-delivery`) serves every JSON HTTP fallback
  of the kit. URLs and buffers go through the regular pipeline and are picked
  up from `acceptMany`.
- **Payload hygiene**: `guestMediaDelivery` carries file names, kinds, sizes
  and reasons — no staging chat id, no `file_id`; log lines print a
  `name:mode` summary instead of the item dump.

- **Sub-agent owner scope** (v1.3.0): `createOpenClawTools` forwards
  `options.senderIsOwner` into `createSessionsSpawnTool` (call-site module);
  the spawn context handed to `spawnSubagentDirect` carries it, and
  `launchChildRun` spreads `scopes: ["operator.admin"]` into the gateway
  `agent` request when `ctx.senderIsOwner === true`. The dispatcher
  (`callSubagentGatewayWithDispatchMode`, `params.scopes ?? …`) already
  honours an explicit scopes list — the same path used for
  `launch.authorization`. Any other value (missing, `false`, non-boolean)
  leaves the request untouched; collector runs are not modified. The locator
  skips `dist/package-update-activation-recovery.mjs` (standalone updater
  with a copy of both functions), as for every other module.

## Diagnostics

Log tags: `[hotfix][guest-ack]` (placeholder/heartbeat/final/append/media),
`[hotfix][guest-announce-final]` (sub-agent finals appended or dropped, empty
payload diagnostic), `[hotfix][guest-media-staging]` (reroute, attach result),
`[hotfix][guest-single-answer]`, `[hotfix][guest-no-chat-fallback]`,
`[hotfix][telegram-sent-media]`, `[hotfix][guest-ultrafast]`. The inbound log
line names the real caller: `telegram:<chatId> (guest query by <callerId>)`.

A guest run whose answer reached the guest leaves a `channel-final` delivery
mirror in the session transcript; no mirror means the answer never arrived.

## Porting to another OpenClaw version

1. `node apply-guest-mode.mjs --dry-run --allow-untested --package-root <copy>`
   on a copy of the new dist (without `--allow-untested` the apply refuses an
   untested version outright). Each failing entry names the module and the
   missing/ambiguous anchor.
2. Fix the anchor in `modules/<name>.mjs` (keep `check.assertions` honest:
   they are the drift guards for the next upgrade), keep old-version anchors
   where an in-place upgrade from a patched install is needed.
3. Add the version to `TESTED_OPENCLAW_VERSIONS` in `lib/kit.mjs` only after a
   live guest query, a long run (placeholder + final edit), a sub-agent final
   and a file delivery have been observed on that version.
