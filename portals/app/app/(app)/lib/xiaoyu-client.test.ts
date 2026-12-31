import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { XiaoyuClient, requestedWorkspaceTask, pageObject, pointerKey, workspaceHref, type TaskView } from "./xiaoyu-client";
import { InMemoryTaskStore } from "../../domains/copilot/task-store";
import { TASK_RULE_VERSION } from "../../domains/copilot/lib/task-contract";
import { COMPOSER_DRAFT_KEY, routePageContext } from "../../domains/copilot/lib/page-context";
import { DIRECT_CREATION_CONTRACT, DIRECT_CREATION_KEY, DIRECT_CREATION_RULE, type DirectCreation } from "../../domains/copilot/lib/direct-creation";
async function fixture(navigation?: { lookup?: (text:string)=>boolean; sync: () => Promise<boolean | void>; open: (href: string) => void; selected?: (id:string)=>void; createCustomer?: (text:string)=>boolean; editCustomer?: (id:string,text:string)=>boolean; createLead?: (text:string)=>boolean; createContact?: (text:string,accountId?:string)=>boolean; createProduct?: (text:string)=>boolean; createOpportunity?: (text:string,accountId?:string)=>boolean; createCampaign?: (text:string)=>boolean; createExecution?: (text:string,campaignId?:string)=>boolean; createSegment?: (text:string)=>boolean; createSolution?: (text:string)=>boolean; createContract?: (text:string,accountId?:string,opportunityId?:string)=>boolean; createInstalment?: (text:string,projectId?:string,accountId?:string)=>boolean; createMilestone?: (text:string,projectId?:string)=>boolean; createProject?: (text:string,accountId?:string,opportunityId?:string)=>boolean; createVisit?: (text:string,accountId?:string,opportunityId?:string)=>boolean }) {
  const store = new InMemoryTaskStore(), scope = { workspaceId: "workspace-a", actorSub: "alice" };
  const task = await store.create(scope,"Private planning",TASK_RULE_VERSION,[],crypto.randomUUID());
  const bundle = () => store.load(scope,task.id,true).then(b => ({...b!,currentRuleVersion:TASK_RULE_VERSION,ruleChanged:false,recovery:{interruptedRequests:[]}} as TaskView));
  const calls: {url:string;method:string;body:Record<string,unknown>}[] = [], pointers:(string|null)[]=[];
  let hook: ((url:string,method:string,body:Record<string,unknown>,signal?:AbortSignal)=>Promise<Response|undefined>)|undefined;
  const client = new XiaoyuClient(async (url,init) => {
    const method=init?.method??"GET",body=JSON.parse(String(init?.body??"{}"));calls.push({url,method,body});
    const override=await hook?.(url,method,body,init?.signal??undefined);if(override)return override;
    if(method==="POST"&&url.endsWith("/tasks"))return Response.json(task);
    if(method==="PATCH"){
      const changed = await store.mutate(scope,task.id,Number(body.revision),{ruleVersion:TASK_RULE_VERSION,...(["notes","input"].includes(String(body.action))?{draft:{key:body.action==="input"?COMPOSER_DRAFT_KEY:String(body.key),text:String(body.text)}}:{})});
      if (!changed) return Response.json({code:"COPILOT_TASK_TASK_CONFLICT"},{status:409});
      const next = await bundle();
      return Response.json(body.action === "input" ? {taskId:task.id,revision:next.task.revision,updatedAt:next.task.updatedAt,
        draft:next.drafts.find(draft=>draft.key===COMPOSER_DRAFT_KEY)} : next);
    }
    return Response.json(url.endsWith("/tasks")?await store.list(scope):await bundle());
  },id=>pointers.push(id),navigation);
  return {client,store,scope,task,bundle,calls,pointers,setHook:(next:typeof hook)=>{hook=next;}};
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => { resolve = done; });
  return { promise, resolve };
}
const shortCreationReply = async (url: string, _method: string, body: Record<string, unknown>) => url === "/api/copilot/create" ? Response.json({ ok: true, state: {
  requestId: body.requestId, taskId: crypto.randomUUID(), revision: 2, command: body.text, answers: [], fields: {}, status: "succeeded",
  result: { kind: "product", id: crypto.randomUUID(), name: "Actual saved result", number: "QA-1", href: "/catalog/new?id=qa" },
} }) : undefined;
const tick = () => new Promise<void>(resolve => setImmediate(resolve));

test("negative advice does not navigate to native customer creation", async () => {
  const f = await fixture({ sync: async () => {}, open: () => assert.fail("no business navigation"),
    createCustomer: () => assert.fail("negative advice is not a create instruction") });
  await f.client.start(f.task.id);
  f.setHook(async (url, method, body) => {
    if (url.endsWith("/turn") && method === "POST") {
      assert.match(String(body.question), /不新增/);
      return Response.json({ answer: "Three business questions", tokens: 0 });
    }
  });
  f.client.setInput("首次拜访客户时，怎样用三个简短问题了解维护需求？只给建议，不新增或修改任何记录。");
  await f.client.send();
  assert.equal(f.calls.filter(call => call.url === "/api/copilot/create").length, 0);
  assert.equal(f.calls.filter(call => call.url.endsWith("/turn") && call.method === "POST").length, 1);
  f.client.suspend();
});

test("a short result replaces the previous dialogue selection and reload reads that result without a write", async () => {
  const selected: string[] = [], f = await fixture({ sync: async () => {}, open: () => assert.fail("no business navigation"), selected: id => selected.push(id) });
  await f.client.start(f.task.id);
  f.client.setPageContext(routePageContext("/copilot", `task=${f.task.id}`));
  const task = await f.store.create(f.scope, "Add a customer", TASK_RULE_VERSION, [], crypto.randomUUID());
  let direct: DirectCreation;
  f.setHook(async (url, method, body) => {
    if (url === "/api/copilot/create") {
      direct = { ruleVersion: DIRECT_CREATION_RULE, requestId: String(body.requestId), taskId: task.id, revision: 1,
        command: String(body.text), answers: [], module: "account", perform: true, fields: { name: "Acme" },
        status: "succeeded", missing: [], sources: [], result: { kind: "account", id: crypto.randomUUID(), name: "Acme", number: "ACC-QA", href: "/account/qa" } };
      await f.store.mutate(f.scope, task.id, task.revision, { ruleVersion: TASK_RULE_VERSION,
        draft: { key: DIRECT_CREATION_KEY, text: JSON.stringify(direct), contractVersion: DIRECT_CREATION_CONTRACT } });
      return Response.json({ ok: true, state: direct });
    }
    if (url.endsWith(`/${task.id}`) && method === "GET") {
      const bundle = await f.store.load(f.scope, task.id, true);
      return Response.json({ ...bundle, currentRuleVersion: TASK_RULE_VERSION, ruleChanged: false, recovery: { interruptedRequests: [] } });
    }
  });
  f.client.setInput("Add a customer Acme"); await f.client.send();
  assert.equal(selected.at(-1), task.id); assert.equal(f.pointers.at(-1), task.id);
  const posts = f.calls.filter(call => call.method === "POST").length;
  f.client.suspend(); await f.client.start(selected.at(-1)!);
  assert.equal(f.client.getSnapshot().direct?.result?.number, "ACC-QA");
  assert.equal(f.client.getSnapshot().input, "");
  assert.equal(f.calls.filter(call => call.method === "POST").length, posts);
  f.client.suspend();
});

test("opening a completed short solution task repairs its old result link without a write or a model request", async () => {
  const f = await fixture(), id = crypto.randomUUID();
  const historical: DirectCreation = { ruleVersion: DIRECT_CREATION_RULE, requestId: crypto.randomUUID(), taskId: f.task.id, revision: 4,
    module: "solution", command: "Create solution QA", answers: [], perform: true, fields: { name: "QA" }, status: "succeeded", missing: [], sources: [],
    result: { kind: "solution", id, name: "QA", number: "SOL-QA", href: `/solution/${id}` } };
  await f.store.mutate(f.scope, f.task.id, f.task.revision, { ruleVersion: TASK_RULE_VERSION,
    draft: { key: DIRECT_CREATION_KEY, text: JSON.stringify(historical), contractVersion: DIRECT_CREATION_CONTRACT } });
  await f.client.start(f.task.id);
  assert.equal(f.client.getSnapshot().direct?.result?.href, `/solution?solution=${id}`);
  assert.ok(f.calls.every(call => call.method === "GET"));
  assert.equal(JSON.parse((await f.bundle()).drafts.find(d => d.key === DIRECT_CREATION_KEY)!.text).result.href, historical.result!.href);
  f.client.suspend();
});

test("opening historical forecast tasks retains their recorded period and exact scope with GETs only", async () => {
  for (const [period, reportingScope, expectedScope, operation] of [
    ["Y2027", { scopeType:"workspace", ownerSub:null, territoryId:null }, "workspace", "forecast.prepare"],
    ["2027Q2", { scopeType:"owner", ownerSub:"alice&view=history", territoryId:null }, "owner:alice&view=history", "forecast.submit"],
    ["2027-03", { scopeType:"territory", ownerSub:null, territoryId:"east" }, "territory:east", "forecast.prepare"],
  ] as const) {
    const f=await fixture();
    const historical:DirectCreation={ ruleVersion:DIRECT_CREATION_RULE, requestId:crypto.randomUUID(), taskId:f.task.id, revision:3,
      module:"sales_plan", command:"Prepare original forecast", answers:[], perform:true, fields:{period}, status:"succeeded", missing:[], sources:[],
      result:{ kind:"forecast", id:crypto.randomUUID(), name:period, number:period, href:"/forecast", reportingScope, operation,
        details:[{key:"commitAmount",value:0,currency:"EUR"}] } };
    await f.store.mutate(f.scope,f.task.id,f.task.revision,{ruleVersion:TASK_RULE_VERSION,draft:{key:DIRECT_CREATION_KEY,text:JSON.stringify(historical),contractVersion:DIRECT_CREATION_CONTRACT}});
    await f.client.start(f.task.id);
    const result=f.client.getSnapshot().direct?.result;assert.ok(result);
    const href=new URL(result.href,"https://example.test");assert.equal(href.pathname,"/attainment");assert.equal(href.searchParams.get("period"),period);
    assert.equal(href.searchParams.get("scope"),expectedScope);assert.equal(href.searchParams.get("view"),"review");
    assert.deepEqual({...result,href:"/forecast"},historical.result);
    assert.ok(f.calls.every(call=>call.method==="GET"),"recovering the link must not rerun preparation, write, model or submission");
    assert.deepEqual(JSON.parse((await f.bundle()).drafts.find(d=>d.key===DIRECT_CREATION_KEY)!.text),historical,"persisted original receipt remains untouched");
    f.client.suspend();
  }
});
test("historical completed renames show the committed name without modifying the stored receipt or writing again", async () => {
  for (const module of ["contract", "project", "milestone", "campaign"] as const) {
    const f=await fixture(), id=crypto.randomUUID(), operation=`${module}.edit` as const;
    const historical:DirectCreation={ruleVersion:DIRECT_CREATION_RULE,requestId:crypto.randomUUID(),taskId:f.task.id,revision:3,
      module,command:"Rename the original QA record",answers:[],perform:true,fields:{targetId:id,name:"  Saved QA name  "},status:"succeeded",missing:[],sources:[],
      businessOperation:{key:operation,originalTarget:"QA-1",field:"name"},
      result:{kind:module,id,name:"Previous QA name",number:"QA-1",href:"/original-record",operation}};
    await f.store.mutate(f.scope,f.task.id,f.task.revision,{ruleVersion:TASK_RULE_VERSION,
      draft:{key:DIRECT_CREATION_KEY,text:JSON.stringify(historical),contractVersion:DIRECT_CREATION_CONTRACT}});
    await f.client.start(f.task.id);
    assert.deepEqual(f.client.getSnapshot().direct?.result,{...historical.result,name:"Saved QA name"});
    assert.ok(f.calls.every(call=>call.method==="GET"),"name recovery must not create, rename, submit or invoke a model");
    assert.deepEqual(JSON.parse((await f.bundle()).drafts.find(d=>d.key===DIRECT_CREATION_KEY)!.text),historical);
    f.client.suspend();
  }
});
test("pending, unrelated and mismatched historical results never take a name from unsaved fields", async () => {
  const id=crypto.randomUUID();
  const base:DirectCreation={ruleVersion:DIRECT_CREATION_RULE,requestId:crypto.randomUUID(),taskId:"",revision:3,
    module:"project",command:"Rename original QA record",answers:[],perform:true,fields:{targetId:id,name:"Uncommitted name"},status:"succeeded",missing:[],sources:[],
    businessOperation:{key:"project.edit",originalTarget:"QA-1",field:"name"},
    result:{kind:"project",id,name:"Receipt name",number:"QA-1",href:"/original-record",operation:"project.edit"}};
  const variants:Partial<DirectCreation>[]=[{status:"draft"},{status:"needs_input"},{status:"cancelled"},
    {businessOperation:{key:"project.edit",originalTarget:"QA-1",field:"endsAt"}},
    {fields:{targetId:crypto.randomUUID(),name:"Another record"}},
    {fields:{targetId:id,name:"   "}},
    {result:{...base.result!,operation:"contract.edit"}},
    {result:{...base.result!,kind:"contract"}},
    {result:{...base.result!,removed:true}},
    {result:{...base.result!,transferred:true}}];
  for(const patch of variants){
    const f=await fixture(),historical={...structuredClone(base),...patch,taskId:f.task.id};
    await f.store.mutate(f.scope,f.task.id,f.task.revision,{ruleVersion:TASK_RULE_VERSION,
      draft:{key:DIRECT_CREATION_KEY,text:JSON.stringify(historical),contractVersion:DIRECT_CREATION_CONTRACT}});
    await f.client.start(f.task.id);
    assert.deepEqual(f.client.getSnapshot().direct?.result,historical.result);
    assert.ok(f.calls.every(call=>call.method==="GET"));f.client.suspend();
  }
});
test("a short result never retargets an open native form", async () => {
  const selected: string[] = [], f = await fixture({ sync: async () => {}, open: () => assert.fail("no business navigation"), selected: id => selected.push(id) });
  await f.client.start(f.task.id);
  f.client.setPageContext(routePageContext("/account/new", `xyTask=${f.task.id}&xyForm=original`));
  const selections = selected.length;
  f.setHook(shortCreationReply); f.client.setInput("Add a customer Acme"); await f.client.send();
  assert.equal(f.client.getSnapshot().direct?.status, "succeeded");
  assert.equal(selected.length, selections);
  f.client.suspend();
});

function readClock(t: TestContext) {
  let now = 0;
  const deadlines: { milliseconds: number; at: number; controller: AbortController }[] = [];
  t.mock.method(AbortSignal, "timeout", (milliseconds: number) => {
    const controller = new AbortController();
    deadlines.push({ milliseconds, at: now + milliseconds, controller });
    return controller.signal;
  });
  return {
    deadlines,
    advance(milliseconds: number) {
      now += milliseconds;
      for (const deadline of deadlines) {
        if (deadline.at <= now) deadline.controller.abort(new DOMException("Read deadline", "TimeoutError"));
      }
    },
  };
}

test("execution owns its fresh reconciliation while passive reads and model sends wait", async () => {
  const f = await fixture(); await f.client.start(f.task.id); await tick();
  const pause = f.client.beginExecutionReadPause(f.task.id)!;
  assert.ok(pause); assert.equal(f.client.getSnapshot().busy, false);
  assert.equal(f.client.beginExecutionReadPause(f.task.id), null);
  const before = f.calls.length;
  await f.client.refresh(); await f.client.refreshList();
  f.client.setInput("Do not send while saving"); await f.client.send();
  assert.equal(f.calls.length, before);
  await pause.reconcile();
  assert.equal(f.calls.length, before + 1);
  assert.equal(f.calls.at(-1)?.url, `/api/copilot/tasks/${f.task.id}`);
  assert.ok(f.calls.every(call => call.method === "GET"));
  pause.release();
  assert.equal(pause.signal.aborted, false);
  await f.client.refresh(false);
  assert.equal(f.calls.length, before + 2);
});

test("pre-execution detail and history transient failures cannot invalidate the write owner", async () => {
  for (const kind of ["detail", "history"] as const) {
    const f = await fixture(); await f.client.start(f.task.id); await tick();
    const response = deferred<Response>();
    f.setHook(async url => (kind === "history" ? url.endsWith("/tasks") : url.endsWith(f.task.id)) ? response.promise : undefined);
    const old = kind === "history" ? f.client.refreshList() : f.client.refresh(false);
    await tick();
    const pause = f.client.beginExecutionReadPause(f.task.id)!;
    response.resolve(Response.json({code:"UNAVAILABLE"}, {status:503}));
    await old;
    const state = f.client.getSnapshot();
    assert.equal(state.bundle?.task.id, f.task.id);
    assert.equal(state.revalidating, false); assert.equal(state.error, null);
    assert.equal(pause.signal.aborted, false);
    pause.release();
  }
});

test("late passive successes cannot replace an execution owner's newer reconciliation", async () => {
  const f = await fixture(); await f.client.start(f.task.id); await tick();
  const original = await f.bundle(), response = deferred<Response>(); let held = false;
  f.setHook(async url => { if (!held && url.endsWith(f.task.id)) { held = true; return response.promise; } });
  const old = f.client.refresh(false); await tick();
  const pause = f.client.beginExecutionReadPause(f.task.id)!;
  await f.store.mutate(f.scope, f.task.id, original.task.revision, {ruleVersion:TASK_RULE_VERSION,draft:{key:"new",text:"Newer private result"}});
  await pause.reconcile();
  const revision = f.client.getSnapshot().bundle!.task.revision;
  assert.ok(revision > original.task.revision);
  response.resolve(Response.json(original)); await old;
  assert.equal(f.client.getSnapshot().bundle?.task.revision, revision);
  assert.equal(f.client.getSnapshot().bundle?.drafts.at(-1)?.text, "Newer private result");
  pause.release();
});

