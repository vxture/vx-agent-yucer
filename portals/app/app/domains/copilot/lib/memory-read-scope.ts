/** One verification invocation owns four nonblocking recursive branch slots.
 * No IO, permission, result or pending-call cache is retained. A branch never
 * waits to acquire another slot: its first child reuses the current slot. */
export class MemoryReadScope {
  private branches = 0;
  private branchPeak = 0;
  private frames = 0;
  private framePeak = 0;

  snapshot() { return { branches: this.branches, branchPeak: this.branchPeak, frames: this.frames, framePeak: this.framePeak, queuedBranches: 0 }; }
  enterFrame() { this.frames++; this.framePeak = Math.max(this.framePeak, this.frames); }
  leaveFrame() { this.frames--; }

  private reserve(): (() => void) | null {
    if (this.branches >= 4) return null;
    this.branches++; this.branchPeak = Math.max(this.branchPeak, this.branches);
    return () => { this.branches--; };
  }

  async roots<T>(items: readonly T[], read: (item: T) => Promise<void>): Promise<void> {
    if (this.branches) throw new Error("memory_read_scope_in_use");
    await this.rootBatch(items, 0, read);
  }

  private async rootBatch<T>(items: readonly T[], offset: number, read: (item: T) => Promise<void>): Promise<void> {
    const batch = items.slice(offset, offset + 4);
    if (!batch.length) return;
    // Reserve all root slots before any root can recurse and borrow them.
    const releases = batch.map(() => this.reserve()!);
    const results = await Promise.allSettled(batch.map(async (item, index) => {
      try { await read(item); } finally { releases[index]!(); }
    }));
    for (const result of results) if (result.status === "rejected") throw result.reason;
    await this.rootBatch(items, offset + 4, read);
  }

  async parents<T>(items: readonly T[], read: (item: T) => Promise<boolean>): Promise<boolean> {
    let offset = 0;
    while (offset < items.length) {
      const releases: Array<() => void> = [];
      // Reserve forks before starting the first child. With saturated roots
      // there is no fork and this follows the original serial parent order.
      while (releases.length < 3 && offset + releases.length + 1 < items.length) {
        const release = this.reserve();
        if (!release) break;
        releases.push(release);
      }
      const batch = items.slice(offset, offset + releases.length + 1);
      const results = await Promise.allSettled(batch.map(async (item, index) => {
        try { return await read(item); } finally { if (index) releases[index - 1]!(); }
      }));
      // Drain the started batch, then preserve the original first-result order.
      for (const result of results) {
        if (result.status === "rejected") throw result.reason;
        if (!result.value) return false;
      }
      offset += batch.length;
    }
    return true;
  }
}

export async function readMemoryParents<T>(items: readonly T[], read: (item: T) => Promise<boolean>, readScope?: MemoryReadScope): Promise<boolean> {
  if (readScope) return readScope.parents(items, read);
  for (const item of items) if (!await read(item)) return false;
  return true;
}
