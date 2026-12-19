import { defineEdits } from "./guest-query-ownership-edits.mjs";
export const label = "guest-query-ownership-delivery-key";
const start = "function resolveFollowupDeliveryStorageKey(run) {";
const key = "\tconst provenance = execution.inputProvenance;\n\treturn JSON.stringify([";
export const { target, patch, check } = defineEdits(label, [start], [[
  key, key + '\n\t\t...(execution.sessionKey?.includes(":guest:") ? [execution.sessionKey, execution.guestQueryId ?? null] : []), // hotfix: guest-query-ownership-delivery-key',
]]);
