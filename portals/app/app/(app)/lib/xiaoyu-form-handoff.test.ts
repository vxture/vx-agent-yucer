import assert from "node:assert/strict";
import { test } from "node:test";
import type { BusinessForm } from "../../domains/copilot/lib/business-form";
import {
  taskFormHandoff,
  taskFormHandoffRecovery,
  type FormHandoffDraft,
  type FormHandoffExecutionState,
  type FormHandoffReceipt,
  type FormHandoffStep,
} from "./xiaoyu-form-handoff";

const target = "a0000000-0000-4000-a000-000000000001";
function form(patch: Partial<BusinessForm> = {}): BusinessForm {
  return { module: "segment", targetId: null, baseVersion: null, fields: { name: "Market" }, manualFields: [], sources: [], ...patch };
}
function draft(key: string, id = `${key}-v1`, value = form()): FormHandoffDraft {
  return { key, id, contractVersion: "business-form/1", text: JSON.stringify(value) };
}
function step(row: FormHandoffDraft, patch: Partial<FormHandoffStep> = {}): FormHandoffStep {
  return { id: `${row.id}-save`, draftId: row.id, operation: "save", status: "pending", form: JSON.parse(row.text), ...patch };
}
function receipt(row: FormHandoffStep, patch: Partial<FormHandoffReceipt["result"]> = {}): FormHandoffReceipt {
  return { id: `${row.id}-receipt`, stepId: row.id,
    result: { operation: "save", object: { kind: "segment", id: target }, version: "v1", href: `/segment/${target}`, ...patch } };
}
function execution(steps: FormHandoffStep[] = [], receipts: FormHandoffReceipt[] = [], canPrepare = true): FormHandoffExecutionState {
  return { steps, receipts, canPrepare };
}

test("the two-form queue keeps key order when an edited draft moves to the front of a task read", () => {
  const first = draft("a_customer"), second = draft("b_plan");
  const notes: FormHandoffDraft = { id: "notes", key: "notes", contractVersion: "private-notes/1", text: "Private note" };
  const view = taskFormHandoff([second, notes, first], execution());
  assert.deepEqual(view.items.map(item => item.key), [first.key, second.key]);
  assert.equal(view.total, 2);
  assert.equal(view.nextKey, first.key);
  assert.equal(view.allSaved, false);
  assert.deepEqual(taskFormHandoff([first, second], execution()).items, view.items);
});

test("execution loading and an empty queue never report completed business writes", () => {
  const view = taskFormHandoff([draft("a")], null);
  assert.equal(view.availability, "loading");
  assert.equal(view.items[0]?.status, "checking");
  assert.equal(view.savedCount, 0);
  assert.equal(view.canPrepare, false);
  assert.equal(view.allSaved, false);
  assert.equal(taskFormHandoff([], execution()).allSaved, false);
});

test("one persisted save advances to the remaining item and only both receipts complete the queue", () => {
  const first = draft("a_customer"), second = draft("b_plan");
  const saved = step(first, { status: "succeeded" }), pending = step(second);
  const partial = taskFormHandoff([second, first], execution([saved, pending], [receipt(saved)]));
  assert.deepEqual(partial.items.map(item => item.status), ["saved", "pending"]);
  assert.equal(partial.savedCount, 1);
  assert.equal(partial.pendingCount, 1);
  assert.equal(partial.nextKey, second.key);
  assert.equal(partial.allSaved, false);
  const savedSecond = { ...pending, status: "succeeded" as const };
  const complete = taskFormHandoff([first, second], execution([saved, savedSecond], [receipt(saved), receipt(savedSecond)]));
  assert.equal(complete.savedCount, 2);
  assert.equal(complete.nextKey, null);
  assert.equal(complete.allSaved, true);
});

test("a new draft version cannot inherit the old save or pending authorization", () => {
  const old = draft("a"), revised = draft("a", "a-v2", form({ fields: { name: "Corrected market" } }));
  const saved = step(old, { status: "succeeded" });
  for (const oldStep of [saved, step(old)]) {
    const view = taskFormHandoff([revised], execution([oldStep], [receipt(saved)]));
    assert.equal(view.items[0]?.status, "review");
    assert.equal(view.items[0]?.stepId, undefined);
    assert.equal(view.items[0]?.receipt, undefined);
    assert.equal(view.savedCount, 0);
    assert.equal(view.allSaved, false);
  }
});

