// The direct sender now runs inside an optional turn. Keep the guest check before the queue.
import { contains } from "../../lib/patch-helpers.mjs";
import { defineEdits } from "../guest-query-ownership-edits.mjs";
import { predicate } from "../2026.12.21/guest-announce-fallback-skip.mjs";

export const label = "guest-announce-fallback-skip.2";
const dispatch = "async function deliverSubagentAnnouncementBound(params) {";
const queue = "const durableGeneratedMediaHandoff = expectedMedia.expectedMediaUrls.length > 0 &&";

export const { target, patch, check } = defineEdits(label, [dispatch, queue], [
  [dispatch, "// hotfix: guest-announce-fallback-skip.2\n" + predicate + dispatch],
  [queue, queue.replace(" = ", " = !isGuestAnnounceRecipient(params) && ")],
], [
  contains("const announce = () => sendSubagentAnnounceDirectly({", "direct delivery callback"),
  contains("const delivery = await (params.runTurn ? params.runTurn(announce, filesSent) : announce());", "direct delivery call"),
]);
