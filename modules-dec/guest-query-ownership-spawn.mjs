// Registration moved out of the sessions_spawn tool into its own bundle.
import { patch, check } from "../modules/guest-query-ownership-spawn.mjs";
export { label } from "../modules/guest-query-ownership-spawn.mjs";
export { patch, check };
export const target = {
  label: "subagent spawn registration",
  needles: ["buildRegistration: (_state, runId) => {", "requesterSessionKey: ownership.completionRequesterSessionKey,", "requesterTurnRunId: ctx.requesterTurnRunId,"],
};
