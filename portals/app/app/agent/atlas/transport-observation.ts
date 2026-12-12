/** Local callback values only; never credentials, request bodies or raw errors. */
export interface AtlasTransportEvent {
  phase: "transport_started" | "transport_finished";
  logicalCallId?: string;
  callTaskId?: string;
  purpose?: "foreground" | "visit_advice";
  transportAttemptId?: string;
  outcome?: "succeeded" | "failed" | "aborted";
}
