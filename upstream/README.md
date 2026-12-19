# OpenClaw 2026.12.15 source inputs

These text files contain unpatched, readable JavaScript bundles corresponding
to [OpenClaw v2026.12.15](https://github.com/openclaw/openclaw/tree/v2026.12.15)
(MIT, see [LICENSE](LICENSE)). Region labels identify the original upstream
files under src/ and extensions/telegram/. They are patch inputs, not executable
installer modules. They are **not** byte copies of the minified npm bundles.

[The manifest](../lib/plan-2026.12.15.json) pins both representations: stock is
the SHA-256 of the npm file, source is the SHA-256 of the readable input.
Rows with only a stock hash are read-only dependencies. Module names prefixed
with base/ refer to the earlier public modules; others live in modules-dec/.
The installer does not execute the input bundles or fetch remote code.