test("an accessible historical receipt retains its update warning in recovery without reviving private fields", () => {
  const row=draft("a"), saved=step(row,{status:"succeeded",form:undefined});
  const historical=receipt(saved,{recordUpdated:true});
  const view=taskFormHandoffRecovery([{key:row.key,draftId:row.id}],execution([saved],[historical],false));
  assert.equal(view.allSaved,true);
  assert.equal(view.items[0]?.receipt?.result.recordUpdated,true);
  assert.equal(view.items[0]?.receipt?.result.version,"v1");
  assert.equal(view.items[0]?.form,undefined);
  assert.equal(view.items[0]?.title,"");
  assert.equal(view.canPrepare,false);
  assert.equal(taskFormHandoffRecovery([{key:row.key,draftId:row.id}],execution([saved],[historical],false),"denied").items.length,0);
});

test("revoked result access remains unavailable even if the caller still has an old receipt", () => {
  const row = draft("a"), saved = step(row, { status: "succeeded" });
  const revoked = { ...saved, status: "result_unavailable" as const };
  const view = taskFormHandoff([row], execution([revoked], [receipt(saved)]));
  assert.equal(view.items[0]?.status, "unavailable");
  assert.equal(view.items[0]?.receipt, undefined);
  assert.equal(view.unavailableCount, 1);
  assert.equal(view.allSaved, false);
});

test("a denied or failed execution read clears cached private content instead of marking it saved", () => {
  const row = draft("a"), saved = step(row, { status: "succeeded" });
  for (const error of ["denied", "unavailable"] as const) {
    const view = taskFormHandoff([row], execution([saved], [receipt(saved)]), error);
    assert.equal(view.availability, "unavailable");
    assert.equal(view.readError, error);
    assert.deepEqual(view.items, []);
    assert.equal(view.savedCount, 0);
    assert.equal(view.nextKey, null);
    assert.equal(view.canPrepare, false);
    assert.equal(view.allSaved, false);
  }
});

test("an expired proposal, an unreadable proposal and a missing success receipt cannot become ready saves", () => {
  const row = draft("a");
  for (const invalid of [step(row, { status: "proposal_unavailable" }), step(row, { form: undefined }), step(row, { status: "succeeded" })]) {
    const view = taskFormHandoff([row], execution([invalid]));
    assert.equal(view.items[0]?.status, "unavailable");
    assert.equal(view.allSaved, false);
    assert.equal(view.pendingCount, 0);
  }
});

test("a partial failure remains on its own item while a later success stays completed", () => {
  const first = draft("a"), second = draft("b");
  const failed = step(first, { status: "failed", lastError: "invalid_form_fields" }), saved = step(second, { status: "succeeded" });
  const view = taskFormHandoff([first, second], execution([failed, saved], [receipt(saved)]));
  assert.equal(view.failedCount, 1);
  assert.equal(view.savedCount, 1);
  assert.equal(view.nextKey, first.key);
  assert.equal(view.items[0]?.lastError, "invalid_form_fields");
  assert.equal(view.items[1]?.status, "saved");
  assert.equal(view.allSaved, false);
});

test("publishing and mismatched result identities do not count as saving the current form", () => {
  const row = draft("a", "a-v1", form({ targetId: target, baseVersion: "v1" }));
  const saved = step(row, { status: "succeeded" });
  const published = { ...saved, operation: "publish" as const };
  assert.equal(taskFormHandoff([row], execution([published], [receipt(published, { operation: "publish" })])).savedCount, 0);
  const wrongReceipts = [
    receipt(saved, { operation: "publish" }),
    receipt(saved, { object: { kind: "account", id: target } }),
    receipt(saved, { object: { kind: "segment", id: "a0000000-0000-4000-a000-000000000002" } }),
    { ...receipt(saved), stepId: "another-step" },
  ];
  for (const wrong of wrongReceipts) {
    const view = taskFormHandoff([row], execution([saved], [wrong]));
    assert.equal(view.items[0]?.status, "unavailable");
    assert.equal(view.savedCount, 0);
  }
});

