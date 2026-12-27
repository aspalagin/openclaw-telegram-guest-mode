// Same capture as in 2026.12.15. Only the two imported upstream bundles were
// renamed: read-capability (t) and runtime-snapshot (h).
import * as december from "../guest-media-staging-bot-origin.mjs";
import { contains } from "../../lib/patch-helpers.mjs";
import { withRenamedBundles } from "./renamed-bundles.mjs";
export { label, target } from "../guest-media-staging-bot-origin.mjs";

const renamed = withRenamedBundles(december, december.label);
export const patch = renamed.patch;
export const check = { ...renamed.check, assertions: [
  ...renamed.check.assertions,
  contains('import { t as resolveGuestFileAccess } from "./read-capability-B6zAb9V0.mjs";', "guest file access bundle"),
  contains('import { h as readGuestRuntimeConfig } from "./runtime-snapshot-E7moLna2.mjs";', "runtime config bundle"),
] };
