// Second part of guest-announce-fallback-skip for OpenClaw 2026.12.21:
// deliverSubagentAnnouncementBound stayed in the announce-delivery bundle with
// an unchanged body. Do not enqueue generated media for a guest requester under
// a new delivery identity; the direct delivery it then calls is guarded by part 1.
import { contains } from "../../lib/patch-helpers.mjs";
import { defineEdits } from "../guest-query-ownership-edits.mjs";
import { predicate } from "./guest-announce-fallback-skip.mjs";

export const label = "guest-announce-fallback-skip.2";
const dispatch = "async function deliverSubagentAnnouncementBound(params) {";
const queue = "const durableGeneratedMediaHandoff = expectedMedia.expectedMediaUrls.length > 0 &&";

export const { target, patch, check } = defineEdits(label, [dispatch, queue], [
  [dispatch, "// hotfix: guest-announce-fallback-skip.2\n" + predicate + dispatch],
  [queue, queue.replace(" = ", " = !isGuestAnnounceRecipient(params) && ")],
], [
  contains("const delivery = await sendSubagentAnnounceDirectly({", "direct delivery call"),
]);
