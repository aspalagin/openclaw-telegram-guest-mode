// The three diagnostics callers now share a single producer.
import { countExactly } from "../lib/patch-helpers.mjs";
import { defineEdits } from "./guest-query-ownership-edits.mjs";
export const label = "guest-suppress-verbose-payloads";
const diagnostics = "async function buildReplyDiagnosticsPayload(params) {";
const allow = '!followupRun.run.sessionKey?.includes(":guest:")';
export const { target, patch, check } = defineEdits(label, [diagnostics, "async function finalizeReplyAgentRun(context) {"], [
  [diagnostics, diagnostics + '\n\tif (params.followupRun.run.sessionKey?.includes(":guest:")) return; // hotfix: guest-suppress-verbose-payloads'],
  ["if (verboseEnabled && activeIsNewSession) prefixNotices.push", "if (verboseEnabled && activeIsNewSession && " + allow + ") prefixNotices.push"],
  ["if (verboseEnabled && autoCompactionCount > 0) {", "if (verboseEnabled && autoCompactionCount > 0 && " + allow + ") {"],
], [countExactly("await buildReplyDiagnosticsPayload(", 3, "diagnostics callers")]);
