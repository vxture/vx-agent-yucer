import assert from "node:assert/strict";
import {test} from "node:test";
import {formReviewHttp} from "./handler";
import {InMemoryTaskStore} from "../../../../../domains/copilot/task-store";
import type {TaskContext} from "../../../../../domains/copilot/task-service";
import {PERM_CODES} from "../../../../../authz/catalog";
import {EMPTY_ENTITLEMENT} from "../../../../../entitlement/types";
import type {AppSession} from "../../../../../(app)/lib/session";
async function fixture(){
  const store=new InMemoryTaskStore(),workspaceId=crypto.randomUUID(),sub="reviewer",scope={workspaceId,actorSub:sub};
  const context={workspaceId,sub,store,holder:{permissions:new Set(PERM_CODES)},entitlement:{...EMPTY_ENTITLEMENT,workspace_id:workspaceId,product:"yucer",tier:"enterprise"},source:async()=>null} as unknown as TaskContext;
  context.refresh=async()=>context;
  const t=await store.create(scope,"Private task","xiaoyu/1",[],crypto.randomUUID());
  return {context,store,scope,t,session:{} as AppSession};
}
test("form catalogs refuse missing, foreign and revoked private tasks before or after resolving names",async()=>{
  assert.equal((await formReviewHttp(crypto.randomUUID(),async()=>null)).status,403);
  const f=await fixture();let calls=0;
  const load=async()=>{calls++;return {secret:{labels:{private:"Private name"},options:{}}};};
  assert.equal((await formReviewHttp(crypto.randomUUID(),async()=>f,load)).status,404);assert.equal(calls,0);
  const foreign={...f,context:{...f.context,sub:"other",refresh:async()=>({...f.context,sub:"other"})}};
  assert.equal((await formReviewHttp(f.t.id,async()=>foreign,load)).status,404);
  const revoked=await formReviewHttp(f.t.id,async()=>f,async()=>{f.context.refresh=async()=>null;return load();});
  assert.equal(revoked.status,403);assert.doesNotMatch(await revoked.text(),/Private name/);
});
test("form catalogs reject a changed draft, hide backend details and deliver fresh names with no-store",async()=>{
  const f=await fixture();
  const changed=await formReviewHttp(f.t.id,async()=>f,async()=>{await f.store.mutate(f.scope,f.t.id,f.t.revision,{ruleVersion:"xiaoyu/1",draft:{key:"note",text:"Changed"}});return {};});
  assert.equal(changed.status,409);
  const failure=await formReviewHttp(f.t.id,async()=>f,async()=>{throw Error("private backend details");});
  assert.equal(failure.status,503);assert.doesNotMatch(await failure.text(),/private backend details/);
  const ok=await formReviewHttp(f.t.id,async()=>f,async()=>({customer:{labels:{size:"Medium business"},options:{}}}));
  assert.equal(ok.status,200);assert.match(ok.headers.get("cache-control")!,/no-store/);
  assert.equal((await ok.json()).catalogs.customer.labels.size,"Medium business");
});

async function previewFixture() {
  const f = await fixture(), accountId = crypto.randomUUID(), otherAccountId = crypto.randomUUID();
  const form = { module: "contract", targetId: null, baseVersion: null, fields: { action: "create", name: "Unfinished contract", accountId }, manualFields: [], sources: [] };
  await f.store.mutate(f.scope, f.t.id, f.t.revision, { ruleVersion: "xiaoyu/1", draft: { key: "contract", text: JSON.stringify(form), contractVersion: "business-form/1" } });
  const bundle = (await f.store.load(f.scope, f.t.id, true))!, draft = bundle.drafts.find(item => item.key === "contract")!;
  const sources = new Map([accountId, otherAccountId].map(id => [id, { kind: "account" as const, id, version: "account/1" }]));
  f.context.source = async object => sources.get(object.id) ?? null;
  const request = (value: unknown, headers: Record<string, string> = {}) => new Request("http://localhost:4060/api/copilot/tasks/preview/forms", { method: "POST", headers: { origin: "http://localhost:4060", "content-type": "application/json", ...headers }, body: JSON.stringify(value) });
  const input = { key: "contract", draftId: draft.id, fields: { accountId: otherAccountId, opportunityId: null } };
  return { ...f, accountId, otherAccountId, form, bundle, draft, sources, request, input };
}

