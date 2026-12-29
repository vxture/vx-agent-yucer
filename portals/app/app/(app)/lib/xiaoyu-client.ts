import { basicLookupFromInput } from "../../domains/copilot/lib/basic-lookup";
import { creationFields, directBusinessIntent, DIRECT_CREATION_KEY, DIRECT_CREATION_CONTRACT, type DirectCreation } from "../../domains/copilot/lib/direct-creation";
import { isInstalmentCreation } from "../../domains/delivery/lib/instalment-creation";
import { isMilestoneCreation } from "../../domains/delivery/lib/milestone-creation";
import { isProjectCreation } from "../../domains/delivery/lib/project-creation";
import { isContractCreation } from "../../domains/delivery/lib/contract-creation";
import { isSolutionCreation } from "../../domains/catalog/lib/solution-creation";
import { isSegmentCreation } from "../../domains/strategy/lib/segment-creation";
import { isExecutionCreation } from "../../domains/campaign/lib/execution-creation";
import { isCampaignCreation } from "../../domains/campaign/lib/creation";
import { isVisitCreation } from "../../domains/account/lib/visit-draft";
import { isOpportunityCreation } from "../../domains/pipeline/lib/opportunity-draft";
import { isProductCreation } from "../../domains/catalog/lib/product-draft";
import type { TaskRun } from "../../domains/copilot/lib/task-run";
import type { TaskBundle, TaskRecord, TaskDraft } from "../../domains/copilot/task-store";
import { UUID, type TaskObject } from "../../domains/copilot/lib/task-contract";
import { COMPOSER_DRAFT_KEY, validPageFilter, type TaskFocus, type TaskPageContext } from "../../domains/copilot/lib/page-context";
import { isCustomerCreation, isCustomerBasicsRequest } from "../../domains/account/lib/customer-draft";
import { isContactCreation } from "../../domains/account/lib/contact-draft";
import { isLeadCreation } from "../../domains/signal/lib/lead-draft";
import { businessPageHref } from "../../domains/copilot/lib/business-route";

export type TaskView = TaskBundle & {
  currentRuleVersion: string;
  ruleChanged: boolean;
  recovery: { interruptedRequests: string[] };
  referenceLabels?: Record<string, string>;
  sourceLabels?: Record<string, string>;
};
export interface TaskInheritancePreview {
  mode: "selected" | "fresh_sources";
  sourceState?: { changed: number; unavailable: number };
  parentRevision: number;
  goal: string;
  targets: (TaskObject & { label: string })[];
  drafts: { id: string; key: string; revision: number; label: string; kind: "notes" | "material" | "progress" | "result"; preview?: string }[];
}
export interface TaskInheritanceRequest {
  mode: "selected" | "fresh_sources";
  requestId: string;
  parentRevision: number;
  goal: string;
  draftIds: string[];
  targetRefs: TaskObject[];
}
type TurnContext = { pageContext?: TaskPageContext; focus?: TaskFocus };
export type HistoryReadStatus = "idle" | "loading" | "ready" | "error";
type HistoryRead = {
  lifetime: number; generation: number; background: number; mutation: number; request: number;
  promise: Promise<void>;
};
type CurrentRead = {
  id: string; lifetime: number; generation: number; mutation: number; accepted: number;
  background: number; pause: AbortController | null; includeList: boolean; accepting: boolean;
  promise: Promise<boolean>;
};
export interface XiaoyuState {
  direct?: DirectCreation | null;
  directRequestId?: string | null;
  directError?: boolean;
  directQuestion?: string;
  tasks: TaskRecord[];
  historyStatus: HistoryReadStatus;
  bundle: TaskView | null;
  recoveryTaskId: string | null;
  input: string;
  inputDirty: boolean;
  inputSaving: boolean;
  pageContext: TaskPageContext | null;
  focus: TaskFocus;
  notes: string;
  notesDirty: boolean;
  generating?: boolean;
  stopping?: "requested" | "unknown";
  run?: TaskRun | null;
  busy: boolean;
  loading: boolean;
  revalidating: boolean;
  error: string | null;
  pending: TurnContext & { requestId: string; question: string; revision: number } | null;
  creation: TurnContext & { requestId: string; question: string } | null;
  forkPending: TaskInheritanceRequest | null;
}
type Transport = (input: string, init?: RequestInit) => Promise<Response>;
export interface ExecutionReadPause {
  readonly signal: AbortSignal;
  reconcile: () => Promise<void>;
  release: () => void;
}
export const pointerKey = (workspace: string, actor: string, scope?: string) =>
  `yucer:xiaoyu:task:${workspace}:${actor}${scope ? `:module:${encodeURIComponent(scope)}` : ""}`;
export function pageObject(path: string): TaskObject | null {
  const [module, id] = path.split("/").filter(Boolean);
  if (!id || !UUID.test(id)) return null;
  const kinds: Record<string, TaskObject["kind"]> = {
    account: "account", named: "account", pipeline: "opportunity", lead: "lead",
    strategy: "strategy", segment: "segment", catalog: "product", solution: "solution",
    campaign: "campaign", delivery: "project",
  };
  return kinds[module] ? { kind: kinds[module], id } : null;
}
export const workspaceHref = (id?: string) => id ? `/copilot?task=${encodeURIComponent(id)}` : "/copilot";
export function requestedWorkspaceTask(pathname: string, search: string): string | null {
  const id = pathname === "/copilot" ? new URLSearchParams(search).get("task") : null;
  return id && UUID.test(id) ? id : null;
}
class RequestFailure extends Error {
  constructor(readonly code: string, readonly status: number) { super(code); }
}
class StaleRequest extends Error {}
// Matches the server's fresh_sources recovery cases. This preserves only an
// opaque task id; the inheritance endpoint rechecks ownership/current sources.
// Keep the existing continuation-source case without accepting arbitrary suffixes.
const SOURCE_RECOVERY_CODES = new Set([
  "source_changed", "source_unavailable", "memory_source_changed", "knowledge_source_changed",
  "inheritance_source_changed", "inheritance_unavailable", "receipt_source_changed", "continuation_source_changed",
]);
const sourceRecovery = (error: RequestFailure) => [400, 404, 409].includes(error.status) &&
  SOURCE_RECOVERY_CODES.has(error.code.toLowerCase().replace(/^copilot_task_/, ""));
const revoked = (e: unknown) => e instanceof RequestFailure && (
  e.status === 401 || e.status === 403 || e.status === 404 || /(?:source_changed|source_unavailable)/i.test(e.code) ||
  /(?:^|_)(?:INHERITANCE_UNAVAILABLE|INVALID_TASK_INHERITANCE|INVALID_TASK_CONTINUITY|CONTINUATION_UNAVAILABLE)$/i.test(e.code)
  || /(?:^|_)TASK_CONTINUITY_(?:UNAVAILABLE|IDENTITY_CHANGED|SCOPE_CHANGED)$/i.test(e.code)
);
function savedInput(bundle: TaskView): string {
  const draft = bundle.drafts.find(d => d.key === COMPOSER_DRAFT_KEY && d.contractVersion === "private-notes/1");
  const sent = bundle.messages.findLast(m => m.role === "user");
  return draft && (!sent || new Date(draft.createdAt).getTime() > new Date(sent.createdAt).getTime()) ? draft.text : "";
}

