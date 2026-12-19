#!/usr/bin/env node
// Experimental port. No environment defaults for the install path or action.
import fs from "node:fs";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { KIT_VERSION } from "../lib/kit.mjs";

const version = "2026.12.15";
const root = fileURLToPath(new URL("../", import.meta.url));
const hash = data => createHash("sha256").update(data).digest("hex");
const json = file => JSON.parse(fs.readFileSync(file, "utf8"));
const plan = json(path.join(root, "lib", "plan-" + version + ".json"));

function regular(file) {
  const stat = fs.lstatSync(file);
  if (!stat.isFile() || stat.nlink !== 1) throw new Error("Expected an unlinked regular file: " + file);
  return stat.mode & 0o777;
}

async function prepare(dist, name, spec, action) {
  const file = path.join(dist, name);
  const mode = regular(file);
  const before = fs.readFileSync(file);
  const stock = hash(before) === spec.stock;
  if (!spec.modules) {
    if (!stock) throw new Error("Unexpected dependency: " + name);
    return;
  }
  const input = fs.readFileSync(path.join(root, "upstream", version, name + ".txt"));
  if (hash(input) !== spec.source) throw new Error("Invalid upstream source: " + name);
  const steps = [];
  let source = input.toString("utf8");
  for (const id of spec.modules) {
    const rel = id.startsWith("base/") ? "modules/" + id.slice(5) : "modules-dec/" + id;
    const mod = await import("../" + rel + ".mjs");
    try {
      source = mod.patch(source);
      steps.push({ mod, id });
    } catch (e) {
      throw new Error(name + "/" + id + ": " + e.message);
    }
  }
  for (const { mod, id } of steps) {
    for (const assertion of mod.check.assertions) {
      const problem = assertion(source, file);
      if (problem) throw new Error(name + "/" + id + ": " + problem);
    }
  }
  const after = Buffer.from(source);
  if (after.equals(input)) throw new Error("No edits produced: " + name);
  if (!stock && !before.equals(after)) throw new Error("Unknown or conflicting edits: " + name);
  if (stock && action === "check") throw new Error("Not installed: " + name);
  const syntax = spawnSync(process.execPath, ["--input-type=module", "--check"], { input: after });
  if (syntax.error || syntax.status !== 0) throw new Error(name + ": " + (syntax.error || String(syntax.stderr).slice(0, 500)));
  return { name, file, mode, before, after, stock };
}

function replace(item, previous, next) {
  const tmp = item.file + "." + randomUUID() + ".tmp";
  const fd = fs.openSync(tmp, "wx", 0o600);
  try {
    try {
      fs.writeFileSync(fd, next);
      fs.fchmodSync(fd, item.mode);
      fs.fsyncSync(fd);
    } finally { fs.closeSync(fd); }
    regular(item.file);
    if (!fs.readFileSync(item.file).equals(previous)) throw new Error("File changed: " + item.name);
    fs.renameSync(tmp, item.file);
  } finally { fs.rmSync(tmp, { force: true }); }
}

function install(pkg, location, items) {
  const relative = path.relative(pkg, location);
  if (!(relative === ".." || relative.startsWith(".." + path.sep) || path.isAbsolute(relative))) {
    throw new Error("Use an existing backup directory outside the package");
  }
  const backup = fs.mkdtempSync(path.join(location, "guest-" + version + "-"));
  const files = [];
  for (const { name, before, after } of items) {
    fs.writeFileSync(path.join(backup, name), before, { flag: "wx", mode: 0o600 });
    files.push({ name, before: hash(before), after: hash(after) });
  }
  fs.writeFileSync(path.join(backup, "manifest.json"), JSON.stringify({ version, kit: KIT_VERSION, files }, null, 2), { flag: "wx", mode: 0o600 });
  console.log("Backup:", backup);
  const changed = [];
  try {
    for (const item of items) {
      replace(item, item.before, item.after);
      changed.push(item);
    }
  } catch (e) {
    for (const item of changed.reverse()) {
      try { replace(item, item.after, item.before); }
      catch (err) { console.error("Manual restore needed:", item.file, err.message); }
    }
    throw e;
  }
}

async function main() {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    "package-root": { type: "string" }, "backup-dir": { type: "string" }
  } });
  const action = positionals[0];
  if (positionals.length !== 1 || !["plan", "apply", "check"].includes(action) ||
      !values["package-root"] || (action === "apply" && !values["backup-dir"])) {
    throw new Error("Expected plan|apply|check --package-root <copy> (apply also requires --backup-dir <existing directory>)");
  }
  const pkg = fs.realpathSync(values["package-root"]);
  const meta = json(path.join(pkg, "package.json"));
  const dist = path.join(pkg, "dist");
  if (meta.name !== "openclaw" || meta.version !== version || !fs.lstatSync(dist).isDirectory()) {
    throw new Error("Expected a standalone openclaw@" + version + " npm package");
  }
  const items = [];
  for (const [name, spec] of Object.entries(plan)) {
    const item = await prepare(dist, name, spec, action);
    if (item) items.push(item);
  }
  const changes = items.filter(item => item.stock);
  if (changes.length && changes.length !== items.length) throw new Error("Mixed install; restore the complete original package");
  if (action === "apply" && changes.length) install(pkg, fs.realpathSync(values["backup-dir"]), changes);
  console.log("Guest Mode", KIT_VERSION, action, "targets=" + items.length, "changes=" + changes.length);
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
