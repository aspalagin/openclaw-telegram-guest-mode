import { defineEdits } from "./guest-query-ownership-edits.mjs";
export const label = "guest-query-ownership-collector";
const start = "function requiresIndividualCollectDrain(item) {";
export const { target, patch, check } = defineEdits(label, [start], [[
  start, start + '\n\tif (item.run.sessionKey?.includes(":guest:")) return true; // hotfix: guest-query-ownership-collector',
]]);