test("recognized access and source refusals still cancel execution, including same-id recovery", async () => {
  for (const kind of ["detail", "history"] as const) {
    for (const [status, code, recovery] of [[401,"UNAUTHENTICATED",false],[403,"POLICY_DENIED",false],[404,"COPILOT_TASK_NOT_FOUND",false],[409,"COPILOT_TASK_SOURCE_CHANGED",true]] as const) {
      const f = await fixture(); await f.client.start(f.task.id); await tick();
      const response = deferred<Response>();
      f.setHook(async url => (kind === "history" ? url.endsWith("/tasks") : url.endsWith(f.task.id)) ? response.promise : undefined);
      const old = kind === "history" ? f.client.refreshList() : f.client.refresh(false); await tick();
      const pause = f.client.beginExecutionReadPause(f.task.id)!;
      response.resolve(Response.json({code}, {status})); await old;
      assert.equal(pause.signal.aborted, true);
      assert.equal(f.client.getSnapshot().bundle, null);
      assert.equal(f.client.getSnapshot().recoveryTaskId, recovery ? f.task.id : null);
      const calls = f.calls.length; await pause.reconcile(); assert.equal(f.calls.length, calls);
      pause.release();
    }
  }
});

test("select, new task, explicit revalidation and suspension cancel only their execution owner", async () => {
  for (const action of ["select", "newTask", "revalidate", "suspend"] as const) {
    const f = await fixture(); await f.client.start(f.task.id); await tick();
    const first = f.client.beginExecutionReadPause(f.task.id)!;
    if (action === "select") await f.client.select(f.task.id);
    else if (action === "newTask") { await f.client.newTask(); await f.client.select(f.task.id); }
    else if (action === "revalidate") await f.client.revalidate();
    else { f.client.suspend(); await f.client.start(f.task.id); }
    assert.equal(first.signal.aborted, true);
    const second = f.client.beginExecutionReadPause(f.task.id)!; assert.ok(second);
    first.release();
    assert.equal(second.signal.aborted, false);
    assert.equal(f.client.beginExecutionReadPause(f.task.id), null);
    second.release();
    const third = f.client.beginExecutionReadPause(f.task.id)!; assert.ok(third); third.release();
  }
});

test("execution defers composer autosave and task mutations while preserving the dirty input", async () => {
  const f = await fixture(); await f.client.start(f.task.id); await tick();
  const pause = f.client.beginExecutionReadPause(f.task.id)!;
  f.client.setInput("Keep this private input");
  assert.equal(await f.client.persistInput(), false);
  assert.equal(f.client.getSnapshot().inputDirty, true);
  assert.equal(pause.signal.aborted, false);
  const before = f.calls.length;
  await f.client.change({action:"notes",key:"notes",text:"Wait"});
  assert.equal(await f.client.previewInheritance(), null);
  assert.equal(await f.client.inheritTask({mode:"selected",parentRevision:1,goal:"Wait",draftIds:[],targetRefs:[]}), null);
  await f.client.continueAfterFailure();
  assert.equal(f.calls.length, before);
  assert.equal(f.calls.filter(call => call.method === "PATCH").length, 0);
  assert.equal(f.calls.filter(call => call.method === "POST").length, 0);
  pause.release();
  await tick();
  assert.equal(f.client.getSnapshot().inputDirty, false);
  assert.equal(f.calls.filter(call => call.method === "PATCH").length, 1);
});

test("an in-flight composer save prevents execution admission until it settles", async () => {
  const f = await fixture(); await f.client.start(f.task.id); await tick();
  const response = deferred<Response>();
  f.setHook(async (_url,method) => method === "PATCH" ? response.promise : undefined);
  f.client.setInput("Already saving"); const saving = f.client.persistInput(); await tick();
  assert.equal(f.client.beginExecutionReadPause(f.task.id), null);
  response.resolve(Response.json(await f.bundle())); await saving;
  const pause = f.client.beginExecutionReadPause(f.task.id)!; assert.ok(pause); pause.release();
});

test("a released owner's late reconciliation cannot invalidate a new execution", async () => {
  for (const status of [200,503]) {
    const f = await fixture(); await f.client.start(f.task.id); await tick();
    const response = deferred<Response>();
    f.setHook(async url => url.endsWith(f.task.id) ? response.promise : undefined);
    const first = f.client.beginExecutionReadPause(f.task.id)!;
    const reading = first.reconcile(); await tick(); first.release();
    const second = f.client.beginExecutionReadPause(f.task.id)!; assert.ok(second);
    response.resolve(status === 200 ? Response.json(await f.bundle()) : Response.json({code:"UNAVAILABLE"},{status}));
    await reading;
    assert.equal(f.client.getSnapshot().revalidating, false);
    assert.equal(f.client.getSnapshot().error, null);
    assert.equal(second.signal.aborted, false);
    assert.equal(f.client.beginExecutionReadPause(f.task.id), null);
    second.release();
  }
});
test("pointers isolate owner/workspace; only UUID detail routes bind objects",()=>{
  assert.notEqual(pointerKey("a","alice"),pointerKey("b","alice"));assert.notEqual(pointerKey("a","alice"),pointerKey("a","bob"));
  const id=crypto.randomUUID();assert.deepEqual(pageObject(`/segment/${id}`),{kind:"segment",id});assert.equal(pageObject("/segment/new"),null);assert.equal(pageObject("/admin/alice"),null);assert.equal(workspaceHref(id),`/copilot?task=${id}`);
});
test("refresh restores the same task without a model call",async()=>{
  const f=await fixture();await f.client.start(f.task.id);await f.client.refresh();assert.equal(f.client.getSnapshot().bundle?.task.id,f.task.id);assert.ok(f.calls.every(c=>c.method==="GET"));
});
test("creation and verified history selection publish their exact ID once; ordinary refresh and failures never select a different URL",async()=>{
 const selected:string[]=[],f=await fixture({sync:async()=>{},open:()=>{},selected:id=>selected.push(id)});
 await f.client.start(null);f.client.setInput("Create this conversation");await f.client.send();
 assert.deepEqual(selected,[f.task.id],"creation updates location before subsequent task reads");
 await f.client.refresh();assert.deepEqual(selected,[f.task.id],"a background read cannot supersede a pending business navigation");
 await f.client.newTask();await f.client.select(f.task.id);assert.deepEqual(selected,[f.task.id,f.task.id]);
 f.setHook(async()=>Response.json({code:"POLICY_DENIED"},{status:403}));await f.client.select(crypto.randomUUID());
 assert.equal(selected.length,2,"a refused selection never publishes an unverified task");
});
test("late response from previous task cannot replace the current conversation",async()=>{
  const f=await fixture();await f.client.start(null);let finish!:(r:Response)=>void;
  f.setHook(async url=>url.endsWith(f.task.id)?new Promise(r=>{finish=r;}):undefined);
  const loading=f.client.select(f.task.id);await new Promise(resolve=>setImmediate(resolve));await f.client.newTask();finish(Response.json(await f.bundle()));await loading;assert.equal(f.client.getSnapshot().bundle,null);assert.equal(f.pointers.at(-1),null);
});
test("unmount rejects late results and storage writes; effect replay safely restarts",async()=>{
  const f=await fixture();let finish!:(r:Response)=>void;f.setHook(async()=>new Promise(r=>{finish=r;}));
  const loading=f.client.start(f.task.id);await tick();f.client.suspend();f.setHook(undefined);await f.client.start(null);finish(Response.json([f.task]));await loading;
  assert.equal(f.client.getSnapshot().bundle,null);assert.deepEqual(f.pointers,[]);assert.equal(f.client.getSnapshot().loading,false);
});
test("dirty notes and composer survive refresh; switching is blocked until explicit save",async()=>{
  const f=await fixture();await f.client.start(f.task.id);f.client.setNotes("My decision");f.client.setInput("Unsent question");await f.client.refresh();f.client.newTask();
  assert.equal(f.client.getSnapshot().notes,"My decision");assert.equal(f.client.getSnapshot().input,"Unsent question");assert.equal(f.client.getSnapshot().bundle?.task.id,f.task.id);
  await f.client.saveNotes();assert.equal(f.client.getSnapshot().notesDirty,false);assert.equal((await f.bundle()).drafts.at(-1)?.text,"My decision");
});
test("permission/source rejection clears private content and keeps only supported recovery pointers",async()=>{
  for(const [code,status,recovery]of [["source_changed",409,true],["memory_source_changed",409,true],["knowledge_source_changed",409,true],["POLICY_DENIED",403,false],["COPILOT_TASK_SOURCE_CHANGED",409,true],["COPILOT_TASK_NOT_FOUND",404,false]]as const){
    const f=await fixture();await f.client.start(f.task.id);f.client.setNotes("secret");f.client.setInput("secret");f.setHook(async()=>Response.json({code},{status}));await f.client.refresh();const s=f.client.getSnapshot();
    assert.equal(s.bundle,null);assert.equal(s.notes,"");assert.equal(s.input,"");assert.deepEqual(s.tasks,[]);assert.equal(f.pointers.at(-1), recovery ? f.task.id : null);
  }
});
test("list access rejection also clears the already open task",async()=>{
  const f=await fixture();await f.client.start(f.task.id);await tick();f.setHook(async()=>Response.json({code:"COPILOT_TASK_ACCESS_DENIED"},{status:403}));await f.client.refreshList();assert.equal(f.client.getSnapshot().bundle,null);
});
test("failed model calls never auto retry; explicit recovery restores the question",async()=>{
  const f=await fixture();await f.client.start(f.task.id);f.setHook(async(url,method,body)=>{
    if(method==="POST"&&url.endsWith("/turn")){const turn=await f.store.beginTurn(f.scope,f.task.id,Number(body.revision),String(body.requestId),String(body.question),"hash",TASK_RULE_VERSION);await f.store.finishTurn(f.scope,f.task.id,turn!.id,{errorCode:"task_model_failed"});return Response.json({code:"COPILOT_TASK_TASK_MODEL_FAILED"},{status:502});}
  });
  f.client.setInput("What next?");await f.client.send();await f.client.refresh();assert.equal(f.calls.filter(c=>c.method==="POST").length,1);assert.ok(f.client.getSnapshot().pending);await f.client.continueAfterFailure();assert.equal(f.client.getSnapshot().pending,null);assert.equal(f.client.getSnapshot().input,"What next?");assert.equal(f.calls.filter(c=>c.method==="POST").length,1);
});
test("lost success response recovers read-only without duplicate model calls",async()=>{
  const f=await fixture();await f.client.start(f.task.id);f.setHook(async(url,method,body)=>{
    if(method==="POST"&&url.endsWith("/turn")){const turn=await f.store.beginTurn(f.scope,f.task.id,Number(body.revision),String(body.requestId),String(body.question),"hash",TASK_RULE_VERSION);await f.store.finishTurn(f.scope,f.task.id,turn!.id,{answer:"Verified answer",tokens:1});throw new Error("lost");}
  });f.client.setInput("Question");await f.client.send();assert.equal(f.client.getSnapshot().pending,null);assert.equal(f.client.getSnapshot().bundle?.messages.at(-1)?.content,"Verified answer");assert.equal(f.calls.filter(c=>c.method==="POST").length,1);
});
test("missing receipt recovery explicitly replays the original key and revision",async()=>{
  const f=await fixture();await f.client.start(f.task.id);f.setHook(async(_url,method)=>{if(method==="POST")throw new Error("not_delivered");});f.client.setInput("Question");await f.client.send();const original=f.calls.find(c=>c.method==="POST")!;await f.client.continueAfterFailure();assert.deepEqual(f.calls.filter(c=>c.method==="POST").at(-1)!.body,original.body);assert.equal(f.calls.filter(c=>c.method==="POST").length,2);
});
test("lost creation response retains the original key until explicit recovery",async()=>{
  const f=await fixture();await f.client.start(null);let lost=true;f.setHook(async(url,method)=>{if(method==="POST"&&url.endsWith("/tasks")&&lost){lost=false;throw new Error("lost");}});f.client.setInput("Question");await f.client.send();assert.ok(f.client.getSnapshot().creation);await f.client.refresh();assert.equal(f.calls.filter(c=>c.method==="POST").length,1);await f.client.send();const creates=f.calls.filter(c=>c.method==="POST"&&c.url.endsWith("/tasks"));assert.equal(creates.length,2);assert.deepEqual(creates[0].body,creates[1].body);
});

test("missing receipt can recover after a notes revision without changing its request key",async()=>{
  const f=await fixture();await f.client.start(f.task.id);let lost=true;
  f.setHook(async(_url,method)=>{if(method==="POST"&&lost){lost=false;throw new Error("not_delivered");}});
  f.client.setInput("Question");await f.client.send();const original=f.calls.find(c=>c.method==="POST")!;
  f.client.setNotes("Updated plan");await f.client.saveNotes();await f.client.continueAfterFailure();
  const replay=f.calls.filter(c=>c.method==="POST").at(-1)!;
  assert.equal(replay.body.requestId,original.body.requestId);assert.equal(replay.body.question,original.body.question);
  assert.equal(replay.body.revision,Number(original.body.revision)+1);
});

test("unverifiable task lists do not retain cached private titles",async()=>{
  const f=await fixture();await f.client.start(f.task.id);await tick();assert.ok(f.client.getSnapshot().tasks.length);
  f.setHook(async()=>Response.json({code:"COPILOT_TASK_UNAVAILABLE"},{status:503}));await f.client.refreshList();
  assert.deepEqual(f.client.getSnapshot().tasks,[]);
});
test("suspending a scope clears private state before any later reactivation",async()=>{
  const f=await fixture();await f.client.start(f.task.id);f.client.setInput("Secret question");f.client.setNotes("Secret note");f.client.suspend();
  assert.equal(f.client.getSnapshot().bundle,null);assert.equal(f.client.getSnapshot().input,"");assert.equal(f.client.getSnapshot().notes,"");assert.deepEqual(f.client.getSnapshot().tasks,[]);
});

test("changed business source keeps only an opaque receipt-recovery pointer; scope loss clears it", async () => {
  const f=await fixture(); await f.client.start(f.task.id);
  f.setHook(async()=>Response.json({code:"COPILOT_TASK_SOURCE_CHANGED"},{status:409}));
  await f.client.refresh();
  assert.equal(f.client.getSnapshot().recoveryTaskId,f.task.id);
  assert.equal(f.pointers.at(-1),f.task.id);
  assert.equal(f.client.getSnapshot().bundle,null);
  assert.equal(f.client.getSnapshot().notes,"");
  await f.client.newTask();
  assert.equal(f.client.getSnapshot().recoveryTaskId,null);
  f.setHook(undefined); await f.client.select(f.task.id);
  f.setHook(async()=>Response.json({code:"POLICY_DENIED"},{status:403}));
  await f.client.refresh();
  assert.equal(f.client.getSnapshot().recoveryTaskId,null);
});

test("switching to a new conversation saves the current input privately and restores it on return and refresh", async () => {
  const f = await fixture(); await f.client.start(f.task.id);
  f.client.setInput("Keep this unfinished work");
  await f.client.newTask();
  const stored = (await f.bundle()).drafts.find(d => d.key === COMPOSER_DRAFT_KEY);
  assert.equal(stored?.text, "Keep this unfinished work");
  assert.equal(f.client.getSnapshot().input, "");
  f.client.setInput("Separate new conversation");
  await f.client.select(f.task.id);
  assert.equal(f.client.getSnapshot().input, "Keep this unfinished work");
  await f.client.newTask();
  assert.equal(f.client.getSnapshot().input, "Separate new conversation");
  f.client.suspend(); await f.client.start(f.task.id);
  assert.equal(f.client.getSnapshot().input, "Keep this unfinished work");
  assert.equal(f.client.getSnapshot().inputDirty, false);
  assert.ok(f.pointers.every(p => p === null || /^[a-f0-9-]{36}$/.test(p)));
});
test("a failed private draft save retains text and blocks task switching", async () => {
  const f = await fixture(); await f.client.start(f.task.id); f.client.setInput("Do not discard");
  f.setHook(async (_url, method) => method === "PATCH" ? Response.json({ code: "UNAVAILABLE" }, { status: 503 }) : undefined);
  await f.client.newTask();
  assert.equal(f.client.getSnapshot().bundle?.task.id, f.task.id);
  assert.equal(f.client.getSnapshot().input, "Do not discard");
  assert.equal(f.client.getSnapshot().inputDirty, true);
});
test("navigation metadata and focus never replace the task goal or become a tool grant", async () => {
  const f = await fixture(); await f.client.start(f.task.id);
  f.client.setPageContext(routePageContext("/strategy/new"));
  f.client.setFocus({ mode: "none" });
  f.client.setInput("Help with this draft"); await f.client.send();
  const turn = f.calls.find(c => c.url.endsWith("/turn"));
  assert.equal((turn?.body.pageContext as { module: string }).module, "strategy");
  assert.deepEqual(turn?.body.focus, { mode: "none" });
  assert.equal(f.client.getSnapshot().bundle?.task.goal, "Private planning");
  assert.ok(!Object.hasOwn(turn!.body, "workspaceId"));
});
test("a successful sent question is not restored as an unsent draft", async () => {
  const f = await fixture(); await f.client.start(f.task.id);
  f.setHook(async (url, method, body) => {
    if (method === "POST" && url.endsWith("/turn")) {
      const turn = await f.store.beginTurn(f.scope, f.task.id, Number(body.revision), String(body.requestId), String(body.question), "hash", TASK_RULE_VERSION);
      await f.store.finishTurn(f.scope, f.task.id, turn!.id, { answer: "Done discussing", tokens: 1 });
      return Response.json({});
    }
  });
  f.client.setInput("Send once"); await f.client.send();
  f.client.suspend(); await f.client.start(f.task.id);
  assert.equal(f.client.getSnapshot().input, "");
});


test("local list filters and selections survive form context updates without crossing pages",async()=>{
 const f=await fixture();await f.client.start(f.task.id);
 const id=crypto.randomUUID();f.client.setPageContext(routePageContext("/segment"));
 f.client.setPageListing("/segment",{filters:{query:"GIS",status:"active",token:"refused"},selection:[{kind:"segment",id}]});
 assert.deepEqual(f.client.getSnapshot().pageContext?.filters,{query:"GIS",status:"active"});
 assert.equal(f.client.getSnapshot().pageContext?.selection?.[0].id,id);
 f.client.setPageContext(routePageContext("/account"));
 assert.equal(f.client.getSnapshot().pageContext?.filters,undefined);
 f.client.setPageListing("/segment",null);f.client.suspend();
 await f.client.start(null);f.client.setPageContext(routePageContext("/segment"));
 assert.equal(f.client.getSnapshot().pageContext?.selection,undefined);
});

