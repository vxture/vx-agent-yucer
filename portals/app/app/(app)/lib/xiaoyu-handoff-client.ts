import { readBusinessForm, type BusinessForm } from "../../domains/copilot/lib/business-form";
import { isTaskObject, UUID } from "../../domains/copilot/lib/task-contract";
import type { AccessibleBusinessReceipt } from "../../domains/copilot/execution-domain";
import { executionFailureDiagnostic } from "../../domains/copilot/lib/execution-diagnostic";

export interface HandoffReviewItem {
  readonly key: string;
  readonly draftId: string;
  readonly form: BusinessForm;
}
export interface HandoffSelection {
  readonly taskId: string;
  readonly items: readonly HandoffReviewItem[];
}
export interface HandoffStep {
  readonly id: string;
  readonly draftId: string;
  readonly operation: "save";
  readonly status: "pending" | "failed" | "succeeded" | "result_unavailable" | "proposal_unavailable";
  readonly lastError?: string;
}
export interface HandoffReceipt {
  readonly id: string;
  readonly stepId: string;
  readonly result: AccessibleBusinessReceipt;
}
export interface HandoffOutcome {
  readonly status: "completed" | "partial" | "unknown" | "changed";
  readonly taskId: string;
  readonly steps: readonly HandoffStep[];
  readonly receipts: readonly HandoffReceipt[];
  readonly failure?: "duplicate_customer" | "segment_unknown" | "invalid_form_configuration" | "invalid_form_fields" | "source_changed" | "permission_denied";
  readonly reason?: "invalid_selection" | "task_changed" | "in_flight" | "sync_failed" | "task_unavailable" | "proposal_changed" | "execution_unavailable";
}
export interface XiaoyuHandoffDeps {
  readonly fetch: (url: string, init?: RequestInit) => Promise<Response>;
  /** Flush the selected task's private form editors before checking its snapshot. */
  readonly sync: () => Promise<void>;
  /** Notification only; a task refresh never establishes business-save success. */
  readonly refresh?: (taskId: string) => Promise<void>;
}
type Row = Record<string, unknown>;
const row = (value: unknown): value is Row => !!value && typeof value === "object" && !Array.isArray(value);
const same = (left: unknown, right: unknown): boolean => {
  if (Array.isArray(left) || Array.isArray(right)) return Array.isArray(left) && Array.isArray(right) && left.length === right.length && left.every((value, index) => same(value, right[index]));
  if (row(left) || row(right)) {
    if (!row(left) || !row(right)) return false;
    const keys = Object.keys(left);
    return keys.length === Object.keys(right).length && keys.every(key => Object.hasOwn(right, key) && same(left[key], right[key]));
  }
  return left === right;
};
function sameReviewedPayload(value: unknown, reviewed: BusinessForm): boolean {
  try {
    const prepared = readBusinessForm(JSON.stringify(value));
    const {sources: sourcesAfter, ...after} = prepared;
    const {sources: sourcesBefore, ...before} = reviewed;
    // The server may narrow the provenance closure. Displayed fields, target,
    // baseline and every retained source version must still be exactly reviewed.
    return same(before, after) && sourcesAfter.every(source => sourcesBefore.some(original => same(source, original)));
  } catch { return false; }
}
const outcome = (selection: HandoffSelection, status: HandoffOutcome["status"], reason?: HandoffOutcome["reason"]): HandoffOutcome => ({ status, taskId: selection.taskId, steps: [], receipts: [], ...(reason ? { reason } : {}) });
function snapshot(input: HandoffSelection): HandoffSelection | null {
  try {
    if (!UUID.test(input.taskId) || !Array.isArray(input.items) || input.items.length < 1 || input.items.length > 20) return null;
    if (new Set(input.items.map(item => item.key)).size !== input.items.length || new Set(input.items.map(item => item.draftId)).size !== input.items.length) return null;
    const items = input.items.map(item => {
      if (!/^[a-zA-Z0-9_-]{1,64}$/.test(item.key) || !UUID.test(item.draftId)) throw Error("invalid_selection");
      return { key: item.key, draftId: item.draftId, form: readBusinessForm(JSON.stringify(item.form)) };
    });
    return { taskId: input.taskId, items };
  } catch { return null; }
}
function sameSelection(left: HandoffSelection, right: HandoffSelection) {
  return left.taskId === right.taskId && left.items.length === right.items.length && left.items.every(item => {
    const other = right.items.find(candidate => candidate.key === item.key);
    return other?.draftId === item.draftId && same(item.form, other.form);
  });
}
function matchesTask(value: unknown, selection: HandoffSelection): boolean {
  if (!row(value) || !row(value.task) || value.task.id !== selection.taskId || value.task.status !== "active" || !Array.isArray(value.drafts)) return false;
  const rows: unknown[] = value.drafts;
  return selection.items.every(item => {
    const drafts = rows.filter(draft => row(draft) && draft.key === item.key);
    const draft = drafts[0];
    if (drafts.length !== 1 || !row(draft) || draft.id !== item.draftId || draft.contractVersion !== "business-form/1" || typeof draft.text !== "string") return false;
    try { return same(readBusinessForm(draft.text), item.form); } catch { return false; }
  });
}
const stepStates = new Set<HandoffStep["status"]>(["pending", "failed", "succeeded", "result_unavailable", "proposal_unavailable"]);
function readState(value: unknown, selection: HandoffSelection): HandoffOutcome {
  if (!row(value) || !Array.isArray(value.steps) || !Array.isArray(value.receipts)) return outcome(selection, "unknown", "execution_unavailable");
  const selected = new Set(selection.items.map(item => item.draftId));
  const steps: HandoffStep[] = [];
  for (const candidate of value.steps) {
    if (!row(candidate) || !selected.has(String(candidate.draftId)) || candidate.operation !== "save") continue;
    if (typeof candidate.id !== "string" || !UUID.test(candidate.id) || typeof candidate.status !== "string" || !stepStates.has(candidate.status as HandoffStep["status"]) || steps.some(step => step.id === candidate.id || step.draftId === candidate.draftId)) return outcome(selection, "unknown", "execution_unavailable");
    steps.push({ id: candidate.id, draftId: String(candidate.draftId), operation: "save", status: candidate.status as HandoffStep["status"],
      ...(typeof candidate.lastError==="string"&&/^[a-z_]{1,64}$/.test(candidate.lastError)?{lastError:candidate.lastError}:{}) });
  }
  const receipts: HandoffReceipt[] = [];
  for (const candidate of value.receipts) {
    if (!row(candidate) || !steps.some(step => step.id === candidate.stepId && step.status === "succeeded")) continue;
    if (typeof candidate.id !== "string" || !UUID.test(candidate.id) || !row(candidate.result) || candidate.result.operation !== "save" || !isTaskObject(candidate.result.object) || typeof candidate.result.version !== "string" || !candidate.result.version || typeof candidate.result.href !== "string" || !candidate.result.href.startsWith("/") || candidate.result.href.startsWith("//") || receipts.some(receipt => receipt.id === candidate.id || receipt.stepId === candidate.stepId)) return outcome(selection, "unknown", "execution_unavailable");
    const item = selection.items.find(item => steps.some(step => step.id === candidate.stepId && step.draftId === item.draftId))!;
    if (candidate.result.object.kind !== item.form.module || item.form.targetId !== null && candidate.result.object.id !== item.form.targetId) return outcome(selection, "unknown", "execution_unavailable");
    receipts.push({ id: candidate.id, stepId: String(candidate.stepId), result: { object: candidate.result.object, version: candidate.result.version, href: candidate.result.href, operation: "save", ...(candidate.result.recordUpdated === true ? {recordUpdated:true as const} : {}) } });
  }
  const completed = selection.items.every(item => steps.some(step => step.draftId === item.draftId && step.status === "succeeded" && receipts.some(receipt => receipt.stepId === step.id)));
  return { taskId: selection.taskId, status: completed ? "completed" : steps.length ? "partial" : "unknown", steps, receipts };
}

