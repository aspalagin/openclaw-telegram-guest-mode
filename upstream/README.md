# OpenClaw source inputs

These text files contain unpatched, readable JavaScript bundles corresponding
to [OpenClaw v2026.12.15](https://github.com/openclaw/openclaw/tree/v2026.12.15)
and [v2026.12.21](https://github.com/openclaw/openclaw/tree/v2026.12.21)
(MIT, see [LICENSE](LICENSE)), one directory per release. Region labels
identify the original upstream files under src/ and extensions/telegram/. They
are patch inputs, not executable installer modules. They are **not** byte
copies of the minified npm bundles.

Each release has its own manifest ([2026.12.15](../lib/plan-2026.12.15.json),
[2026.12.21](../lib/plan-2026.12.21.json)). It pins both representations: stock
is the SHA-256 of the npm file, source is the SHA-256 of the readable input.
Rows with only a stock hash are read-only dependencies. Module names prefixed
with base/ refer to the earlier public modules; others live in modules-dec/,
where the 2026.12.21/ prefix selects the modules that differ on that release.
The installer does not execute the input bundles or fetch remote code.