test("visit report publication never enters the save handoff queue or inherits a save receipt", () => {
  const publication = draft("a_publication", "publication-v1", form({ module: "visit", targetId: target,
    fields: { action: "publish_report", reportId: target, blockIds: ["selected-business-result"] } }));
  const preparation = draft("b_preparation", "preparation-v1", form({ module: "visit", targetId: target,
    fields: { action: "confirm_plan", planRevisionId: target } }));
  const ordinary = draft("c_customer");
  const saved = step(publication, { status: "succeeded" });
  const published = step(publication, { operation: "publish", status: "succeeded" });
  for (const state of [null, execution(), execution([step(publication)]), execution([saved], [receipt(saved, { object: { kind: "visit", id: target } })]),
    execution([published], [receipt(published, { operation: "publish", object: { kind: "visit", id: target } })])]) {
    const only = taskFormHandoff([publication], state);
    assert.equal(only.total, 0); assert.equal(only.savedCount, 0); assert.equal(only.nextKey, null); assert.equal(only.allSaved, false);
    const mixed = taskFormHandoff([publication, preparation, ordinary], state);
    assert.deepEqual(mixed.items.map(item => item.key), [preparation.key, ordinary.key]);
    assert.equal(mixed.total, 2); assert.equal(mixed.savedCount, 0);
  }
});

test("invalid forms stay visible as unavailable queue items without exposing their raw content", () => {
  const broken = { ...draft("a"), text: "private invalid payload" };
  const view = taskFormHandoff([broken, draft("b")], execution());
  assert.equal(view.total, 2);
  assert.equal(view.unavailableCount, 1);
  assert.equal(view.items[0]?.title, "");
  assert.equal(view.items[0]?.form, undefined);
  assert.equal(view.nextKey, broken.key);
  assert.equal(view.allSaved, false);
});

test("an inactive task preserves verified receipts but offers no pending write", () => {
  const first = draft("a"), second = draft("b"), saved = step(first, { status: "succeeded" });
  const view = taskFormHandoff([first, second], execution([saved, step(second)], [receipt(saved)], false));
  assert.equal(view.items[0]?.status, "saved");
  assert.equal(view.items[1]?.status, "unavailable");
  assert.equal(view.canPrepare, false);
  assert.equal(view.allSaved, false);
  assert.equal(taskFormHandoff([first], execution([saved], [receipt(saved)], false)).allSaved, true);
});

test("recovery preserves the known two-item queue while exposing only safe result identities", () => {
  const first = draft("a"), second = draft("b"), saved = step(first, { status: "succeeded" });
  const identities = [{ key: second.key, draftId: second.id }, { key: first.key, draftId: first.id }];
  const view = taskFormHandoffRecovery(identities, execution([saved, step(second)], [receipt(saved)]));
  assert.deepEqual(view.items.map(item => [item.key, item.status]), [[first.key, "saved"], [second.key, "unavailable"]]);
  assert.equal(view.total, 2);
  assert.equal(view.savedCount, 1);
  assert.equal(view.unavailableCount, 1);
  assert.equal(view.nextKey, second.key);
  assert.equal(view.allSaved, false);
  assert.equal(view.canPrepare, false);
  for (const item of view.items) {
    assert.equal(item.module, null);
    assert.equal(item.title, "");
    assert.equal(Object.hasOwn(item, "form"), false);
    assert.equal(Object.hasOwn(item, "lastError"), false);
  }
  assert.deepEqual(identities.map(identity => identity.key), [second.key, first.key]);
});

test("recovery accepts all matching known receipts but never discovers items from execution steps", () => {
  const first = draft("a"), second = draft("b"), extra = draft("c");
  const saved = [first, second, extra].map(row => step(row, { status: "succeeded" }));
  const view = taskFormHandoffRecovery(
    [first, second].map(row => ({ key: row.key, draftId: row.id })),
    execution(saved, saved.map(row => receipt(row))),
  );
  assert.equal(view.total, 2);
  assert.equal(view.savedCount, 2);
  assert.equal(view.nextKey, null);
  assert.equal(view.allSaved, true);
  assert.equal(view.canPrepare, false);
  assert.equal(taskFormHandoffRecovery([], execution(saved, saved.map(row => receipt(row)))).allSaved, false);
  assert.equal(taskFormHandoffRecovery([], execution(saved, saved.map(row => receipt(row)))).total, 0);
});

