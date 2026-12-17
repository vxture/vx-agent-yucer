import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { XiaoyuHandoffClient, type HandoffReviewItem, type HandoffSelection, type HandoffStep, type HandoffReceipt } from "./xiaoyu-handoff-client";

function item(key = "market"): HandoffReviewItem {
  return { key, draftId: randomUUID(), form: { module: "segment", targetId: null, baseVersion: null, fields: { name: `Reviewed ${key}`, priority: 1, status: "active" }, manualFields: [], sources: [] } };
}
function fixture(items = [item()]) {
  const taskId = randomUUID(), selection: HandoffSelection = { taskId, items };
  const task = { task: { id: taskId, status: "active" }, drafts: items.map(item => ({ id: item.draftId, key: item.key, text: JSON.stringify(item.form), contractVersion: "business-form/1" })) };
  const steps: HandoffStep[] = [], receipts: HandoffReceipt[] = [];
  const calls: { url: string; method: string; body: Record<string, unknown>; signal?: AbortSignal | null }[] = [];
  let syncs = 0, refreshes = 0;
  let sync: (() => Promise<void>) | undefined;
  let hook: ((call: typeof calls[number]) => Promise<Response | undefined>) | undefined;
  const save = (step: HandoffStep) => {
    steps[steps.indexOf(step)] = { ...step, status: "succeeded" };
    const selected = items.find(item => item.draftId === step.draftId)!;
    receipts.push({ id: randomUUID(), stepId: step.id, result: { object: { kind: selected.form.module, id: selected.form.targetId ?? randomUUID() }, version: "version-after-save", operation: "save", href: "/segment/saved" } });
  };
  const client = new XiaoyuHandoffClient({
    fetch: async (url, init) => {
      const call = { url, method: init?.method ?? "GET", body: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>, signal: init?.signal };
      calls.push(call);
      const overridden = await hook?.(call);
      if (overridden) return overridden;
      if (call.method === "GET") return Response.json(url.endsWith("/execution") ? { steps, receipts } : task);
      if (call.body.action === "native_save") {
        const selected = items.find(item => item.draftId === call.body.draftId && item.key === call.body.key);
        const draft = task.drafts.find(draft => draft.id === call.body.draftId);
        try { assert.ok(selected && draft); assert.deepEqual(JSON.parse(draft.text), call.body.reviewedForm); }
        catch { return Response.json({code:"COPILOT_EXECUTION_NATIVE_FORM_CHANGED"},{status:409}); }
        const step: HandoffStep = {id:randomUUID(),draftId:selected.draftId,operation:"save",status:"pending"};
        steps.push(step); save(step);
        return Response.json({...receipts.at(-1)!,taskId});
      }
      if (call.body.action === "propose") {
        const existing = steps.find(step => step.draftId === call.body.draftId && step.operation === "save");
        const step: HandoffStep = existing ?? { id: randomUUID(), draftId: String(call.body.draftId), operation: "save", status: "pending" };
        if (!existing) steps.push(step);
        return Response.json(step);
      }
      if (call.body.action === "grant") {
        for (const id of call.body.stepIds as string[]) save(steps.find(step => step.id === id)!);
        return Response.json({ state: "succeeded" });
      }
      throw Error("unexpected_mutation");
    },
    sync: async () => { syncs++; await sync?.(); },
    refresh: async () => { refreshes++; },
  });
  client.selectTask(taskId);
  return { client, selection, task, calls, steps, receipts, save, setSync: (next: typeof sync) => { sync = next; }, setHook: (next: typeof hook) => { hook = next; }, counts: () => ({ syncs, refreshes }) };
}

test("accept saves only the reviewed selected forms and confirms the exact save steps", async () => {
  const f = fixture([item("market"), item("strategy")]);
  f.task.drafts.push({ id: randomUUID(), key: "unselected", text: JSON.stringify(item().form), contractVersion: "business-form/1" });
  const result = await f.client.acceptAndSave(f.selection);
  assert.equal(result.status, "completed");
  assert.equal(result.receipts.length, 2);
  assert.deepEqual(f.calls.filter(call => call.body.action === "propose").map(call => call.body), f.selection.items.map(item => ({ action: "propose", key: item.key, draftId: item.draftId, operation: "save" })));
  const grant = f.calls.find(call => call.body.action === "grant")!.body;
  assert.deepEqual(grant, { action: "grant", stepIds: f.steps.map(step => step.id), confirmedIds: f.steps.map(step => step.id), mode: "ask_always", seconds: 900, maxActions: 2 });
  assert.ok(f.calls.every(call => call.method !== "PATCH" && call.body.action !== "execute" && call.body.operation !== "publish"));
  assert.deepEqual(f.calls.map(call => call.method), ["GET", "POST", "POST", "POST", "GET"]);
  assert.deepEqual(f.counts(), { syncs: 1, refreshes: 1 });
});