function customerSaveBody(selection: HandoffSelection): string | null {
  if (selection.items.length !== 1 || selection.items[0]!.form.module !== "account") return null;
  const item = selection.items[0]!;
  const body = JSON.stringify({ action: "native_save", key: item.key, draftId: item.draftId, module: item.form.module,
    targetId: item.form.targetId, fields: item.form.fields, reviewedForm: item.form });
  // Keep the shared route's actual UTF-8 limit. Larger reviewed forms use the
  // existing proposal/grant flow, without first submitting an atomic write.
  return new TextEncoder().encode(body).byteLength <= 32768 ? body : null;
}
function customerSaveReceipt(value: unknown, selection: HandoffSelection): HandoffOutcome | null {
  if (!row(value) || value.taskId !== selection.taskId || typeof value.stepId !== "string" || !UUID.test(value.stepId)) return null;
  const saved = readState({ steps: [{ id: value.stepId, draftId: selection.items[0]!.draftId, operation: "save", status: "succeeded" }], receipts: [value] }, selection);
  return saved.status === "completed" ? saved : null;
}
function customerSaveRefusal(value: unknown, status: number): "changed" | NonNullable<HandoffOutcome["failure"]> | null {
  if (status < 400 || status >= 500 || !row(value) || typeof value.code !== "string") return null;
  const code = value.code.replace(/^COPILOT_EXECUTION_/, "").toLowerCase();
  if (["native_form_changed", "form_changed", "proposal_changed"].includes(code)) return "changed";
  if (["memory_source_changed", "knowledge_source_changed"].includes(code)) return "source_changed";
  return ["duplicate_customer", "segment_unknown", "invalid_form_configuration", "invalid_form_fields", "source_changed", "permission_denied"].includes(code)
    ? code as NonNullable<HandoffOutcome["failure"]> : null;
}

