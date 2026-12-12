#!/usr/bin/env node
// Run only on an unpacked npm fixture. Move a release to the positive matrix
// and run test:kit when a port for that build is ready.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { kitRoot, TESTED_OPENCLAW_VERSIONS, walkJs } from "../lib/kit.mjs";

assert.ok(process.argv[2], "Pass an unpacked OpenClaw package directory");
const root = fs.realpathSync(process.argv[2]);
const manifest = fs.readFileSync(path.join(root, "package.json"));
const { name, version } = JSON.parse(manifest);
assert.equal(name, "openclaw");
assert.ok(["2026.12.3", "2026.12.10"].includes(version));
assert.ok(!TESTED_OPENCLAW_VERSIONS.includes(version));

function digest() {
  const hash = createHash("sha256");
  for (const file of walkJs(path.join(root, "dist")).sort()) {
    hash.update(path.relative(root, file));
    hash.update(fs.readFileSync(file));
  }
  return hash.digest("hex");
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "guest-version-"));
const backup = path.join(tmp, "backup");
function run(packageRoot, ...args) {
  const result = spawnSync(process.execPath, [
    path.join(kitRoot, "apply-guest-mode.mjs"), "--package-root", packageRoot,
    "--backup-dir", backup, "--json", ...args,
  ], {
    encoding: "utf8",
    env: { ...process.env, OPENCLAW_GUEST_MODE_ALLOW_UNTESTED: "0", OPENCLAW_GUEST_MODE_ULTRAFAST: "0" },
  });
  assert.ifError(result.error);
  assert.equal(result.status, 1, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.openclaw, version);
  assert.equal(report.backup, null);
  assert.equal(fs.existsSync(backup), false);
  return report;
}
try {
  // Exercise ordinary apply only on an isolated sentinel. Use dry runs on the real fixture.
  fs.mkdirSync(path.join(tmp, "dist"));
  fs.writeFileSync(path.join(tmp, "package.json"), manifest);
  const sentinel = path.join(tmp, "dist", "fixture.mjs");
  fs.writeFileSync(sentinel, "export {};\n");
  const apply = run(tmp);
  assert.equal(apply.status, "refused");
  assert.deepEqual(apply.entries, []);
  assert.equal(fs.readFileSync(sentinel, "utf8"), "export {};\n");

  const before = digest();
  const guarded = run(root, "--dry-run");
  assert.equal(guarded.status, "refused");
  assert.deepEqual(guarded.entries, []);
  assert.equal(digest(), before);

  const diagnostic = run(root, "--dry-run", "--allow-untested");
  assert.equal(diagnostic.status, "failed");
  assert.ok(diagnostic.entries.length && diagnostic.failures.length);
  assert.equal(digest(), before);
  console.log(JSON.stringify({ version, guarded: guarded.status, entries: diagnostic.entries.length,
    failed: diagnostic.failures.length, unchanged: true }));
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
