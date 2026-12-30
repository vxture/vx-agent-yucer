import { InMemoryTaskRunStore } from "./task-run-store";
import { type TaskRunStore } from "./lib/task-run";
import { createHash, randomUUID } from "node:crypto";
import type { TaskArtifacts } from "./lib/task-artifacts";
import { TASK_INHERITANCE_KEY, serializeTaskInheritance, type TaskInheritance } from "./lib/task-inheritance";
import type {
  TaskObject,
  TaskScope,
  TaskSource,
  TaskState,
} from "./lib/task-contract";

export interface TaskRecord extends TaskScope {
  id: string;
  sessionId: string;
  /** Persisted by both stores; optional for older transported task fixtures. */
  requestId?: string;
  requestHash: string;
  goal: string;
  status: TaskState;
  ruleVersion: string;
  revision: number;
  page: TaskObject | null;
  createdAt: Date;
  updatedAt: Date;
}
export interface TaskReference extends TaskSource {
  referenceId: string;
  role: "target" | "context" | "legacy";
}
export interface TaskDraft {
  id: string;
  key: string;
  contractVersion: "private-notes/1" | "business-form/1";
  revision: number;
  text: string;
  createdAt: Date;
}
export interface TaskCheckpoint {
  id: string;
  ruleVersion: string;
  taskRevision: number;
  lastSeq: number;
  createdAt: Date;
}
export interface TaskMessage {
  id: string;
  seq: number;
  role: "user" | "assistant";
  content: string;
  createdAt: Date;
}
export interface TaskTurn {
  artifacts?: TaskArtifacts;
  id: string;
  requestId: string;
  questionHash: string;
  ruleVersion: string;
  status: "running" | "succeeded" | "failed" | "interrupted";
  userMessageId: string;
  assistantMessageId: string | null;
  errorCode: string | null;
}
export interface LegacyReference {
  sessionId: string;
  historyPolicy: "excluded";
}
export interface TaskBundle {
  task: TaskRecord;
  references: TaskReference[];
  drafts: TaskDraft[];
  checkpoint: TaskCheckpoint | null;
  messages: TaskMessage[];
  turns: TaskTurn[];
  legacy: LegacyReference[];
}
export interface TaskMutation {
  ruleVersion: string;
  status?: TaskState;
  page?: TaskObject | null;
  references?: Omit<TaskReference, "referenceId">[];
  draft?: { key: string; text: string; contractVersion?: "private-notes/1" | "business-form/1" };
  legacySessionId?: string;
}
export interface TaskSeedDraft {
  key: string;
  text: string;
  contractVersion?: TaskDraft["contractVersion"];
}
export interface TaskSeed {
  drafts: TaskSeedDraft[];
  inheritance?: TaskInheritance;
}
export const TASK_SYSTEM_DRAFT_KEYS = ["task-inheritance", "task-continuity", "execution-receipt"] as const;
export interface TaskStore {
  runs: TaskRunStore;
  /** Fresh scoped task row only, without related content or projections. */
  record(scope: TaskScope, taskId: string): Promise<TaskRecord | null>;
  findByRequest(scope: TaskScope, requestId: string): Promise<TaskRecord | null>;
  /** Latest server metadata only; never loads conversation or ordinary notes. */
  systemDrafts(scope: TaskScope, taskId: string): Promise<TaskDraft[]>;
  createSeeded(
    scope: TaskScope, goal: string, ruleVersion: string, references: Omit<TaskReference, "referenceId">[],
    requestId: string, seed: TaskSeed,
  ): Promise<TaskRecord>;
  create(
    scope: TaskScope,
    goal: string,
    ruleVersion: string,
    references: Omit<TaskReference, "referenceId">[],
    requestId: string,
  ): Promise<TaskRecord>;
  list(scope: TaskScope): Promise<TaskRecord[]>;
  search(scope: TaskScope, query: string): Promise<TaskRecord[]>;
  load(
    scope: TaskScope,
    taskId: string,
    content?: boolean,
  ): Promise<TaskBundle | null>;
  // All mutations use optimistic revisions. The caller holds the task's
  // session lease across model work. Revisions prevent stale tab overwrites.
  mutate(
    scope: TaskScope,
    taskId: string,
    revision: number,
    patch: TaskMutation,
  ): Promise<boolean>;
  beginTurn(
    scope: TaskScope,
    taskId: string,
    revision: number,
    requestId: string,
    question: string,
    questionHash: string,
    ruleVersion: string,
  ): Promise<TaskTurn | null>;
  finishTurn(
    scope: TaskScope,
    taskId: string,
    turnId: string,
    result:
      | { answer: string; tokens: number; deferRunCompletion?: boolean; artifacts?: TaskArtifacts; references?: Omit<TaskReference,"referenceId">[]; forms?: {key:string;text:string}[] }
      | { errorCode: string; interrupted?: boolean; artifacts?: TaskArtifacts },
  ): Promise<boolean>;
}

