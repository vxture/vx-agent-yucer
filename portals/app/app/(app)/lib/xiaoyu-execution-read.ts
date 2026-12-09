/** Share background reads until their task version changes. Explicit checks
 * and business updates may replace a read; writes and scope changes cancel it. */
export class XiaoyuExecutionRead {
  private current: { key: string; controller: AbortController; promise: Promise<void> } | null = null;

  get pending() { return this.current !== null; }

  run(key: string, load: (signal: AbortSignal) => Promise<void>, replace = false): Promise<void> {
    if (!replace && this.current?.key === key) return this.current.promise;
    this.abort();
    const controller = new AbortController();
    const promise = Promise.resolve().then(() => {
      if (!controller.signal.aborted) return load(controller.signal);
    }).finally(() => {
      if (this.current?.controller === controller) this.current = null;
    });
    this.current = { key, controller, promise };
    return promise;
  }

  abort() {
    this.current?.controller.abort();
    this.current = null;
  }
}