test("selection limits, duplicate keys or IDs and an unbound task never write", async () => {
  const f = fixture();
  const first = f.selection.items[0]!;
  const invalid: HandoffSelection[] = [
    { ...f.selection, items: [] },
    { ...f.selection, items: Array.from({ length: 21 }, (_, index) => item(`form${index}`)) },
    { ...f.selection, items: [first, { ...item(), key: first.key }] },
    { ...f.selection, items: [first, { ...item("other"), draftId: first.draftId }] },
    { ...f.selection, items: [{ ...first, key: "unsafe/key" }] },
    { ...f.selection, taskId: randomUUID() },
  ];
  for (const selection of invalid) assert.equal((await f.client.acceptAndSave(selection)).status, "changed");
  assert.equal(f.calls.length, 0);
  assert.equal(f.counts().syncs, 0);
});

test("passive recovery preserves a historical save warning without submitting another write", async () => {
  const f=fixture(), row=f.selection.items[0]!;
  const step={id:randomUUID(),draftId:row.draftId,operation:"save" as const,status:"succeeded" as const};
  f.steps.push(step);f.save(step);
  Object.assign(f.receipts[0]!.result,{recordUpdated:true});
  const result=await f.client.recover(f.selection);
  assert.equal(result.status,"completed");
  assert.equal(result.receipts[0]?.result.recordUpdated,true);
  assert.ok(f.calls.every(call=>call.method==="GET"));
  assert.equal(f.receipts.length,1);
});

test("an explicit retry recovers a pre-write market refusal without repeating a successful registration",async()=>{
  const base=item("customer"),customer:HandoffReviewItem={...base,form:{...base.form,module:"account",fields:{name:"Researched customer"}}};
  const f=fixture([customer]);let grants=0;
  f.setHook(async call=>{
    if(call.body.action!=="native_save")return;
    grants++;
    if(grants===1)return Response.json({code:"COPILOT_EXECUTION_SEGMENT_UNKNOWN"},{status:409});
  });
  const first=await f.client.acceptAndSave(f.selection);
  assert.equal(first.status,"partial");assert.equal(first.failure,"segment_unknown");assert.equal(first.receipts.length,0);
  // Passive recovery may read the refusal, but cannot grant another write.
  assert.equal((await f.client.recover(f.selection)).receipts.length,0);assert.equal(grants,1);
  const retried=await f.client.acceptAndSave(f.selection);
  assert.equal(retried.status,"completed");assert.equal(retried.receipts.length,1);assert.equal(grants,2);
  assert.equal((await f.client.acceptAndSave(f.selection)).status,"completed");
  assert.equal(grants,2);assert.equal(f.receipts.length,1);
});

test("unknown or partly saved outcomes and unrelated failures never enter registration retry",async()=>{
  for(const state of ["pending","result_unavailable","proposal_unavailable","other_failure","partial_saved","other_module"] as const){
    const base=item("customer"),customer:HandoffReviewItem={...base,form:{...base.form,module:state==="other_module"?"segment":"account",fields:{name:"Researched customer"}}};
    const f=fixture([customer,{...item("other"),form:{...customer.form,fields:{name:"Other customer"}}}]);
    let grants=0;
    f.setHook(async call=>{
      if(call.body.action!=="grant")return;grants++;
      f.steps[0]={...f.steps[0]!,status:["pending","result_unavailable","proposal_unavailable"].includes(state)?state as "pending"|"result_unavailable"|"proposal_unavailable":"failed",lastError:state==="other_failure"?"execution_interrupted":"segment_unknown"};
      if(state==="partial_saved")f.save(f.steps[1]!);
      return Response.json({state:"incomplete"});
    });
    await f.client.acceptAndSave(f.selection);await f.client.acceptAndSave(f.selection);
    assert.equal(grants,1,state);
  }
});