test("only an explicit collaboration URL selects a task before the remembered pointer", async () => {
  const f = await fixture(), other = crypto.randomUUID();
  assert.equal(requestedWorkspaceTask("/copilot", "task=" + f.task.id), f.task.id);
  assert.equal(requestedWorkspaceTask("/account/" + other, "task=" + f.task.id), null);
  assert.equal(requestedWorkspaceTask("/copilot/today", "task=" + f.task.id), null);
  assert.equal(requestedWorkspaceTask("/copilot", "task=invalid"), null);
  await f.client.start(requestedWorkspaceTask("/copilot", "task=" + f.task.id) ?? other);
  assert.equal(f.client.getSnapshot().bundle?.task.id, f.task.id);
  assert.ok(f.calls.every(c => c.method === "GET" && !c.url.endsWith(other)));
});


test("module pointers are separate and startup retains the current page context", async () => {
  assert.notEqual(pointerKey("a","alice","strategy"),pointerKey("a","alice","segment"));
  assert.notEqual(pointerKey("a","alice"),pointerKey("a","alice","copilot"));
  const f=await fixture();f.client.setPageContext(routePageContext("/segment"));await f.client.start(null);
  assert.equal(f.client.getSnapshot().pageContext?.module,"segment");
});

test("returning to a module revalidates without losing private input or dirty notes", async () => {
  const f=await fixture();await f.client.start(f.task.id);
  f.client.setInput("Unsent in this module");f.client.setNotes("Unsaved private note");
  let finish!:(response:Response)=>void;
  f.setHook(async url=>url.endsWith(f.task.id)?new Promise(resolve=>{finish=resolve;}):undefined);
  const pending=f.client.revalidate();
  assert.equal(f.client.getSnapshot().loading,true);assert.equal(f.client.getSnapshot().revalidating,true);
  finish(Response.json(await f.bundle()));await pending;
  assert.equal(f.client.getSnapshot().input,"Unsent in this module");assert.equal(f.client.getSnapshot().notes,"Unsaved private note");
  assert.equal(f.client.getSnapshot().notesDirty,true);assert.equal(f.client.getSnapshot().revalidating,false);
  assert.ok(f.calls.every(c=>c.method==="GET"));
});

test("a transient module revalidation failure keeps private drafts hidden until a successful retry", async () => {
  const f=await fixture();await f.client.start(f.task.id);f.client.setInput("Keep pending text");f.client.setNotes("Keep pending note");
  f.setHook(async()=>Response.json({code:"UNAVAILABLE"},{status:503}));await f.client.revalidate();
  assert.equal(f.client.getSnapshot().revalidating,true);assert.equal(f.client.getSnapshot().loading,false);
  assert.equal(f.client.getSnapshot().input,"Keep pending text");assert.equal(f.client.getSnapshot().notes,"Keep pending note");
  await f.client.refresh();
  assert.equal(f.client.getSnapshot().revalidating,true);
  assert.equal(f.client.getSnapshot().input,"Keep pending text");assert.equal(f.client.getSnapshot().notes,"Keep pending note");
  f.setHook(undefined);await f.client.refresh();
  assert.equal(f.client.getSnapshot().revalidating,false);assert.equal(f.client.getSnapshot().bundle?.task.id,f.task.id);
  assert.equal(f.client.getSnapshot().input,"Keep pending text");assert.equal(f.client.getSnapshot().notes,"Keep pending note");
});

test("a denied explicit task can be read again without remembering an unverified pointer or writing", async () => {
  const f=await fixture();
  const before=await f.bundle();
  await f.store.mutate(f.scope,f.task.id,before.task.revision,{ruleVersion:TASK_RULE_VERSION,draft:{key:COMPOSER_DRAFT_KEY,text:"Saved private task input",contractVersion:"private-notes/1"}});
  f.setHook(async url=>url.endsWith(f.task.id)?Response.json({code:"COPILOT_TASK_ACCESS_DENIED"},{status:403}):undefined);
  await f.client.start(f.task.id);
  assert.equal(f.client.getSnapshot().bundle,null);assert.equal(f.pointers.at(-1),null);
  f.setHook(async url=>url.endsWith(f.task.id)?Response.json({code:"UNAVAILABLE"},{status:503}):undefined);
  await f.client.revalidate(f.task.id);
  assert.equal(f.client.getSnapshot().revalidating,true);assert.equal(f.pointers.at(-1),null);
  f.setHook(undefined);await f.client.refresh();
  assert.equal(f.client.getSnapshot().bundle?.task.id,f.task.id);
  assert.equal(f.client.getSnapshot().input,"Saved private task input");
  assert.equal(f.pointers.at(-1),f.task.id);
  assert.ok(f.calls.every(call=>call.method==="GET"));
});

test("an explicit retry preserves dirty local text and never supersedes an actual selection", async () => {
  const f=await fixture();await f.client.start(null);
  f.client.setInput("Keep this manual question");f.client.setNotes("Keep this manual note");
  await f.client.revalidate(f.task.id);
  assert.equal(f.client.getSnapshot().bundle?.task.id,f.task.id);
  assert.equal(f.client.getSnapshot().input,"Keep this manual question");
  assert.equal(f.client.getSnapshot().notes,"Keep this manual note");assert.equal(f.client.getSnapshot().notesDirty,true);
  await f.client.revalidate(crypto.randomUUID());
  assert.equal(f.client.getSnapshot().bundle?.task.id,f.task.id);
  assert.ok(f.calls.every(call=>call.method==="GET"));
});

test("ordinary refresh preserves local drafts and its task pointer through transient failures until read-only recovery", async () => {
  for (const status of [429, 503, 409, null]) {
    const f = await fixture(); await f.client.start(f.task.id);
    f.client.setInput("Keep my unsent question"); f.client.setNotes("Keep my unsaved decision");
    f.setHook(async url => {
      if (!url.endsWith(f.task.id)) return;
      if (status === null) throw Error("network_unavailable");
      return Response.json({ code: status === 409 ? "COPILOT_TASK_CONFLICT" : "COPILOT_TASK_UNAVAILABLE" }, { status });
    });
    await f.client.refresh(false);
    let state = f.client.getSnapshot();
    assert.equal(state.input, "Keep my unsent question"); assert.equal(state.inputDirty, true);
    assert.equal(state.notes, "Keep my unsaved decision"); assert.equal(state.notesDirty, true);
    assert.equal(state.bundle?.task.id, f.task.id); assert.equal(f.pointers.at(-1), f.task.id);
    assert.equal(state.revalidating, true); assert.equal(state.loading, false);
    // The provider masks revalidating content. Another failed read must retain
    // the private text rather than converting it into a new empty conversation.
    await f.client.refresh(); assert.equal(f.client.getSnapshot().revalidating, true);
    f.setHook(undefined); await f.client.refresh(); state = f.client.getSnapshot();
    assert.equal(state.bundle?.task.id, f.task.id); assert.equal(state.revalidating, false); assert.equal(state.error, null);
    assert.equal(state.input, "Keep my unsent question"); assert.equal(state.notes, "Keep my unsaved decision");
    assert.ok(f.calls.every(call => call.method === "GET"));
  }
});

test("refresh source invalidation and access revocation still clear private content during retry", async () => {
  for (const [code, status, recovery] of [["COPILOT_TASK_ACCESS_DENIED", 403, false], ["COPILOT_TASK_SOURCE_CHANGED", 409, true], ["COPILOT_TASK_SOURCE_UNAVAILABLE", 409, true]] as const) {
    const f = await fixture(); await f.client.start(f.task.id);
    f.client.setInput("Private question"); f.client.setNotes("Private note");
    f.setHook(async () => Response.json({ code: "UNAVAILABLE" }, { status: 503 })); await f.client.refresh(false);
    f.setHook(async () => Response.json({ code }, { status })); await f.client.refresh(false);
    const state = f.client.getSnapshot();
    assert.equal(state.bundle, null); assert.equal(state.input, ""); assert.equal(state.notes, ""); assert.deepEqual(state.tasks, []);
    assert.equal(state.inputDirty, false); assert.equal(state.notesDirty, false); assert.equal(state.revalidating, false);
    assert.equal(f.pointers.at(-1), recovery ? f.task.id : null);
    assert.ok(f.calls.every(call => call.method === "GET"));
  }
});

test("an access refusal without a JSON envelope still clears private content", async () => {
  const f = await fixture(); await f.client.start(f.task.id);
  f.client.setInput("Private question"); f.client.setNotes("Private note");
  f.setHook(async () => new Response("Access refused", { status: 403 })); await f.client.refresh(false);
  const state = f.client.getSnapshot();
  assert.equal(state.bundle, null); assert.equal(state.input, ""); assert.equal(state.notes, ""); assert.equal(f.pointers.at(-1), null);
});

test("send freezes the clicked task, question, page and focus before private input persistence", async () => {
  const f = await fixture(); await f.client.start(f.task.id);
  const first = crypto.randomUUID(), second = crypto.randomUUID(), otherTask = crypto.randomUUID();
  const page = routePageContext(`/account/${first}`)!;
  page.filters = { query: "original filter" }; page.selection = [{ kind: "account", id: first }];
  f.client.setPageContext(page); f.client.setFocus({ mode: "manual", object: { kind: "account", id: first } });
  f.client.setInput("Analyze the first account");
  const response = deferred<Response>(), entered = deferred<void>(); let held = false;
  f.setHook(async (url, method, body) => {
    if (!held && method === "PATCH" && body.action === "input" && url.endsWith(f.task.id)) {
      held = true; entered.resolve();
      await f.store.mutate(f.scope,f.task.id,Number(body.revision),{ruleVersion:TASK_RULE_VERSION,draft:{key:COMPOSER_DRAFT_KEY,text:String(body.text)}});
      return response.promise;
    }
  });
  const sending = f.client.send();
  assert.equal(f.client.getSnapshot().busy, true);
  await entered.promise;
  // Same-module navigation and mutable caller objects cannot change the turn.
  page.filters.query = "changed filter"; page.selection[0]!.id = second;
  f.client.setPageContext(routePageContext(`/account/${second}`)); f.client.setFocus({ mode: "none" });
  f.client.setInput("Keep this later unsent text");
  await Promise.all([f.client.send(), f.client.select(otherTask), f.client.newTask()]);
  const saved = await f.bundle(); response.resolve(Response.json({taskId:f.task.id,revision:saved.task.revision,updatedAt:saved.task.updatedAt,
    draft:saved.drafts.find(draft=>draft.key===COMPOSER_DRAFT_KEY)})); await sending;
  const turns = f.calls.filter(call => call.method === "POST" && call.url.endsWith("/turn"));
  assert.equal(turns.length, 1); assert.equal(turns[0]!.url, `/api/copilot/tasks/${f.task.id}/turn`);
  assert.equal(turns[0]!.body.question, "Analyze the first account");
  assert.deepEqual(turns[0]!.body.pageContext, { ...routePageContext(`/account/${first}`), filters: { query: "original filter" }, selection: [{ kind: "account", id: first }] });
  assert.deepEqual(turns[0]!.body.focus, { mode: "manual", object: { kind: "account", id: first } });
  assert.equal(f.client.getSnapshot().pageContext?.object?.id, second); assert.equal(f.client.getSnapshot().input, "Keep this later unsent text");
  assert.ok(!f.calls.some(call => call.url.includes(otherTask)));
});

test("new conversation send keeps its click context across form sync and blocks duplicate creation", async () => {
  const synced = deferred<void>(), entered = deferred<void>();
  const f = await fixture({ sync: async () => { entered.resolve(); await synced.promise; }, open: () => {} });
  await f.client.start(null);
  const first = crypto.randomUUID(), second = crypto.randomUUID();
  f.client.setPageContext(routePageContext(`/pipeline/${first}`)); f.client.setInput("Prepare this first deal");
  const sending = f.client.send(); await entered.promise;
  f.client.setPageContext(routePageContext(`/pipeline/${second}`)); f.client.setFocus({ mode: "none" });
  await f.client.send(); synced.resolve(); await sending;
  assert.equal(f.calls.filter(call => call.method === "POST" && call.url.endsWith("/tasks")).length, 1);
  const turns = f.calls.filter(call => call.url.endsWith("/turn")); assert.equal(turns.length, 1);
  assert.equal((turns[0]!.body.pageContext as { object: { id: string } }).object.id, first);
  assert.deepEqual(turns[0]!.body.focus, { mode: "auto" });
  assert.equal(f.client.getSnapshot().pageContext?.object?.id, second);
});

test("lost creation recovery retains the original clicked context while preserving later input", async () => {
  const f = await fixture(); await f.client.start(null);
  const first = crypto.randomUUID(), second = crypto.randomUUID(); let lost = true;
  f.setHook(async (url, method) => { if (lost && method === "POST" && url.endsWith("/tasks")) { lost = false; throw Error("lost_creation_response"); } });
  f.client.setPageContext(routePageContext(`/account/${first}`)); f.client.setFocus({ mode: "none" }); f.client.setInput("Original question");
  await f.client.send(); assert.ok(f.client.getSnapshot().creation);
  f.client.setPageContext(routePageContext(`/account/${second}`)); f.client.setFocus({ mode: "auto" }); f.client.setInput("Later unsent question");
  await f.client.send();
  const creates = f.calls.filter(call => call.method === "POST" && call.url.endsWith("/tasks"));
  assert.equal(creates.length, 2); assert.deepEqual(creates[0]!.body, creates[1]!.body);
  const turn = f.calls.find(call => call.url.endsWith("/turn"))!;
  assert.equal(turn.body.question, "Original question"); assert.equal((turn.body.pageContext as { object: { id: string } }).object.id, first);
  assert.deepEqual(turn.body.focus, { mode: "none" }); assert.equal(f.client.getSnapshot().input, "Later unsent question");
});

test("a private input save refusal prevents the frozen turn and clears revoked content", async () => {
  for (const [code, status] of [["COPILOT_TASK_ACCESS_DENIED", 403], ["COPILOT_TASK_SOURCE_CHANGED", 409]] as const) {
    const f = await fixture(); await f.client.start(f.task.id); f.client.setInput("Do not send after revocation");
    f.setHook(async (_url, method) => method === "PATCH" ? Response.json({ code }, { status }) : undefined);
    await f.client.send(); const state = f.client.getSnapshot();
    assert.equal(state.bundle, null); assert.equal(state.input, ""); assert.equal(state.busy, false);
    assert.ok(!f.calls.some(call => call.url.endsWith("/turn")));
  }
});

test("late refresh responses and failures cannot replace a newer saved task snapshot", async () => {
  for (const result of ["older", "unavailable"] as const) {
    const f = await fixture(); await f.client.start(f.task.id);
    const old = await f.bundle(), response = deferred<Response>(), entered = deferred<void>(); let held = false;
    f.setHook(async (url, method) => {
      if (!held && method === "GET" && url.endsWith(f.task.id)) { held = true; entered.resolve(); return response.promise; }
    });
    const refreshing = f.client.refresh(false); await entered.promise;
    f.client.setNotes("New saved decision"); await f.client.saveNotes();
    const revision = f.client.getSnapshot().bundle!.task.revision; assert.ok(revision > old.task.revision);
    response.resolve(result === "older" ? Response.json(old) : Response.json({ code: "UNAVAILABLE" }, { status: 503 })); await refreshing;
    const state = f.client.getSnapshot();
    assert.equal(state.bundle?.task.revision, revision); assert.equal(state.notes, "New saved decision");
    assert.equal(state.revalidating, false); assert.equal(state.error, null); assert.equal(f.pointers.at(-1), f.task.id);
  }
});

test("a later read of an older server revision cannot roll back accepted drafts", async () => {
  const f = await fixture(); await f.client.start(f.task.id); const old = await f.bundle();
  f.client.setNotes("Latest saved decision"); await f.client.saveNotes(); const revision = f.client.getSnapshot().bundle!.task.revision;
  f.setHook(async url => url.endsWith(f.task.id) ? Response.json(old) : undefined); await f.client.refresh(false);
  assert.equal(f.client.getSnapshot().bundle?.task.revision, revision); assert.equal(f.client.getSnapshot().notes, "Latest saved decision");
});

test("independent revalidation preserves the highest revision and an old passive failure cannot hide it", async () => {
  for (const result of ["older", "unavailable"] as const) {
    const f = await fixture(); await f.client.start(f.task.id);
    const old = await f.bundle(), response = deferred<Response>(), entered = deferred<void>(); let held = false;
    f.setHook(async (url, method) => {
      if (!held && method === "GET" && url.endsWith(f.task.id)) { held = true; entered.resolve(); return response.promise; }
    });
    const first = f.client.refresh(false); await entered.promise;
    await f.store.mutate(f.scope, f.task.id, old.task.revision, { ruleVersion: TASK_RULE_VERSION, draft: { key: "notes", text: "New server decision", contractVersion: "private-notes/1" } });
    await f.client.revalidate();
    response.resolve(result === "older" ? Response.json(old) : Response.json({ code: "UNAVAILABLE" }, { status: 503 })); await first;
    const state = f.client.getSnapshot();
    assert.equal(state.bundle?.task.revision, old.task.revision + 1); assert.equal(state.notes, "New server decision");
    assert.equal(state.revalidating, false); assert.equal(state.error, null);
  }
});

test("an obsolete history read cannot replace the list refreshed after a mutation", async () => {
  const f = await fixture(); await f.client.start(f.task.id); await tick();
  const old = await f.store.list(f.scope), response = deferred<Response>(), entered = deferred<void>(); let held = false;
  f.setHook(async (url, method) => {
    if (!held && method === "GET" && url.endsWith("/tasks")) { held = true; entered.resolve(); return response.promise; }
  });
  const refreshing = f.client.refreshList(); await entered.promise;
  f.client.setNotes("Newer private context"); await f.client.saveNotes(); await f.client.refreshList();
  const revision = f.client.getSnapshot().tasks[0]!.revision; assert.ok(revision > old[0]!.revision);
  response.resolve(Response.json(old)); await refreshing;
  assert.equal(f.client.getSnapshot().tasks[0]!.revision, revision);
});

test("revoked late reads still clear private content after a successful newer mutation", async () => {
  for (const [code, status] of [["COPILOT_TASK_ACCESS_DENIED", 403], ["COPILOT_TASK_SOURCE_CHANGED", 409]] as const) {
    const f = await fixture(); await f.client.start(f.task.id);
    const response = deferred<Response>(), entered = deferred<void>(); let held = false;
    f.setHook(async (url, method) => {
      if (!held && method === "GET" && url.endsWith(f.task.id)) { held = true; entered.resolve(); return response.promise; }
    });
    const refreshing = f.client.refresh(false); await entered.promise;
    f.client.setNotes("Saved before access changed"); await f.client.saveNotes();
    response.resolve(Response.json({ code }, { status })); await refreshing;
    assert.equal(f.client.getSnapshot().bundle, null); assert.equal(f.client.getSnapshot().notes, "");
    assert.equal(f.pointers.at(-1), status === 409 ? f.task.id : null);
  }
});

