// The sessions_send completion turn is private, not a new guest reply.
import { check as base } from "../modules/guest-query-ownership-child-followup.mjs";
import { contains } from "../lib/patch-helpers.mjs";
export { label, target, patch } from "../modules/guest-query-ownership-child-followup.mjs";
export const check = { ...base, assertions: [
  ...base.assertions,
  contains('const idempotencyKey = `announce:sessions-send:${request.runId}:completion`;'),
  contains('sourceReplyDeliveryMode: "message_tool_only",'),
  contains("privateCompletion: true,"),
] };