test("sync-time draft, field, task and lifecycle changes refuse the reviewed version before any proposal", async () => {
  for (const change of ["draft", "form", "task", "status"] as const) {
    const f = fixture();
    f.setSync(async () => {
      if (change === "draft") f.task.drafts[0]!.id = randomUUID();
      if (change === "form") f.task.drafts[0]!.text = JSON.stringify({ ...f.selection.items[0]!.form, fields: { name: "New unreviewed value" } });
      if (change === "task") f.task.task.id = randomUUID();
      if (change === "status") f.task.task.status = "completed";
    });
    const result = await f.client.acceptAndSave(f.selection);
    assert.equal(result.status, "changed", change);
    assert.equal(f.calls.filter(call => call.method !== "GET").length, 0);
  }
});

test("a reviewed form snapshot is copied before awaits and ignores object-property order", async () => {
  const reviewed = item();
  const f = fixture([reviewed]);
  f.setSync(async () => {
    reviewed.form.fields.name = "Mutation after the click";
    const original = JSON.parse(f.task.drafts[0]!.text);
    f.task.drafts[0]!.text = JSON.stringify({ sources: original.sources, manualFields: original.manualFields, fields: original.fields, baseVersion: original.baseVersion, targetId: original.targetId, module: original.module });
  });
  assert.equal((await f.client.acceptAndSave(f.selection)).status, "completed");
});

test("synchronous double-clicks share a promise while a different selection cannot join it", async () => {
  const f = fixture([item(), item("other")]);
  let release!: () => void;
  f.setSync(() => new Promise<void>(resolve => { release = resolve; }));
  const first = f.client.acceptAndSave(f.selection), duplicate = f.client.acceptAndSave(f.selection);
  assert.equal(first, duplicate);
  assert.equal(f.client.busy, true);
  assert.equal((await f.client.acceptAndSave({ ...f.selection, items: [f.selection.items[0]!] })).reason, "in_flight");
  release();
  assert.equal((await first).status, "completed");
  assert.equal(f.client.busy, false);
  assert.equal(f.calls.filter(call => call.body.action === "grant").length, 1);
});

test("a lost grant response recovers receipts read-only and later accepts never repost", async () => {
  const f = fixture();
  f.setHook(async call => {
    if (call.body.action !== "grant") return;
    f.save(f.steps[0]!);
    throw Error("response_lost");
  });
  const result = await f.client.acceptAndSave(f.selection);
  assert.equal(result.status, "completed");
  const posts = f.calls.filter(call => call.method === "POST").length;
  assert.equal((await f.client.acceptAndSave(f.selection)).status, "completed");
  assert.equal(f.calls.filter(call => call.method === "POST").length, posts);
  assert.ok(f.calls.at(-1)!.url.endsWith("/execution"));
});

test("partial grants keep verified receipts and never retry failed or inaccessible steps", async () => {
  for (const state of ["failed", "pending", "result_unavailable", "proposal_unavailable"] as const) {
    const f = fixture([item(), item("other")]);
    f.setHook(async call => {
      if (call.body.action !== "grant") return;
      f.save(f.steps[0]!);
      f.steps[1] = { ...f.steps[1]!, status: state };
      return Response.json({ state: "partial_or_waiting" });
    });
    const result = await f.client.acceptAndSave(f.selection);
    assert.equal(result.status, "partial", state);
    assert.equal(result.receipts.length, 1);
    const posts = f.calls.filter(call => call.method === "POST").length;
    assert.equal((await f.client.recover(f.selection)).status, "partial");
    assert.equal(f.calls.filter(call => call.method === "POST").length, posts);
  }
});

test("a failed execution read is unknown even when grant claimed success", async () => {
  const f = fixture();
  f.setHook(async call => call.method === "GET" && call.url.endsWith("/execution") ? Response.json({ code: "unavailable" }, { status: 503 }) : undefined);
  const result = await f.client.acceptAndSave(f.selection);
  assert.equal(result.status, "unknown");
  assert.deepEqual(result.receipts, []);
  assert.equal(f.calls.filter(call => call.body.action === "grant").length, 1);
});

