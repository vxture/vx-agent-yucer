import { UUID } from "../../domains/copilot/lib/task-contract";
import type { XiaoyuClient } from "./xiaoyu-client";

export interface ConversationRoute {
  readonly scope: string;
  readonly taskId?: string | null;
  readonly explicit?: boolean;
}
export interface XiaoyuConversationSession {
  readonly key: string;
  readonly client: XiaoyuClient;
}
export interface XiaoyuConversationSessionDeps {
  readonly create: (remember: (id: string | null) => void, open: (href: string) => void, selected: (id: string) => void, scope: string) => XiaoyuClient;
  readonly readPointer: (scope: string) => string | null;
  readonly writePointer: (scope: string, id: string | null) => void;
  readonly open: (href: string) => void;
  readonly selected?: (id: string) => void;
}
interface SessionEntry {
  readonly session: XiaoyuConversationSession;
  readonly scope: string | null;
  readonly explicitId: string | null;
  pointerId: string | null;
  lastTaskId: string | null;
  started: boolean;
  starting: Promise<void> | null;
  refreshing: Promise<void> | null;
}

/** Owner/workspace-local view sessions. Switching a board never changes a
 * task's business status, retries a turn, or stores private text in storage. */
export class XiaoyuConversationSessions {
  private readonly entries = new Map<string, SessionEntry>();
  private foreground: SessionEntry | null = null;
  private epoch = 0;
  private bridgeSequence = 0;
  private carried: { session: XiaoyuConversationSession; taskId: string } | null = null;
  private resetting = false;
  private foregroundScope: string | null = null;
  constructor(private readonly deps: XiaoyuConversationSessionDeps) {}

  /** An explicit display choice, never a module pointer or task mutation. */
  carry(session: XiaoyuConversationSession): boolean {
    const entry = this.entries.get(session.key), state = session.client.getSnapshot();
    const taskId = state.bundle?.task.id ?? state.direct?.taskId;
    if (!entry || entry.session !== session || !taskId || state.busy || state.loading || state.revalidating) return false;
    this.carried = { session, taskId };
    return true;
  }
  clearCarry(): void { this.carried = null; }
  carriedTaskId(): string | null { return this.carried?.taskId ?? null; }

  get(route: ConversationRoute): XiaoyuConversationSession {
    if (route.explicit && route.taskId) {
      if (!UUID.test(route.taskId)) throw Error("invalid_conversation_task");
      const taskId = route.taskId.toLowerCase();
      if (this.carried?.taskId !== taskId) this.carried = null;
      const current = this.foreground;
      if (current && this.ownsTask(current, taskId)) return current.session;
      for (const entry of this.entries.values()) {
        if (this.ownsTask(entry, taskId)) return entry.session;
      }
      const base = `task:${taskId}`;
      // A bridge client may later select another task from history. Reopening
      // the original explicit URL must not show that subsequently selected task.
      const key = this.entries.has(base) ? `${base}:${++this.bridgeSequence}` : base;
      return this.entry(key, null, taskId).session;
    }
    // Independent visit scenes retain their own context. Explicit editor links
    // above always win over a general carried task.
    if (this.carried && !route.scope.startsWith("visit:")) {
      const entry = this.entries.get(this.carried.session.key);
      if (entry && this.ownsTask(entry, this.carried.taskId)) return entry.session;
      this.carried = null;
    }
    return this.entry(route.scope, route.scope, null).session;
  }

  private ownsTask(entry: SessionEntry, taskId: string): boolean {
    const state = entry.session.client.getSnapshot();
    const current = state.bundle?.task.id ?? state.direct?.taskId ?? state.recoveryTaskId ?? entry.pointerId;
    if (current) return current.toLowerCase() === taskId;
    // A denied explicit task stays on one empty/error session. Clearing its
    // storage pointer must not create a new client on every provider render.
    return entry.scope === null && entry.explicitId === taskId && entry.lastTaskId === taskId;
  }

  private entry(key: string, scope: string | null, explicitId: string | null): SessionEntry {
    const existing = this.entries.get(key);
    if (existing) return existing;
    let entry: SessionEntry;
    const client = this.deps.create(id => {
      entry.pointerId = id;
      if (id) entry.lastTaskId = id.toLowerCase();
      // A task-link bridge does not overwrite a destination board's default.
      if (entry.scope !== null) this.deps.writePointer(entry.scope, id);
    }, href => {
      // A model turn may finish after its board has been hidden. Its result
      // remains in that task's history; it cannot navigate another board.
      if (this.foreground === entry) this.deps.open(href);
    }, id => {
      if (this.foreground === entry && !this.resetting) this.deps.selected?.(id);
    }, key);
    entry = { session: { key, client }, scope, explicitId, pointerId: explicitId, lastTaskId: explicitId, started: false, starting: null, refreshing: null };
    this.entries.set(key, entry);
    return entry;
  }