test("unsaved settlement preview validates fields and returns new parent candidates without preparing or saving the incomplete draft", async () => {
  const { formReviewPreviewHttp } = await import("./handler"), f = await previewFixture();
  let calls = 0;
  const response = await formReviewPreviewHttp(f.request(f.input), f.t.id, async () => f, async (_session, bundle) => {
    calls++;
    assert.equal(bundle.drafts.length, 1);
    const preview = JSON.parse(bundle.drafts[0]!.text);
    assert.equal(preview.fields.accountId, f.otherAccountId); assert.equal(preview.fields.action, "create");
    assert.equal(preview.targetId, null); assert.equal(preview.fields.contractNo, undefined);
    assert.ok(preview.manualFields.includes("accountId"));
    return { contract: { labels: { [f.otherAccountId]: "New customer" }, options: { opportunities: [{ value: "new-deal", label: "New customer's opportunity" }] } } };
  });
  assert.equal(response.status, 200); assert.equal(calls, 1); assert.match(response.headers.get("cache-control")!, /private, no-store/);
  const result = await response.json(); assert.equal(result.revision, f.bundle.task.revision); assert.equal(result.catalogs.contract.labels[f.otherAccountId], "New customer");
  const saved = (await f.store.load(f.scope, f.t.id, true))!;
  assert.equal(saved.task.revision, f.bundle.task.revision); assert.equal(saved.drafts[0]!.text, f.draft.text);
});

test("unsaved preview requires same-origin bounded JSON before access resolution", async () => {
  const { formReviewPreviewHttp } = await import("./handler"), f = await previewFixture();
  let calls = 0;
  const resolve = async () => { calls++; return f; };
  assert.equal((await formReviewPreviewHttp(f.request(f.input, { origin: "https://foreign.invalid" }), f.t.id, resolve)).status, 403);
  assert.equal((await formReviewPreviewHttp(f.request(f.input, { "sec-fetch-site": "cross-site" }), f.t.id, resolve)).status, 403);
  assert.equal((await formReviewPreviewHttp(f.request(f.input, { "content-length": "40000" }), f.t.id, resolve)).status, 413);
  assert.equal((await formReviewPreviewHttp(f.request({ ...f.input, text: "x".repeat(40000) }), f.t.id, resolve)).status, 413);
  const malformed = new Request("http://localhost:4060/api/copilot/tasks/preview/forms", { method: "POST", headers: { origin: "http://localhost:4060" }, body: "{" });
  assert.equal((await formReviewPreviewHttp(malformed, f.t.id, resolve)).status, 400); assert.equal(calls, 0);
});

test("preview cannot change action, target, private draft identity, frozen fields, ownership or execute through extra input", async () => {
  const { formReviewPreviewHttp } = await import("./handler"), f = await previewFixture();
  let loaded = 0;
  const load = async () => { loaded++; return {}; };
  for (const input of [{ ...f.input, draftId: crypto.randomUUID() }, { ...f.input, key: "foreign" }])
    assert.equal((await formReviewPreviewHttp(f.request(input), f.t.id, async () => f, load)).status, 409);
  for (const input of [{ ...f.input, targetId: crypto.randomUUID() }, { ...f.input, action: "execute" }, { ...f.input, fields: { action: "renew" } }, { ...f.input, fields: { renewedFromContractId: crypto.randomUUID() } }, { ...f.input, fields: { termEnd: "2026-02-30" } }])
    assert.ok([400, 409].includes((await formReviewPreviewHttp(f.request(input), f.t.id, async () => f, load)).status));
  const foreign = { ...f, context: { ...f.context, sub: "different-member", refresh: async () => ({ ...f.context, sub: "different-member" }) } };
  assert.equal((await formReviewPreviewHttp(f.request(f.input), f.t.id, async () => foreign, load)).status, 404);
  assert.equal((await formReviewPreviewHttp(f.request(f.input), f.t.id, async () => null, load)).status, 403);
  assert.equal(loaded, 0);
});