test("receipt recovery bypasses obsolete task reads and filters unselected and publish results", async () => {
  const f = fixture();
  assert.equal((await f.client.acceptAndSave(f.selection)).status, "completed");
  f.calls.length = 0;
  f.setHook(async call => {
    if (!call.url.endsWith("/execution")) return Response.json({ code: "source_changed" }, { status: 409 });
    return Response.json({ steps: [...f.steps, { ...f.steps[0], id: randomUUID(), operation: "publish" }, { ...f.steps[0], id: randomUUID(), draftId: randomUUID() }], receipts: [...f.receipts, { id: randomUUID(), stepId: randomUUID(), result: { operation: "publish" } }] });
  });
  const result = await f.client.recover(f.selection);
  assert.equal(result.status, "completed");
  assert.equal(result.steps.length, 1);
  assert.equal(result.receipts.length, 1);
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0]!.method, "GET");
  assert.ok(f.calls[0]!.url.endsWith("/execution"));
});

test("missing or mismatched receipt bodies never establish a save", async () => {
  for (const fault of ["missing", "publish", "foreign", "wrong-kind", "duplicate", "unreadable", "malformed"] as const) {
    const reviewed = item();
    reviewed.form.targetId = randomUUID();
    const f = fixture([reviewed]);
    await f.client.acceptAndSave(f.selection);
    f.setHook(async () => {
      const receipt = structuredClone(f.receipts[0]!);
      if (fault === "publish") receipt.result.operation = "publish";
      if (fault === "foreign") receipt.result.object.id = randomUUID();
      if (fault === "wrong-kind") receipt.result.object.kind = "strategy";
      if (fault === "unreadable") return Response.json({ code: "permission_denied" }, { status: 403 });
      if (fault === "malformed") return Response.json({ succeeded: true });
      return Response.json({ steps: f.steps, receipts: fault === "missing" ? [] : fault === "duplicate" ? [receipt, receipt] : [receipt] });
    });
    const result = await f.client.recover(f.selection);
    assert.notEqual(result.status, "completed", fault);
    assert.deepEqual(result.receipts, []);
  }
});

test("sync failure and uncertain proposals never authorize or automatically repost", async () => {
  const f = fixture();
  f.setSync(async () => { throw Error("sync_failed"); });
  assert.equal((await f.client.acceptAndSave(f.selection)).reason, "sync_failed");
  assert.equal(f.calls.length, 0);
  f.setSync(undefined);
  f.setHook(async call => {
    if (call.body.action === "propose") throw Error("proposal_response_lost");
  });
  assert.equal((await f.client.acceptAndSave(f.selection)).status, "unknown");
  assert.equal((await f.client.recover(f.selection)).status, "unknown");
  assert.equal(f.calls.filter(call => call.method === "POST").length, 1);
  assert.equal(f.calls.filter(call => call.body.action === "grant").length, 0);
});

test("an explicit accept after a lost proposal reuses persisted steps and grants once", async () => {
  const f = fixture([item(), item("other")]);
  let lost = false;
  f.setHook(async call => {
    if (call.body.action !== "propose" || call.body.key !== "other" || lost) return;
    lost = true;
    f.steps.push({ id: randomUUID(), draftId: String(call.body.draftId), operation: "save", status: "pending" });
    throw Error("proposal_response_lost");
  });
  assert.equal((await f.client.acceptAndSave(f.selection)).status, "partial");
  const originalStepIds = f.steps.map(step => step.id);
  assert.equal(f.calls.filter(call => call.body.action === "grant").length, 0);
  const proposalCalls = f.calls.filter(call => call.body.action === "propose").length;
  assert.equal((await f.client.recover(f.selection)).status, "partial");
  assert.equal(f.calls.filter(call => call.body.action === "propose").length, proposalCalls);

  assert.equal((await f.client.acceptAndSave(f.selection)).status, "completed");
  assert.deepEqual(f.steps.map(step => step.id), originalStepIds);
  assert.equal(f.receipts.length, 2);
  assert.equal(f.calls.filter(call => call.body.action === "grant").length, 1);
  const postsAfterSave = f.calls.filter(call => call.method === "POST").length;
  assert.equal((await f.client.acceptAndSave(f.selection)).status, "completed");
  assert.equal(f.calls.filter(call => call.method === "POST").length, postsAfterSave);
});

test("switching tasks before sync or during a response cancels the old epoch without late writes or refreshes", async () => {
  const f = fixture();
  const beforeSync = f.client.acceptAndSave(f.selection);
  f.client.selectTask(randomUUID());
  assert.equal((await beforeSync).status, "changed");
  assert.deepEqual(f.counts(), { syncs: 0, refreshes: 0 });
  assert.equal(f.calls.length, 0);
  f.client.selectTask(f.selection.taskId);
  let finish!: (response: Response) => void;
  f.setHook(async call => call.method === "GET" && !call.url.endsWith("/execution") ? new Promise(resolve => { finish = resolve; }) : undefined);
  const inflight = f.client.acceptAndSave(f.selection);
  await new Promise(resolve => setImmediate(resolve));
  f.client.selectTask(randomUUID());
  assert.equal(f.calls[0]!.signal?.aborted, true);
  finish(Response.json(f.task));
  assert.equal((await inflight).status, "changed");
  assert.equal(f.calls.filter(call => call.method === "POST").length, 0);
  assert.equal(f.counts().refreshes, 0);
});