/** One controller per authenticated workspace/member scope. It never publishes,
 * infers saves from model prose, or retries a mutation to discover its outcome. */
export class XiaoyuHandoffClient {
  private taskId: string | null = null;
  private epoch = 0;
  private inflight: { selection: HandoffSelection; abort: AbortController; promise: Promise<HandoffOutcome> } | null = null;
  private attempted: HandoffSelection[] = [];
  constructor(private readonly deps: XiaoyuHandoffDeps) {}
  get busy() { return this.inflight !== null; }
  selectTask(taskId: string | null) {
    if (this.taskId === taskId) return;
    this.taskId = taskId;
    this.epoch++;
    this.inflight?.abort.abort();
    this.inflight = null;
  }
  dispose() { this.selectTask(null); this.attempted = []; }
  acceptAndSave(input: HandoffSelection): Promise<HandoffOutcome> {
    return this.start(input, true);
  }
  /** Read-only recovery still works when the old task's sources have changed. */
  recover(input: HandoffSelection): Promise<HandoffOutcome> {
    return this.start(input, false);
  }
  private start(input: HandoffSelection, write: boolean): Promise<HandoffOutcome> {
    const selection = snapshot(input);
    if (!selection) return Promise.resolve(outcome(input, "changed", "invalid_selection"));
    if (selection.taskId !== this.taskId) return Promise.resolve(outcome(selection, "changed", "task_changed"));
    if (this.inflight) return sameSelection(selection, this.inflight.selection) ? this.inflight.promise : Promise.resolve(outcome(selection, "changed", "in_flight"));
    const epoch = this.epoch, abort = new AbortController();
    const current = () => epoch === this.epoch && selection.taskId === this.taskId && !abort.signal.aborted;
    const operation = { selection, abort, promise: Promise.resolve(outcome(selection, "unknown")) };
    const run = async () => {
      if (!current()) return outcome(selection, "changed", "task_changed");
      let result: HandoffOutcome;
      try {
        const attempted = this.attempted.some(previous => sameSelection(previous, selection));
        if(write&&!attempted)result=await this.save(selection,abort.signal,current);
        else {
          result=await this.read(selection,abort.signal);
          // A new explicit confirmation may retry this known pre-write refusal.
          // Unknown outcomes, partial saves and pending work remain read-only.
          if(write&&result.status==="partial"&&!result.receipts.length&&selection.items.every(item=>
            item.form.module==="account"&&item.form.targetId===null&&result.steps.some(step=>step.draftId===item.draftId&&step.status==="failed"&&step.lastError==="segment_unknown")))
            result=await this.save(selection,abort.signal,current);
        }
      } catch { result = outcome(selection, "unknown", "execution_unavailable"); }
      if (!current()) return outcome(selection, "changed", "task_changed");
      try { await this.deps.refresh?.(selection.taskId); } catch { /* Only the verified execution read determines the outcome. */ }
      return current() ? result : outcome(selection, "changed", "task_changed");
    };
    // Deferring work also makes synchronous double-clicks share one operation.
    operation.promise = Promise.resolve().then(run).finally(() => { if (this.inflight === operation) this.inflight = null; });
    this.inflight = operation;
    return operation.promise;
  }
  private async request(url: string, signal: AbortSignal, body?: unknown): Promise<unknown> {
    signal.throwIfAborted();
    const response = await this.deps.fetch(url, { method: body === undefined ? "GET" : "POST", cache: "no-store", signal, ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) });
    signal.throwIfAborted();
    if (!response.ok) throw Error("request_unavailable");
    const value: unknown = await response.json();
    signal.throwIfAborted();
    return value;
  }
  private async read(selection: HandoffSelection, signal: AbortSignal): Promise<HandoffOutcome> {
    try { return readState(await this.request(`/api/copilot/tasks/${selection.taskId}/execution`, signal), selection); }
    catch { return outcome(selection, "unknown", "execution_unavailable"); }
  }
  private async save(selection: HandoffSelection, signal: AbortSignal, current: () => boolean): Promise<HandoffOutcome> {
    try { await this.deps.sync(); } catch { return outcome(selection, "changed", "sync_failed"); }
    if (!current()) return outcome(selection, "changed", "task_changed");
    // The existing atomic native save checks the complete reviewed snapshot
    // under its task lock. Multi-item confirmations retain the batch protocol.
    const customerBody = customerSaveBody(selection);
    if (customerBody !== null) return this.saveCustomer(selection, signal, current, customerBody);
    let task: unknown;
    try { task = await this.request(`/api/copilot/tasks/${selection.taskId}`, signal); }
    catch { return this.read(selection, signal); }
    if (!matchesTask(task, selection)) return outcome(selection, "changed", "task_changed");
    if (!current()) return outcome(selection, "changed", "task_changed");
    const path = `/api/copilot/tasks/${selection.taskId}/execution`, stepIds: string[] = [];
    try {
      for (const item of selection.items) {
        const step = await this.request(path, signal, { action: "propose", key: item.key, draftId: item.draftId, operation: "save" });
        if (!row(step) || typeof step.id !== "string" || !UUID.test(step.id) || step.draftId !== item.draftId || step.operation !== "save" || stepIds.includes(step.id) || step.payload !== undefined && !sameReviewedPayload(step.payload, item.form)) return outcome(selection, "changed", "proposal_changed");
        stepIds.push(step.id);
      }
      if (!current()) return outcome(selection, "changed", "task_changed");
      // Proposals are idempotent and do not write business records. Only a
      // potentially submitted grant makes later accepts read-only recovery.
      this.attempted.push(selection);
      await this.request(path, signal, { action: "grant", stepIds, confirmedIds: [...stepIds], mode: "ask_always", seconds: 900, maxActions: stepIds.length });
    } catch { /* A lost/partial response is reconciled only from persisted receipts. */ }
    return this.read(selection, signal);
  }
  private async saveCustomer(selection: HandoffSelection, signal: AbortSignal, current: () => boolean, body: string): Promise<HandoffOutcome> {
    const path = `/api/copilot/tasks/${selection.taskId}/execution`;
    this.attempted.push(selection);
    try {
      signal.throwIfAborted();
      const response = await this.deps.fetch(path, { method: "POST", cache: "no-store", signal,
        headers: { "Content-Type": "application/json" }, body });
      if(!response.ok)console.warn(`[xiaoyu-execution] ${JSON.stringify(executionFailureDiagnostic(response))}`);
      signal.throwIfAborted();
      const value: unknown = await response.json();
      if (!current()) return outcome(selection, "changed", "task_changed");
      const saved = response.ok ? customerSaveReceipt(value, selection) : null;
      if (saved) return saved;
      // Only named transactional refusals supply failure copy. Lost, malformed
      // and server-error responses always enter read-only receipt recovery.
      const refusal = customerSaveRefusal(value, response.status);
      if (refusal === "changed") return outcome(selection, "changed", "proposal_changed");
      if (refusal) {
        const recovered = await this.read(selection, signal);
        if (recovered.status === "completed") return recovered;
        if (refusal === "segment_unknown") this.attempted = this.attempted.filter(previous => !sameSelection(previous, selection));
        return { ...recovered, status: "partial", failure: refusal };
      }
    } catch { /* Unknown outcomes never trigger a second write. */ }
    return this.read(selection, signal);
  }
}