test("preview source changes, unavailable candidate parents, task races and revoked access suppress all resolved names", async () => {
  const { formReviewPreviewHttp } = await import("./handler");
  for (const failure of ["source", "candidate_missing", "revision", "revoked", "identity"] as const) {
    const f = await previewFixture();
    if (failure === "candidate_missing") f.sources.delete(f.otherAccountId);
    const result = await formReviewPreviewHttp(f.request(f.input), f.t.id, async () => f, async () => {
      if (failure === "source") f.sources.set(f.otherAccountId, { kind: "account", id: f.otherAccountId, version: "account/2" });
      if (failure === "revision") await f.store.mutate(f.scope, f.t.id, f.bundle.task.revision, { ruleVersion: "xiaoyu/1", draft: { key: "note", text: "Concurrent change" } });
      if (failure === "revoked") f.context.refresh = async () => null;
      if (failure === "identity") f.context.refresh = async () => ({ ...f.context, sub: "changed-member" });
      return { contract: { labels: { private: "Sensitive resolved label" }, options: {} } };
    });
    assert.equal(result.status, failure === "candidate_missing" ? 404 : failure === "revoked" || failure === "identity" ? 403 : 409);
    assert.doesNotMatch(await result.text(), /Sensitive resolved label/);
  }
});

test("preview refuses stale stored form sources even when those refs are absent from the task's ordinary list", async () => {
  const { formReviewPreviewHttp } = await import("./handler"), f = await previewFixture();
  const sources = [{ kind: "account", id: f.accountId, version: "obsolete" }];
  await f.store.mutate(f.scope, f.t.id, f.bundle.task.revision, { ruleVersion: "xiaoyu/1", draft: { key: "contract", text: JSON.stringify({ ...f.form, sources }), contractVersion: "business-form/1" } });
  const draft = (await f.store.load(f.scope, f.t.id, true))!.drafts.find(item => item.key === "contract")!;
  let loaded = 0;
  const result = await formReviewPreviewHttp(f.request({ ...f.input, draftId: draft.id }), f.t.id, async () => f, async () => { loaded++; return {}; });
  assert.equal(result.status, 409); assert.equal(loaded, 0);
});

test("review catalog reads private content once and keeps fresh checks on both sides of the lookup", async () => {
  const f = await fixture(), load = f.store.load.bind(f.store);
  let contentReads = 0, identityReads = 0, lookupIdentityReads = 0, loaded = false;
  f.store.load = async (scope, id, content) => {
    if (content) contentReads++;
    return load(scope, id, content);
  };
  f.context.refresh = async () => { identityReads++; return f.context; };
  const response = await formReviewHttp(f.t.id, async () => f, async (_session, bundle) => {
    loaded = true;
    lookupIdentityReads = identityReads;
    assert.equal(bundle.task.id, f.t.id);
    return { customer: { labels: { name: "Current company" }, options: {} } };
  });
  assert.equal(response.status, 200); assert.equal(loaded, true);
  assert.equal(contentReads, 1); assert.equal(identityReads, 2); assert.equal(lookupIdentityReads, 1);
  assert.equal((await response.json()).catalogs.customer.labels.name, "Current company");
});

test("a source revoked during choice lookup suppresses all catalog labels", async () => {
  const f = await fixture(), source = { kind: "account" as const, id: crypto.randomUUID(), version: "v1" };
  await f.store.mutate(f.scope, f.t.id, f.t.revision, { ruleVersion: "xiaoyu/1", references: [{ ...source, role: "target" }] });
  let available = true;
  f.context.source = async () => available ? source : null;
  const response = await formReviewHttp(f.t.id, async () => f, async () => {
    available = false;
    return { customer: { labels: { private: "Hidden company" }, options: {} } };
  });
  assert.equal(response.status, 404); assert.doesNotMatch(await response.text(), /Hidden company/);
});