  activate(session: XiaoyuConversationSession, displayScope?: string): Promise<void> {
    const entry = this.entries.get(session.key);
    if (!entry || entry.session !== session) return Promise.resolve();
    const nextScope = displayScope ?? session.key;
    const changed = this.foreground !== entry || this.foregroundScope !== nextScope;
    this.foreground = entry;
    this.foregroundScope = nextScope;
    if (entry.starting) return entry.starting;
    if (!entry.started) {
      const stored = entry.explicitId ?? (entry.scope === null ? null : this.deps.readPointer(entry.scope));
      entry.pointerId = stored && UUID.test(stored) ? stored : null;
      entry.started = true;
      const epoch = this.epoch;
      const start = Promise.resolve().then(() => {
        if (epoch !== this.epoch || !entry.started) return;
        return entry.session.client.start(entry.pointerId);
      }).finally(() => { if (entry.starting === start) entry.starting = null; });
      entry.starting = start;
      return start;
    }
    if (!changed) return entry.refreshing ?? Promise.resolve();
    if (entry.refreshing) return entry.refreshing;
    // Re-read server authorization before restoring a parked conversation.
    // XiaoyuClient preserves unsent input and dirty notes during this read.
    const state = entry.session.client.getSnapshot();
    const retryExplicit = entry.scope === null && state.error && !state.bundle && entry.lastTaskId === entry.explicitId ? entry.explicitId : null;
    const refresh = entry.session.client.revalidate(retryExplicit).finally(() => { if (entry.refreshing === refresh) entry.refreshing = null; });
    entry.refreshing = refresh;
    return refresh;
  }

  deactivate(session?: XiaoyuConversationSession): void {
    if (!session || this.foreground?.session === session) { this.foreground = null; this.foregroundScope = null; }
  }

  isForeground(session: XiaoyuConversationSession): boolean {
    return this.foreground?.session === session;
  }

  isForegroundClient(client: XiaoyuClient): boolean {
    return this.foreground?.session.client === client;
  }

  /** Leave an explicit bridge intact in history. The new conversation belongs
   * to this board, whose pointer is cleared only after private input is saved. */
  async newTask(session: XiaoyuConversationSession, displayScope: string, currentLocation: () => boolean = () => true): Promise<XiaoyuConversationSession | null> {
    const state = session.client.getSnapshot(), epoch = this.epoch;
    const current = () => epoch === this.epoch && this.foregroundScope === displayScope && currentLocation();
    if (this.resetting || !current() || !this.isForeground(session) || state.busy || state.loading || state.revalidating || state.notesDirty || state.forkPending) return null;
    this.resetting = true;
    try {
      if (!await session.client.persistInput() || !current() || !this.isForeground(session)) return null;
      const destination = this.entry(displayScope, displayScope, null).session;
      const parked = destination.client.getSnapshot();
      if (parked.busy || parked.notesDirty || parked.forkPending) return null;
      await this.activate(destination, displayScope);
      if (!current() || !this.isForeground(destination)) return null;
      await destination.client.newTask(() => current() && this.isForeground(destination));
      const next = destination.client.getSnapshot();
      if (!current() || !this.isForeground(destination) || next.bundle || next.busy || next.loading || next.notesDirty || next.forkPending || next.error) return null;
      this.clearCarry();
      return destination;
    } finally { this.resetting = false; }
  }

  hasUnsaved(): boolean {
    for (const entry of this.entries.values()) {
      const state = entry.session.client.getSnapshot();
      if (state.inputDirty || state.inputSaving || state.notesDirty) return true;
    }
    return false;
  }

  /** Only the owner/workspace identity boundary invokes this. Entries remain
   * reusable for React effect replay, but all private client state is cleared. */
  suspendAll(): void {
    this.epoch++;
    this.carried = null;
    this.foreground = null;
    this.foregroundScope = null;
    for (const entry of this.entries.values()) {
      entry.started = false;
      entry.starting = null;
      entry.refreshing = null;
      entry.session.client.suspend();
    }
  }

  dispose(): void {
    this.suspendAll();
    this.entries.clear();
  }
}