test("recovery rejects old draft versions, revoked results, proposals and failed steps", () => {
  const row = draft("a"), saved = step(row, { status: "succeeded" });
  const identity = [{ key: row.key, draftId: row.id }];
  const unavailable = [
    { ...saved, draftId: "old-version" },
    step(row, { status: "result_unavailable" }),
    step(row, { status: "proposal_unavailable" }),
    step(row, { status: "failed", lastError: "private error" }),
    step(row),
    { ...saved, operation: "publish" as const },
  ];
  for (const invalid of unavailable) {
    const view = taskFormHandoffRecovery(identity, execution([invalid], [receipt(saved)]));
    assert.equal(view.items[0]?.status, "unavailable");
    assert.equal(view.items[0]?.receipt, undefined);
    assert.equal(view.savedCount, 0);
    assert.equal(view.unavailableCount, 1);
    assert.equal(view.nextKey, row.key);
    assert.equal(view.allSaved, false);
  }
});

test("recovery requires both an exact save step and its fresh safe save receipt", () => {
  const row = draft("a"), saved = step(row, { status: "succeeded", form: undefined });
  const identity = [{ key: row.key, draftId: row.id }];
  const invalidReceipts = [
    [],
    [{ ...receipt(saved), stepId: "another-step" }],
    [receipt(saved, { operation: "publish" })],
  ];
  for (const receipts of invalidReceipts) {
    const view = taskFormHandoffRecovery(identity, execution([saved], receipts));
    assert.equal(view.savedCount, 0);
    assert.equal(view.items[0]?.status, "unavailable");
    assert.equal(view.allSaved, false);
  }
  const safe = receipt(saved, { object: { kind: "account", id: target } });
  const view = taskFormHandoffRecovery(identity, execution([saved], [safe], false));
  assert.equal(view.items[0]?.status, "saved");
  assert.equal(view.items[0]?.receipt?.id, safe.id);
  assert.equal(view.items[0]?.module, null);
  assert.equal(view.allSaved, true);
  assert.equal(view.canPrepare, false);
});

test("recovery loading and read rejection never restore cached completion or private content", () => {
  const row = draft("a"), saved = step(row, { status: "succeeded" });
  const identity = [{ key: row.key, draftId: row.id }];
  const loading = taskFormHandoffRecovery(identity, null);
  assert.equal(loading.availability, "loading");
  assert.equal(loading.items[0]?.status, "checking");
  assert.equal(loading.unavailableCount, 0, "a pending read is not a failed save or a review refusal");
  assert.equal(loading.total, 1);
  assert.equal(loading.savedCount, 0);
  assert.equal(loading.allSaved, false);
  for (const error of ["denied", "unavailable"] as const) {
    const view = taskFormHandoffRecovery(identity, execution([saved], [receipt(saved)]), error);
    assert.equal(view.availability, "unavailable");
    assert.equal(view.readError, error);
    assert.deepEqual(view.items, []);
    assert.equal(view.total, 0);
    assert.equal(view.savedCount, 0);
    assert.equal(view.nextKey, null);
    assert.equal(view.allSaved, false);
    assert.equal(view.canPrepare, false);
  }
});

test("a fresh page recovers only server-verified current customer result identities without old titles or fields", () => {
  const row=draft("private-customer-name"), saved=step(row,{status:"succeeded",form:undefined});
  const state={...execution([saved],[receipt(saved,{object:{kind:"account",id:target}})],false),completedCustomerDraftIds:[row.id]};
  const view=taskFormHandoffRecovery([],state);
  assert.equal(view.allSaved,true);assert.equal(view.total,1);assert.equal(view.items[0]!.title,"");
  assert.equal(view.items[0]!.form,undefined);assert.equal(view.items[0]!.receipt!.id,state.receipts[0]!.id);
  assert.equal(view.canPrepare,false);
  assert.equal(taskFormHandoffRecovery([],{...state,receipts:[]}).allSaved,false,"identities alone are not proof of a save");
  assert.equal(taskFormHandoffRecovery([],state,"denied").items.length,0);
});
