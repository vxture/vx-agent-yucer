import type { StreamEvent } from "../../../domains/copilot/streaming-turn";

/** The response owns reader cancellation as well as the incoming request's
 * signal. Abort before returning a pending generator: return() alone queues
 * behind next() and cannot interrupt a model transport awaiting its body. */
export function copilotEventResponse(requestSignal: AbortSignal,
  produce: (signal: AbortSignal) => AsyncGenerator<StreamEvent, void, void>,
  current: () => Promise<boolean>): Response {
  const cancelled = new AbortController(), signal = AbortSignal.any([requestSignal, cancelled.signal]);
  const events = produce(signal), encoder = new TextEncoder();
  let readerCancelled = false;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let checkedAt = 0;
      const enqueue = (value: unknown) => {
        if (!readerCancelled && !signal.aborted) controller.enqueue(encoder.encode(`data:${JSON.stringify(value)}\n\n`));
      };
      try {
        for await (const event of events) {
          if (readerCancelled || signal.aborted) break;
          if (Date.now() - checkedAt >= 5000 || event.type === "done") {
            let valid: boolean;
            try { valid = await current(); }
            catch {
              enqueue({ type: "error", code: "stream_failed", message: "the model stream failed", retryable: false });
              // Abort before leaving the loop: for-await closes the iterator
              // before an outer catch can suppress partial-result persistence.
              cancelled.abort();
              break;
            }
            if (readerCancelled || signal.aborted) break;
            if (!valid) {
              enqueue({ type: "error", code: "access_changed", message: "product access changed", retryable: false });
              cancelled.abort();
              break;
            }
            checkedAt = Date.now();
          }
          enqueue(event);
        }
      } catch {
        enqueue({ type: "error", code: "stream_failed", message: "the model stream failed", retryable: false });
      } finally {
        // Normal response completion does not abort a completed persistence or
        // detached follow-up. A cancelled reader must never be enqueued again.
        if (!readerCancelled) {
          if (!signal.aborted) controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
        }
      }
    },
    cancel() {
      readerCancelled = true;
      cancelled.abort();
      void events.return(undefined).catch(() => {});
    },
  });
  return new Response(stream, { headers: { "content-type": "text/event-stream; charset=utf-8",
    "cache-control": "no-cache, no-transform", connection: "keep-alive" } });
}