// One owner/workspace conversation controller survives surface changes.
// Only an opaque task pointer may enter sessionStorage, never private content.
export class XiaoyuClient {
  private state: XiaoyuState = {
    tasks: [], historyStatus: "idle", bundle: null, recoveryTaskId: null, input: "", inputDirty: false, inputSaving: false, pageContext: null, focus: { mode: "auto" }, notes: "", notesDirty: false,
    busy: false, loading: true, revalidating: false, error: null, pending: null, creation: null, forkPending: null,
  };
  private readonly listeners = new Set<() => void>();
  private generation = 0;
  private lifetime = 0;
  private mutationEpoch = 0;
  private acceptedEpoch = 0;
  private listRequest = 0;
  private historyRead: HistoryRead | null = null;
  private currentRead: CurrentRead | null = null;
  private backgroundReadEpoch = 0;
  private executionReadPause: AbortController | null = null;
  private deferredInputSave = false;
  private active = false;
  private selectedId: string | null = null;
  private abort = new AbortController();
  private readonly inputs = new Map<string, string>();
  private inputWrite: Promise<boolean> | null = null;
  private formContext: (NonNullable<TaskPageContext["form"]> & { targetId: string | null }) | null = null;
  private directAbort: AbortController | null = null;
  constructor(
    private readonly transport: Transport,
    private readonly remember: (id: string | null) => void,
    private readonly navigation?: {lookup?:(text:string)=>boolean;sync:()=>Promise<boolean | void>;open:(href:string)=>void;selected?:(id:string)=>void;createCustomer?:(text:string)=>boolean;editCustomer?:(id:string,text:string)=>boolean;createLead?:(text:string)=>boolean;createContact?:(text:string,accountId?:string)=>boolean;createProduct?:(text:string)=>boolean;createOpportunity?:(text:string,accountId?:string)=>boolean;createCampaign?:(text:string)=>boolean;createExecution?:(text:string,campaignId?:string)=>boolean;createSegment?:(text:string)=>boolean;createSolution?:(text:string)=>boolean;createInstalment?:(text:string,projectId?:string,accountId?:string)=>boolean;createMilestone?:(text:string,projectId?:string)=>boolean;createProject?:(text:string,accountId?:string,opportunityId?:string)=>boolean;createContract?:(text:string,accountId?:string,opportunityId?:string)=>boolean;createVisit?:(text:string,accountId?:string,opportunityId?:string)=>boolean},
    private readonly directPointer?: { read: () => string | null; write: (requestId: string | null) => void },
  ) {}
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  private invalidateExecutionReadPause() {
    this.backgroundReadEpoch++;
    this.historyRead = null;
    this.currentRead = null;
    this.executionReadPause?.abort();
    this.executionReadPause = null;
    this.deferredInputSave = false;
  }
  /** An execution owns reconciliation while unrelated background reads wait.
   * Already received access/source refusals still invalidate this owner. */
  beginExecutionReadPause(taskId: string): ExecutionReadPause | null {
    if (!this.active || this.executionReadPause || this.state.busy || this.state.loading || this.state.revalidating || this.state.inputSaving || this.inputWrite ||
      (this.state.bundle?.task.id ?? this.state.recoveryTaskId) !== taskId) return null;
    const owner = new AbortController(), lifetime = this.lifetime, generation = this.generation;
    this.executionReadPause = owner;
    this.backgroundReadEpoch++;
    this.historyRead = null;
    this.currentRead = null;
    if (this.state.historyStatus === "loading") this.update({ historyStatus: "idle" });
    const current = () => this.executionReadPause === owner && !owner.signal.aborted && this.active &&
      this.lifetime === lifetime && this.generation === generation && (this.state.bundle?.task.id ?? this.state.recoveryTaskId) === taskId;
    return {
      signal: owner.signal,
      reconcile: async () => { if (current()) await this.readCurrent(false, this.backgroundReadEpoch); },
      release: () => {
        if (this.executionReadPause !== owner) return;
        this.executionReadPause = null; this.backgroundReadEpoch++; this.currentRead = null;
        if (this.deferredInputSave) { this.deferredInputSave = false; void this.persistInput(); }
      },
    };
  }
  private update(patch: Partial<XiaoyuState>) {
    if (!this.active) return;
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }
  private async request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
    const lifetime = this.lifetime;
    // History verifies each returned task; full detail restoration has its own
    // bound. Neither deadline applies to mutations or other read endpoints.
    let readTimeoutMs = 30_000;
    if (path === "") readTimeoutMs = 180_000;
    else if (path.startsWith("/") && UUID.test(path.slice(1))) readTimeoutMs = 120_000;
    const signal = method === "GET" ? AbortSignal.any([this.abort.signal, AbortSignal.timeout(readTimeoutMs)]) : this.abort.signal;
    try {
      const response = await this.transport(`/api/copilot/tasks${path}`, {
        method, cache: "no-store", credentials: "same-origin", signal,
        headers: body === undefined ? undefined : { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const result = await response.json().catch(error => {
        if (!response.ok) return null;
        throw error;
      });
      if (!this.active || lifetime !== this.lifetime) throw new StaleRequest();
      if (!response.ok) throw new RequestFailure(typeof result?.code === "string" ? result.code : "COPILOT_TASK_UNAVAILABLE", response.status);
      signal.throwIfAborted();
      return result as T;
    } catch (error) {
      if (!this.active || lifetime !== this.lifetime) throw new StaleRequest();
      throw error;
    }
  }
  private fail(error: unknown, clear = revoked(error)) {
    if (error instanceof StaleRequest || !this.active) return;
    const code = error instanceof RequestFailure ? error.code : "COPILOT_TASK_UNAVAILABLE";
    const recoveryTaskId = clear && error instanceof RequestFailure && sourceRecovery(error)
      ? this.selectedId ?? this.state.recoveryTaskId : null;
    if (clear) {
      this.invalidateExecutionReadPause();
      this.historyRead = null;
      this.inputs.clear();
      this.generation++;
      this.selectedId = null;
      this.remember(recoveryTaskId);
      this.update({ forkPending: null });
    }
    this.update({ error: code, ...(clear ? { tasks: [], historyStatus: "error", bundle: null, recoveryTaskId, notes: "", input: "", inputDirty: false, focus: { mode: "auto" }, notesDirty: false, pending: null, creation: null, stopping:undefined, run:null, loading: false, revalidating: false } : {}) });
  }
  private restoreDirectCreation(bundle: TaskView) {
    const creation = bundle.drafts.find(d => d.key === DIRECT_CREATION_KEY && d.contractVersion === DIRECT_CREATION_CONTRACT);
    if (creation) {
      try {
        const direct = JSON.parse(creation.text) as DirectCreation;
        if (direct.taskId === bundle.task.id && UUID.test(direct.requestId)) {
          if (direct.result?.kind === "solution") direct.result = { ...direct.result, href: businessPageHref("solution", direct.result.id)! };
          this.update({ direct, directRequestId: direct.requestId, directError: false });
        }
      } catch { /* No authorization is derived from an unreadable draft. */ }
    }
  }
  private accept(bundle: TaskView, preserveNotes = false, restoreInput = false) {
    // Every response shares this gate, including private draft writes. A late
    // read cannot revive a cleared selection or roll back a newer task version.
    if (!this.active || (this.selectedId ?? this.state.recoveryTaskId) !== bundle.task.id ||
      (this.state.bundle?.task.id === bundle.task.id && bundle.task.revision < this.state.bundle.task.revision)) return;
    this.acceptedEpoch++;
    this.selectedId = bundle.task.id;
    this.restoreDirectCreation(bundle);
    this.remember(bundle.task.id);
    const stored = savedInput(bundle);
    const input = restoreInput ? this.inputs.get(bundle.task.id) ?? stored : this.state.input;
    this.update({ bundle, recoveryTaskId: null, revalidating: false, error: null, ...(bundle.turns.some(t => t.requestId === this.state.run?.requestId && t.status !== "running") ? { stopping:undefined } : {}), input, inputDirty: input !== stored, ...(preserveNotes && this.state.notesDirty ? {} : {
      notes: bundle.drafts.find(d => d.key === "notes")?.text ?? "", notesDirty: false,
    }) });
    if (this.state.pending && bundle.turns.some(t => t.requestId === this.state.pending?.requestId && t.status === "succeeded")) {
      this.update({ pending: null });
    }
  }
  setInput = (input: string) => {
    if (!this.active) return;
    this.inputs.set(this.selectedId ?? "new", input);
    this.update({ input, inputDirty: input !== (this.state.bundle ? savedInput(this.state.bundle) : "") });
  };
  private pageListing: { surface:string; filters:Record<string,string>; selection:TaskObject[] } | null = null;
  private routeContext: TaskPageContext | null = null;
  setPageListing = (surface:string, listing:{filters:Record<string,string>;selection:TaskObject[]}|null) => {
    if(!listing && this.pageListing?.surface!==surface)return;
    this.pageListing=listing?{surface,filters:Object.fromEntries(Object.entries(listing.filters).filter(([k,v])=>v && validPageFilter(k,v))),selection:listing.selection.slice(0,20)}:null;
    this.setPageContext(this.routeContext);
  };
  setPageContext = (pageContext: TaskPageContext | null) => {
    this.routeContext = pageContext;
    if(pageContext && this.pageListing && pageContext.surface===this.pageListing.surface)pageContext={...pageContext,filters:{...pageContext.filters,...this.pageListing.filters},selection:this.pageListing.selection};
    const form = this.formContext;
    if (pageContext && form && ((form.module === "sales_plan" ? "planning" : form.module === "execution" ? "campaign" : form.module) === pageContext.module || pageContext.module === "copilot")) {
      const { targetId, ...metadata } = form;
      const object = targetId && UUID.test(targetId) ? {kind:form.module as TaskObject["kind"],id:targetId} : null;
      pageContext = { ...pageContext, form: metadata, ...(object ? pageContext.module === "copilot" ? {selection:[object]} : {object} : {}) };
    }
    if (JSON.stringify(pageContext) !== JSON.stringify(this.state.pageContext)) this.update({ pageContext });
  };
  setFormContext = (form: XiaoyuClient["formContext"]) => {
    this.formContext = form;
    const page = this.state.pageContext;
    if (page) { const { form: _previous, ...route } = page; this.setPageContext(route); }
  };
  setFocus = (focus: TaskFocus) => this.update({ focus });
  /** Store unsubmitted text only in the existing owner-scoped private draft service. */
  async persistInput(): Promise<boolean> {
    if (this.inputWrite) return this.inputWrite;
    if (this.executionReadPause) { this.deferredInputSave ||= this.state.inputDirty; return !this.state.inputDirty; }
    if (!this.active || !this.state.bundle || !this.state.inputDirty || this.state.busy || this.state.loading || this.state.pending || this.state.forkPending) return true;
    if (this.state.bundle.task.status !== "active" || this.state.bundle.ruleChanged) return true;
    const id = this.state.bundle.task.id, lifetime = this.lifetime;
    this.mutationEpoch++;
    const run = async () => {
      this.update({ inputSaving: true });
      try {
        for (let round = 0; round < 5; round++) {
          const text = this.state.input;
          const latest = this.state.bundle;
          if (!latest || latest.task.id !== id) return false;
          const saved = await this.request<{ taskId: string; revision: number; updatedAt: string; draft: TaskDraft }>(`/${id}`, "PATCH", {
            action: "input", revision: latest.task.revision, text,
          });
          if (this.selectedId !== id) return false;
          if (saved.taskId !== id || saved.revision !== latest.task.revision + 1 || !saved.draft || saved.draft.revision !== saved.revision || saved.draft.key !== COMPOSER_DRAFT_KEY ||
            saved.draft.text !== text || saved.draft.contractVersion !== "private-notes/1") throw new Error("input_acknowledgement_invalid");
          // This acknowledgement carries no replacement private content. Merge
          // it only into the exact local revision that submitted the input.
          if (this.state.bundle?.task.revision !== latest.task.revision) throw new Error("input_revision_changed");
          this.accept({ ...latest, task: { ...latest.task, revision: saved.revision, updatedAt: new Date(saved.updatedAt) },
            drafts: [...latest.drafts.filter(draft => draft.key !== COMPOSER_DRAFT_KEY), saved.draft] }, true);
          if (this.state.input === text) return true;
        }
        return false;
      } catch (error) { this.fail(error); return false; }
      finally { if (lifetime === this.lifetime) this.update({ inputSaving: false }); }
    };
    this.inputWrite = run();
    try { return await this.inputWrite; }
    finally { if (lifetime === this.lifetime) this.inputWrite = null; }
  }
  setNotes = (notes: string) => this.update({ notes, notesDirty: true });
  async start(id: string | null) {
    this.active = true;
    this.abort = new AbortController();
    this.setPageContext(this.routeContext);
    this.update({ loading: true, busy: false, revalidating: false, historyStatus: "idle" });
    const lifetime = this.lifetime;
    if (id && UUID.test(id)) {
      await this.select(id);
      if (this.active && lifetime === this.lifetime && this.state.bundle?.task.id === id.toLowerCase()) void this.refreshList();
      return;
    }
    void this.refreshList();
    this.update({ loading: false });
    const requestId = this.directPointer?.read();
    if (requestId && UUID.test(requestId)) {
      this.update({ directRequestId: requestId });
      await this.checkDirectCreation();
    }
  }
  refreshList(): Promise<void> {
    if (!this.active || this.executionReadPause) return Promise.resolve();
    const lifetime = this.lifetime, generation = this.generation;
    const background = this.backgroundReadEpoch, mutation = this.mutationEpoch;
    const held = this.historyRead;
    if (held?.lifetime === lifetime && held.generation === generation &&
      held.background === background && held.mutation === mutation) return held.promise;
    const read: HistoryRead = { lifetime, generation, background, mutation, request: ++this.listRequest, promise: Promise.resolve() };
    // Install the owner before transport or subscriber reentrancy. Only the
    // pending operation is shared; every later explicit refresh reads afresh.
    read.promise = Promise.resolve().then(() => this.readHistory(read)).finally(() => {
      if (this.historyRead !== read) return;
      this.historyRead = null;
      if (this.active && lifetime === this.lifetime && this.state.historyStatus === "loading") this.update({ historyStatus: "idle" });
    });
    this.historyRead = read;
    this.update({ historyStatus: "loading" });
    return read.promise;
  }
  private currentHistoryRead(read: HistoryRead): boolean {
    return this.active && read.lifetime === this.lifetime && read.generation === this.generation &&
      read.background === this.backgroundReadEpoch && read.mutation === this.mutationEpoch && read.request === this.listRequest;
  }
  private async readHistory(read: HistoryRead): Promise<void> {
    if (!this.currentHistoryRead(read)) return;
    try {
      const tasks = await this.request<TaskRecord[]>("");
      if (this.currentHistoryRead(read)) this.update({ tasks, historyStatus: "ready" });
    } catch (error) {
      if (read.lifetime !== this.lifetime || read.generation !== this.generation) return;
      if (revoked(error)) this.fail(error);
      else if (this.currentHistoryRead(read)) {
        this.update({ tasks: [], historyStatus: "error" });
      }
    }
  }
  async select(id: string) {
    if (!UUID.test(id) || this.state.busy || this.state.notesDirty || this.state.forkPending) return;
    this.invalidateExecutionReadPause();
    if (!await this.persistInput() || !this.active) return;
    const generation = ++this.generation;
    id = id.toLowerCase();
    this.selectedId = id;
    this.directPointer?.write(null);
    this.update({ direct: null, directRequestId: null, directError: false, bundle: null, historyStatus: "idle", recoveryTaskId: null, notes: "", input: "", inputDirty: false, focus: { mode: "auto" }, pending: null, creation: null, stopping:undefined, run:null, loading: true, revalidating: false, error: null });
    try {
      const bundle = await this.request<TaskView>(`/${id}`);
      if (generation === this.generation) {
        this.accept(bundle, false, true);
        if (this.state.bundle?.task.id === id) this.navigation?.selected?.(id);
      }
    } catch (error) { if (generation === this.generation) this.fail(error, true); }
    finally { if (this.active && generation === this.generation) this.update({ loading: false }); }
  }
  newTask = async (current: () => boolean = () => true) => {
    if (!current() || this.state.busy || this.state.notesDirty || this.state.forkPending) return;
    this.invalidateExecutionReadPause();
    if (!await this.persistInput() || !this.active || !current()) return;
    this.directPointer?.write(null);
    this.update({ direct: null, directRequestId: null, directError: false, directQuestion: undefined });
    this.generation++;
    this.selectedId = null;
    this.remember(null);
    const input = this.inputs.get("new") ?? "";
    this.update({ bundle: null, historyStatus: "idle", recoveryTaskId: null, input, inputDirty: !!input, focus: { mode: "auto" }, notes: "", notesDirty: false, error: null, pending: null, creation: null, stopping:undefined, run:null, loading: false, revalidating: false });
  };
  // Refresh is read-only: an orphan request is never automatically replayed.
  async refresh(includeList = true) {
    if (this.state.busy || this.state.loading || this.state.inputSaving || this.executionReadPause) return;
    await this.readCurrent(includeList, this.backgroundReadEpoch);
  }
  /** The recovery owner may recheck its receipt while holding the busy lock. */
  private async readCurrent(includeList = true, background?: number): Promise<boolean> {
    if (this.state.revalidating) {
      await this.revalidate();
      return !this.state.loading && !this.state.revalidating && !this.state.error;
    }
    const id = this.selectedId;
    if (!id) {
      if (includeList) void this.refreshList();
      return !this.state.revalidating && !this.state.error;
    }
    const held = this.currentRead;
    if (held && this.currentReadScope(held) && (held.accepted === this.acceptedEpoch || held.accepting && held.accepted + 1 === this.acceptedEpoch)) {
      held.includeList ||= includeList;
      return held.promise;
    }
    const read: CurrentRead = {
      id, lifetime: this.lifetime, generation: this.generation, mutation: this.mutationEpoch, accepted: this.acceptedEpoch,
      background: background ?? this.backgroundReadEpoch, pause: this.executionReadPause, includeList, accepting: false,
      // Install the real pending owner before transport or subscriber reentrancy.
      // Only passive reads/reconciliation share it; write and return preflights
      // keep their independent requests and completed data is never cached.
      promise: Promise.resolve().then(() => this.readCurrentOwner(read)).finally(() => {
        if (this.currentRead === read) this.currentRead = null;
      }),
    };
    this.currentRead = read;
    return read.promise;
  }
  private currentReadScope(read: CurrentRead): boolean {
    return this.active && read.lifetime === this.lifetime && read.generation === this.generation && read.id === this.selectedId &&
      read.mutation === this.mutationEpoch && read.background === this.backgroundReadEpoch && read.pause === this.executionReadPause;
  }
  private async readCurrentOwner(read: CurrentRead): Promise<boolean> {
    if (!this.currentReadScope(read)) return false;
    try {
      const bundle = await this.request<TaskView>(`/${read.id}`);
      if (!this.currentReadScope(read)) return false;
      // accept notifies listeners after advancing acceptedEpoch. Reentrant
      // passive readers still join this owner during its own notification;
      // independently accepted snapshots retain a different epoch/fresh read.
      read.accepting = true;
      try { this.accept(bundle, true); }
      finally { read.accepting = false; }
      if (!this.currentReadScope(read)) return false;
      if (read.includeList) void this.refreshList();
      return !this.state.revalidating && !this.state.error;
    } catch (error) {
      this.failCurrentRead(error, read);
      return false;
    }
  }
  private failCurrentRead(error: unknown, read: {id: string | null; generation: number; mutation: number; accepted: number; background?: number}) {
    if (read.generation !== this.generation) return;
    if (revoked(error)) { this.fail(error); return; }
    if (read.background !== undefined && read.background !== this.backgroundReadEpoch) return;
    if (read.mutation !== this.mutationEpoch || read.accepted !== this.acceptedEpoch) return;
    // Hide unverifiable server content while retaining private input and the
    // opaque task pointer needed for a read-only retry.
    if (read.id) this.update({ revalidating: true });
    this.fail(error);
  }
  /** Returning to a board rechecks access before its cached conversation is
   * revealed. Private unsent input and dirty notes remain bound to this client. */
  async revalidate(fallbackTaskId?: string | null) {
    if (!this.active || this.state.loading) return;
    this.invalidateExecutionReadPause();
    // A denied explicit link keeps its stable view session after the private
    // pointer is cleared. Retrying that link may read its task again; never
    // replace an actual selection or persist an unverified pointer here.
    if (!this.selectedId && !this.state.recoveryTaskId && fallbackTaskId && UUID.test(fallbackTaskId)) this.selectedId = fallbackTaskId.toLowerCase();
    const id = this.selectedId ?? this.state.recoveryTaskId, generation = this.generation, mutation = this.mutationEpoch, accepted = this.acceptedEpoch;
    this.update({ loading: true, revalidating: true, historyStatus: "idle" });
    try {
      if (id) {
        const bundle = await this.request<TaskView>(`/${id}`);
        if (generation === this.generation && mutation === this.mutationEpoch) this.accept(bundle, true, !this.state.bundle && !this.state.inputDirty);
      }
      if (generation === this.generation && mutation === this.mutationEpoch) {
        if (id) void this.refreshList();
        else { void this.refreshList(); this.update({revalidating:false}); }
      }
    } catch (error) {
      if (generation === this.generation && (revoked(error) || (mutation === this.mutationEpoch && accepted === this.acceptedEpoch))) this.fail(error);
    }
    finally { if (this.active && generation === this.generation) this.update({ loading: false }); }
  }
  async change(action: Record<string, unknown>) {
    if (this.executionReadPause || !this.state.bundle || this.state.busy || this.state.loading || this.state.revalidating || this.state.forkPending) return;
    const id = this.selectedId, generation = this.generation, lifetime = this.lifetime;
    const persisting = this.persistInput();
    this.mutationEpoch++;
    this.update({ busy: true, error: null });
    try {
      if (!await persisting || !this.active || lifetime !== this.lifetime || generation !== this.generation || this.selectedId !== id) return;
      const bundle = this.state.bundle;
      if (!bundle) return;
      const next = await this.request<TaskView>(`/${bundle.task.id}`, "PATCH", { ...action, revision: bundle.task.revision });
      if (generation !== this.generation || this.selectedId !== id) return;
      this.accept(next);
      void this.refreshList();
    } catch (error) { if (generation === this.generation && this.selectedId === id) this.fail(error); }
    finally { if (lifetime === this.lifetime) this.update({ busy: false }); }
  }
  saveNotes = () => this.change({ action: "notes", key: "notes", text: this.state.notes, contractVersion: "private-notes/1" });
  openTaskWorkspace(id: string) { if (UUID.test(id)) this.navigation?.open(workspaceHref(id)); }
  async previewInheritance(): Promise<TaskInheritancePreview | null> {
    const id = this.selectedId ?? this.state.recoveryTaskId;
    if (!this.active || !id || this.executionReadPause || this.state.busy || this.state.loading || this.state.revalidating || this.state.notesDirty || this.state.forkPending) return null;
    const generation = this.generation, lifetime = this.lifetime;
    const persisting = this.persistInput();
    this.mutationEpoch++;
    this.update({ busy: true, error: null });
    try {
      if (!await persisting || !this.active || generation !== this.generation) return null;
      const preview = await this.request<TaskInheritancePreview>(`/${id}/inheritance`);
      if (preview.mode === "fresh_sources" && this.state.bundle) {
        this.fail(new RequestFailure("COPILOT_TASK_SOURCE_CHANGED", 409));
        return preview;
      }
      return generation === this.generation && (this.selectedId ?? this.state.recoveryTaskId) === id ? preview : null;
    } catch (error) { if (generation === this.generation) this.fail(error); return null; }
    finally { if (lifetime === this.lifetime) this.update({ busy: false }); }
  }
  async inheritTask(input: Omit<TaskInheritanceRequest, "requestId">): Promise<TaskRecord | null> {
    const id = this.selectedId ?? this.state.recoveryTaskId;
    if (!this.active || !id || this.executionReadPause || this.state.busy || this.state.loading || this.state.revalidating || this.state.notesDirty) return null;
    const generation = this.generation, lifetime = this.lifetime;
    const attempt = this.state.forkPending ?? { ...structuredClone(input), requestId: crypto.randomUUID() };
    this.mutationEpoch++;
    this.update({ busy: true, error: null, forkPending: attempt });
    try {
      const task = await this.request<TaskRecord>(`/${id}/inheritance`, "POST", attempt);
      if (generation !== this.generation || (this.selectedId ?? this.state.recoveryTaskId) !== id) return null;
      this.update({ forkPending: null });
      return task;
    } catch (error) {
      if (generation === this.generation) {
        if (error instanceof RequestFailure && error.status < 500 && error.status !== 429) this.update({ forkPending: null });
        this.fail(error);
      }
      return null;
    } finally { if (lifetime === this.lifetime) this.update({ busy: false }); }
  }
  private runEpoch = 0;
  private stopTarget: string | null = null;
  private stopBeforeSend = false;
  private stopKey: string | null = null;
  private acceptRun(run: TaskRun): boolean {
    const old = this.state.run;
    if (old?.requestId === run.requestId && (
      run.sequence < old.sequence ||
      !!old.finishedAt && !run.finishedAt ||
      old.status === "stop_requested" && run.status === "running"
    )) return false;
    const before = old?.upstream?.value, after = run.upstream?.value;
    if (old?.requestId === run.requestId && before && after && before.transportAttemptId === after.transportAttemptId &&
      (before.sequence > after.sequence || before.state !== "running" && after.state === "running")) run = {...run, upstream:old.upstream};
    this.update({ run, stopping: run.status === "stop_requested" ? "requested" : undefined });
    return true;
  }
  private runObservationFinished(run:TaskRun | null | undefined):boolean {
    if (!run?.finishedAt) return false;
    return !run.events.some(event=>event.phase === "transport_started") || !!run.upstream?.value && run.upstream.value.state !== "running";
  }
  async observeRun() {
    if (!this.active) return;
    const id = this.selectedId;
    const requestId = this.state.pending?.requestId ?? this.state.bundle?.turns.find(t => t.status === "running")?.requestId ?? this.state.run?.requestId;
    if (!id || !requestId) return;
    const generation = this.generation, lifetime = this.lifetime, epoch = this.runEpoch;
    try {
      const run = await this.request<TaskRun>(`/${id}/run?requestId=${requestId}`);
      if (generation !== this.generation || lifetime !== this.lifetime || epoch !== this.runEpoch || this.selectedId !== id) return;
      if (!this.acceptRun(run)) return this.runObservationFinished(this.state.run);
      if (run.finishedAt && !this.state.busy) {
        this.update({stopping:undefined});
        if (!run.turnId && this.state.pending?.requestId === requestId) {
          const question = this.state.pending.question;
          this.update({ pending:null, input:this.state.input || question, inputDirty:true, stopping:undefined });
        }
        await this.refresh();
      }
      return this.runObservationFinished(this.state.run);
    } catch (error) { if (generation === this.generation && lifetime === this.lifetime && revoked(error)) this.fail(error); }
    return false;
  }
  async stopGeneration() {
    if (!this.active) return;
    const id = this.selectedId, pending = this.state.pending;
    const running = this.state.bundle?.turns.find(t => t.status === "running");
    const requestId = pending?.requestId ?? running?.requestId;
    if (this.state.busy && !requestId) { this.stopBeforeSend = true; this.update({ stopping: "requested" }); return; }
    if (!id || !requestId) return;
    const generation = this.generation, lifetime = this.lifetime, epoch=this.runEpoch;
    const target = `${id}:${requestId}`;
    if (this.stopTarget !== target) { this.stopTarget = target; this.stopKey = null; }
    this.stopKey ??= crypto.randomUUID();
    try {
      const run = await this.request<TaskRun>(`/${id}/run`, "POST", { requestId, cancelRequestId: this.stopKey });
      if (generation !== this.generation || lifetime !== this.lifetime || epoch!==this.runEpoch) return;
      if (!this.acceptRun(run)) return;
      if (run.finishedAt) await this.refresh();
    } catch (error) { if (generation === this.generation && lifetime === this.lifetime && epoch===this.runEpoch) { if (revoked(error)) this.fail(error); else if (!this.state.run?.finishedAt && this.state.run?.status !== "stop_requested") this.update({ stopping: "unknown" }); } }
  }
  async sendDirectCreation(text: string, fields?: Record<string, string>) {
    const state = this.state.direct;
    const continuing = state && !["succeeded", "existing", "cancelled"].includes(state.status) && (!directBusinessIntent(text) || text.trim() === state.command);
    const requestId = continuing ? state.requestId : crypto.randomUUID();
    const intent = directBusinessIntent(text), page = this.state.pageContext?.object, module = intent?.module;
    const creationDefaults = !intent?.businessOperation && !intent?.catalogUpdate;
    if (!continuing && creationDefaults && ["milestone", "instalment"].includes(module ?? "") && this.state.focus.mode === "auto" && page?.kind === "project" && !Object.hasOwn(fields ?? {}, "projectId")) fields = { projectId: page.id, ...fields };
    if (!continuing && creationDefaults && module === "execution" && this.state.focus.mode === "auto" && page?.kind === "campaign" && !Object.hasOwn(fields ?? {}, "campaignId")) fields = { campaignId: page.id, ...fields };
    if (!continuing && creationDefaults && ["visit", "contract", "project"].includes(module ?? "") && this.state.focus.mode === "auto" && page?.kind === "opportunity" && !Object.hasOwn(fields ?? {}, "opportunityId") && !Object.hasOwn(fields ?? {}, "accountId") && !creationFields(module!, text).companyName) fields = { opportunityId: page.id, ...fields };
    if (!continuing && creationDefaults && ["contact", "opportunity", "visit", "contract", "project", "instalment"].includes(module ?? "") && this.state.focus.mode === "auto" && page?.kind === "account" && !Object.hasOwn(fields ?? {}, "accountId") && !(module === "instalment" && (fields?.projectId || creationFields(module, text).projectRef))) {
      fields = { accountId: page.id, ...fields };
    }
    await this.runDirectCreation(continuing ? { action: "answer", requestId, revision: state.revision, text, ...(fields ? { fields } : {}) }
      : { action: "start", requestId, text, ...(fields ? { fields } : {}) });
  }
  checkDirectCreation = async () => {
    const requestId = this.state.directRequestId;
    if (requestId) await this.runDirectCreation({ action: "check", requestId });
  };
  stopDirectCreation = () => this.directAbort?.abort();
  private async runDirectCreation(input: { action: string; requestId: string; text?: string; revision?: number; fields?: Record<string, string> }) {
    if (!this.active || this.state.busy || this.executionReadPause) return;
    if (input.action === "start") {
      // This is a new, scoped business request. Keep the old task in history,
      // but do not display its plan/results as this creation's workspace.
      this.generation++;
      this.selectedId = null;
      this.remember(null);
      this.update({ bundle: null, recoveryTaskId: null, direct: null, notes: "", notesDirty: false, loading: false, revalidating: false, error: null });
    }
    const lifetime = this.lifetime, generation = this.generation;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18000);
    this.directAbort = controller;
    this.directPointer?.write(input.requestId);
    this.mutationEpoch++;
    this.update({ busy: true, directRequestId: input.requestId, directError: false,
      ...(input.text ? { directQuestion: input.text, input: "", inputDirty: false } : {}) });
    try {
      const response = await this.transport("/api/copilot/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input), signal: controller.signal });
      const reply = await response.json();
      if (!this.active || lifetime !== this.lifetime || generation !== this.generation) return;
      if (!response.ok || !reply.ok || reply.state?.requestId !== input.requestId) {
        if (response.status === 401 || response.status === 403) { this.directPointer?.write(null); this.update({ direct: null, directRequestId: null, directQuestion: undefined }); }
        if (response.status === 404) { this.directPointer?.write(null); this.update({ directRequestId: null }); }
        throw Error("creation_unavailable");
      }
      this.update({ direct: reply.state, directError: false, directQuestion: undefined, error: null,
        ...(input.action === "check" && (this.state.input === this.state.directQuestion || this.state.input === reply.state.command) ? { input: "", inputDirty: false } : {}) });
      if (input.action !== "check") this.inputs.set(this.selectedId ?? "new", this.state.input);
    } catch {
      if (this.active && lifetime === this.lifetime && generation === this.generation) this.update({ directError: true,
        ...(!this.state.input && input.text ? { input: input.text, inputDirty: true } : {}) });
    } finally {
      clearTimeout(timeout);
      if (this.directAbort === controller) this.directAbort = null;
      if (this.active && lifetime === this.lifetime && generation === this.generation) this.update({ busy: false });
    }
  }
  async send() {
    const direct = this.state.direct;
    const continuing = direct && !["succeeded", "existing", "cancelled"].includes(direct.status);
    if (this.active && !this.executionReadPause && !this.state.busy && !this.state.pending && !this.state.notesDirty && this.state.input.trim() &&
      (continuing || this.state.focus.mode === "auto" && !this.state.bundle?.drafts.some(d => d.key === "selected-skill") && directBusinessIntent(this.state.input))) {
      if (this.state.directError && this.state.directRequestId) { await this.checkDirectCreation(); return; }
      await this.sendDirectCreation(this.state.input.trim()); return;
    }
    if (this.state.directRequestId && !direct && this.state.directError) { await this.checkDirectCreation(); return; }
    if (this.active && !this.executionReadPause && !this.state.busy && !this.state.pending && !this.state.creation && !this.state.forkPending && !this.state.notesDirty &&
      !this.state.bundle?.drafts.some(d => d.key === "selected-skill") && this.state.focus.mode === "auto" && basicLookupFromInput(this.state.input) && this.navigation?.lookup?.(this.state.input.trim())) {
      this.inputs.set(this.selectedId ?? "new", ""); this.update({ input: "", inputDirty: false, error: null }); return;
    }
    if (this.active && !this.executionReadPause && !this.state.busy && !this.state.pending && !this.state.notesDirty && isInstalmentCreation(this.state.input)) {
      const object = this.state.pageContext?.object;
      if (this.navigation?.createInstalment?.(this.state.input.trim(), object?.kind === "project" ? object.id : undefined, object?.kind === "account" ? object.id : undefined)) {
        this.inputs.set(this.selectedId ?? "new", ""); this.update({ input: "", inputDirty: false, error: null }); return;
      }
    }
    if (this.active && !this.executionReadPause && !this.state.busy && !this.state.pending && !this.state.notesDirty && isMilestoneCreation(this.state.input)) {
      const object = this.state.pageContext?.object;
      if (this.navigation?.createMilestone?.(this.state.input.trim(), object?.kind === "project" ? object.id : undefined)) {
        this.inputs.set(this.selectedId ?? "new", ""); this.update({ input: "", inputDirty: false, error: null }); return;
      }
    }
    if (this.active && !this.executionReadPause && !this.state.busy && !this.state.pending && !this.state.notesDirty && isProjectCreation(this.state.input)) {
      const object = this.state.pageContext?.object;
      if (this.navigation?.createProject?.(this.state.input.trim(), object?.kind === "account" ? object.id : undefined, object?.kind === "opportunity" ? object.id : undefined)) {
        this.inputs.set(this.selectedId ?? "new", ""); this.update({ input: "", inputDirty: false, error: null }); return;
      }
    }
    if (this.active && !this.executionReadPause && !this.state.busy && !this.state.pending && !this.state.notesDirty && isContractCreation(this.state.input)) {
      const object = this.state.pageContext?.object;
      if (this.navigation?.createContract?.(this.state.input.trim(), object?.kind === "account" ? object.id : undefined, object?.kind === "opportunity" ? object.id : undefined)) {
        this.inputs.set(this.selectedId ?? "new", ""); this.update({ input: "", inputDirty: false, error: null }); return;
      }
    }
    if (this.active && !this.executionReadPause && !this.state.busy && !this.state.pending && !this.state.notesDirty && isSolutionCreation(this.state.input) && this.navigation?.createSolution?.(this.state.input.trim())) {
      this.inputs.set(this.selectedId ?? "new", ""); this.update({ input: "", inputDirty: false, error: null }); return;
    }
    if(this.active && !this.executionReadPause && !this.state.busy && !this.state.pending && !this.state.notesDirty && isSegmentCreation(this.state.input) && this.navigation?.createSegment?.(this.state.input.trim())) {
      this.inputs.set(this.selectedId??"new","");this.update({input:"",inputDirty:false,error:null});return;
    }
    if (this.active && !this.executionReadPause && !this.state.busy && !this.state.pending && !this.state.notesDirty && isExecutionCreation(this.state.input)) {
      const focus = this.state.pageContext?.object;
      if (this.navigation?.createExecution?.(this.state.input.trim(), focus?.kind === "campaign" ? focus.id : undefined)) {
        this.inputs.set(this.selectedId ?? "new", ""); this.update({ input: "", inputDirty: false, error: null }); return;
      }
    }
    if (this.active && !this.executionReadPause && !this.state.busy && !this.state.pending && !this.state.notesDirty && isCampaignCreation(this.state.input) && this.navigation?.createCampaign?.(this.state.input.trim())) {
      this.inputs.set(this.selectedId ?? "new", ""); this.update({ input: "", inputDirty: false, error: null }); return;
    }
    if (this.active && !this.executionReadPause && !this.state.busy && !this.state.pending && !this.state.notesDirty && isVisitCreation(this.state.input)) {
      const focus = this.state.pageContext?.object;
      if (this.navigation?.createVisit?.(this.state.input.trim(), focus?.kind === "account" ? focus.id : undefined, focus?.kind === "opportunity" ? focus.id : undefined)) {
        this.inputs.set(this.selectedId ?? "new", ""); this.update({ input: "", inputDirty: false, error: null }); return;
      }
    }
    if (this.active && !this.executionReadPause && !this.state.busy && !this.state.pending && !this.state.notesDirty && isOpportunityCreation(this.state.input)) {
      const object = this.state.pageContext?.object;
      if (this.navigation?.createOpportunity?.(this.state.input.trim(), object?.kind === "account" ? object.id : undefined)) {
        this.inputs.set(this.selectedId ?? "new", ""); this.update({ input: "", inputDirty: false, error: null }); return;
      }
    }
    if (this.active && !this.executionReadPause && !this.state.busy && !this.state.pending && !this.state.notesDirty && isProductCreation(this.state.input) &&
      this.navigation?.createProduct?.(this.state.input.trim())) {
      this.inputs.set(this.selectedId ?? "new", ""); this.update({ input: "", inputDirty: false, error: null }); return;
    }
    if (this.active && !this.executionReadPause && !this.state.busy && !this.state.pending && !this.state.notesDirty && isContactCreation(this.state.input)) {
      const object = this.state.pageContext?.object;
      if (this.navigation?.createContact?.(this.state.input.trim(), object?.kind === "account" ? object.id : undefined)) {
        this.inputs.set(this.selectedId ?? "new", ""); this.update({ input: "", inputDirty: false, error: null }); return;
      }
    }

    if (this.active && !this.executionReadPause && !this.state.busy && !this.state.pending && !this.state.notesDirty &&
      isLeadCreation(this.state.input) && this.navigation?.createLead?.(this.state.input.trim())) {
      this.inputs.set(this.selectedId ?? "new", ""); this.update({ input: "", inputDirty: false, error: null }); return;
    }
    const account = this.state.pageContext?.object;
    if (this.active && !this.executionReadPause && !this.state.busy && !this.state.pending && !this.state.notesDirty &&
      account?.kind === "account" && isCustomerBasicsRequest(this.state.input) && this.navigation?.editCustomer?.(account.id, this.state.input.trim())) {
      this.inputs.set(this.selectedId ?? "new", ""); this.update({ input: "", inputDirty: false, error: null }); return;
    }
    if (this.active && !this.executionReadPause && !this.state.busy && !this.state.pending && !this.state.notesDirty &&
      isCustomerCreation(this.state.input) && this.navigation?.createCustomer?.(this.state.input.trim())) {
      this.inputs.set(this.selectedId ?? "new", "");
      this.update({ input: "", inputDirty: false, error: null });
      return;
    }
    if (!this.active || this.executionReadPause || this.state.busy || this.state.loading || this.state.revalidating || this.state.pending || this.state.forkPending || this.state.notesDirty || !this.state.input.trim()) return;
    // A turn belongs to what the person submitted, not to whichever page is
    // visible after draft persistence, form sync or task creation completes.
    const creation = this.state.creation ? structuredClone(this.state.creation) : null;
    const input = this.state.input, question = creation?.question ?? input.trim();
    const context: TurnContext = creation ? { ...(creation.pageContext ? { pageContext: creation.pageContext } : {}), ...(creation.focus ? { focus: creation.focus } : {}) }
      : structuredClone(this.state.pageContext ? { pageContext: this.state.pageContext, focus: this.state.focus } : this.state.focus.mode !== "auto" ? { focus: this.state.focus } : {});
    this.runEpoch++; this.stopBeforeSend = false; this.stopKey = null; this.update({ stopping: undefined, run: null });
    const lifetime = this.lifetime, generation = this.generation;
    let taskId = this.selectedId;
    const current = () => this.active && lifetime === this.lifetime && generation === this.generation && this.selectedId === taskId;
    // Start the existing private save before setting busy, then lock all task
    // actions synchronously, including a second send during that first await.
    const persisting = this.persistInput();
    this.mutationEpoch++;
    this.update({ busy: true, generating:true, error: null });
    let delivered = false;
    try {
      if (!await persisting || !current()) return;
      const formSync = await this.navigation?.sync();
      if (!current() || this.stopBeforeSend) return;
      let task = this.state.bundle?.task;
      const readAfterSync = !task || !!this.navigation && formSync !== false;
      if (!task) {
        const draft = creation ?? { requestId: crypto.randomUUID(), question, ...context };
        this.update({ creation: draft });
        task = await this.request<TaskRecord>("", "POST", { requestId: draft.requestId, goal: question.slice(0, 1000), targets: [] });
        if (!current()) return;
        taskId = task.id;
        this.selectedId = task.id;
        this.inputs.delete("new");
        this.remember(task.id);
        this.update({ creation: null });
        this.navigation?.selected?.(task.id);
      }
      // Composer persistence already accepted a current server revision. Only
      // new tasks or external form synchronization need another full read.
      // The turn endpoint still checks current ownership, sources and revision.
      if (readAfterSync) {
        const latest = await this.request<TaskView>(`/${task.id}`);
        if (!current()) return;
        this.accept(latest);
        task = this.state.bundle!.task;
      }
      if (this.stopBeforeSend) return;
      const pending = { requestId: crypto.randomUUID(), question, revision: task.revision, ...context };
      const remaining = this.state.input === input && (!creation || input.trim() === question) ? "" : this.state.input;
      this.inputs.set(task.id, remaining);
      this.update({ pending, input: remaining, inputDirty: remaining !== "" });
      const result=await this.request<{navigation?:string;replayed?:boolean;view?:TaskView}>(`/${task.id}/turn`, "POST", pending);
      if (!current()) return;
      const view = result.view;
      if (view?.task?.id === task.id && view.task.workspaceId === task.workspaceId && view.task.actorSub === task.actorSub &&
        Array.isArray(view.turns) && Array.isArray(view.messages) && view.turns.some(turn => turn.requestId === pending.requestId &&
          turn.status === "succeeded" && view.messages.some(message => message.id === turn.assistantMessageId && message.role === "assistant"))) {
        this.accept(view, true);
        delivered = this.state.bundle?.turns.some(turn => turn.requestId === pending.requestId && turn.status === "succeeded") ?? false;
      }
      if(!result.replayed&&result.navigation&&/^\/(copilot|segment|strategy|solution|planning|account|pipeline|catalog|campaign|lead|signal|funnel)(\/|\?|$)/.test(result.navigation))this.navigation?.open(result.navigation);
      this.update({ pending: null });
    } catch (error) { if (current()) this.fail(error); }
    finally {
      if (lifetime === this.lifetime && this.active) {
        // Keep the previous failed turn hidden until the current result is
        // accepted. New servers return the already verified persisted view;
        // legacy/lost responses reconcile read-only while holding this lock.
        if (!delivered) await this.readCurrent(true, this.backgroundReadEpoch);
        if (lifetime === this.lifetime && this.active) this.update({ busy: false, generating:false, loading: false, stopping: undefined });
      }
    }
  }
  // Explicit recovery checks the receipt. Missing receipts replay the SAME
  // idempotency key; a terminal failure only restores text for a new decision.
  async continueAfterFailure() {
    if (!this.active || this.executionReadPause || this.state.busy || this.state.loading || this.state.inputSaving || !this.state.pending || !this.state.bundle) return;
    const pending = this.state.pending, id = this.state.bundle.task.id;
    const lifetime = this.lifetime, generation = this.generation;
    const current = () => this.active && lifetime === this.lifetime && generation === this.generation && this.selectedId === id;
    this.mutationEpoch++;
    this.update({ busy: true, error: null });
    let replayed = false;
    try {
      if (!await this.readCurrent(false) || !current() || this.state.loading || this.state.revalidating) return;
      const task = this.state.bundle?.task;
      if (!task || this.state.pending?.requestId !== pending.requestId) return;
      const turn = this.state.bundle?.turns.find(t => t.requestId === pending.requestId);
      if (turn?.status === "running") return;
      if (turn) {
        // A later unsent draft belongs to the person. Restore the failed
        // question only into an empty composer, never over their new text.
        if (!this.state.input) this.setInput(pending.question);
        this.update({ pending: null, error: null });
        return;
      }
      let control: TaskRun | null = null;
      try { control = await this.request<TaskRun>(`/${id}/run?requestId=${pending.requestId}`); }
      catch (error) {
        // Only an explicit missing record can use legacy same-key recovery.
        // A timeout, revoked membership or unknown observation never replays.
        if (!(error instanceof RequestFailure && error.status === 400 && error.code === "COPILOT_TASK_REQUEST_UNAVAILABLE")) throw error;
      }
      if (!current()) return;
      if (control?.requestId === pending.requestId && ["running", "stop_requested", "interrupted", "failed", "succeeded"].includes(control.status) && !control.turnId) {
        if (control.finishedAt) {
          if (!this.state.input) this.setInput(pending.question);
          this.update({ pending:null, stopping:undefined, run:control, error:null });
        }
        return; // A registered/unknown control never re-sends a metered request.
      }
      const replay = { ...pending, revision: task.revision };
      this.update({ pending: replay });
      replayed = true;
      await this.request(`/${id}/turn`, "POST", replay);
      if (current()) this.update({ pending: null });
    } catch (error) { if (current()) this.fail(error); }
    finally {
      if (lifetime === this.lifetime && this.active) { this.update({ busy: false }); if (replayed) await this.refresh(); }
    }
  }
  suspend() {
    this.directAbort?.abort(); this.directAbort = null;
    this.runEpoch++; this.stopBeforeSend = false; this.stopKey = null;
    this.invalidateExecutionReadPause();
    this.active = false;
    this.lifetime++;
    this.generation++;
    this.abort.abort();
    this.historyRead = null;
    this.currentRead = null;
    this.inputs.clear(); this.inputWrite = null; this.formContext = null; this.pageListing = null; this.routeContext = null;
    this.state = { tasks: [], historyStatus: "idle", bundle: null, recoveryTaskId: null, input: "", inputDirty: false, inputSaving: false, pageContext: null, focus: { mode: "auto" }, notes: "", notesDirty: false, run:null, stopping:undefined, generating:false, busy: false, loading: true, revalidating: false, error: null, pending: null, creation: null, forkPending: null };
  }
}
