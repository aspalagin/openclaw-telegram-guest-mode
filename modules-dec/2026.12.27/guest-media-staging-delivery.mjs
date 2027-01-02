// Same media registry as in 2026.12.15. Only one imported upstream bundle was
// renamed: channel-read-authority (n). bounded-read-file and the fs-safe
// export are unchanged.
import * as december from "../guest-media-staging-delivery.mjs";
import { contains } from "../../lib/patch-helpers.mjs";
import { withRenamedBundles } from "./renamed-bundles.mjs";
export { label, target } from "../guest-media-staging-delivery.mjs";

const renamed = withRenamedBundles(december, december.label);
export const patch = renamed.patch;
export const check = { ...renamed.check, assertions: [
  ...renamed.check.assertions,
  contains('import { n as captureGuestReadScope } from "./channel-read-authority-roKVVzDT.mjs";', "read scope bundle"),
  contains('import { n as readGuestToolFile } from "./bounded-read-file-CRupQ8BN.mjs";', "bounded read bundle"),
] };