test("changed proposal identities never reach grant authorization", async () => {
  const f = fixture();
  f.setHook(async call => call.body.action === "propose" ? Response.json({ id: randomUUID(), draftId: randomUUID(), operation: "save" }) : undefined);
  assert.equal((await f.client.acceptAndSave(f.selection)).reason, "proposal_changed");
  assert.equal(f.calls.filter(call => call.body.action === "grant").length, 0);
});

test("a task switch during proposal delivery prevents grants and later reconciliation in the old scope", async () => {
  const f = fixture();
  let deliver!: (response: Response) => void;
  f.setHook(async call => call.body.action === "propose" ? new Promise(resolve => { deliver = resolve; }) : undefined);
  const accepting = f.client.acceptAndSave(f.selection);
  await new Promise(resolve => setImmediate(resolve));
  f.client.selectTask(randomUUID());
  deliver(Response.json({ id: randomUUID(), draftId: f.selection.items[0]!.draftId, operation: "save" }));
  assert.equal((await accepting).status, "changed");
  assert.equal(f.calls.filter(call => call.body.action === "grant" || call.url.endsWith("/execution") && call.method === "GET").length, 0);
  assert.equal(f.counts().refreshes, 0);
});


test("proposal may narrow source closure but cannot alter reviewed fields or source versions", async () => {
  for (const change of ["narrow", "field", "source"] as const) {
    const reviewed = item();
    reviewed.form.sources = [{kind:"segment",id:randomUUID(),version:"original"},{kind:"account",id:randomUUID(),version:"other"}];
    const f = fixture([reviewed]);
    f.setHook(async call => {
      if (call.body.action !== "propose") return;
      const step: HandoffStep = {id:randomUUID(),draftId:reviewed.draftId,operation:"save",status:"pending"};
      f.steps.push(step);
      const payload = structuredClone(reviewed.form);
      payload.sources = [payload.sources[0]!];
      if (change === "field") payload.fields.name = "Unreviewed name";
      if (change === "source") payload.sources[0]!.version = "new-version";
      return Response.json({...step,payload});
    });
    const result = await f.client.acceptAndSave(f.selection);
    assert.equal(result.status,change === "narrow" ? "completed" : "changed");
    assert.equal(f.calls.filter(call => call.body.action === "grant").length,change === "narrow" ? 1 : 0);
  }
});

function customerItem(): HandoffReviewItem {
  return {...item("customer"),form:{module:"account",targetId:null,baseVersion:null,fields:{name:"Basic customer"},manualFields:[],sources:[],baseline:{}}};
}

test("one reviewed customer saves with one atomic request and its durable receipt",async()=>{
  const reviewed=customerItem(),f=fixture([reviewed]);
  const result=await f.client.acceptAndSave(f.selection);
  assert.equal(result.status,"completed");assert.equal(result.receipts.length,1);
  assert.equal(f.calls.length,1);assert.equal(f.calls[0]!.body.action,"native_save");
  assert.deepEqual(f.calls[0]!.body.reviewedForm,reviewed.form);
  assert.deepEqual(f.counts(),{syncs:1,refreshes:1});
  await f.client.acceptAndSave(f.selection);
  assert.deepEqual(f.calls.map(call=>call.method),["POST","GET"]);
  assert.equal(f.receipts.length,1);
});

test("a customer confirmation freezes the complete snapshot before sync and refuses a changed form",async()=>{
  for(const change of ["caller","server"] as const){
    const reviewed=customerItem(),f=fixture([reviewed]);
    f.setSync(async()=>{if(change==="caller")reviewed.form.fields.name="Unreviewed mutation";
      else f.task.drafts[0]!.text=JSON.stringify({...reviewed.form,manualFields:["name"]});});
    const result=await f.client.acceptAndSave(f.selection);
    assert.equal(result.status,change==="caller"?"completed":"changed");
    assert.equal(f.calls[0]!.body.reviewedForm&&((f.calls[0]!.body.reviewedForm as typeof reviewed.form).fields.name),"Basic customer");
    assert.equal(f.receipts.length,change==="caller"?1:0);
  }
});