test("uncertain-turn recovery remains read-only when its receipt recheck is unavailable", async () => {
  const f = await fixture(); await f.client.start(f.task.id);
  f.setHook(async (_url, method) => { if (method === "POST") throw Error("turn_response_lost"); });
  f.client.setInput("Send this question"); await f.client.send(); assert.ok(f.client.getSnapshot().pending);
  const posts = f.calls.filter(call => call.method === "POST").length;
  f.setHook(async () => Response.json({ code: "UNAVAILABLE" }, { status: 503 })); await f.client.continueAfterFailure();
  assert.ok(f.client.getSnapshot().pending); assert.equal(f.client.getSnapshot().revalidating, true);
  assert.equal(f.calls.filter(call => call.method === "POST").length, posts);
});

test("concurrent explicit recoveries share one locked receipt check and one replay", async () => {
  const f = await fixture(); await f.client.start(f.task.id);
  f.setHook(async (_url, method) => { if (method === "POST") throw Error("turn_response_lost"); });
  f.client.setInput("Original question"); await f.client.send();
  const pending = f.client.getSnapshot().pending!;
  const receipt = deferred<Response>(), entered = deferred<void>(); let reads = 0;
  f.setHook(async (url, method) => {
    if (method === "GET" && url.endsWith(f.task.id) && ++reads === 1) { entered.resolve(); return receipt.promise; }
  });
  const first = f.client.continueAfterFailure(), second = f.client.continueAfterFailure();
  assert.equal(f.client.getSnapshot().busy, true); await entered.promise;
  await f.client.newTask(); assert.equal(f.client.getSnapshot().bundle?.task.id, f.task.id);
  assert.equal(reads, 1);
  receipt.resolve(Response.json(await f.bundle())); await Promise.all([first, second]);
  const posts = f.calls.filter(call => call.method === "POST" && call.url.endsWith("/turn"));
  assert.equal(posts.length, 2, "one original attempt and one explicit replay");
  assert.equal(posts[1]!.body.requestId, pending.requestId);
  assert.equal(posts[1]!.body.question, pending.question);
  assert.equal(f.client.getSnapshot().busy, false);
});

test("terminal failure recovery preserves a newer draft edited during its receipt check", async () => {
  const f = await fixture(); await f.client.start(f.task.id);
  f.setHook(async (url, method, body) => {
    if (method !== "POST" || !url.endsWith("/turn")) return;
    const turn = await f.store.beginTurn(f.scope, f.task.id, Number(body.revision), String(body.requestId), String(body.question), "hash", TASK_RULE_VERSION);
    await f.store.finishTurn(f.scope, f.task.id, turn!.id, { errorCode: "task_model_failed" });
    return Response.json({ code: "COPILOT_TASK_TASK_MODEL_FAILED" }, { status: 502 });
  });
  f.client.setInput("Original failed question"); await f.client.send();
  f.client.setInput("New draft written after failure");
  const receipt = deferred<Response>(), entered = deferred<void>();
  f.setHook(async (url, method) => {
    if (method === "GET" && url.endsWith(f.task.id)) { entered.resolve(); return receipt.promise; }
  });
  const recovering = f.client.continueAfterFailure(); await entered.promise;
  f.client.setInput("Even newer unsent draft");
  receipt.resolve(Response.json(await f.bundle())); await recovering;
  const state = f.client.getSnapshot();
  assert.equal(state.input, "Even newer unsent draft"); assert.equal(state.inputDirty, true);
  assert.equal(state.pending, null); assert.equal(state.busy, false);
  assert.equal(f.calls.filter(call => call.method === "POST").length, 1);
});

test("a receipt read completing after suspension cannot replay or overwrite the restarted client", async () => {
  const f = await fixture(); await f.client.start(f.task.id);
  f.setHook(async (_url, method) => { if (method === "POST") throw Error("turn_response_lost"); });
  f.client.setInput("Original question"); await f.client.send();
  const receipt = deferred<Response>(), entered = deferred<void>();
  f.setHook(async (url, method) => {
    if (method === "GET" && url.endsWith(f.task.id)) { entered.resolve(); return receipt.promise; }
  });
  const recovering = f.client.continueAfterFailure(); await entered.promise;
  f.client.suspend(); f.setHook(undefined); await f.client.start(null);
  f.client.setInput("A different private draft");
  receipt.resolve(Response.json(await f.bundle())); await recovering;
  assert.equal(f.client.getSnapshot().bundle, null);
  assert.equal(f.client.getSnapshot().input, "A different private draft");
  assert.equal(f.client.getSnapshot().busy, false);
  assert.equal(f.calls.filter(call => call.method === "POST").length, 1);
});

test("successful turns may open registered reconnaissance pages but never unregistered or replayed destinations", async () => {
  for (const [navigation, replayed, allowed] of [
    ["/campaign/new", false, true], ["/lead/new", false, true], ["/signal", false, true], ["/funnel?view=analysis", false, true],
    ["/campaign/new", true, false], ["/campaign-other", false, false], ["//external.example", false, false],
    ["https://external.example", false, false], ["/api/copilot/tasks", false, false],
  ] as const) {
    const opens: string[] = [], f = await fixture({ sync: async () => {}, open: href => opens.push(href) });
    await f.client.start(f.task.id);
    f.setHook(async (url, method) => method === "POST" && url.endsWith("/turn") ? Response.json({ navigation, replayed }) : undefined);
    f.client.setInput("Open the registered business page"); await f.client.send();
    assert.deepEqual(opens, allowed ? [navigation] : []);
  }
});

test("inheritance checks saved private input and creates a child without replacing the module task", async () => {
  const f = await fixture(); await f.client.start(f.task.id);
  const child = await f.store.create(f.scope, "A new goal", TASK_RULE_VERSION, [], crypto.randomUUID());
  f.client.setInput("Keep my unsent parent question");
  f.setHook(async (url, method) => {
    if (!url.endsWith("/inheritance")) return;
    return Response.json(method === "GET" ? { mode: "selected", parentRevision: (await f.bundle()).task.revision,
      goal: "A new goal", targets: [], drafts: [{ id: "material-id", key: "material_one", revision: 1, label: "Reference", kind: "material" }] } : child);
  });
  const preview = await f.client.previewInheritance(); assert.ok(preview);
  assert.equal((await f.bundle()).drafts.find(draft => draft.key === COMPOSER_DRAFT_KEY)?.text, "Keep my unsent parent question");
  const created = await f.client.inheritTask({ mode: preview.mode, parentRevision: preview.parentRevision, goal: "A new goal", draftIds: ["material-id"], targetRefs: [] });
  assert.equal(created?.id, child.id); assert.equal(f.client.getSnapshot().bundle?.task.id, f.task.id);
  assert.equal(f.client.getSnapshot().input, "Keep my unsent parent question"); assert.equal(f.pointers.at(-1), f.task.id);
  const post = f.calls.find(call => call.url.endsWith("/inheritance") && call.method === "POST")!;
  assert.deepEqual(Object.keys(post.body).sort(), ["draftIds", "goal", "mode", "parentRevision", "requestId", "targetRefs"]);
  assert.ok(!JSON.stringify(post.body).includes("Keep my unsent parent question"));
});

test("unknown inheritance preserves one frozen request and blocks duplicate creation or task replacement", async () => {
  const f = await fixture(); await f.client.start(f.task.id);
  const child = await f.store.create(f.scope, "Child goal", TASK_RULE_VERSION, [], crypto.randomUUID());
  const response = deferred<Response>(), entered = deferred<void>(); let attempts = 0;
  f.setHook(async (url, method) => {
    if (url.endsWith("/inheritance") && method === "POST") {
      attempts++; if (attempts === 1) { entered.resolve(); return response.promise; } return Response.json(child);
    }
  });
  const input = { mode: "selected" as const, parentRevision: 1, goal: "Original child goal", draftIds: ["chosen-material"], targetRefs: [] };
  const creating = f.client.inheritTask(input); await entered.promise;
  await f.client.inheritTask({ ...input, goal: "Changed while waiting" }); assert.equal(attempts, 1);
  response.resolve(Response.json({ code: "UNAVAILABLE" }, { status: 503 })); await creating;
  assert.ok(f.client.getSnapshot().forkPending);
  f.client.setInput("Later parent input"); await f.client.newTask(); await f.client.select(child.id); await f.client.send();
  assert.equal(f.client.getSnapshot().bundle?.task.id, f.task.id);
  const retried = await f.client.inheritTask({ ...input, goal: "Must not replace the original request", draftIds: [] });
  assert.equal(retried?.id, child.id); assert.equal(f.client.getSnapshot().forkPending, null);
  const posts = f.calls.filter(call => call.url.endsWith("/inheritance") && call.method === "POST");
  assert.equal(posts.length, 2); assert.deepEqual(posts[0]!.body, posts[1]!.body);
  assert.equal(f.client.getSnapshot().input, "Later parent input");
});

test("changed sources expose a fresh-source inheritance path without reviving parent private content", async () => {
  const f = await fixture(); await f.client.start(f.task.id);
  f.client.setInput("Old private input"); f.client.setNotes("Old private decision");
  f.setHook(async () => Response.json({ code: "COPILOT_TASK_SOURCE_CHANGED" }, { status: 409 })); await f.client.refresh(false);
  assert.equal(f.client.getSnapshot().recoveryTaskId, f.task.id);
  const child = await f.store.create(f.scope, "New current-source goal", TASK_RULE_VERSION, [], crypto.randomUUID());
  f.setHook(async (url, method) => url.endsWith("/inheritance") ? Response.json(method === "GET"
    ? { mode: "fresh_sources", parentRevision: 1, goal: "", sourceState: { changed: 1, unavailable: 0 }, targets: [], drafts: [] } : child) : undefined);
  const preview = await f.client.previewInheritance(); assert.ok(preview); assert.equal(preview.goal, ""); assert.deepEqual(preview.drafts, []);
  const created = await f.client.inheritTask({ mode: preview.mode, parentRevision: preview.parentRevision, goal: "New current-source goal", draftIds: [], targetRefs: [] });
  assert.equal(created?.id, child.id); assert.equal(f.client.getSnapshot().bundle, null);
  assert.equal(f.client.getSnapshot().input, ""); assert.equal(f.client.getSnapshot().notes, "");
});

test("inheritance completing after identity suspension cannot open or select the child", async () => {
  const opens: string[] = [], f = await fixture({ sync: async () => {}, open: href => opens.push(href) }); await f.client.start(f.task.id);
  const response = deferred<Response>(), entered = deferred<void>();
  f.setHook(async (url, method) => { if (method === "POST" && url.endsWith("/inheritance")) { entered.resolve(); return response.promise; } });
  const creating = f.client.inheritTask({ mode: "selected", parentRevision: 1, goal: "Child", draftIds: [], targetRefs: [] }); await entered.promise;
  f.client.suspend(); f.setHook(undefined); await f.client.start(null);
  response.resolve(Response.json({ ...f.task, id: crypto.randomUUID() }));
  assert.equal(await creating, null); assert.equal(f.client.getSnapshot().bundle, null);
  assert.equal(f.client.getSnapshot().forkPending, null); assert.deepEqual(opens, []);
});

test("ancestor inheritance and continuation refusals clear cached private content", async () => {
  for (const [code, recovery] of [["COPILOT_TASK_INHERITANCE_SOURCE_CHANGED", true], ["COPILOT_TASK_INHERITANCE_UNAVAILABLE", true],
    ["COPILOT_TASK_INVALID_TASK_INHERITANCE", false], ["COPILOT_TASK_INVALID_TASK_CONTINUITY", false],
    ["COPILOT_TASK_CONTINUATION_SOURCE_CHANGED", true], ["COPILOT_TASK_CONTINUATION_UNAVAILABLE", false]] as const) {
    const f = await fixture(); await f.client.start(f.task.id); f.client.setInput("Private question"); f.client.setNotes("Private decision");
    f.setHook(async () => Response.json({ code }, { status: 409 })); await f.client.refresh(false);
    assert.equal(f.client.getSnapshot().bundle, null); assert.equal(f.client.getSnapshot().input, "");
    assert.equal(f.client.getSnapshot().notes, ""); assert.equal(f.client.getSnapshot().forkPending, null);
    assert.equal(f.client.getSnapshot().recoveryTaskId, recovery ? f.task.id : null);
  }
});

test("a fresh-source preview itself hides a previously loaded parent's stale content", async () => {
  const f = await fixture(); await f.client.start(f.task.id);
  f.client.setNotes("Unsaved private notes"); await f.client.saveNotes();
  f.setHook(async url => url.endsWith("/inheritance") ? Response.json({ mode: "fresh_sources", parentRevision: 2, goal: "",
    sourceState: { changed: 1, unavailable: 0 }, targets: [], drafts: [] }) : undefined);
  const preview = await f.client.previewInheritance(); assert.equal(preview?.mode, "fresh_sources");
  assert.equal(f.client.getSnapshot().bundle, null); assert.equal(f.client.getSnapshot().notes, "");
  assert.equal(f.client.getSnapshot().input, ""); assert.equal(f.client.getSnapshot().recoveryTaskId, f.task.id);
});

test("the server's task continuity refusal codes clear parent content during inheritance preview", async () => {
  for (const code of ["COPILOT_TASK_TASK_CONTINUITY_UNAVAILABLE", "COPILOT_TASK_TASK_CONTINUITY_IDENTITY_CHANGED", "COPILOT_TASK_TASK_CONTINUITY_SCOPE_CHANGED"]) {
    const f = await fixture(); await f.client.start(f.task.id);
    f.client.setInput("Secret unsent question"); f.client.setNotes("Secret private note"); await f.client.saveNotes();
    f.setHook(async url => url.endsWith("/inheritance") ? Response.json({ code }, { status: 400 }) : undefined);
    assert.equal(await f.client.previewInheritance(), null);
    const state = f.client.getSnapshot();
    assert.equal(state.bundle, null); assert.equal(state.input, ""); assert.equal(state.notes, "");
    assert.deepEqual(state.tasks, []); assert.equal(state.recoveryTaskId, null); assert.equal(f.pointers.at(-1), null);
    assert.equal(state.revalidating, false); assert.equal(state.busy, false);
  }
});


test("explicit restoration reveals its verified task while history remains pending", async () => {
  const f=await fixture(), list=deferred<Response>();
  f.setHook(async url=>url.endsWith("/tasks")?list.promise:undefined);
  let settled=false;
  const restoring=f.client.start(f.task.id).then(()=>{settled=true;});
  try {
    await tick();
    assert.equal(f.client.getSnapshot().bundle?.task.id,f.task.id);
    assert.equal(f.client.getSnapshot().loading,false);
    assert.equal(settled,true);
    assert.ok(f.calls.some(call=>call.url.endsWith(f.task.id)));
  } finally {list.resolve(Response.json([f.task]));await restoring;}
  await tick();assert.deepEqual(f.client.getSnapshot().tasks.map(task=>task.id),[f.task.id]);
  assert.ok(f.calls.every(call=>call.method==="GET"));
});

test("startup history completes after 115 seconds while the restored or empty conversation stays usable", async t => {
  for (const explicit of [true, false]) {
    const clock = readClock(t), f = await fixture(), list = deferred<Response>();
    f.setHook(async url => url.endsWith("/tasks") ? list.promise : undefined);
    await f.client.start(explicit ? f.task.id : null); await tick();
    f.client.setInput("Keep this unsent question while history is loading");
    const first = f.client.refreshList(), second = f.client.refreshList();
    assert.equal(f.client.getSnapshot().loading, false);
    assert.equal(f.client.getSnapshot().busy, false);
    assert.equal(f.client.getSnapshot().historyStatus, "loading");
    assert.equal(f.client.getSnapshot().bundle?.task.id ?? null, explicit ? f.task.id : null);
    clock.advance(115_186); await tick();
    assert.equal(f.client.getSnapshot().historyStatus, "loading");
    assert.equal(f.calls.filter(call => call.url.endsWith("/tasks")).length, 1);
    list.resolve(Response.json([f.task])); await Promise.all([first, second]);
    assert.equal(f.client.getSnapshot().historyStatus, "ready");
    assert.deepEqual(f.client.getSnapshot().tasks.map(task => task.id), [f.task.id]);
    assert.equal(f.client.getSnapshot().input, "Keep this unsent question while history is loading");
    assert.ok(f.calls.every(call => call.method === "GET"));
    f.setHook(undefined); await f.client.refreshList();
    assert.equal(f.calls.filter(call => call.url.endsWith("/tasks")).length, 2, "settled results are not cached");
    f.client.suspend(); t.mock.restoreAll();
  }
});

test("history owner is installed before listener and transport reentrancy", async () => {
  const f = await fixture(); await f.client.start(f.task.id); await tick();
  const list = deferred<Response>(), joined: Promise<void>[] = [];
  const unsubscribe = f.client.subscribe(() => {
    if (f.client.getSnapshot().historyStatus === "loading") joined.push(f.client.refreshList());
  });
  f.setHook(async url => {
    if (!url.endsWith("/tasks")) return;
    joined.push(f.client.refreshList()); return list.promise;
  });
  const before = f.calls.length, reading = f.client.refreshList(); await tick();
  assert.equal(f.calls.length, before + 1); assert.equal(joined.length, 2);
  list.resolve(Response.json([f.task])); await Promise.all([reading, ...joined]);
  assert.equal(f.client.getSnapshot().historyStatus, "ready");
  unsubscribe(); f.client.suspend();
});

