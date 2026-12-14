/**
 * A terminal, exact transport record must prove no supplier dispatch.
 * @package @yucer/app
 * @layer Domain
 * @category reliability
 * @author AI-Generated
 * @date 2026-12-13
 */
export function refusedBeforeDispatch(
  value: unknown,
  expected: { taskId: string; requestId: string; transportAttemptId: string },
): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  if (record.taskId !== expected.taskId || record.requestId !== expected.requestId ||
    record.transportAttemptId !== expected.transportAttemptId || record.state !== "failed" ||
    record.sequence !== 1 || typeof record.finishedAt !== "string" || !Number.isFinite(Date.parse(record.finishedAt)) ||
    !Array.isArray(record.events) || record.events.length !== 1) return false;
  const first: unknown = record.events[0];
  if (!first || typeof first !== "object" || Array.isArray(first)) return false;
  const event = first as Record<string, unknown>;
  // Sequence one also excludes a bounded event list whose older dispatch
  // events were truncated. Running/unknown records never grant another POST.
  return event.phase === "received" && event.sequence === 1;
}
