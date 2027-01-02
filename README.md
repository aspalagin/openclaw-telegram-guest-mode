# OpenClaw Telegram Guest Mode

Portable patch layer that adds Telegram Bot API guest-query support
(`supports_guest_queries` / `guest_message` / `answerGuestQuery`, Bot API 10.3)
to OpenClaw. The [stable 1.5.5 release](https://github.com/aspalagin/openclaw-telegram-guest-mode/releases/tag/v1.5.5)
targets OpenClaw `2026.10.9`, `2026.11.1` and `2026.11.3`.

## OpenClaw 2026.12.27 — 1.8.0-beta.1

**Experimental.** Use a disposable standalone copy of `openclaw@2026.12.27`
and trusted callers only. Keep the backup outside the package. Guest Mode
shares files with Threaded Mode and Rich Media, so use a separate clean copy
for this kit. The ordinary installer and `--allow-untested` use a different plan.

```bash
npm run dry-run:12.27 -- --package-root /path/to/copy
npm run apply:12.27 -- --package-root /path/to/copy --backup-dir /path/to/existing-backups
npm run check:installed:12.27 -- --package-root /path/to/copy
npm run test:12.27 -- /path/to/copy/dist
```

The [installer](scripts/guest-2026-12-27.mjs) verifies 22 targets and four
read-only dependencies against the [manifest](lib/plan-2026.12.27.json).
To roll back, restore all 22 backed-up `.mjs` files to `dist/`. The backup
manifest lists the original and installed hashes.

Guest requests still require a user identity and DM authorization. A restart
loses in-flight query bindings. Attachments require an authorized local path
and a separate numeric `mediaStagingChatId`. The staging chat keeps a copy.
Guest sends cannot include ClawHub recommendations. Keep Guest Mode disabled
for untrusted callers pending live validation.

The offline tests cover denied requests, mixed batches, late answers, delivery
suppression and attachment routing with a simulated Telegram transport.
See the [port notes](HOTFIX_NOTES.md#20261227--180-beta1) for the limits.

## OpenClaw 2026.12.21 — 1.7.0-beta.1

**Experimental. No functional tests or CI runs for this port.** Only the
installer was exercised, offline, on a pristine copy of the npm package: dry
run, apply, check, a repeated apply and a restore from the backup. Guest
behaviour on this build is unverified. The rules stated for the
[2026.12.15 beta](#openclaw-20261215--160-beta1) below apply here as well:
a disposable copy of the exact npm package, no untrusted callers, no
`--allow-untested`, the same limits and the same rollback.

```bash
npm run dry-run:12.21 -- --package-root /path/to/copy
npm run apply:12.21 -- --package-root /path/to/copy --backup-dir /path/to/backups
npm run check:installed:12.21 -- --package-root /path/to/copy
```

[This installer](scripts/guest-2026-12-21.mjs) accepts `2026.12.21` only. It
compares 22 targets and four read-only dependencies against
[its manifest](lib/plan-2026.12.21.json). The 2026.12.15 entry points are
unchanged. Do not stack this port with the Threaded Mode or Rich Media kits:
a target changed by another kit is refused.

- Upstream moved direct announce delivery into its own bundle. The guest
  completion guard is installed in both bundles.
- The answer of a queued guest follow-up run no longer fails before inline
  delivery (a `TypeError` in the follow-up branch). The 2026.12.15 port below
  still has this defect.
- Late command completions, new in this release, carry no guest query
  binding. For a guest requester they are refused, not sent elsewhere.
- Modules that differ from 2026.12.15 live in `modules-dec/2026.12.21/`. See
  the [port notes](HOTFIX_NOTES.md#20261221--170-beta1-installer-checks-only).

## OpenClaw 2026.12.15 — 1.6.0-beta.1

**Experimental, static review only. No tests or CI runs for this port.**
Use a disposable, offline copy of the exact npm package, not a running gateway.
Do not enable it for untrusted callers. Neither `2026.12.3` nor `2026.12.10`
is supported. The ordinary installer still rejects December builds by default.
Do not use `--allow-untested`: it selects the wrong patch plan.

Use the versioned entry points below. Supply real paths and create the backup
directory outside the package first. Use a standalone unpacked package rather
than symlinks or a hard-linked package store.

```bash
npm run dry-run:12.15 -- --package-root /path/to/copy
npm run apply:12.15 -- --package-root /path/to/copy --backup-dir /path/to/backups
npm run check:installed:12.15 -- --package-root /path/to/copy
```

The [December installer](scripts/guest-2026-12-15.mjs) reconstructs the
expected output from [readable OpenClaw inputs](upstream/README.md).
It compares 21 targets and four read-only dependencies against the
[manifest](lib/plan-2026.12.15.json). Unknown edits or partial installs are
refused. To roll back, restore **all** the .mjs files from the printed backup
directory to the package's dist/ directory, not the readable inputs. If a
write is interrupted, restore the pristine package before trying again.

- Do **not** stack with the 2026.12.15 Threaded Mode or Rich Media kits.
  They also modify get-reply and Telegram delivery, respectively.
- A guest must have a user identity and pass DM access policy. Guest queries
  skip pairing prompts, text batching and album aggregation.
- Child runs keep upstream authorization. This port does not grant owner
  scopes or install the legacy Ultrafast option. Query ownership is held
  in memory; restarting loses in-flight bindings.
- Attachments require a **numeric**, separate `mediaStagingChatId` and
  authorized absolute local paths. The staging chat retains a copy. Guest
  tool sends may not redirect to another chat or thread. Remote URLs and
  standalone message-tool text are not supported. No Rich Media kit is required.
- Known defect of the 2026.12.15 port: the answer of a queued guest follow-up
  run fails before inline delivery. The 2026.12.21 port fixes it.

The sections below describe the **stable installer** and its legacy options.
Do not apply the older composition instructions to the December betas.

This repository is an operator patch, not an upstream OpenClaw release. It
patches built `dist/*.mjs` bundles in an installed OpenClaw package, so review
it before running it on a production host.

## What it adds

- **Guest queries as a transport.** The Telegram poller receives
  `guest_message` updates; each guest query is normalized into the regular
  inbound pipeline (same dedupe, media and dispatch path as a direct message,
  same `dmPolicy` / `allowFrom` authorization gate).
- **Isolated guest sessions.** Guest turns run in sessions keyed
  `…:guest:<callerId>-at-<chatId>`: no shared history with the owner, and no
  shared history between two chats of the same caller. The owner's session
  transcript is never injected into a guest prompt.
- **One answer per query, edited in place.** The reply is delivered through
  `answerGuestQuery` (`bot.api` → `bot.api.raw` → direct Bot API HTTP call
  against the bot's configured `apiRoot`).
  Long runs no longer time out: after `ackAfterSeconds` a placeholder is
  answered, a heartbeat edits it with the elapsed time, and the final reply is
  written into the same inline message with `editMessageText` by
  `inline_message_id`. No placeholder yet → one direct answer, as before.
- **Rich replies.** Markdown answers go out as Telegram rich messages
  (`InputRichMessageContent` / `rich_message` in `editMessageText`), with an
  automatic plain-text retry when Telegram rejects the rich payload.
- **Sub-agent results reach the guest.** A guest turn may spawn sub-agents.
  Their completion finals (announce / settle-wake turns, including "private
  completion" with `deliver=false`) are appended to the guest's inline message
  instead of being sent to the chat recorded on the session (the owner's DM)
  or kept internal. Appended text is re-rendered as one rich document; the
  4096-character limit is enforced by trimming whole Markdown blocks, newest
  text first.
- **Sub-agents of the owner keep the owner's tools.** In OpenClaw 2026.10.9
  every child run started by `sessions_spawn` is launched with least-privilege
  gateway scopes, so the gateway treats it as a non-owner and denies it the
  owner-only core tools (`nodes`, `computer`, `mobile_ui`, `sessions`,
  `terminal`, `portal`, `conversations_*`, `openclaw`, `screen`) — a sub-agent
  spawned from the owner's guest turn could not, for example, reach a paired
  node. Upstream forwards the parent run's `senderIsOwner` into the spawn context; the kit uses it
  and launches the child with `operator.admin` **only** when the parent run is
  the owner's; guests who are not the owner, group chats and other senders get
  the previous least-privilege launch. This part is not guest-specific: it
  also applies to sub-agents of the owner's ordinary sessions.
- **The `message` tool works from a guest turn.** Guest turns are classified
  as `user_request` (the gateway schema only accepts `user_request` /
  `room_event`), and the action runner normalizes any unknown kind.
- **Files and photos for the guest.** The bot is not a member of the guest's
  chat, and an inline message can only carry a `file_id` of an already uploaded
  file. A `message send` with media and no explicit target (or the guest chat
  as target) is rerouted to a **staging chat** you configure; the Bot API
  response's `file_id` is then inserted into the guest's inline message as a
  rich media block (`editMessageText` with `rich_message`), with an
  `editMessageMedia` fallback. The tool result carries `guestMediaDelivery`
  so the model knows whether the guest actually got the file.
- **Single payload even in verbose mode.** New-session banners, compaction
  notices, trailing status payloads and in-run progress are suppressed for
  guest sessions; a guest-session payload without a guest query id is never
  delivered as a plain message into someone's chat.
- **Optional: OpenAI Ultrafast for guests** (`--with-ultrafast`). Guest
  sessions (and any session keys you list) get `service_tier: "ultrafast"` by
  default on the `openai` provider, with an explicit `params.serviceTier`
  always taking precedence.

## Supported OpenClaw versions

This port supports **OpenClaw 2026.10.9, 2026.11.1, and 2026.11.3**. All three versions run in CI;
other versions require a separate port review. On 11.1, guest restrictions cover
both the turn and completion-session tool surfaces while upstream owner checks
remain active. Session routing, follow-up ownership and optional Ultrafast use the
corresponding upstream layouts. The query-owned delivery behavior is retained:

- Original query ownership follows queued runs, children, announce and settle.
  A newer guest query cannot receive an older child's text or file.
- Queue collection, overflow and message-id dedupe keep queries separate.
- Authorized local files use captured media roots and the safe media loader.
  Native receipts preserve partial delivery, failed attempts and unknown outcomes.
- Public state-dir resolution, empty staging default, realpath checks and the
  configured apiRoot/grammy upload transport are retained.

Validation is offline: disposable-package apply/check, idempotency, syntax and
synthetic regressions. Live Telegram acceptance remains an operator step.
Bindings and receipts are process-local; restart recovery is not supplied.
Unknown ownership and legacy frozen mixed-query cohorts fail closed. Guest
progress is suppressed; no ordinary chat/DM fallback is allowed.

## Historical status

The author's private patch layer, from which this kit is extracted, has been
in production since 2026-06-13 on two bots; the kit itself exists since v1.0.0
(2026-07-19), the 1.2.x feature set has been in production on OpenClaw
2026.9.7 since 2026-10-04, and the sub-agent owner scope modules of 1.3.0
since 2026-10-15.

Upstream, the feature is discussed in openclaw/openclaw#79077. Until an
upstream implementation lands, this repository maintains the feature as a
portable dist patch layer pinned to one OpenClaw version at a time.

## Layout

```
apply-guest-mode.mjs     apply (all-or-nothing, dry-run, backups, idempotent, upgrades older module versions)
check-guest-mode.mjs     signature checker (markers, anchors, drift guards)
lib/plan.mjs             target key → ordered module list
lib/kit.mjs              CLI options, content-based chunk locator, module contract
lib/patch-helpers.mjs    string helpers shared by the modules (replaceOnce, replaceRegion, assertions)
modules/*.mjs            one file per transformation (label, target needles, patch(), check assertions)
scripts/check-syntax.mjs node --check over every kit file (npm run check:syntax, cross-platform)
examples/                sample rules files
```

Chunks are located by **content needles**, never by hashed file names. The
modules are self-contained: nothing is imported from an operator's private
hotfix layer, and inserted code relies only on identifiers that the checker
asserts exist in the target chunk (lesson of v1.1.3).

## Install

```bash
git clone https://github.com/aspalagin/openclaw-telegram-guest-mode.git
cd openclaw-telegram-guest-mode
npm run check:syntax
```

Dry-run against the installed package (nothing is written; cascades are
computed in memory, syntax-checked and asserted). `--check` is a synonym of
`--dry-run`; `--json` prints a machine-readable report after the log lines:

```bash
OPENCLAW_PACKAGE_ROOT=/usr/lib/node_modules/openclaw node apply-guest-mode.mjs --dry-run
OPENCLAW_PACKAGE_ROOT=/usr/lib/node_modules/openclaw node apply-guest-mode.mjs --check --json
```

Options of `apply-guest-mode.mjs`: `--dry-run` | `--check`, `--package-root <dir>`
(or `OPENCLAW_PACKAGE_ROOT`), `--backup-dir <dir>` (or
`OPENCLAW_HOTFIX_BACKUP_DIR`), `--with-ultrafast` (or
`OPENCLAW_GUEST_MODE_ULTRAFAST=1`), `--allow-untested` (or
`OPENCLAW_GUEST_MODE_ALLOW_UNTESTED=1`), `--json`, `--help`. Unknown options,
missing option values and stray arguments are rejected with usage and exit
code 2. `check-guest-mode.mjs` accepts `--package-root`, `--with-ultrafast`,
`--json`, `--help`.

Apply (per-file backups under `./backups/<timestamp>/` or
`OPENCLAW_HOTFIX_BACKUP_DIR`):

```bash
OPENCLAW_PACKAGE_ROOT=/usr/lib/node_modules/openclaw node apply-guest-mode.mjs
# optional OpenAI Ultrafast default for guest sessions:
OPENCLAW_PACKAGE_ROOT=/usr/lib/node_modules/openclaw node apply-guest-mode.mjs --with-ultrafast
```

Verify, then restart the gateway from a shell you control (never from inside
an OpenClaw session that the restart would kill):

```bash
OPENCLAW_PACKAGE_ROOT=/usr/lib/node_modules/openclaw node check-guest-mode.mjs
sudo systemctl restart openclaw-gateway
```

Re-running apply reports unchanged with zero writes. Apply this kit to a pristine
2026.10.9, 2026.11.1, or 2026.11.3 package after installing that OpenClaw release.
The optional silent-completion fallback guard reports not applicable on pristine
builds. Guest allowed updates and owner-context forwarding are now upstream.

> **This patches the installed dist.** Any OpenClaw update reverts the patched
> bundles: re-run apply and check after every update. The anchors are pinned
> to OpenClaw `2026.10.9`, `2026.11.1`, and `2026.11.3` (`TESTED_OPENCLAW_VERSIONS` in `lib/kit.mjs`). On any
> other version the apply **refuses to run** (`status=refused`, nothing
> written) unless `--allow-untested` is given; with the flag, unmatched anchors
> still fail the whole run before anything is written, but matching anchors on
> another version are not a verified port — test on a copy and follow
> HOTFIX_NOTES.md "Porting" before using it on a live host. The checker only
> warns about an untested version.

## Configuration

### BotFather

Enable guest queries (`supports_guest_queries`) for the bot; otherwise
Telegram never delivers `guest_message` updates. Keep rich messages enabled for
the account if you want rich replies (`channels.telegram.richMessages`).

### Who may ask

Guest queries pass the same `dmPolicy` / `allowFrom` gate as direct messages.
With `dmPolicy: "allowlist"` only listed callers get answers; with `"open"`
anyone who can see the bot in a chat can query it — then add rate limiting at
your proxy or bot-api front end, the kit does not throttle.

### Rules file (hot-reloaded)

Path: `OPENCLAW_HOTFIX_GUEST_ACK_FILE`, else
`$OPENCLAW_STATE_DIR/hotfix-guest-ack.json`, else `~/.openclaw/hotfix-guest-ack.json`
(the home of the user running the gateway). Re-read on change (mtime+size
cache), no restart needed. Missing or invalid file → built-in defaults plus one
log warning. See `examples/hotfix-guest-ack.json`.

| Key | Default | Meaning |
| --- | --- | --- |
| `enabled` | `true` | `false` disables placeholder/edit/append/media entirely (one `answerGuestQuery`, as in v1.1.x) |
| `ackAfterSeconds` | `45` (3–600) | when to answer the placeholder if the run has not finished |
| `placeholderText`, `etaText` | `"Working on it…"`, `""` | placeholder text (and optional suffix) |
| `progress.enabled`, `progress.minIntervalSeconds` | `true`, `15` (10–600) | heartbeat edits "⏱ Nm Ms"; interval grows to 60 s on long runs |
| `truncatedNote` | `"[Reply truncated: Telegram guest mode limit.]"` | appended when a reply or an appended document had to be trimmed to 4096 characters |
| `settleFailedText`, `settleEmptyText` | `"⚠️ The request could not be processed. Please try again."`, `"The request was processed but produced no text reply. Please rephrase it."` | service text written into the placeholder when the run fails / yields no text |
| `rich.enabled` | `true` | rich replies/edits; plain-text retry on any rich error |
| `appendLater`, `appendMax` | `true`, `5` (0–50) | late payloads of the same guest session (sub-agent finals) are appended to the answered message |
| `retentionMinutes` | `360` (1–2880) | how long an answered `inline_message_id` is remembered |
| `mediaStagingChatId` (alias `media.stagingChatId`) | *(empty = media disabled)* | chat id or `@username` the bot can post to; files for guests are uploaded there first |
| `media.enabled`, `media.maxBlocks` | `true`, `10` (1–20) | guest media delivery switch and attachments per guest message |

All user-facing strings default to English; `examples/hotfix-guest-ack.json`
shows the Russian set. One marker is fixed: when a single indivisible Markdown
block is longer than 4096 characters it is cut by characters with the English
`[Reply truncated: Telegram guest mode limit.]` (base helper of the delivery
cascade, not rules-driven).

The kit ships **no default staging chat**: set `mediaStagingChatId` (typically
the owner's DM with the bot, or a private service channel) before guests can
receive files. A copy of every file sent to a guest stays in that chat.

#### Guest media: limits and transport

- Local files (absolute path or `file://`) are uploaded **directly** by the
  kit: `fs.realpathSync` first, then the canonical path must lie inside one of
  the local media roots the message tool already enforces
  (`ctx.mediaAccess.localRoots`, fail-closed: no roots → every local file is
  denied; a symlink pointing outside the roots is denied). URLs and buffers fail closed for guest-origin sends; there is no ordinary outbound fallback.
- Direct uploads: 50 MB per file; photos (jpeg/png/webp) ≤ 10 MB go as
  `sendPhoto`, gif → `sendAnimation`, `video/*` → `sendVideo`, `audio/*` →
  `sendAudio`, everything else (and `asDocument: true`) → `sendDocument`; a
  definitive Bot API 400 media-format rejection may be retried once as a document.
  Timeouts, unknown outcomes and server errors are not retried as documents.
  MIME by extension: jpg/jpeg/png/webp/gif/heic/bmp, mp4/mov/webm/mkv,
  mp3/m4a/aac/ogg/oga/opus/wav/flac, pdf/md/txt/csv/json/html,
  docx/xlsx/pptx/zip; unknown → `application/octet-stream` (an explicit
  `contentType`/`mimeType` param wins).
- Uploads go through the bot's own grammy client (`bot.api.raw.sendX` with a
  grammy `InputFile`): the configured `channels.telegram.apiRoot`, proxy and
  per-account throttler all apply. Only when the bot object has no raw API, or
  grammy cannot be loaded, the kit falls back to a direct multipart HTTP call
  against the configured `apiRoot` (default `https://api.telegram.org`); the
  same `apiRoot` rule holds for every other HTTP fallback of the kit
  (`answerGuestQuery`, `editMessageText`, `editMessageMedia`,
  `editMessageCaption`).
- What the model sees: `payload.guestMediaDelivery = { delivered, mode,
  guestChatId, items: [{ fileName, delivered, mode, kind, size, reason }],
  note }`. The staging chat id and the Telegram `file_id` are not part of it;
  the standard send result (`to`, `messageId`) still names the staging chat,
  as for any send. Gateway log lines (`[hotfix][guest-media-staging]`,
  `[hotfix][guest-ack]`) print file names and sizes, never full paths or
  `file_id`s; the bot token is never logged.

### Ultrafast rules file (optional module)

Path: `OPENCLAW_HOTFIX_ULTRAFAST_SESSIONS_FILE`, else
`$OPENCLAW_STATE_DIR/hotfix-ultrafast-sessions.json`, else
`~/.openclaw/hotfix-ultrafast-sessions.json`. Keys: `enabled`,
`sessionKeyIncludes` (default `[":guest:"]`), `sessionKeyPrefixes` (key equals
the prefix or starts with `<prefix>:`), `sessionKeys` (exact). Only the
`openai` provider is affected; an explicit `serviceTier` in run, model or agent
params always wins. Upstream now accepts `"ultrafast"`; the set keeps `service_tier=ultrafast` on the ChatGPT Codex backend
(where upstream strips all tiers). See `examples/hotfix-ultrafast-sessions.json`.

## Design and security model

- **Authorization is not bypassed.** The patch adds a transport, not a new
  access path.
- **Per-chat isolation.** Session scope is `<callerId>-at-<chatId>`; guest
  turns get no session transcript context (`sessionTranscript` is dropped for
  guest messages).
- **Tool policy for guest runs.** `gateway` is always denied in `:guest:`
  sessions. In sub-agent completion turns of a guest session (`runId` prefix
  `announce:`) `message` is denied too — their result must be final text or authorized local media, which
  the kit delivers into the original query's inline message. In interactive guest turns
  `message`, `sessions_spawn`, `cron` and `nodes` are available (v1.1.x denied
  them; the owner may re-tighten the list in
  `modules/guest-deny-delivery-tools.mjs`).
- **Sub-agent scopes follow the parent.** A child run inherits owner access
  (`scopes: ["operator.admin"]` on the gateway `agent` launch) only when the
  parent run's `senderIsOwner` is exactly `true`; the parent's own
  owner/non-owner derivation is not changed, and the dispatcher's existing
  `params.scopes` contract is used — no new authorization path. The
  `subagent-inherit-owner-scope` module can be removed from `lib/plan.mjs` by an
  operator who prefers least-privilege sub-agents even for the owner.
- **Inline-or-dropped.** A guest answer never falls back to `sendMessage`. A
  payload of a guest session without a guest query id and without an answered
  inline message to append to is dropped with a
  `[hotfix][guest-no-chat-fallback]` log line. Sub-agent finals that cannot be
  appended (expired entry, gateway restarted) are dropped with
  `[hotfix][guest-announce-final] dropping …` instead of being sent to the
  owner's chat.
- **At-most-once.** `guestAnswered` progress flag, durable replay disabled for
  guest deliveries, heartbeat/final race closed (the final waits for an
  in-flight heartbeat edit; heartbeats check `claimed`).
- **Reduced surface.** No streaming drafts, typing/voice cues or reactions for
  guests.

## Known limitations

- **Bot API constraints for inline messages.** Uploading new files into an
  inline message is impossible; only `file_id`/URL. `InputRichBlockDocument`
  is not accepted by Bot API for inline messages in practice — documents fall
  back to `editMessageMedia`, which turns the whole guest message into a media
  message with a caption (≤ 1024 characters; later text edits go to the
  caption, rich edits are retried as plain). Photos work as rich blocks.
  `video_note` and stickers cannot be attached.
- **Staging copy.** Every file delivered to a guest is also posted in the
  staging chat (that is where it is uploaded).
- **Gateway restart forgets inline messages.** The ack/edit registry lives in
  process memory; after a restart, late sub-agent finals for earlier guest
  queries are dropped (logged), not appended.
- **No rate limiting; no config toggle.** Applying the kit enables the
  feature; disable behaviour via the rules file (`enabled: false`) or roll
  back the bundles.
- **Rules file is the only i18n.** Placeholder, truncation note and settle
  texts come from the rules file (English defaults); the inline-result title
  and the character-level truncation marker are fixed English strings.
- **Code-mode tool catalog.** In code-mode sandboxes `catalog.search('message')`
  does not find directly visible tools; the guest hint tells the model to call
  the `message` global directly.

## Rollback

Restore the files listed in `backups/<timestamp>/manifest.json` from the
`.bak` copies next to it, then restart the gateway. For a full rollback
reinstall the pinned OpenClaw package. Disabling without rollback: set
`"enabled": false` in the rules file (placeholder/edit/append/media off,
single `answerGuestQuery` stays).

## Combining the public hotfix kits on 2026.11.3 and 2026.11.1

Apply rich-media first, threaded-mode second, and **guest-mode 1.5.5 last**.
Guest-mode adds an extra file-ID recording hook when rich-media is present.
For OpenClaw 2026.11.3, from a directory containing the three repository checkouts:

```bash
node openclaw-telegram-rich-media-hotfix/scripts/apply-2026-11-3.mjs --package-root /path/to/openclaw --backup-dir ./backups/rich
node openclaw-threaded-mode-hotfix/scripts/apply-2026-11-3.mjs --package-root /path/to/openclaw --backup-dir ./backups/threaded
node openclaw-telegram-guest-mode/apply-guest-mode.mjs --package-root /path/to/openclaw --backup-dir ./backups/guest
node openclaw-telegram-rich-media-hotfix/scripts/check-2026-11-3.mjs --package-root /path/to/openclaw
node openclaw-threaded-mode-hotfix/scripts/check-2026-11-3.mjs --package-root /path/to/openclaw
node openclaw-telegram-guest-mode/check-guest-mode.mjs --package-root /path/to/openclaw
```

For OpenClaw 2026.11.1, use the rich/threaded `*-2026-11-1.mjs` scripts instead.
The threaded 11.3 kit leaves DM-topic adoption disabled; review its compatibility
notes before choosing an older threaded kit.

If you add rich-media to an already patched guest-mode installation, repeat the
last guest-mode apply and all three checks before restarting the gateway. Add
`--with-ultrafast` to the guest apply/check commands when using that optional set.

## Focused offline regression

After applying to any supported disposable package:

    npm run test:ownership -- /path/to/disposable-openclaw/dist
    npm run test:policy -- /path/to/disposable-openclaw/dist

For the full CI sequence, supply a **pristine disposable package** with its matching
`@openclaw/ai` dependency. This command applies patches to that test copy:

    npm run test:kit -- /path/to/disposable-openclaw

It checks syntax during apply, an unchanged dry run, the full optional Ultrafast
set, ownership/media and tool-policy regressions, idempotence and version refusal.

Only synthetic identities/files and mocked transports are used. Tests cover
old-child/new-query ownership, upload overlap, partial/unknown native receipts
and the bounded document fallback. They do not contact Telegram.

## AI assistance

This patch layer was developed with AI assistance and reviewed by the author.
