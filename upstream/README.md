# OpenClaw source inputs

These text files contain readable, unpatched JavaScript bundles corresponding
to three MIT-licensed OpenClaw releases. See [LICENSE](LICENSE).

| Upstream | Installer manifest |
| --- | --- |
| [v2026.12.27](https://github.com/openclaw/openclaw/tree/v2026.12.27) | [2026.12.27](../lib/plan-2026.12.27.json) |
| [v2026.12.21](https://github.com/openclaw/openclaw/tree/v2026.12.21) | [2026.12.21](../lib/plan-2026.12.21.json) |
| [v2026.12.15](https://github.com/openclaw/openclaw/tree/v2026.12.15) | [2026.12.15](../lib/plan-2026.12.15.json) |

Each manifest pins the npm file hash in `stock` and the readable patch input
hash in `source`. A row with only `stock` is a read-only dependency. The
`base/` prefix selects `modules/`. Other steps live under `modules-dec/`.
The installer reads the inputs as text and runs offline. Restore the original
npm files from the installer's backup when rolling back.

The 2026.12.27 inputs come from the unified runtime build of
[`b93f6a2`](https://github.com/openclaw/openclaw/commit/b93f6a2acf78c6d9ade22814545d6303f463cdae)
with minification disabled. We matched each readable chunk to the release
build by chunk name, source modules and exports. Local import names follow
the published npm package, including the stable `.runtime.js` aliases.
The `//#region` labels identify the corresponding upstream sources.
