import { readBusinessForm, type BusinessForm, type FormModule } from "../../domains/copilot/lib/business-form";
import type { AccessibleBusinessReceipt } from "../../domains/copilot/execution-domain";
import type { TaskDraft } from "../../domains/copilot/task-store";

export type FormHandoffDraft = Pick<TaskDraft, "id" | "key" | "contractVersion" | "text">;
export interface FormHandoffIdentity {
  readonly key: string;
  readonly draftId: string;
}
export type FormHandoffReadError = "unavailable" | "denied";
export type FormHandoffStepStatus = "pending" | "failed" | "succeeded" | "result_unavailable" | "proposal_unavailable";
export interface FormHandoffStep {
  readonly id: string;
  readonly draftId: string;
  readonly operation: "save" | "publish";
  readonly status: FormHandoffStepStatus;
  readonly form?: BusinessForm;
  readonly lastError?: string | null;
}
export interface FormHandoffReceipt {
  readonly id: string;
  readonly stepId: string;
  readonly result: AccessibleBusinessReceipt;
}
export interface FormHandoffExecutionState {
  readonly canPrepare: boolean;
  readonly completedCustomerDraftIds?: readonly string[];
  readonly steps: readonly FormHandoffStep[];
  readonly receipts: readonly FormHandoffReceipt[];
}
export type FormHandoffStatus = "checking" | "review" | "pending" | "failed" | "saved" | "unavailable";
export interface FormHandoffItem {
  readonly key: string;
  readonly draftId: string;
  readonly module: FormModule | null;
  readonly title: string;
  readonly form?: BusinessForm;
  readonly status: FormHandoffStatus;
  readonly stepId?: string;
  readonly receipt?: FormHandoffReceipt;
  readonly lastError?: string | null;
}
export interface FormHandoffView {
  readonly availability: "ready" | "loading" | "unavailable";
  readonly readError: FormHandoffReadError | null;
  readonly items: readonly FormHandoffItem[];
  readonly total: number;
  readonly savedCount: number;
  readonly pendingCount: number;
  readonly failedCount: number;
  readonly unavailableCount: number;
  readonly nextKey: string | null;
  readonly allSaved: boolean;
  readonly canPrepare: boolean;
}

function draftOrder(left: { readonly key: string }, right: { readonly key: string }): number {
  if (left.key < right.key) return -1;
  if (left.key > right.key) return 1;
  return 0;
}

function savedReceipt(step: FormHandoffStep, form: BusinessForm, receipts: readonly FormHandoffReceipt[]) {
  if (step.status !== "succeeded") return undefined;
  return receipts.find(receipt => receipt.stepId === step.id && receipt.result.operation === "save"
    && receipt.result.object.kind === form.module
    && (!form.targetId || receipt.result.object.id === form.targetId));
}

function handoffItem(draft: FormHandoffDraft, execution: FormHandoffExecutionState | null): FormHandoffItem {
  const identity = { key: draft.key, draftId: draft.id };
  let form: BusinessForm;
  try { form = readBusinessForm(draft.text); }
  catch { return { ...identity, module: null, title: "", status: "unavailable" }; }
  const title = [form.fields.name, form.fields.subject, form.fields.title]
    .find((value): value is string => typeof value === "string" && value.trim().length > 0);
  const item = { ...identity, module: form.module, title: title ?? "", form };
  if (!execution) return { ...item, status: "checking" };
  const step = execution.steps.find(row => row.draftId === draft.id && row.operation === "save");
  if (!step) return { ...item, status: execution.canPrepare ? "review" : "unavailable" };
  const receipt = savedReceipt(step, form, execution.receipts);
  if (receipt) return { ...item, status: "saved", stepId: step.id, receipt };
  if (!execution.canPrepare || !step.form || (step.status !== "pending" && step.status !== "failed"))
    return { ...item, status: "unavailable", stepId: step.id };
  return { ...item, status: step.status, stepId: step.id, lastError: step.lastError };
}

/** Display projection of freshly authorized drafts and execution reads. Draft
 * sync and assistant claims never establish a saved item. Historical receipts
 * prove the original save, not the current business field values. */
export function taskFormHandoff(
  drafts: readonly FormHandoffDraft[],
  execution: FormHandoffExecutionState | null,
  readError: FormHandoffReadError | null = null,
): FormHandoffView {
  // Do not retain private titles, fields or cached receipts after a failed read.
  const items = readError ? [] : drafts.filter(draft => {
    if(draft.contractVersion!=="business-form/1")return false;
    try{const form=readBusinessForm(draft.text);return !(form.module==="visit"&&form.fields.action==="publish_report");}
    catch{return true;}
  })
    .slice().sort(draftOrder).map(draft => handoffItem(draft, execution));
  return handoffView(items, execution, readError, !readError && !!execution?.canPrepare);
}

function handoffView(
  items: readonly FormHandoffItem[],
  execution: FormHandoffExecutionState | null,
  readError: FormHandoffReadError | null,
  canPrepare: boolean,
): FormHandoffView {
  const availability = readError ? "unavailable" : execution ? "ready" : "loading";
  const savedCount = items.filter(item => item.status === "saved").length;
  return {
    availability,
    readError,
    items,
    total: items.length,
    savedCount,
    pendingCount: items.filter(item => item.status === "pending").length,
    failedCount: items.filter(item => item.status === "failed").length,
    unavailableCount: items.filter(item => item.status === "unavailable").length,
    nextKey: items.find(item => item.status !== "saved")?.key ?? null,
    allSaved: availability === "ready" && items.length > 0 && savedCount === items.length,
    canPrepare,
  };
}

/** Recover only the known queue identities after its source-bound task content
 * is withheld. A fresh execution read may expose safe receipts, never old form
 * fields. This projection cannot authorize another write or discover drafts. */
export function taskFormHandoffRecovery(
  identities: readonly FormHandoffIdentity[],
  execution: FormHandoffExecutionState | null,
  readError: FormHandoffReadError | null = null,
): FormHandoffView {
  // A fresh page has no cached queue. The server may return only the opaque
  // current customer draft identities whose complete save receipts it verified.
  const currentIdentities = execution?.completedCustomerDraftIds?.length
    ? execution.completedCustomerDraftIds.map(draftId => identities.find(item => item.draftId === draftId) ?? {key:draftId,draftId}) : identities;
  const items: FormHandoffItem[] = readError ? [] : currentIdentities.slice().sort(draftOrder).map(identity => {
    const item = { key: identity.key, draftId: identity.draftId, module: null, title: "" };
    if (!execution) return { ...item, status: "checking" };
    const step = execution?.steps.find(row => row.draftId === identity.draftId
      && row.operation === "save" && row.status === "succeeded");
    const receipt = step && execution?.receipts.find(row => row.stepId === step.id && row.result.operation === "save");
    if (step && receipt) return { ...item, status: "saved", stepId: step.id, receipt };
    return { ...item, status: "unavailable" };
  });
  return handoffView(items, execution, readError, false);
}
