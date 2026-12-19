// Fixed-source edits: accept only a unique anchor or one complete installed edit.
import { countExactly, replaceOnce } from "../lib/patch-helpers.mjs";

export function defineEdits(label, needles, edits, guards = []) {
  const patch = source => {
    for (const [before, after] of edits) {
      if (!source.includes(after)) source = replaceOnce(source, before, after, label);
    }
    return source;
  };
  return {
    target: { label, needles },
    patch,
    check: { gate: "required", assertions: [
      ...edits.map(([, after]) => countExactly(after, 1, label)),
      ...guards,
    ] },
  };
}