test("lost or invalid atomic responses recover only from receipts, without replaying a write",async()=>{
  for(const fault of ["lost","malformed","wrong-task","wrong-target","wrong-kind"] as const){
    const reviewed=customerItem();reviewed.form.targetId=randomUUID();const f=fixture([reviewed]);
    f.setHook(async call=>{
      if(call.body.action!=="native_save")return;
      const step:HandoffStep={id:randomUUID(),draftId:reviewed.draftId,operation:"save",status:"pending"};
      f.steps.push(step);f.save(step);
      if(fault==="lost")throw Error("lost_response");
      if(fault==="malformed")return new Response("not-json");
      const receipt={...structuredClone(f.receipts[0]!),taskId:f.selection.taskId};
      if(fault==="wrong-task")receipt.taskId=randomUUID();
      if(fault==="wrong-target")receipt.result.object.id=randomUUID();
      if(fault==="wrong-kind")receipt.result.object.kind="segment";
      return Response.json(receipt);
    });
    assert.equal((await f.client.acceptAndSave(f.selection)).status,"completed",fault);
    assert.deepEqual(f.calls.map(call=>call.method),["POST","GET"],fault);
    await f.client.acceptAndSave(f.selection);
    assert.equal(f.calls.filter(call=>call.method==="POST").length,1,fault);
  }
});

test("a failed read after an unknown atomic response stays unknown and exposes no receipt",async()=>{
  const f=fixture([customerItem()]);
  f.setHook(async call=>call.method==="POST"?new Response("unavailable",{status:503}):Response.json({code:"unavailable"},{status:503}));
  for(let i=0;i<2;i++){const result=await f.client.acceptAndSave(f.selection);assert.equal(result.status,"unknown");assert.deepEqual(result.receipts,[]);}
  assert.equal(f.calls.filter(call=>call.method==="POST").length,1);
});

test("named customer refusals remain visible and never render arbitrary response content",async()=>{
  for(const code of ["DUPLICATE_CUSTOMER","INVALID_FORM_CONFIGURATION","SOURCE_CHANGED","MEMORY_SOURCE_CHANGED","KNOWLEDGE_SOURCE_CHANGED","PERMISSION_DENIED","PRIVATE_CUSTOMER_CONTENT"]){
    const f=fixture([customerItem()]);f.setHook(async call=>call.method==="POST"?Response.json({code:`COPILOT_EXECUTION_${code}`,message:"PRIVATE_ERROR"},{status:409}):undefined);
    const result=await f.client.acceptAndSave(f.selection);
    assert.equal(result.failure,code==="PRIVATE_CUSTOMER_CONTENT"?undefined:code==="MEMORY_SOURCE_CHANGED"||code==="KNOWLEDGE_SOURCE_CHANGED"?"source_changed":code.toLowerCase());
    assert.doesNotMatch(JSON.stringify(result),/PRIVATE_/);
    await f.client.acceptAndSave(f.selection);assert.equal(f.calls.filter(call=>call.method==="POST").length,1);
  }
});

test("switching tasks during atomic save discards the response and prevents an old-scope refresh",async()=>{
  const f=fixture([customerItem()]);let deliver!:(response:Response)=>void;
  f.setHook(async call=>call.method==="POST"?new Promise(resolve=>{deliver=resolve;}):undefined);
  const pending=f.client.acceptAndSave(f.selection);await new Promise(resolve=>setImmediate(resolve));
  f.client.selectTask(randomUUID());deliver(Response.json({}));
  assert.equal((await pending).status,"changed");assert.equal(f.counts().refreshes,0);
  assert.equal(f.calls.length,1);assert.equal(f.calls[0]!.signal?.aborted,true);
});

test("large UTF-8 customer snapshots retain the existing reviewed batch protocol without an oversized atomic post",async()=>{
  const reviewed=customerItem();reviewed.form.baseline={notes:"\u5ba2".repeat(12000)};
  const f=fixture([reviewed]);assert.equal((await f.client.acceptAndSave(f.selection)).status,"completed");
  assert.deepEqual(f.calls.map(call=>call.method),["GET","POST","POST","GET"]);
  assert.equal(f.calls.filter(call=>call.body.action==="native_save").length,0);
});