test("a history header or response body timeout is finite, visible and retried only explicitly", async t => {
  for (const body of [false, true]) {
    const clock = readClock(t), f = await fixture(); await f.client.start(f.task.id); await tick();
    f.setHook(async (url, _method, _body, signal) => {
      if (!url.endsWith("/tasks")) return;
      if (body) return new Response(new ReadableStream({ start(controller) {
        signal?.addEventListener("abort", () => controller.error(signal.reason), { once: true });
      } }));
      return new Promise<Response>((_resolve, reject) => {
        signal?.addEventListener("abort", () => reject(signal.reason), { once: true });
      });
    });
    const before = f.calls.length, reading = f.client.refreshList(); await tick();
    clock.advance(179_999); await tick(); assert.equal(f.client.getSnapshot().historyStatus, "loading");
    clock.advance(1); await reading; await tick();
    assert.equal(f.client.getSnapshot().historyStatus, "error"); assert.deepEqual(f.client.getSnapshot().tasks, []);
    assert.equal(f.client.getSnapshot().bundle?.task.id, f.task.id); assert.equal(f.client.getSnapshot().error, null);
    assert.equal(f.calls.length, before + 1);
    f.setHook(undefined); await f.client.refreshList();
    assert.equal(f.client.getSnapshot().historyStatus, "ready"); assert.equal(f.calls.length, before + 2);
    f.client.suspend(); t.mock.restoreAll();
  }
});

test("mutation and detail refresh finish independently of a pending replacement history", async () => {
  for (const oldFailure of [false, true]) {
    const f = await fixture(); await f.client.start(f.task.id); await tick();
    const old = deferred<Response>(), current = deferred<Response>(); let reads = 0;
    f.setHook(async url => url.endsWith("/tasks") ? ++reads === 1 ? old.promise : current.promise : undefined);
    const previous = f.client.refreshList(); await tick();
    f.client.setNotes("A saved decision must not wait for history"); await f.client.saveNotes(); await tick();
    assert.equal(f.client.getSnapshot().busy, false); assert.equal(f.client.getSnapshot().notesDirty, false);
    assert.equal(reads, 2); assert.equal(f.client.getSnapshot().historyStatus, "loading");
    old.resolve(oldFailure ? Response.json({ code: "UNAVAILABLE" }, { status: 503 }) : Response.json([])); await previous;
    assert.equal(f.client.getSnapshot().historyStatus, "loading", "old finally cannot release the replacement owner");
    await f.client.refresh(); assert.equal(reads, 2, "detail refresh joins same pending history instead of waiting for it");
    current.resolve(Response.json(await f.store.list(f.scope))); await f.client.refreshList();
    assert.equal(f.client.getSnapshot().historyStatus, "ready");
    assert.equal(f.client.getSnapshot().tasks[0]!.revision, f.client.getSnapshot().bundle!.task.revision);
    f.client.suspend();
  }
});

test("same-generation late history access refusal clears content after a newer mutation and history succeeded", async () => {
  for (const [status, code] of [[401, "UNAUTHENTICATED"], [403, "POLICY_DENIED"], [404, "COPILOT_TASK_NOT_FOUND"], [409, "COPILOT_TASK_SOURCE_CHANGED"]] as const) {
    const f = await fixture(); await f.client.start(f.task.id); await tick();
    const old = deferred<Response>(); let held = false;
    f.setHook(async url => {
      if (url.endsWith("/tasks") && !held) { held = true; return old.promise; }
    });
    const previous = f.client.refreshList(); await tick();
    f.client.setNotes("Saved before access was revoked"); await f.client.saveNotes(); await f.client.refreshList();
    assert.equal(f.client.getSnapshot().historyStatus, "ready");
    old.resolve(Response.json({ code }, { status })); await previous;
    const state = f.client.getSnapshot();
    assert.equal(state.historyStatus, "error"); assert.deepEqual(state.tasks, []); assert.equal(state.bundle, null);
    assert.equal(state.input, ""); assert.equal(state.notes, ""); assert.equal(state.error, code);
    f.client.suspend();
  }
});

test("generation, execution background and lifetime changes cannot join or be cleared by an older history owner", async () => {
  for (const boundary of ["generation", "background", "lifetime"] as const) {
    const f = await fixture(); await f.client.start(f.task.id); await tick();
    const old = deferred<Response>(), current = deferred<Response>(); let reads = 0;
    f.setHook(async url => url.endsWith("/tasks") ? ++reads === 1 ? old.promise : current.promise : undefined);
    const previous = f.client.refreshList(); await tick();
    if (boundary === "generation") await f.client.newTask();
    else if (boundary === "background") {
      const pause = f.client.beginExecutionReadPause(f.task.id)!; assert.ok(pause);
      await f.client.refreshList(); assert.equal(reads, 1, "no history starts during execution ownership");
      pause.release();
    } else { f.client.suspend(); await f.client.start(null); }
    const replacement = f.client.refreshList(); await tick(); assert.equal(reads, 2);
    old.resolve(Response.json({ code: "UNAVAILABLE" }, { status: 503 })); await previous;
    assert.equal(f.client.getSnapshot().historyStatus, "loading");
    current.resolve(Response.json([f.task])); await replacement;
    assert.equal(f.client.getSnapshot().historyStatus, "ready");
    assert.deepEqual(f.client.getSnapshot().tasks.map(task => task.id), [f.task.id]);
    f.client.suspend();
  }
});

test("initial history never locks an empty composer or overwrites a new task and turn", async () => {
  const f = await fixture(), old = deferred<Response>(); let held = false;
  f.setHook(async url => {
    if (url.endsWith("/tasks") && !held) { held = true; return old.promise; }
  });
  await f.client.start(null); await tick();
  assert.equal(f.client.getSnapshot().loading, false); assert.equal(f.client.getSnapshot().historyStatus, "loading");
  f.client.setInput("Create and ask once while history is still being verified"); await f.client.send(); await tick();
  assert.equal(f.client.getSnapshot().bundle?.task.id, f.task.id); assert.equal(f.client.getSnapshot().busy, false);
  assert.equal(f.calls.filter(call => call.method === "POST" && call.url.endsWith("/tasks")).length, 1);
  assert.equal(f.calls.filter(call => call.method === "POST" && call.url.endsWith("/turn")).length, 1);
  old.resolve(Response.json([])); await tick();
  assert.equal(f.client.getSnapshot().bundle?.task.id, f.task.id);
  assert.equal(f.client.getSnapshot().tasks[0]?.id, f.task.id);
  f.client.suspend();
});

test("history-only revalidation releases its interaction lock while its read continues", async () => {
  const f = await fixture(); await f.client.start(null); await tick();
  const list = deferred<Response>(); f.setHook(async url => url.endsWith("/tasks") ? list.promise : undefined);
  await f.client.revalidate(); await tick();
  assert.equal(f.client.getSnapshot().loading, false); assert.equal(f.client.getSnapshot().revalidating, false);
  assert.equal(f.client.getSnapshot().historyStatus, "loading");
  list.resolve(Response.json([])); await f.client.refreshList();
  assert.equal(f.client.getSnapshot().historyStatus, "ready");
  f.client.suspend();
});

test("abandoning an unverified history returns to unread state and suspension aborts the next read", async () => {
  const f = await fixture(); await f.client.start(f.task.id); await tick();
  const old = deferred<Response>(); let held = false;
  f.setHook(async url => {
    if (url.endsWith("/tasks") && !held) { held = true; return old.promise; }
  });
  const reading = f.client.refreshList(); await tick();
  f.client.setInput("Newer composer draft changes the mutation epoch"); await f.client.persistInput();
  old.resolve(Response.json([])); await reading;
  assert.equal(f.client.getSnapshot().historyStatus, "idle");
  assert.equal(f.client.getSnapshot().input, "Newer composer draft changes the mutation epoch");
  let aborted = false;
  f.setHook(async (url, _method, _body, signal) => url.endsWith("/tasks") ? new Promise<Response>((_resolve, reject) => {
    signal?.addEventListener("abort", () => { aborted = true; reject(signal.reason); }, { once: true });
  }) : undefined);
  const pending = f.client.refreshList(); await tick(); f.client.suspend(); await pending;
  assert.equal(aborted, true); assert.equal(f.client.getSnapshot().historyStatus, "idle");
  assert.deepEqual(f.client.getSnapshot().tasks, []); assert.equal(f.client.getSnapshot().bundle, null);
});

test("history failure after empty startup is an explicit error and never a verified empty result", async () => {
  const f = await fixture(), list = deferred<Response>(); f.setHook(async url => url.endsWith("/tasks") ? list.promise : undefined);
  await f.client.start(null); await tick();
  assert.equal(f.client.getSnapshot().loading, false); assert.equal(f.client.getSnapshot().historyStatus, "loading");
  list.resolve(Response.json({ code: "COPILOT_TASK_UNAVAILABLE" }, { status: 503 })); await f.client.refreshList();
  assert.equal(f.client.getSnapshot().historyStatus, "error"); assert.equal(f.client.getSnapshot().error, null);
  assert.deepEqual(f.client.getSnapshot().tasks, []); assert.equal(f.client.getSnapshot().loading, false);
  f.setHook(undefined); await f.client.refreshList();
  assert.equal(f.client.getSnapshot().historyStatus, "ready"); assert.equal(f.client.getSnapshot().error, null);
  f.client.suspend();
});

test("a successful explicit history retry cannot erase an unrelated private-save failure", async () => {
  const f = await fixture(); await f.client.start(f.task.id); await tick();
  f.client.setNotes("Keep this unsaved private decision");
  f.setHook(async (_url, method) => method === "PATCH" ? Response.json({ code: "PRIVATE_DRAFT_UNAVAILABLE" }, { status: 503 }) : undefined);
  await f.client.saveNotes(); assert.equal(f.client.getSnapshot().error, "PRIVATE_DRAFT_UNAVAILABLE");
  f.setHook(async url => url.endsWith("/tasks") ? Response.json({ code: "COPILOT_TASK_UNAVAILABLE" }, { status: 503 }) : undefined);
  await f.client.refreshList(); assert.equal(f.client.getSnapshot().historyStatus, "error");
  f.setHook(undefined); await f.client.refreshList();
  const state = f.client.getSnapshot();
  assert.equal(state.historyStatus, "ready"); assert.equal(state.error, "PRIVATE_DRAFT_UNAVAILABLE");
  assert.equal(state.notes, "Keep this unsaved private decision"); assert.equal(state.notesDirty, true);
  f.client.suspend();
});

test("returning to an explicit task finishes revalidation before its slow history read", async () => {
  const f=await fixture();await f.client.start(f.task.id);await tick();
  f.client.setInput("Keep the unsent question");f.client.setNotes("Keep the private note");
  const list=deferred<Response>();f.setHook(async url=>url.endsWith("/tasks")?list.promise:undefined);
  let settled=false;const validating=f.client.revalidate().then(()=>{settled=true;});
  try {
    await tick();
    const state=f.client.getSnapshot();
    assert.equal(state.bundle?.task.id,f.task.id);assert.equal(state.loading,false);assert.equal(state.revalidating,false);assert.equal(settled,true);
    assert.equal(state.input,"Keep the unsent question");assert.equal(state.notes,"Keep the private note");assert.equal(state.notesDirty,true);
  } finally {list.resolve(Response.json([f.task]));await validating;}
});

test("a transient history failure clears private titles without poisoning a verified task", async () => {
  for(const status of [429,503]) {
    const f=await fixture();await f.client.start(f.task.id);await tick();
    f.client.setInput("Keep pending question");f.client.setNotes("Keep pending decision");
    f.setHook(async url=>url.endsWith("/tasks")?Response.json({code:"COPILOT_TASK_UNAVAILABLE"},{status}):undefined);
    await f.client.refreshList();const state=f.client.getSnapshot();
    assert.deepEqual(state.tasks,[]);assert.equal(state.bundle?.task.id,f.task.id);assert.equal(state.loading,false);assert.equal(state.revalidating,false);assert.equal(state.error,null);
    assert.equal(state.input,"Keep pending question");assert.equal(state.notes,"Keep pending decision");assert.equal(state.notesDirty,true);
  }
});

test("history access rejection still clears a successfully restored private task", async () => {
  for(const status of [401,403,404]) {
    const f=await fixture(), list=deferred<Response>();f.setHook(async url=>url.endsWith("/tasks")?list.promise:undefined);
    const restoring=f.client.start(f.task.id);await tick();
    try {assert.equal(f.client.getSnapshot().bundle?.task.id,f.task.id);}
    finally {list.resolve(Response.json({code:"COPILOT_TASK_ACCESS_DENIED"},{status}));await restoring;}
    await tick();const state=f.client.getSnapshot();assert.equal(state.bundle,null);assert.equal(state.loading,false);assert.equal(state.input,"");assert.equal(state.notes,"");assert.deepEqual(state.tasks,[]);
  }
});

test("exact task detail can finish after the standard read window without retrying", async t => {
  const clock = readClock(t), f = await fixture(), response = deferred<Response>();
  const bundle = await f.bundle();
  let detailSignal: AbortSignal | undefined;
  f.setHook(async (url, method, _body, signal) => {
    if (method === "GET" && url === `/api/copilot/tasks/${f.task.id}`) {
      detailSignal = signal;
      return response.promise;
    }
  });
  const restoring = f.client.start(f.task.id); await tick();
  assert.equal(clock.deadlines[0]!.milliseconds, 120_000);
  clock.advance(60_000); await tick();
  assert.equal(detailSignal?.aborted, false);
  assert.equal(f.client.getSnapshot().loading, true);
  clock.advance(13_234); response.resolve(Response.json(bundle)); await restoring; await tick();
  const state = f.client.getSnapshot();
  assert.equal(state.bundle?.task.id, f.task.id); assert.equal(state.error, null);
  assert.equal(state.loading, false); assert.equal(state.revalidating, false);
  assert.equal(f.calls.filter(call => call.url === `/api/copilot/tasks/${f.task.id}`).length, 1);
  assert.ok(f.calls.every(call => call.method === "GET"));
  f.client.suspend();
});

test("history and inheritance reads retain endpoint-specific deadlines and never retry", async t => {
  for (const kind of ["history", "inheritance"] as const) {
    const clock = readClock(t), f = await fixture(); await f.client.start(f.task.id); await tick();
    const before = f.calls.length;
    f.setHook(async (_url, _method, _body, signal) => new Promise<Response>((_resolve, reject) => {
      signal?.addEventListener("abort", () => reject(signal.reason), { once: true });
    }));
    const reading = kind === "history" ? f.client.refreshList() : f.client.previewInheritance(); await tick();
    const milliseconds = kind === "history" ? 180_000 : 30_000;
    assert.equal(clock.deadlines.at(-1)!.milliseconds, milliseconds);
    clock.advance(milliseconds); await reading; await tick();
    assert.equal(f.calls.length, before + 1);
    assert.equal(f.client.getSnapshot().loading, false); assert.equal(f.client.getSnapshot().busy, false);
    assert.equal(f.client.getSnapshot().bundle?.task.id, f.task.id);
    assert.equal(f.client.getSnapshot().error, kind === "history" ? null : "COPILOT_TASK_UNAVAILABLE");
    f.client.suspend(); t.mock.restoreAll();
  }
});

test("delayed detail access and source refusals still clear private content", async t => {
  for (const [status, code, recovery] of [[401, "UNAUTHENTICATED", false], [403, "POLICY_DENIED", false],
    [404, "COPILOT_TASK_NOT_FOUND", false], [409, "COPILOT_TASK_SOURCE_CHANGED", true]] as const) {
    const clock = readClock(t), f = await fixture(); await f.client.start(f.task.id); await tick();
    f.client.setInput("Private unsent question"); f.client.setNotes("Private unsaved decision");
    const response = deferred<Response>(); let detailSignal: AbortSignal | undefined;
    f.setHook(async (url, method, _body, signal) => {
      if (method === "GET" && url.endsWith(f.task.id)) { detailSignal = signal; return response.promise; }
    });
    const reading = f.client.refresh(false); await tick(); clock.advance(39_708);
    assert.equal(detailSignal?.aborted, false);
    response.resolve(Response.json({ code }, { status })); await reading;
    const state = f.client.getSnapshot();
    assert.equal(state.bundle, null); assert.equal(state.input, ""); assert.equal(state.notes, "");
    assert.deepEqual(state.tasks, []); assert.equal(state.recoveryTaskId, recovery ? f.task.id : null);
    assert.equal(state.error, code); assert.equal(state.loading, false); assert.equal(state.revalidating, false);
    f.client.suspend(); t.mock.restoreAll();
  }
});

test("task reads keep endpoint-specific bounded aborts and release restoring state", async t => {
  let deadline=new AbortController();const timeouts:number[]=[];
  t.mock.method(AbortSignal,"timeout",(ms:number)=>{timeouts.push(ms);return deadline.signal;});
  for(const selected of [true,false]) {
    deadline=new AbortController();
    const f=await fixture();
    f.setHook(async(_url,_method,_body,signal)=>new Promise<Response>((_resolve,reject)=>{
      if(signal?.aborted)reject(signal.reason);else signal?.addEventListener("abort",()=>reject(signal.reason),{once:true});
    }));
    const restoring=f.client.start(selected?f.task.id:null);await tick();
    assert.equal(f.client.getSnapshot().loading,selected);
    const history = selected ? null : f.client.refreshList();
    deadline.abort(new DOMException("Read deadline","TimeoutError"));await restoring;await history;
    assert.equal(f.client.getSnapshot().loading,false);assert.equal(f.client.getSnapshot().bundle,null);
    assert.equal(f.client.getSnapshot().error,selected ? "COPILOT_TASK_UNAVAILABLE" : null);
    if (!selected) assert.equal(f.client.getSnapshot().historyStatus, "error");
    assert.equal(f.calls.length, 1, "a timed-out restore is not automatically retried");
    f.client.suspend();
  }
  assert.deepEqual(timeouts, [120_000, 180_000]);
});

test("read deadlines cover a stalled response body and keep lifetime cancellation effective", async t => {
  let deadline=new AbortController();t.mock.method(AbortSignal,"timeout",()=>deadline.signal);
  const f=await fixture();f.setHook(async(_url,_method,_body,signal)=>new Response(new ReadableStream({start(controller){
    signal?.addEventListener("abort",()=>controller.error(signal.reason),{once:true});
  }})));
  const restoring=f.client.start(f.task.id);await tick();deadline.abort(new DOMException("Read deadline","TimeoutError"));await restoring;
  assert.equal(f.client.getSnapshot().loading,false);assert.equal(f.client.getSnapshot().bundle,null);
  deadline=new AbortController();
  const next=await fixture();let aborted=false;next.setHook(async(_url,_method,_body,signal)=>new Promise<Response>((_resolve,reject)=>{
    signal?.addEventListener("abort",()=>{aborted=true;reject(signal.reason);},{once:true});
  }));
  const loading=next.client.start(next.task.id);await tick();next.client.suspend();await loading;
  assert.equal(aborted,true);assert.equal(next.client.getSnapshot().bundle,null);
});