// Identity only: live source versions are checked separately on every replay.
export function taskCreationFingerprint(
  goal: string,
  refs: readonly TaskSource[],
): string {
  const targets = [...new Set(refs.map((r) => `${r.kind}:${r.id}`))].sort(
    (left, right) => left.localeCompare(right, "en"),
  );
  return createHash("sha256")
    .update(JSON.stringify({ goal, targets }))
    .digest("hex");
}

/** Normalize before touching storage; seeded requests bind their complete
 * selected snapshot, never only a goal/target pair from the legacy path. */
export function taskSeedDrafts(seed: TaskSeed): Required<TaskSeedDraft>[] {
  if (!seed || !Array.isArray(seed.drafts) || seed.drafts.length > 20 || Object.keys(seed).some(key => !["drafts", "inheritance"].includes(key))) throw Error("invalid_task_inheritance");
  if (seed.inheritance?.mode === "fresh_sources" && seed.drafts.length) throw Error("invalid_task_inheritance");
  const drafts: Required<TaskSeedDraft>[] = [];
  for (const draft of seed.drafts) {
    if (!draft || Object.keys(draft).some(key => !["key", "text", "contractVersion"].includes(key)) ||
      typeof draft.key !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(draft.key) || draft.key === TASK_INHERITANCE_KEY ||
      typeof draft.text !== "string" || draft.text.length > 10000 || drafts.some(old => old.key === draft.key) ||
      draft.contractVersion !== undefined && !["private-notes/1", "business-form/1"].includes(draft.contractVersion) ||
      seed.inheritance && draft.contractVersion === "business-form/1") throw Error("invalid_task_inheritance");
    drafts.push({ key: draft.key, text: draft.text, contractVersion: draft.contractVersion ?? "private-notes/1" });
  }
  if (seed.inheritance !== undefined) drafts.push({ key: TASK_INHERITANCE_KEY, text: serializeTaskInheritance(seed.inheritance), contractVersion: "private-notes/1" });
  if (drafts.length > 20) throw Error("task_draft_limit");
  return drafts.sort((a, b) => a.key.localeCompare(b.key, "en"));
}
export function taskSeededCreationFingerprint(goal: string, refs: readonly Omit<TaskReference, "referenceId">[], seed: TaskSeed): string {
  const references = refs.map(({ kind, id, version, role }) => ({ kind, id: id.toLowerCase(), version, role }))
    .sort((a, b) => `${a.kind}:${a.id}:${a.role}`.localeCompare(`${b.kind}:${b.id}:${b.role}`, "en"));
  return createHash("sha256").update(JSON.stringify({ version: "task-seed/1", goal, references, drafts: taskSeedDrafts(seed) })).digest("hex");
}
const copy = <T>(value: T): T => structuredClone(value);
export class InMemoryTaskStore implements TaskStore {
  readonly runs = new InMemoryTaskRunStore();
  private bundles = new Map<string, TaskBundle>();
  private requests = new Map<string, string>();
  private owned(scope: TaskScope, id: string): TaskBundle | null {
    const b = this.bundles.get(id);
    return b &&
      b.task.workspaceId === scope.workspaceId &&
      b.task.actorSub === scope.actorSub
      ? b
      : null;
  }
  async findByRequest(scope: TaskScope, requestId: string): Promise<TaskRecord | null> {
    const id = this.requests.get(`${scope.workspaceId}:${scope.actorSub}:${requestId}`);
    return id ? copy(this.owned(scope, id)?.task ?? null) : null;
  }
  async create(
    scope: TaskScope,
    goal: string,
    ruleVersion: string,
    references: Omit<TaskReference, "referenceId">[],
    requestId: string,
  ): Promise<TaskRecord> {
    return this.createInitial(scope, goal, ruleVersion, references, requestId, taskCreationFingerprint(goal, references), []);
  }
  async createSeeded(scope: TaskScope, goal: string, ruleVersion: string, references: Omit<TaskReference, "referenceId">[], requestId: string, seed: TaskSeed): Promise<TaskRecord> {
    const refs = copy(references), selected = copy(seed);
    return this.createInitial(scope, goal, ruleVersion, refs, requestId, taskSeededCreationFingerprint(goal, refs, selected), taskSeedDrafts(selected), true);
  }
  private createInitial(scope: TaskScope, goal: string, ruleVersion: string, references: Omit<TaskReference, "referenceId">[], requestId: string,
    requestHash: string, drafts: Required<TaskSeedDraft>[], seeded = false): TaskRecord {
    const key = `${scope.workspaceId}:${scope.actorSub}:${requestId}`;
    const old = this.requests.get(key);
    if (old) {
      const task = this.bundles.get(old)!.task;
      if (seeded && task.requestHash !== requestHash) throw Error("request_conflict");
      return copy(task);
    }
    const task: TaskRecord = {
      ...scope,
      id: randomUUID(),
      sessionId: randomUUID(),
      requestId,
      goal,
      requestHash,
      status: "active",
      ruleVersion,
      revision: 1,
      page: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.bundles.set(task.id, {
      task,
      references: references.map((r) => ({
        ...copy(r),
        referenceId: randomUUID(),
      })),
      drafts: drafts.map(draft => ({ ...copy(draft), id: randomUUID(), revision: 1, createdAt: task.createdAt })),
      checkpoint: {
        id: randomUUID(),
        ruleVersion,
        taskRevision: 1,
        lastSeq: 0,
        createdAt: task.createdAt,
      },
      messages: [],
      turns: [],
      legacy: [],
    });
    this.requests.set(key, task.id);
    return copy(task);
  }
  async list(scope: TaskScope): Promise<TaskRecord[]> {
    return copy(
      [...this.bundles.values()]
        .filter((b) => this.owned(scope, b.task.id))
        .map((b) => b.task)
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
        .slice(0, 50),
    );
  }
  async load(
    scope: TaskScope,
    id: string,
    content = false,
  ): Promise<TaskBundle | null> {
    const b = copy(this.owned(scope, id));
    return b && !content ? { ...b, drafts: [], messages: [] } : b;
  }
  async record(scope: TaskScope, id: string): Promise<TaskRecord | null> {
    return copy(this.owned(scope, id)?.task ?? null);
  }
  async systemDrafts(scope: TaskScope, id: string): Promise<TaskDraft[]> {
    const b = this.owned(scope, id);
    return copy(b?.drafts.filter(draft => (TASK_SYSTEM_DRAFT_KEYS as readonly string[]).includes(draft.key)) ?? []);
  }
  async search(scope: TaskScope, query: string): Promise<TaskRecord[]> {
    const q=query.toLocaleLowerCase();
    return copy([...this.bundles.values()].filter(b=>this.owned(scope,b.task.id)&&b.messages.some(m=>m.content.toLocaleLowerCase().includes(q))).sort((a,b)=>b.task.updatedAt.getTime()-a.task.updatedAt.getTime()).slice(0,50).map(b=>b.task));
  }
  async mutate(
    scope: TaskScope,
    id: string,
    revision: number,
    patch: TaskMutation,
  ): Promise<boolean> {
    const b = this.owned(scope, id);
    if (
      !b ||
      b.task.revision !== revision ||
      b.turns.some((t) => t.status === "running")
    )
      return false;
    b.task.ruleVersion = patch.ruleVersion;
    if (patch.status) b.task.status = patch.status;
    if (patch.page !== undefined) b.task.page = copy(patch.page);
    for (const r of patch.references ?? [])
      if (
        !b.references.some(
          (old) =>
            old.kind === r.kind && old.id === r.id && old.role === r.role,
        )
      )
        b.references.push({ ...copy(r), referenceId: randomUUID() });
    if (
      patch.legacySessionId &&
      !b.legacy.some((l) => l.sessionId === patch.legacySessionId)
    )
      b.legacy.push({
        sessionId: patch.legacySessionId,
        historyPolicy: "excluded",
      });
    b.task.revision++;
    b.task.updatedAt = new Date();
    if (patch.draft)
      b.drafts = [
        ...b.drafts.filter((d) => d.key !== patch.draft!.key),
        {
          id: randomUUID(),
          key: patch.draft.key,
          contractVersion: patch.draft.contractVersion ?? "private-notes/1",
          revision: b.task.revision,
          text: patch.draft.text,
          createdAt: new Date(),
        },
      ];
    b.checkpoint = {
      id: randomUUID(),
      ruleVersion: patch.ruleVersion,
      taskRevision: b.task.revision,
      lastSeq: b.messages.length,
      createdAt: new Date(),
    };
    return true;
  }
  async beginTurn(
    scope: TaskScope,
    id: string,
    revision: number,
    requestId: string,
    question: string,
    questionHash: string,
    ruleVersion: string,
  ): Promise<TaskTurn | null> {
    const b = this.owned(scope, id);
    if (
      !b ||
      b.task.revision !== revision ||
      b.task.status !== "active" ||
      b.turns.some((t) => t.status === "running" || t.requestId === requestId)
    )
      return null;
    const msg: TaskMessage = {
      id: randomUUID(),
      seq: b.messages.length + 1,
      role: "user",
      content: question,
      createdAt: new Date(),
    };
    const turn: TaskTurn = {
      id: randomUUID(),
      requestId,
      questionHash,
      ruleVersion,
      status: "running",
      userMessageId: msg.id,
      assistantMessageId: null,
      errorCode: null,
    };
    b.messages.push(msg);
    b.turns.push(turn);
    this.runs.bind(scope, id, requestId, turn.id);
    b.task.ruleVersion = ruleVersion;
    b.task.revision++;
    b.task.updatedAt = new Date();
    return copy(turn);
  }
  async finishTurn(
    scope: TaskScope,
    id: string,
    turnId: string,
    result:
      | { answer: string; tokens: number; deferRunCompletion?: boolean; artifacts?: TaskArtifacts; references?: Omit<TaskReference,"referenceId">[]; forms?: {key:string;text:string}[] }
      | { errorCode: string; interrupted?: boolean; artifacts?: TaskArtifacts },
  ): Promise<boolean> {
    const b = this.owned(scope, id),
      turn = b?.turns.find((t) => t.id === turnId && t.status === "running");
    if (!b || !turn) return false;
    if ("answer" in result) {
      for(const ref of result.references??[]) {
        const old=b.references.find(r=>r.kind===ref.kind&&r.id===ref.id&&r.role===ref.role);
        if(old&&old.version!==ref.version)throw Error("source_changed");
      }
      this.runs.complete(scope, id, turn.requestId, "succeeded", result.deferRunCompletion);
      for(const ref of result.references??[]) {
        if(!b.references.some(r=>r.kind===ref.kind&&r.id===ref.id&&r.role===ref.role))b.references.push({...copy(ref),referenceId:randomUUID()});
      }
      for(const form of result.forms??[])b.drafts=[...b.drafts.filter(d=>d.key!==form.key),{id:randomUUID(),key:form.key,text:form.text,contractVersion:"business-form/1",revision:b.task.revision+1,createdAt:new Date()}];
    }
    if ("answer" in result) {
      const msg: TaskMessage = {
        id: randomUUID(),
        seq: b.messages.length + 1,
        role: "assistant",
        content: result.answer,
        createdAt: new Date(),
      };
      b.messages.push(msg);
      turn.artifacts = result.artifacts ? copy(result.artifacts) : undefined;
      turn.assistantMessageId = msg.id;
      turn.status = "succeeded";
    } else {
      const runStatus = this.runs.complete(scope, id, turn.requestId, result.interrupted ? "interrupted" : "failed");
      turn.status = result.interrupted || runStatus === "interrupted" ? "interrupted" : "failed";
      turn.errorCode = runStatus === "interrupted" ? "request_interrupted" : result.errorCode;
      turn.artifacts = result.artifacts ? copy(result.artifacts) : undefined;
    }
    b.task.revision++;
    b.task.updatedAt = new Date();
    b.checkpoint = {
      id: randomUUID(),
      ruleVersion: turn.ruleVersion,
      taskRevision: b.task.revision,
      lastSeq: b.messages.length,
      createdAt: new Date(),
    };
    return true;
  }
}
