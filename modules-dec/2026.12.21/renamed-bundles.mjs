// Two December modules import helpers from upstream bundles by file name.
// OpenClaw 2026.12.21 renamed three of those bundles; the aliases the modules
// import (t, h, n) are the same exports. The fourth bundle,
// bounded-read-file-CRupQ8BN.mjs, is byte-identical in both releases.
//
// Run the 2026.12.15 module on a view of the bundle that uses the old file
// names, then restore the 2026.12.21 names. An input that already contains an
// old name is refused, so the round trip changes only what the module inserts.
import { notContains } from "../../lib/patch-helpers.mjs";

export const renamedBundles = [
  ["./read-capability-CNgol7aD.mjs", "./read-capability-B6zAb9V0.mjs"],
  ["./runtime-snapshot-DiEq4MFk.mjs", "./runtime-snapshot-E7moLna2.mjs"],
  ["./channel-read-authority-Dsl-AzIe.mjs", "./channel-read-authority-6rjhow_v.mjs"],
];

const swap = (text, from, to) => text.split(from).join(to);
const asDecember15 = (text) => renamedBundles.reduce((next, [old, current]) => swap(next, current, old), text);
const asDecember21 = (text) => renamedBundles.reduce((next, [old, current]) => swap(next, old, current), text);

export function withRenamedBundles(mod, label) {
  const patch = (source) => {
    for (const [old] of renamedBundles) {
      if (source.includes(old)) throw new Error(`${label}: unexpected 2026.12.15 bundle name ${old}`);
    }
    return asDecember21(mod.patch(asDecember15(source)));
  };
  const check = { ...mod.check, assertions: [
    ...mod.check.assertions.map((assertion) => (source, file) => assertion(asDecember15(source), file)),
    ...renamedBundles.map(([old]) => notContains(old, "2026.12.15 bundle name")),
  ] };
  return { patch, check };
}