test("read deadlines are never attached to notes writes or model turns", async t => {
  const timeouts=t.mock.method(AbortSignal,"timeout",()=>new AbortController().signal);
  const f=await fixture();await f.client.start(f.task.id);await tick();f.client.setNotes("Save exact private note");await f.client.saveNotes();
  f.client.setInput("Ask once");await f.client.send();await tick();
  assert.ok(f.calls.some(call=>call.method==="PATCH"));assert.ok(f.calls.some(call=>call.method==="POST"));
  assert.equal(timeouts.mock.calls.length,f.calls.filter(call=>call.method==="GET").length);
});

test("the detail wait change preserves mutation signals, failures and one attempt", async t => {
  for (const status of [429, 503]) {
    const clock = readClock(t), f = await fixture(); await f.client.start(f.task.id); await tick();
    const response = deferred<Response>(); let mutationSignal: AbortSignal | undefined;
    f.setHook(async (_url, method, _body, signal) => {
      if (method === "PATCH") { mutationSignal = signal; return response.promise; }
    });
    f.client.setNotes("Private decision awaiting save");
    const deadlines = clock.deadlines.length, saving = f.client.saveNotes(); await tick();
    clock.advance(60_000); await tick();
    assert.equal(clock.deadlines.length, deadlines); assert.equal(mutationSignal?.aborted, false);
    response.resolve(Response.json({ code: "PRIVATE_DRAFT_UNAVAILABLE" }, { status })); await saving;
    const state = f.client.getSnapshot();
    assert.equal(state.error, "PRIVATE_DRAFT_UNAVAILABLE"); assert.equal(state.busy, false);
    assert.equal(state.notes, "Private decision awaiting save"); assert.equal(state.notesDirty, true);
    assert.equal(f.calls.filter(call => call.method === "PATCH").length, 1);
    f.client.suspend(); t.mock.restoreAll();
  }
});


test("known history HTTP access refusals still clear private content when their bodies time out", async t => {
  let deadline=new AbortController();t.mock.method(AbortSignal,"timeout",()=>deadline.signal);
  for(const status of [401,403,404]) {
    deadline=new AbortController();const f=await fixture();await f.client.start(f.task.id);await tick();
    f.client.setInput("Private draft");f.client.setNotes("Private decision");
    f.setHook(async(url,_method,_body,signal)=>url.endsWith("/tasks")?new Response(new ReadableStream({start(controller){
      signal?.addEventListener("abort",()=>controller.error(signal.reason),{once:true});
    }}),{status}):undefined);
    const reading=f.client.refreshList();await tick();deadline.abort(new DOMException("Read deadline","TimeoutError"));await reading;
    const state=f.client.getSnapshot();assert.equal(state.bundle,null);assert.deepEqual(state.tasks,[]);assert.equal(state.input,"");assert.equal(state.notes,"");assert.equal(state.loading,false);
  }
});

test("history read timeout preserves verified content and an existing private-save error", async t => {
  const deadline=new AbortController();t.mock.method(AbortSignal,"timeout",()=>deadline.signal);
  const f=await fixture();await f.client.start(f.task.id);await tick();
  f.client.setNotes("Keep unsaved private decision");
  f.setHook(async(_url,method)=>method==="PATCH"?Response.json({code:"PRIVATE_DRAFT_UNAVAILABLE"},{status:503}):undefined);
  await f.client.saveNotes();assert.equal(f.client.getSnapshot().error,"PRIVATE_DRAFT_UNAVAILABLE");
  f.setHook(async(url,_method,_body,signal)=>url.endsWith("/tasks")?new Promise<Response>((_resolve,reject)=>{
    signal?.addEventListener("abort",()=>reject(signal.reason),{once:true});
  }):undefined);
  const reading=f.client.refreshList();await tick();deadline.abort(new DOMException("Read deadline","TimeoutError"));await reading;
  const state=f.client.getSnapshot();assert.deepEqual(state.tasks,[]);assert.equal(state.bundle?.task.id,f.task.id);assert.equal(state.error,"PRIVATE_DRAFT_UNAVAILABLE");assert.equal(state.notes,"Keep unsaved private decision");assert.equal(state.notesDirty,true);assert.equal(state.loading,false);
});

test("late history cannot revive source-denied titles or clear a newer local conversation", async () => {
  for(const revokedList of [false,true]) {
    const f=await fixture(), list=deferred<Response>();f.setHook(async url=>url.endsWith("/tasks")?list.promise:undefined);
    await f.client.start(f.task.id);await tick();
    if(revokedList) {
      await f.client.newTask();f.client.setInput("New conversation question");
      list.resolve(Response.json({code:"COPILOT_TASK_ACCESS_DENIED"},{status:403}));
      await tick();assert.equal(f.client.getSnapshot().input,"New conversation question");assert.equal(f.client.getSnapshot().error,null);
    } else {
      f.setHook(async url=>url.endsWith(f.task.id)?Response.json({code:"COPILOT_TASK_SOURCE_CHANGED"},{status:409}):undefined);
      await f.client.refresh(false);list.resolve(Response.json([f.task]));await tick();
      const state=f.client.getSnapshot();assert.equal(state.bundle,null);assert.deepEqual(state.tasks,[]);assert.equal(state.recoveryTaskId,f.task.id);assert.equal(state.loading,false);
    }
  }
});

test("30-second passive polls and focus share one pending detail and request history once", async t => {
  const clock = readClock(t), f = await fixture(); await f.client.start(f.task.id); await tick();
  const before = f.calls.length, deadlines = clock.deadlines.length, response = deferred<Response>();
  const bundle = await f.bundle(); let signal: AbortSignal | undefined;
  f.setHook(async (url, _method, _body, currentSignal) => {
    if (url.endsWith(f.task.id)) { signal = currentSignal; return response.promise; }
  });
  const readers = [f.client.refresh(false)]; await tick();
  for (let index = 0; index < 3; index++) {
    clock.advance(30_000); readers.push(f.client.refresh(false)); await tick();
  }
  readers.push(f.client.refresh(true), f.client.refresh(true)); await tick();
  assert.equal(f.calls.length, before + 1); assert.equal(clock.deadlines.length, deadlines + 1);
  assert.equal(signal?.aborted, false);
  response.resolve(Response.json(bundle)); await Promise.all(readers); await tick();
  assert.equal(f.calls.filter(call => call.url.endsWith(f.task.id)).length, 2);
  assert.equal(f.calls.slice(before).filter(call => call.url.endsWith("/tasks")).length, 1);
  assert.equal(f.client.getSnapshot().error, null);
  assert.ok(f.calls.every(call => call.method === "GET"));
  f.setHook(undefined);
  await f.client.refresh(false);
  assert.equal(f.calls.slice(before).filter(call => call.url.endsWith(f.task.id)).length, 2, "settled results are never reused");
  f.client.suspend();
});

test("a joined passive header or body read expires at its original 120-second deadline without retry", async t => {
  for (const body of [false, true]) {
    const clock = readClock(t), f = await fixture(); await f.client.start(f.task.id); await tick();
    const before = f.calls.length;
    f.setHook(async (url, _method, _body, signal) => {
      if (!url.endsWith(f.task.id)) return;
      if (body) return new Response(new ReadableStream({ start(controller) {
        signal?.addEventListener("abort", () => controller.error(signal.reason), { once: true });
      } }));
      return new Promise<Response>((_resolve, reject) => signal?.addEventListener("abort", () => reject(signal.reason), { once: true }));
    });
    const reading = f.client.refresh(false); await tick();
    clock.advance(90_000); const joined = f.client.refresh(false); await tick();
    clock.advance(29_999); await tick(); assert.equal(f.client.getSnapshot().error, null);
    clock.advance(1); await Promise.all([reading, joined]);
    assert.equal(f.calls.length, before + 1); assert.equal(f.client.getSnapshot().error, "COPILOT_TASK_UNAVAILABLE");
    assert.equal(f.client.getSnapshot().revalidating, true);
    assert.equal(f.client.getSnapshot().bundle?.task.id, f.task.id);
    f.client.suspend(); t.mock.restoreAll();
  }
});

test("passive owner exists before transport and subscriber reentrancy and settles all joined readers", async () => {
  const f = await fixture(); await f.client.start(f.task.id); await tick();
  const response = deferred<Response>(), bundle = await f.bundle(), joined: Promise<void>[] = [];
  let reads = 0;
  f.setHook(async url => {
    if (url.endsWith(f.task.id)) { reads++; joined.push(f.client.refresh(false)); return response.promise; }
  });
  const unsubscribe = f.client.subscribe(() => { joined.push(f.client.refresh(false)); });
  const first = f.client.refresh(false); await tick();
  f.client.setInput("A newer unsent question while the same read is pending");
  unsubscribe(); assert.equal(reads, 1);
  response.resolve(Response.json(bundle)); await first; await Promise.all(joined);
  assert.equal(reads, 1); assert.equal(f.client.getSnapshot().input, "A newer unsent question while the same read is pending");
  assert.equal(f.client.getSnapshot().error, null); f.client.suspend();
});

test("a mutation starts a distinct passive owner and an old finally cannot release its replacement", async () => {
  for (const status of [200, 503]) {
    const f = await fixture(); await f.client.start(f.task.id); await tick();
    const oldBundle = await f.bundle(), old = deferred<Response>(), newer = deferred<Response>(); let reads = 0;
    f.setHook(async (url, method) => {
      if (method === "GET" && url.endsWith(f.task.id)) return ++reads === 1 ? old.promise : newer.promise;
    });
    const first = f.client.refresh(false); await tick();
    f.client.setNotes("The mutation has its own freshness fence"); await f.client.saveNotes(); await tick();
    const saved = await f.bundle(), second = f.client.refresh(false); await tick();
    assert.equal(reads, 2);
    old.resolve(status === 200 ? Response.json(oldBundle) : Response.json({code:"UNAVAILABLE"}, {status})); await first;
    const joined = f.client.refresh(false); await tick(); assert.equal(reads, 2);
    newer.resolve(Response.json(saved)); await Promise.all([second, joined]);
    assert.equal(f.client.getSnapshot().bundle?.task.revision, saved.task.revision);
    assert.equal(f.client.getSnapshot().notes, "The mutation has its own freshness fence");
    assert.equal(f.client.getSnapshot().error, null); f.client.suspend();
  }
});

test("passive and execution reconciliation owners never join across pause or release epochs", async () => {
  const f = await fixture(); await f.client.start(f.task.id); await tick();
  const old = deferred<Response>(), execution = deferred<Response>(), next = deferred<Response>(), bundle = await f.bundle(); let reads = 0;
  f.setHook(async url => url.endsWith(f.task.id) ? [old, execution, next][reads++]!.promise : undefined);
  const passive = f.client.refresh(false); await tick();
  const pause = f.client.beginExecutionReadPause(f.task.id)!;
  const first = pause.reconcile(), joined = pause.reconcile(); await tick(); assert.equal(reads, 2);
  old.resolve(Response.json(bundle)); await passive;
  const alsoJoined = pause.reconcile(); await tick(); assert.equal(reads, 2);
  pause.release();
  const after = f.client.refresh(false); await tick(); assert.equal(reads, 3);
  execution.resolve(Response.json(bundle)); await Promise.all([first, joined, alsoJoined]);
  const lastJoined = f.client.refresh(false); await tick(); assert.equal(reads, 3);
  next.resolve(Response.json(bundle)); await Promise.all([after, lastJoined]);
  assert.equal(f.client.getSnapshot().error, null); f.client.suspend();
});

test("ordinary chat sends the accepted composer revision without another full task read", async () => {
  const f = await fixture({ sync: async () => false, open: () => {} });
  await f.client.start(f.task.id); await tick();
  const post = deferred<Response>(), before = f.calls.length;
  f.client.setInput("Read the current customer website");
  f.setHook(async (url, method) => method === "POST" && url.endsWith("/turn") ? post.promise : undefined);
  const sending = f.client.send(); await tick();
  const calls = f.calls.slice(before), turn = calls.find(call => call.url.endsWith("/turn"));
  post.resolve(Response.json({})); await sending;
  assert.deepEqual(calls.map(call => call.method), ["PATCH", "POST"]);
  assert.equal(turn!.body.revision, (await f.bundle()).task.revision);
  assert.equal(f.calls.filter(call => call.url.endsWith("/turn")).length, 1);
  f.client.suspend();
});

test("saving unsubmitted input does not wait for or request a full private task graph", async () => {
  const f=await fixture();await f.client.start(f.task.id);await tick();
  const before=f.calls.length;
  f.setHook(async(url,method)=>{if(method==="GET"&&url.endsWith(f.task.id))assert.fail("input acknowledgement must not read history");});
  f.client.setInput("Keep this customer question");
  assert.equal(await f.client.persistInput(),true);
  const calls=f.calls.slice(before);
  assert.equal(calls.length,1);assert.equal(calls[0]!.method,"PATCH");
  assert.deepEqual(Object.keys(calls[0]!.body).sort(),["action","revision","text"]);
  assert.equal(calls[0]!.body.action,"input");
  assert.equal(f.client.getSnapshot().inputDirty,false);assert.equal(f.client.getSnapshot().input,"Keep this customer question");
  assert.equal(f.client.getSnapshot().bundle?.messages.length,0);f.client.suspend();
});

test("an invalid input acknowledgement preserves dirty text and never dispatches the question", async () => {
  const f=await fixture();await f.client.start(f.task.id);await tick();
  f.setHook(async(_url,method)=>method==="PATCH"?Response.json({taskId:f.task.id,revision:f.task.revision+1,
    draft:{key:"notes",text:"foreign draft",revision:f.task.revision+1,contractVersion:"private-notes/1"}}):undefined);
  f.client.setInput("Do not lose this question");await f.client.send();
  assert.equal(f.client.getSnapshot().input,"Do not lose this question");assert.equal(f.client.getSnapshot().inputDirty,true);
  assert.equal(f.calls.filter(call=>call.url.endsWith("/turn")).length,0);f.client.suspend();
});

test("task form sync and legacy sync still read the revision after their writes", async () => {
  for (const result of [true, undefined]) {
    let sync = async (): Promise<boolean | void> => result;
    const f = await fixture({ sync: () => sync(), open: () => {} });
    await f.client.start(f.task.id); await tick();
    sync = async () => {
      const current = await f.bundle();
      assert.equal(await f.store.mutate(f.scope, f.task.id, current.task.revision, {
        ruleVersion: TASK_RULE_VERSION, draft: {key:"form-sync",text:"Human correction"},
      }), true);
      return result;
    };
    f.client.setInput("Use the corrected form"); await f.client.send();
    const turn = f.calls.find(call => call.url.endsWith("/turn"))!;
    assert.equal(turn.body.revision, (await f.bundle()).task.revision);
    assert.ok(f.client.getSnapshot().bundle!.drafts.some(draft => draft.key === "form-sync"));
    f.client.suspend();
  }
});

test("a turn-boundary access refusal still clears private content without retrying the question", async () => {
  for (const [code, status] of [["COPILOT_TASK_ACCESS_DENIED",403],["COPILOT_TASK_SOURCE_CHANGED",409]] as const) {
    const f = await fixture({sync:async()=>false,open:()=>{}}); await f.client.start(f.task.id); await tick();
    let refused = false;
    f.setHook(async (url, method) => {
      if (method === "POST" && url.endsWith("/turn")) refused = true;
      if (refused) return Response.json({code},{status});
    });
    f.client.setInput("Read current authorized facts"); await f.client.send();
    const state=f.client.getSnapshot();
    assert.equal(f.calls.filter(call => call.url.endsWith("/turn")).length,1);
    assert.equal(state.bundle,null);assert.equal(state.input,"");assert.equal(state.pending,null);
    assert.equal(state.busy,false);f.client.suspend();
  }
});

test("a concurrent task revision is refused by the turn endpoint without automatic model replay", async () => {
  const f = await fixture(); await f.client.start(f.task.id); await tick();
  let turnRevision: unknown, currentRevision = 0;
  f.setHook(async (url, method, body) => {
    if (method !== "POST" || !url.endsWith("/turn")) return;
    turnRevision = body.revision;
    const current = await f.bundle();
    await f.store.mutate(f.scope, f.task.id, current.task.revision, {
      ruleVersion: TASK_RULE_VERSION, draft: {key:"other-tab",text:"A concurrent change"},
    });
    currentRevision = (await f.bundle()).task.revision;
    return Response.json({code:"COPILOT_TASK_TASK_CONFLICT"},{status:409});
  });
  f.client.setInput("Read only"); await f.client.send();
  assert.equal(f.calls.filter(call => call.url.endsWith("/turn")).length, 1);
  assert.ok(Number(turnRevision) < currentRevision);
  assert.equal(f.client.getSnapshot().bundle?.task.revision, currentRevision);
  assert.equal(f.client.getSnapshot().pending?.question, "Read only");
  assert.equal(f.client.getSnapshot().busy, false); f.client.suspend();
});

test("send freshness and its one model POST never join or replay a pending passive read", async () => {
  const f = await fixture(); await f.client.start(f.task.id); await tick();
  const old = deferred<Response>(), post = deferred<Response>(), bundle = await f.bundle(); let reads = 0;
  f.setHook(async (url, method) => {
    if (method === "GET" && url.endsWith(f.task.id) && ++reads === 1) return old.promise;
    if (method === "POST" && url.endsWith("/turn")) return post.promise;
  });
  const passive = f.client.refresh(false); await tick();
  f.client.setInput("One bounded read-only question"); const sending = f.client.send(); await tick();
  assert.equal(reads, 1, "input persistence acknowledges only its own write; no full task read blocks the turn");
  await f.client.refresh(); await f.client.send();
  assert.equal(f.calls.filter(call => call.url.endsWith("/turn")).length, 1);
  old.resolve(Response.json(bundle)); await passive;
  post.resolve(Response.json({})); await sending;
  assert.equal(f.calls.filter(call => call.url.endsWith("/turn")).length, 1);
  assert.equal(reads, 2, "send completion makes its fresh receipt read"); f.client.suspend();
});

test("a queued passive owner invalidated before transport cannot revive a restarted lifetime", async () => {
  const f = await fixture(); await f.client.start(f.task.id); await tick();
  const before = f.calls.length, reading = f.client.refresh(false);
  f.client.suspend(); await reading;
  assert.equal(f.calls.length, before); assert.equal(f.client.getSnapshot().bundle, null);
  await f.client.start(f.task.id); await tick();
  await f.client.refresh(false);
  assert.equal(f.calls.slice(before).filter(call => call.url.endsWith(f.task.id)).length, 2);
  f.client.suspend();
});

test("a subscriber refreshed during this owner's acceptance joins it without another detail or early result", async () => {
  const f = await fixture(); await f.client.start(f.task.id); await tick();
  const response = deferred<Response>(), bundle = await f.bundle(), joined: Promise<void>[] = []; let reads = 0;
  f.setHook(async url => { if (url.endsWith(f.task.id)) { reads++; return response.promise; } });
  let observed = false, joinedSettled = false;
  const unsubscribe = f.client.subscribe(() => {
    if (observed) return;
    observed = true;
    joined.push(f.client.refresh(false).then(() => { joinedSettled = true; }));
    assert.equal(joinedSettled, false, "the joining reader receives the real pending operation");
  });
  const first = f.client.refresh(false); await tick(); response.resolve(Response.json(bundle));
  await first; await Promise.all(joined); unsubscribe();
  assert.equal(observed, true); assert.equal(joinedSettled, true); assert.equal(reads, 1);
  assert.equal(f.client.getSnapshot().error, null); f.client.suspend();
});

test("explicit stop keeps its control key across unknown responses and does not replay the turn",async()=>{
  const f=await fixture();await f.client.start(f.task.id);await tick();const entered=deferred<void>(),reply=deferred<Response>();
  const stops:Record<string,unknown>[]=[];
  f.setHook(async(url,method,body)=>{
    if(url.endsWith("/turn")&&method==="POST"){entered.resolve();return reply.promise;}
    if(url.endsWith("/run")&&method==="POST"){
      stops.push(body);
      if(stops.length===1)return Response.json({code:"UNAVAILABLE"},{status:503});
      return Response.json({requestId:body.requestId,turnId:null,status:"stop_requested",cancelRequestId:body.cancelRequestId,finishedAt:null,events:[]});
    }
    return undefined;
  });
  f.client.setInput("Read only");const sending=f.client.send();await entered.promise;
  const key=f.client.getSnapshot().pending!.requestId;await f.client.stopGeneration();assert.equal(f.client.getSnapshot().stopping,"unknown");await f.client.stopGeneration();assert.equal(f.client.getSnapshot().stopping,"requested");
  assert.equal(stops.length,2);assert.equal(stops[0]!.requestId,key);assert.equal(stops[0]!.cancelRequestId,stops[1]!.cancelRequestId);assert.equal(f.calls.filter(c=>c.url.endsWith("/turn")).length,1);
  reply.resolve(Response.json({code:"REQUEST_INTERRUPTED"},{status:409}));await sending;
});
test("stop during the local send preflight never dispatches a model turn",async()=>{
  const entered=deferred<void>(),release=deferred<void>();const f=await fixture({sync:async()=>{entered.resolve();await release.promise;},open:()=>{}});await f.client.start(f.task.id);await tick();
  f.client.setInput("Read only");const sending=f.client.send();await entered.promise;await f.client.stopGeneration();release.resolve();await sending;
  assert.equal(f.calls.filter(c=>c.url.endsWith("/turn")).length,0);assert.equal(f.client.getSnapshot().input,"Read only");assert.equal(f.client.getSnapshot().busy,false);
});

test("an unknown observation cannot trigger an explicit metered replay",async()=>{
 const f=await fixture();await f.client.start(f.task.id);await tick();
 f.setHook(async(url,method)=>{if(method==="POST"&&url.endsWith("/turn"))return Response.json({code:"UNAVAILABLE"},{status:503});if(url.includes("/run?"))return Response.json({code:"UNAVAILABLE"},{status:503});});
 f.client.setInput("Read only");await f.client.send();await f.client.continueAfterFailure();assert.equal(f.calls.filter(c=>c.url.endsWith("/turn")).length,1);assert.ok(f.client.getSnapshot().pending);f.client.suspend();
});
test("late run observations cannot repopulate another task selection",async()=>{
 const f=await fixture();await f.client.start(f.task.id);await tick();const entered=deferred<void>(),reply=deferred<Response>(),observed=deferred<Response>();
 f.setHook(async(url,method)=>{if(method==="POST"&&url.endsWith("/turn")){entered.resolve();return reply.promise;}if(url.includes("/run?"))return observed.promise;});
 f.client.setInput("Read only");const sending=f.client.send();await entered.promise;const requestId=f.client.getSnapshot().pending!.requestId;const reading=f.client.observeRun();f.client.suspend();await f.client.start(null);observed.resolve(Response.json({requestId,status:"running",finishedAt:null,events:[]}));await reading;assert.equal(f.client.getSnapshot().run,null);reply.resolve(Response.json({}));await sending;f.client.suspend();
});

test("checking an unknown stop is read-only and preserves the original stop key for a later explicit action",async()=>{
 const f=await fixture();await f.client.start(f.task.id);await tick();const entered=deferred<void>(),reply=deferred<Response>();let key="",requestId="";
 f.setHook(async(url,method,body)=>{if(url.endsWith("/turn")&&method==="POST"){entered.resolve();return reply.promise;}if(url.endsWith("/run")&&method==="POST"){key=String(body.cancelRequestId);requestId=String(body.requestId);return Response.json({code:"UNAVAILABLE"},{status:503});}if(url.includes("/run?"))return Response.json({requestId,status:"running",turnId:null,finishedAt:null,events:[]});});
 f.client.setInput("Read only");const sending=f.client.send();await entered.promise;await f.client.stopGeneration();const before=f.calls.filter(c=>c.method==="POST").length;await f.client.observeRun();assert.equal(f.calls.filter(c=>c.method==="POST").length,before);assert.equal(f.client.getSnapshot().stopping,undefined);await f.client.stopGeneration();assert.equal(f.calls.filter(c=>c.url.endsWith("/run")).at(-1)!.body.cancelRequestId,key);reply.resolve(Response.json({}));await sending;f.client.suspend();
});

test("a late stop receipt cannot replace the next turn's live control",async()=>{
 const f=await fixture();await f.client.start(f.task.id);await tick();const first=deferred<Response>(),second=deferred<Response>(),stop=deferred<Response>(),entered1=deferred<void>(),entered2=deferred<void>();let calls=0;
 f.setHook(async(url,method)=>{if(url.endsWith("/turn")&&method==="POST"){calls++;if(calls===1){entered1.resolve();return first.promise;}entered2.resolve();return second.promise;}if(url.endsWith("/run")&&method==="POST")return stop.promise;});
 f.client.setInput("First");const send1=f.client.send();await entered1.promise;const old=f.client.getSnapshot().pending!.requestId;const stopping=f.client.stopGeneration();first.resolve(Response.json({}));await send1;
 f.client.setInput("Next");const send2=f.client.send();await entered2.promise;const current=f.client.getSnapshot().pending!.requestId;assert.notEqual(current,old);
 stop.resolve(Response.json({requestId:old,status:"interrupted",finishedAt:new Date().toISOString(),turnId:null,events:[]}));await stopping;assert.equal(f.client.getSnapshot().pending!.requestId,current);assert.equal(f.client.getSnapshot().run,null);
 second.resolve(Response.json({}));await send2;f.client.suspend();
});

test("an older run GET cannot roll back an acknowledged stop or terminal state",async()=>{
 const f=await fixture();await f.client.start(f.task.id);await tick();const entered=deferred<void>(),reply=deferred<Response>(),old=deferred<Response>();let requestId="",reads=0;
 f.setHook(async(url,method,body)=>{if(url.endsWith("/turn")&&method==="POST"){requestId=String(body.requestId);entered.resolve();return reply.promise;}if(url.endsWith("/run")&&method==="POST")return Response.json({requestId,status:"stop_requested",sequence:4,turnId:null,finishedAt:null,events:[]});if(url.includes("/run?")){if(++reads===1)return old.promise;return Response.json({requestId,status:"interrupted",sequence:5,turnId:null,finishedAt:new Date().toISOString(),events:[]});}});
 f.client.setInput("Read only");const sending=f.client.send();await entered.promise;const observing=f.client.observeRun();await f.client.stopGeneration();old.resolve(Response.json({requestId,status:"running",sequence:3,turnId:null,finishedAt:null,events:[]}));await observing;assert.equal(f.client.getSnapshot().run!.status,"stop_requested");assert.equal(f.client.getSnapshot().stopping,"requested");await f.client.observeRun();await f.client.stopGeneration();assert.equal(f.client.getSnapshot().run!.status,"interrupted");assert.equal(f.client.getSnapshot().stopping,undefined);reply.resolve(Response.json({}));await sending;f.client.suspend();
});
test("terminal turn observations keep checking the original upstream attempt until its separate terminal state",async()=>{
 const f=await fixture();await f.client.start(f.task.id);await tick();const entered=deferred<void>(),reply=deferred<Response>();let requestId="",reads=0;const attempt=crypto.randomUUID();
 f.setHook(async(url,method,body)=>{if(url.endsWith("/turn")&&method==="POST"){requestId=String(body.requestId);entered.resolve();return reply.promise;}if(url.includes("/run?")){reads++;return Response.json({requestId,status:"interrupted",sequence:5,turnId:null,finishedAt:new Date().toISOString(),events:[{phase:"transport_started",sequence:1,transportAttemptId:attempt}],upstream:{available:true,value:{transportAttemptId:attempt,requestId:"a".repeat(64),taskId:f.task.id,state:reads===1?"running":"aborted",sequence:reads,events:[]}}});}});
 f.client.setInput("Read only");const sending=f.client.send();await entered.promise;assert.equal(await f.client.observeRun(),false);reply.resolve(Response.json({}));await sending;assert.equal(f.client.getSnapshot().pending,null);assert.equal(await f.client.observeRun(),true);assert.equal(reads,2);assert.equal(f.client.getSnapshot().run!.upstream!.value!.state,"aborted");f.client.suspend();
});
test("rejecting a stale terminal observation does not stop checks of a still running upstream",async()=>{
 const f=await fixture();await f.client.start(f.task.id);await tick();const entered=deferred<void>(),reply=deferred<Response>(),stale=deferred<Response>();let requestId="",reads=0;const attempt=crypto.randomUUID(),events=[{phase:"transport_started",sequence:1,transportAttemptId:attempt}];
 f.setHook(async(url,method,body)=>{if(url.endsWith("/turn")&&method==="POST"){requestId=String(body.requestId);entered.resolve();return reply.promise;}if(url.includes("/run?")){reads++;if(reads===1)return stale.promise;return Response.json({requestId,status:"interrupted",sequence:5,turnId:null,finishedAt:new Date().toISOString(),events,upstream:{available:true,value:{transportAttemptId:attempt,state:"running",sequence:3,events:[]}}});}});
 f.client.setInput("Read only");const sending=f.client.send();await entered.promise;const old=f.client.observeRun();assert.equal(await f.client.observeRun(),false);stale.resolve(Response.json({requestId,status:"interrupted",sequence:4,turnId:null,finishedAt:new Date().toISOString(),events}));assert.equal(await old,false);reply.resolve(Response.json({}));await sending;f.client.suspend();
});

test("a verified completed turn displays its persisted draft before unlock without another full read or old failure flash", async () => {
  const f = await fixture({ sync: async () => false, open: () => assert.fail("preparing a draft must not navigate") });
  const old = await f.store.beginTurn(f.scope, f.task.id, f.task.revision, crypto.randomUUID(), "Old attempt", "old-hash", TASK_RULE_VERSION);
  await f.store.finishTurn(f.scope, f.task.id, old!.id, { errorCode: "task_budget_exhausted" });
  await f.client.start(f.task.id); await tick(); const before = f.calls.length;
  const unlocked: TaskView[] = []; let started = false;
  const unsubscribe = f.client.subscribe(() => { const s = f.client.getSnapshot(); started ||= s.busy; if (started && !s.busy && s.bundle) unlocked.push(s.bundle); });
  f.setHook(async (url, method, body) => {
    if (method !== "POST" || !url.endsWith("/turn")) return;
    const task = (await f.bundle()).task;
    const turn = await f.store.beginTurn(f.scope, task.id, task.revision, String(body.requestId), String(body.question), "new-hash", TASK_RULE_VERSION);
    await f.store.finishTurn(f.scope, task.id, turn!.id, { answer: "Customer draft ready; review and save", tokens: 20,
      forms: [{ key: "company", text: JSON.stringify({ module: "account", fields: { name: "Requested Company" } }) }] });
    return Response.json({ view: await f.bundle(), incomplete: true });
  });
  f.client.setInput("Register Requested Company"); unlocked.length = 0;
  await f.client.send(); unsubscribe();
  const state = f.client.getSnapshot();
  assert.equal(state.busy, false); assert.equal(state.pending, null); assert.equal(state.error, null);
  assert.ok(state.bundle?.drafts.some(draft => draft.key === "company"));
  assert.equal(state.bundle?.turns.at(-1)?.status, "succeeded");
  assert.equal(f.calls.slice(before).filter(call => call.method === "GET" && call.url.endsWith(f.task.id)).length, 0);
  assert.ok(unlocked.length); assert.ok(unlocked.every(view => view.turns.at(-1)?.status === "succeeded"));
  f.client.suspend();
});

test("legacy turn completion stays locked while its read-only result reconciliation replaces the old failed turn", async () => {
  const f = await fixture({ sync: async () => false, open: () => {} }); await f.client.start(f.task.id); await tick();
  const reading = deferred<Response>(), entered = deferred<void>();
  f.setHook(async (url, method) => {
    if (method === "POST" && url.endsWith("/turn")) return Response.json({});
    if (method === "GET" && url.endsWith(f.task.id)) { entered.resolve(); return reading.promise; }
  });
  f.client.setInput("Read current facts"); const sending = f.client.send(); await entered.promise;
  assert.equal(f.client.getSnapshot().busy, true); assert.equal(f.client.getSnapshot().generating, true);
  reading.resolve(Response.json(await f.bundle())); await sending;
  assert.equal(f.client.getSnapshot().busy, false);
  assert.equal(f.calls.filter(call => call.url.endsWith("/turn")).length, 1); f.client.suspend();
});

test("a completion view for another identity or request cannot replace the selected task", async () => {
  for (const boundary of ["task", "actor", "workspace", "request"] as const) {
    const f = await fixture({ sync: async () => false, open: () => {} }); await f.client.start(f.task.id); await tick();
    const before = f.calls.length;
    f.setHook(async (url, method, body) => {
      if (method !== "POST" || !url.endsWith("/turn")) return;
      const view = await f.bundle();
      view.turns = [{ id: crypto.randomUUID(), requestId: boundary === "request" ? crypto.randomUUID() : String(body.requestId), questionHash: "hash", ruleVersion: TASK_RULE_VERSION,
        status: "succeeded", userMessageId: crypto.randomUUID(), assistantMessageId: "foreign-message", errorCode: null }];
      view.messages = [{ id: "foreign-message", seq: 10, role: "assistant", content: "FOREIGN_RESPONSE", createdAt: new Date() }];
      if (boundary === "task") view.task.id = crypto.randomUUID();
      if (boundary === "actor") view.task.actorSub = "other-actor";
      if (boundary === "workspace") view.task.workspaceId = "other-workspace";
      return Response.json({ view });
    });
    f.client.setInput("Read only"); await f.client.send();
    assert.doesNotMatch(JSON.stringify(f.client.getSnapshot()), /FOREIGN_RESPONSE/);
    assert.equal(f.client.getSnapshot().bundle?.task.id, f.task.id);
    assert.equal(f.calls.slice(before).filter(call => call.method === "GET" && call.url.endsWith(f.task.id)).length, 1); f.client.suspend();
  }
});


test("explicit customer creation calls the short business endpoint and leaves the old task and current customer untouched", async () => {
  for (const path of ["/account", `/account/${crypto.randomUUID()}`]) {
    const opened: string[] = [];
    const f = await fixture({ sync: async () => assert.fail("customer creation needs no old form synchronization"), open: () => {},
      createCustomer: text => { opened.push(text); return true; }, editCustomer: () => assert.fail("new customer intent must never edit the current customer") });
    try {
      await f.client.start(f.task.id); await tick(); f.client.setPageContext(routePageContext(path));
      const recordId = crypto.randomUUID();
      f.setHook(async (url, _method, body) => url === "/api/copilot/create" ? Response.json({ ok: true, state: {
        requestId: body.requestId, taskId: crypto.randomUUID(), module: "account", revision: 3, command: body.text,
        answers: [], fields: { name: "Acme" }, status: "succeeded", result: { kind: "account", id: recordId, name: "Acme", number: "ACC-TEST", href: `/account/${recordId}` },
      } }) : undefined);
      const before = f.calls.length;
      f.client.setInput("Add a customer Acme and complete its details");
      await f.client.send(); await f.client.send();
      assert.deepEqual(opened, []);
      assert.equal(f.calls.length, before + 1); assert.equal(f.calls.at(-1)?.url, "/api/copilot/create");
      assert.equal(f.client.getSnapshot().direct?.result?.id, recordId); assert.equal(f.client.getSnapshot().input, "");
      assert.equal(f.client.getSnapshot().busy, false);
    } finally { f.client.suspend(); }
  }
});


test("current customer enrichment goes straight to its editor without reading the task graph", async () => {
  const opened: {id:string;text:string}[] = [];
  const f = await fixture({ sync: async () => { assert.fail("no unrelated form synchronization"); }, open: () => {}, editCustomer: (id,text) => { opened.push({id,text}); return true; } });
  await f.client.start(f.task.id); await tick();
  const id=crypto.randomUUID(); f.client.setPageContext(routePageContext(`/account/${id}`));
  const before=f.calls.length;f.client.setInput("Complete this customer details");await f.client.send();
  assert.deepEqual(opened,[{id,text:"Complete this customer details"}]);assert.equal(f.calls.length,before);f.client.suspend();
});


test("single lead creation uses the short endpoint without old task persistence, old form sync or navigation", async () => {
  const opened: string[] = [];
  const f = await fixture({ sync: async () => assert.fail("no old task prerequisite"), open: () => {},
    createLead: text => { opened.push(text); return true; }, createCustomer: () => assert.fail("lead must not create a customer") });
  try {
    await f.client.start(f.task.id); await tick();
    f.setHook(async (url, _method, body) => url === "/api/copilot/create" ? Response.json({ ok: true, state: {
      requestId: body.requestId, taskId: crypto.randomUUID(), module: "lead", revision: 2, command: body.text,
      answers: [], fields: { companyName: "Acme", subject: "Store upgrade" }, status: "succeeded", result: { kind: "lead", id: crypto.randomUUID(), name: "Store upgrade", number: "LD-TEST", href: "/lead" },
    } }) : undefined);
    const before = f.calls.length;
    f.client.setInput("Add a lead for Acme needing a store upgrade");
    await f.client.send(); await f.client.send();
    assert.deepEqual(opened, []);
    assert.equal(f.calls.length, before + 1); assert.equal(f.calls.at(-1)?.url, "/api/copilot/create");
    assert.equal(f.client.getSnapshot().direct?.result?.name, "Store upgrade"); assert.equal(f.client.getSnapshot().input, "");
    assert.equal(f.client.getSnapshot().busy, false);
  } finally { f.client.suspend(); }
});


test("single contact creation carries only current customer context and skips general task work", async () => {
  for (const path of ["/account", `/account/${crypto.randomUUID()}`]) {
    const opened: { text: string; accountId?: string }[] = [];
    const f = await fixture({ sync: async () => assert.fail("no history or old form prerequisite"), open: () => {}, createContact: (text, accountId) => { opened.push({ text, accountId }); return true; }, createCustomer: () => assert.fail("a contact is not a new customer") });
    try {
      await f.client.start(f.task.id); await tick(); f.client.setPageContext(routePageContext(path)); f.setHook(shortCreationReply);
      const before = f.calls.length; f.client.setInput("Add a contact Alex for Acme"); await f.client.send(); await f.client.send();
      assert.deepEqual(opened, []); assert.equal(f.calls.at(-1)?.url, "/api/copilot/create");
      assert.deepEqual(f.calls.at(-1)?.body.fields, path === "/account" ? undefined : { accountId: path.split("/")[2] });
      assert.equal(f.calls.length, before + 1); assert.equal(f.client.getSnapshot().input, ""); assert.equal(f.client.getSnapshot().busy, false);
    } finally { f.client.suspend(); }
  }
});

test("single product creation calls the short endpoint and clears input once", async () => {
  const opened: string[] = [];
  const f = await fixture({ sync: async () => assert.fail("no task sync for product creation"), open: () => {}, createProduct: text => { opened.push(text); return true; } });
  try {
    await f.client.start(f.task.id); await tick(); f.setHook(shortCreationReply);
    const before = f.calls.length; f.client.setInput("新增产品；产品名称：巡检软件；单位：套"); await f.client.send(); await f.client.send();
    assert.deepEqual(opened, []); assert.equal(f.calls.length, before + 1); assert.equal(f.calls.at(-1)?.url, "/api/copilot/create"); assert.equal(f.client.getSnapshot().input, "");
  } finally { f.client.suspend(); }
});


test("explicit opportunity creation uses one short request without creating a generic task", async () => {
  const opened: string[] = [];
  const f = await fixture({ sync: async () => assert.fail("no task sync for opportunity creation"), open: () => {}, createOpportunity: text => { opened.push(text); return true; } });
  try {
    await f.client.start(f.task.id); await tick(); f.setHook(shortCreationReply);
    const before = f.calls.length; f.client.setInput("新增商机 门店巡检"); await f.client.send(); await f.client.send();
    assert.deepEqual(opened, []); assert.equal(f.calls.length, before + 1); assert.equal(f.calls.at(-1)?.url, "/api/copilot/create"); assert.equal(f.client.getSnapshot().input, "");
  } finally { f.client.suspend(); }
});


test("single visit creation carries only the current object to its short request without task graph work", async () => {
  for (const path of ["/account", `/account/${crypto.randomUUID()}`, `/pipeline/${crypto.randomUUID()}`]) {
    const opened: { text: string; account?: string; opportunity?: string }[] = [];
    const f = await fixture({ sync: async () => assert.fail("no task or form sync for a visit draft"), open: () => {}, createVisit: (text, account, opportunity) => { opened.push({ text, account, opportunity }); return true; } });
    try {
      await f.client.start(f.task.id); await tick(); f.setHook(shortCreationReply); f.client.setPageContext(routePageContext(path)); const before = f.calls.length;
      f.client.setInput("Create a visit for Acme"); await f.client.send(); await f.client.send();
      assert.deepEqual(opened, []);
      assert.equal(f.calls.length, before + 1); assert.equal(f.calls.at(-1)?.url, "/api/copilot/create"); assert.equal(f.client.getSnapshot().input, "");
    } finally { f.client.suspend(); }
  }
});


test("single campaign creation skips general task history and uses one short request", async () => {
  const opened: string[] = [];
  const f = await fixture({ sync: async () => assert.fail("no generic task sync"), open: () => {}, createCampaign: text => { opened.push(text); return true; } });
  try {
    await f.client.start(f.task.id); await tick(); f.setHook(shortCreationReply); const before = f.calls.length;
    f.client.setInput("新增营销活动；名称：春季交流会"); await f.client.send(); await f.client.send();
    assert.deepEqual(opened, []); assert.equal(f.calls.length, before + 1); assert.equal(f.calls.at(-1)?.url, "/api/copilot/create"); assert.equal(f.client.getSnapshot().input, "");
  } finally { f.client.suspend(); }
});

test("single execution creation uses current campaign and skips general task synchronization", async () => {
  const opened: { text: string; campaign?: string }[] = [];
  const f = await fixture({ sync: async () => assert.fail("no generic task sync"), open: () => {}, createExecution: (text, campaign) => { opened.push({ text, campaign }); return true; } });
  try {
    await f.client.start(f.task.id); await tick(); f.setHook(shortCreationReply); f.client.setPageContext(routePageContext("/campaign", "focus=00000000-0000-4000-a000-000000000001")); const before = f.calls.length;
    f.client.setInput("Add an execution item"); await f.client.send(); await f.client.send();
    assert.deepEqual(opened, []); assert.equal(f.calls.length, before + 1); assert.equal(f.calls.at(-1)?.url, "/api/copilot/create"); assert.equal(f.client.getSnapshot().input, "");
  } finally { f.client.suspend(); }
});

test("single segment creation calls the short endpoint without generic task synchronization", async () => {
  const opened: { text: string; campaign?: string }[] = [];
  const f = await fixture({ sync: async () => assert.fail("no generic task sync"), open: () => {}, createSegment: text => { opened.push({ text }); return true; } });
  try {
    await f.client.start(f.task.id); await tick(); f.setHook(shortCreationReply); f.client.setPageContext(routePageContext("/campaign", "focus=00000000-0000-4000-a000-000000000001")); const before = f.calls.length;
    f.client.setInput("Add a market segment"); await f.client.send(); await f.client.send();
    assert.deepEqual(opened, []); assert.equal(f.calls.length, before + 1); assert.equal(f.calls.at(-1)?.url, "/api/copilot/create"); assert.equal(f.client.getSnapshot().input, "");
  } finally { f.client.suspend(); }
});


test("single solution creation calls the short endpoint without generic task synchronization or repeated sends", async () => {
  const opened: string[] = [];
  const f = await fixture({ sync: async () => assert.fail("no generic task sync"), open: () => {}, createSolution: text => { opened.push(text); return true; } });
  try {
    await f.client.start(f.task.id); await tick(); f.setHook(shortCreationReply); const before = f.calls.length;
    f.client.setInput("新增方案；名称：巡检组合；产品：巡检软件×2"); await f.client.send(); await f.client.send();
    assert.deepEqual(opened, []); assert.equal(f.calls.length, before + 1); assert.equal(f.calls.at(-1)?.url, "/api/copilot/create"); assert.equal(f.client.getSnapshot().input, "");
  } finally { f.client.suspend(); }
});


for (const [command, path, query, expected] of [
  ["新增合同；名称：资料登记；编号：HT-1", "/account/00000000-0000-4000-a000-000000000001", "", { accountId: "00000000-0000-4000-a000-000000000001" }],
  ["新增项目；名称：资料登记；编号：PRJ-1", "/account/00000000-0000-4000-a000-000000000001", "", { accountId: "00000000-0000-4000-a000-000000000001" }],
  ["new milestone; name: Pilot", "/delivery", "project=00000000-0000-4000-a000-000000000001", { projectId: "00000000-0000-4000-a000-000000000001" }],
  ["new instalment; amount: 100", "/collection", "project=00000000-0000-4000-a000-000000000001", { projectId: "00000000-0000-4000-a000-000000000001" }],
  ["new instalment", "/account/00000000-0000-4000-a000-000000000001", "", { accountId: "00000000-0000-4000-a000-000000000001" }],
] as const) test(`settlement short creation inherits necessary page defaults without sync or duplicate send: ${command}`, async () => {
  const f = await fixture({ sync: async () => assert.fail("no generic sync"), open: () => assert.fail("no required form navigation") });
  try {
    await f.client.start(f.task.id); await tick(); f.setHook(shortCreationReply);
    f.client.setPageContext(routePageContext(path, query)); const before = f.calls.length;
    f.client.setInput(command); await f.client.send(); await f.client.send();
    assert.equal(f.calls.length, before + 1); assert.equal(f.calls.at(-1)?.url, "/api/copilot/create");
    assert.deepEqual(f.calls.at(-1)?.body.fields, expected); assert.equal(f.client.getSnapshot().input, "");
  } finally { f.client.suspend(); }
});

for (const question of ["\u67e5\u770b\u5ba2\u6237\u5217\u8868", "\u7edf\u8ba1\u8fdb\u884c\u4e2d\u5546\u673a\u6570\u91cf\u548c\u91d1\u989d", "\u67e5\u770b\u5ba2\u6237ACC-0042\u7684\u5168\u90e8\u5546\u673a\u5217\u8868"]) test(`literal list query never syncs or sends a generic task: ${question}`, async () => {
  const opened: string[] = [];
  const f = await fixture({ sync: async () => assert.fail("no generic task persistence"), open: () => {}, lookup: text => { opened.push(text); return true; } });
  try {
    await f.client.start(f.task.id); await tick(); const before = f.calls.length;
    f.client.setInput(question); await f.client.send(); await f.client.send();
    assert.deepEqual(opened, [question]); assert.equal(f.calls.length, before);
  } finally { f.client.suspend(); }
});

test("standalone basic lookup skips generic task persistence and repeated sends", async () => {
  const opened: string[] = [];
  const f = await fixture({ sync: async () => assert.fail("no generic sync"), open: () => {}, lookup: text => { opened.push(text); return true; } });
  try {
    await f.client.start(f.task.id); await tick(); const before = f.calls.length;
    const question = "\u67e5\u770b\u5ba2\u6237\u201cAcme\u201d\u7684\u5b98\u7f51";
    f.client.setInput(question); await f.client.send(); await f.client.send();
    assert.deepEqual(opened, [question]); assert.equal(f.calls.length, before);
  } finally { f.client.suspend(); }
});

for (const section of ["\u8054\u7cfb\u4eba", "\u8ddf\u8fdb\u539f\u6587", "\u627f\u8bfa", "\u51b3\u7b56\u94fe", "\u7ade\u4e89\u8bb0\u5f55"]) test(`standalone related read stays out of generic model/task execution: ${section}`, async () => {
  const opened: string[] = [];
  const f = await fixture({ sync: async () => assert.fail("no task sync"), open: () => {}, lookup: text => { opened.push(text); return true; } });
  try {
    await f.client.start(f.task.id); await tick(); const before = f.calls.length;
    const question = `\u67e5\u8be2\u5ba2\u6237ACC-0042\u7684${section}`;
    f.client.setInput(question); await f.client.send(); await f.client.send();
    assert.deepEqual(opened, [question]); assert.equal(f.calls.length, before); assert.equal(f.client.getSnapshot().input, "");
  } finally { f.client.suspend(); }
});

for (const kind of ["\u4ea7\u54c1", "\u65b9\u6848", "\u7ec6\u5206\u5e02\u573a"]) test(`catalog read uses the same fast route without generic task/model work: ${kind}`, async () => {
  const opened: string[] = [];
  const f = await fixture({ sync: async () => assert.fail("no task sync"), open: () => {}, lookup: text => { opened.push(text); return true; } });
  try {
    await f.client.start(f.task.id); await tick(); const before = f.calls.length;
    const question = `\u67e5\u8be2${kind}\u201cExact name\u201d\u7684\u57fa\u672c\u4fe1\u606f`;
    f.client.setInput(question); await f.client.send(); await f.client.send();
    assert.deepEqual(opened, [question]); assert.equal(f.calls.length, before); assert.equal(f.client.getSnapshot().input, "");
  } finally { f.client.suspend(); }
});

for (const kind of ["\u7ebf\u7d22","\u4fe1\u53f7"]) test(`demand read uses the shared fast lookup without generic persistence: ${kind}`,async()=>{
 const opened:string[]=[];const f=await fixture({sync:async()=>assert.fail("no task sync"),open:()=>{},lookup:text=>{opened.push(text);return true;}});
 try{await f.client.start(f.task.id);await tick();const before=f.calls.length;const question=`\u67e5\u8be2${kind}\u201cExact subject\u201d\u7684\u57fa\u672c\u4fe1\u606f`;
 f.client.setInput(question);await f.client.send();await f.client.send();assert.deepEqual(opened,[question]);assert.equal(f.calls.length,before);assert.equal(f.client.getSnapshot().input,"");}finally{f.client.suspend();}
});

for(const question of ["\u67e5\u8be2\u8425\u9500\u6d3b\u52a8\u201cExact campaign\u201d\u7684\u57fa\u672c\u4fe1\u606f","\u67e5\u8be2\u6d3b\u52a8\u201cExact campaign\u201d\u7684\u6267\u884c\u9879\u201cExact action\u201d\u7684\u72b6\u6001","\u67e5\u8be2\u6267\u884c\u9879\u201cExact action\u201d\u7684\u57fa\u672c\u4fe1\u606f"]) test(`marketing read routes directly without generic task/model work: ${question}`,async()=>{
 const opened:string[]=[];const f=await fixture({sync:async()=>assert.fail("no task sync"),open:()=>{},lookup:text=>{opened.push(text);return true;}});
 try{await f.client.start(f.task.id);await tick();const before=f.calls.length;f.client.setInput(question);await f.client.send();await f.client.send();assert.deepEqual(opened,[question]);assert.equal(f.calls.length,before);assert.equal(f.client.getSnapshot().input,"");}finally{f.client.suspend();}
});

for(const question of ["查询战略“Exact strategy”的基本信息","查询销售规划2027的版本","查询销售目标2027Q1的目标值"]) test(`planning read routes directly without generic task/model work: ${question}`,async()=>{
 const opened:string[]=[];const f=await fixture({sync:async()=>assert.fail("no task sync"),open:()=>{},lookup:text=>{opened.push(text);return true;}});
 try{await f.client.start(f.task.id);await tick();const before=f.calls.length;f.client.setInput(question);await f.client.send();await f.client.send();assert.deepEqual(opened,[question]);assert.equal(f.calls.length,before);assert.equal(f.client.getSnapshot().input,"");}finally{f.client.suspend();}
});

for(const question of ["查询拜访“Exact visit”的基本信息","查询合同“Exact contract”的金额","查询项目“Exact project”的状态","查询项目“Exact project”的回款计划第1期的金额"]) test(`delivery read routes directly without generic task/model work: ${question}`,async()=>{
 const opened:string[]=[];const f=await fixture({sync:async()=>assert.fail("no task sync"),open:()=>{},lookup:text=>{opened.push(text);return true;}});
 try{await f.client.start(f.task.id);await tick();const before=f.calls.length;f.client.setInput(question);await f.client.send();await f.client.send();assert.deepEqual(opened,[question]);assert.equal(f.calls.length,before);assert.equal(f.client.getSnapshot().input,"");}finally{f.client.suspend();}
});

for (const question of ["比较客户“Acme”的商机", "比较客户ACC-0042的商机OPP-00034和OPP-00035"]) test(`same-customer comparison takes the same zero-task/model lookup route: ${question}`, async () => {
  const opened: string[] = []; const f = await fixture({ sync: async () => assert.fail("no task sync"), open: () => {}, lookup: text => { opened.push(text); return true; } });
  try { await f.client.start(f.task.id); await tick(); const before = f.calls.length; f.client.setInput(question); await f.client.send(); await f.client.send(); assert.deepEqual(opened, [question]); assert.equal(f.calls.length, before); assert.equal(f.client.getSnapshot().input, ""); } finally { f.client.suspend(); }
});

test("material controls create one private task through the conversation owner and keep unsent input", async () => {
  const f = await fixture(); await f.client.start(null); f.client.setInput("Use this material for the current request");
  const first = f.client.ensureToolsTask("Material task"), second = f.client.ensureToolsTask("Material task");
  assert.equal(await first, f.task.id); assert.equal(await second, null);
  assert.equal(f.calls.filter(call => call.method === "POST" && call.url === "/api/copilot/tasks").length, 1);
  assert.equal(f.client.getSnapshot().input, "Use this material for the current request");
  assert.equal(await f.client.ensureToolsTask("Material task"), f.task.id);
  assert.equal(f.calls.some(call => call.url.endsWith("/turn")), false); f.client.suspend();
});

test("a late material task cannot attach to a suspended identity or replace another task", async () => {
  const f = await fixture(), gate = deferred<Response>(); await f.client.start(null);
  f.setHook(async (url, method) => url === "/api/copilot/tasks" && method === "POST" ? gate.promise : undefined);
  const creating = f.client.ensureToolsTask("Material task"); await tick(); f.client.suspend(); gate.resolve(Response.json(f.task));
  assert.equal(await creating, null); assert.equal(f.client.getSnapshot().bundle, null);
});

test("current customer compound instructions bind the visible native customer and use one direct call", async () => {
  const id = crypto.randomUUID(), f = await fixture({ sync: async () => {}, open: () => assert.fail("stay on the original business page"), editCustomer: () => assert.fail("the supported compound operation is handled directly") });
  await f.client.start(f.task.id); f.client.setPageContext(routePageContext(`/account/${id}`, ""));
  f.setHook(shortCreationReply);
  f.client.setInput("把当前客户的级别修改为关键级，省份填写为陕西省。"); await f.client.send();
  const calls = f.calls.filter(call => call.url === "/api/copilot/create");
  assert.equal(calls.length, 1); assert.deepEqual(calls[0]!.body.target, { kind: "account", id });
  assert.equal(f.calls.filter(call => call.url.endsWith("/turn") && call.method === "POST").length, 0);
  assert.equal(f.client.getSnapshot().busy, false); assert.equal(f.client.getSnapshot().input, "");
  f.client.suspend();
});
