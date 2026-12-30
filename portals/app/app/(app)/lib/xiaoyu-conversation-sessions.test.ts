import assert from "node:assert/strict";
import { test } from "node:test";
import { InMemoryTaskStore } from "../../domains/copilot/task-store";
import { TASK_RULE_VERSION } from "../../domains/copilot/lib/task-contract";
import { COMPOSER_DRAFT_KEY } from "../../domains/copilot/lib/page-context";
import { XiaoyuClient, type TaskView } from "./xiaoyu-client";
import { XiaoyuConversationSessions, type XiaoyuConversationSessionDeps } from "./xiaoyu-conversation-sessions";
import { conversationRoute, conversationSelectionHref, withoutConversationTask } from "./xiaoyu-conversation-route";

async function fixture() {
  const store = new InMemoryTaskStore(), scope = {workspaceId:"workspace-a",actorSub:"alice"};
  const first = await store.create(scope,"Strategy discussion",TASK_RULE_VERSION,[],crypto.randomUUID());
  const second = await store.create(scope,"Market discussion",TASK_RULE_VERSION,[],crypto.randomUUID());
  const pointers = new Map<string,string>(), writes: {scope:string;id:string|null}[] = [], opens: string[] = [], selections:string[]=[];
  const calls: {client:number;url:string;method:string;body:Record<string,unknown>}[] = [];
  const clients: XiaoyuClient[] = [];
  let hook: ((call: typeof calls[number]) => Promise<Response | undefined>) | undefined;
  async function bundle(id: string): Promise<TaskView> {
    const value = await store.load(scope,id,true);
    if (!value) throw Error("unknown_fixture_task");
    return {...value,currentRuleVersion:TASK_RULE_VERSION,ruleChanged:false,recovery:{interruptedRequests:[]}};
  }
  const deps:XiaoyuConversationSessionDeps = {
    create: (remember,open,selected) => {
      const index = clients.length;
      const client = new XiaoyuClient(async (url,init) => {
        const method = init?.method ?? "GET", body = JSON.parse(String(init?.body ?? "{}")) as Record<string,unknown>;
        const call = {client:index,url,method,body}; calls.push(call);
        const override = await hook?.(call); if (override) return override;
        if (url === "/api/copilot/tasks") {
          if (method === "POST") return Response.json(await store.create(scope,String(body.goal),TASK_RULE_VERSION,[],String(body.requestId)));
          return Response.json(await store.list(scope));
        }
        const id = url.split("/")[4]!;
        if (method === "PATCH") {
          const changed=await store.mutate(scope,id,Number(body.revision),{ruleVersion:TASK_RULE_VERSION,draft:{key:body.action==="input"?COMPOSER_DRAFT_KEY:String(body.key),text:String(body.text),contractVersion:"private-notes/1"}});
          if(!changed)return Response.json({code:"COPILOT_TASK_TASK_CONFLICT"},{status:409});
          if(body.action==="input"){const saved=await bundle(id);return Response.json({taskId:id,revision:saved.task.revision,updatedAt:saved.task.updatedAt,draft:saved.drafts.find(d=>d.key===COMPOSER_DRAFT_KEY)});}
        }
        return Response.json(await bundle(id));
      },remember,{sync:async()=>{},open,selected});
      clients.push(client);
      return client;
    },
    readPointer: key => pointers.get(key) ?? null,
    writePointer: (key,id) => {writes.push({scope:key,id});if(id)pointers.set(key,id);else pointers.delete(key);},
    open: href => opens.push(href),
    selected:id=>selections.push(id),
  };
  const sessions = new XiaoyuConversationSessions(deps);
  return {sessions,store,scope,first,second,pointers,writes,opens,selections,calls,clients,bundle,fresh:()=>new XiaoyuConversationSessions(deps),setHook:(next:typeof hook)=>{hook=next;}};
}
const tick = () => new Promise<void>(resolve => setImmediate(resolve));

test("new from an explicit workspace preserves parent history, clears the board pointer and reloads the exact subsequently created task",async()=>{
 const f=await fixture();f.pointers.set("copilot",f.second.id);
 const url=`/copilot?task=${f.first.id}&form=old_form`;
 const bridge=f.sessions.get(conversationRoute("/copilot",url.split("?")[1]));await f.sessions.activate(bridge,"copilot");
 bridge.client.setInput("Keep the unsent parent question");
 const before=f.selections.length;
 const blank=await f.sessions.newTask(bridge,"copilot");assert.ok(blank);assert.notEqual(blank,bridge);
 assert.equal(blank.client.getSnapshot().bundle,null);assert.equal(f.pointers.has("copilot"),false);
 assert.equal(f.selections.length,before,"restoring then clearing the board does not navigate through its previous task");
 assert.equal((await f.bundle(f.first.id)).drafts.find(row=>row.key==="conversation-input")?.text,"Keep the unsent parent question");
 assert.equal(withoutConversationTask("/copilot",url.split("?")[1]),"/copilot");
 blank.client.setInput("A different new task");await blank.client.send();
 const selected=blank.client.getSnapshot().bundle!.task.id;assert.notEqual(selected,f.first.id);
 assert.equal(f.selections.at(-1),selected);assert.equal(f.pointers.get("copilot"),selected);
 const href=conversationSelectionHref("/copilot","",selected)!,parsed=new URL(href,"https://yucer.invalid");
 const restored=f.fresh(),session=restored.get(conversationRoute(parsed.pathname,parsed.search));await restored.activate(session,"copilot");
 assert.equal(session.client.getSnapshot().bundle?.task.id,selected);
 const parent=f.sessions.get({scope:"copilot",taskId:f.first.id,explicit:true});await f.sessions.activate(parent,"copilot");
 assert.equal(parent.client.getSnapshot().bundle?.task.id,f.first.id);
});
test("history or receipt continuation selection notifies only its visible session and never moves another board",async()=>{
 const f=await fixture();const workspace=f.sessions.get({scope:"copilot"});await f.sessions.activate(workspace,"copilot");
 await workspace.client.select(f.first.id);await workspace.client.select(f.second.id);
 assert.equal(f.selections.at(-1),f.second.id);
 const href=conversationSelectionHref("/copilot",`task=${f.first.id}&form=saved`,f.selections.at(-1)!)!;
 assert.equal(conversationRoute("/copilot",href.split("?")[1]).taskId,f.second.id);
 const other=f.sessions.get({scope:"strategy"});await f.sessions.activate(other,"strategy");const before=f.selections.length;
 await workspace.client.refresh();assert.equal(f.selections.length,before,"a hidden task finishing a read never changes the visible URL");
 assert.equal(other.client.getSnapshot().bundle,null);assert.equal(f.pointers.has("strategy"),false);
});
test("a blocked or failed private-input save never clears the selected URL or switches to a new board",async()=>{
 const f=await fixture(),bridge=f.sessions.get({scope:"copilot",taskId:f.first.id,explicit:true});await f.sessions.activate(bridge,"copilot");
 bridge.client.setNotes("Unsaved decision");assert.equal(await f.sessions.newTask(bridge,"copilot"),null);assert.equal(f.sessions.isForeground(bridge),true);
 await bridge.client.saveNotes();bridge.client.setInput("Unsaved question");
 f.setHook(async call=>call.method==="PATCH"?Response.json({code:"UNAVAILABLE"},{status:503}):undefined);
 const before=f.selections.length;assert.equal(await f.sessions.newTask(bridge,"copilot"),null);
 assert.equal(f.sessions.isForeground(bridge),true);assert.equal(bridge.client.getSnapshot().bundle?.task.id,f.first.id);assert.equal(f.selections.length,before);
});
test("a delayed new-task save cannot reset a carried task after changing modules or another object in the same module",async()=>{
 for(const changeScope of [false,true]){
  const f=await fixture();f.pointers.set("strategy",f.first.id);
  const session=f.sessions.get({scope:"strategy"});await f.sessions.activate(session,"strategy");assert.equal(f.sessions.carry(session),true);
  session.client.setInput("Keep this question while navigating");
  let release!:(response:Response)=>void,location="/strategy/first";
  f.setHook(async call=>call.method==="PATCH"?new Promise<Response>(resolve=>{release=resolve;}):undefined);
  const pending=f.sessions.newTask(session,"strategy",()=>location==="/strategy/first");
  while(!release)await tick();
  location=changeScope?"/segment":"/strategy/second";
  await f.sessions.activate(session,changeScope?"segment":"strategy");
  release(Response.json(await f.bundle(f.first.id)));assert.equal(await pending,null);
  assert.equal(session.client.getSnapshot().bundle?.task.id,f.first.id);assert.equal(f.pointers.get("strategy"),f.first.id);
  assert.equal(f.sessions.carriedTaskId(),f.first.id,"navigation retains the intentional carry rather than reviving the old reset");
 }
});

test("explicit carry continues one task across boards without replacing their defaults", async () => {
  const f = await fixture(); f.pointers.set("strategy", f.first.id); f.pointers.set("segment", f.second.id);
  const strategy = f.sessions.get({ scope: "strategy" }), segment = f.sessions.get({ scope: "segment" });
  await f.sessions.activate(strategy); strategy.client.setInput("Keep the continuing question"); strategy.client.setNotes("Keep private decisions");
  assert.equal(f.sessions.carry(strategy), true);
  const carried = f.sessions.get({ scope: "segment" }); assert.equal(carried, strategy);
  await f.sessions.activate(carried);
  assert.equal(carried.client.getSnapshot().bundle?.task.goal, "Strategy discussion");
  assert.equal(f.pointers.get("segment"), f.second.id);
  f.sessions.clearCarry(); assert.equal(f.sessions.get({ scope: "segment" }), segment);
  await f.sessions.activate(segment); assert.equal(segment.client.getSnapshot().bundle?.task.id, f.second.id);
  assert.equal(strategy.client.getSnapshot().input, "Keep the continuing question");
  assert.equal(strategy.client.getSnapshot().notes, "Keep private decisions");
  assert.ok(f.calls.every(call => call.method === "GET"));
});

test("an explicit editor task supersedes carried selection while visits remain independent", async () => {
  const f = await fixture(); f.pointers.set("strategy", f.first.id);
  const strategy = f.sessions.get({ scope: "strategy" }); await f.sessions.activate(strategy);
  assert.equal(f.sessions.carry(strategy), true);
  const visit = f.sessions.get({ scope: "visit:new:account:none" }); assert.notEqual(visit, strategy);
  assert.equal(f.sessions.carriedTaskId(), f.first.id);
  const editor = f.sessions.get({ scope: "segment", explicit: true, taskId: f.second.id });
  await f.sessions.activate(editor); assert.equal(editor.client.getSnapshot().bundle?.task.id, f.second.id);
  assert.equal(f.sessions.carriedTaskId(), null);
  assert.notEqual(f.sessions.get({ scope: "segment" }), strategy);
  assert.equal(f.pointers.has("segment"), false);
});

test("a changed history selection cannot silently carry the old task and identity reset clears carry", async () => {
  const f = await fixture(); f.pointers.set("strategy", f.first.id);
  const strategy = f.sessions.get({ scope: "strategy" }); await f.sessions.activate(strategy);
  assert.equal(f.sessions.carry(strategy), true);
  await strategy.client.select(f.second.id);
  assert.notEqual(f.sessions.get({ scope: "segment" }), strategy);
  assert.equal(f.sessions.carriedTaskId(), null);
  assert.equal(f.sessions.carry(strategy), true); f.sessions.suspendAll();
  assert.equal(f.sessions.carriedTaskId(), null); assert.equal(strategy.client.getSnapshot().bundle, null);
  assert.equal(f.sessions.carry(strategy), false);
});

test("carrying the same client across module scopes revalidates before showing it and preserves private drafts", async () => {
  const f = await fixture(); f.pointers.set("strategy", f.first.id);
  const strategy = f.sessions.get({ scope: "strategy" }); await f.sessions.activate(strategy, "strategy");
  strategy.client.setInput("Keep my unsent question"); strategy.client.setNotes("Keep private notes");
  assert.equal(f.sessions.carry(strategy), true);
  const carried = f.sessions.get({ scope: "segment" }); assert.equal(carried, strategy);
  let release!: (response: Response) => void;
  f.setHook(async call => call.url.endsWith(f.first.id) && call.method === "GET" ? new Promise<Response>(resolve => { release = resolve; }) : undefined);
  const before = f.calls.length, checking = f.sessions.activate(carried, "segment");
  assert.equal(carried.client.getSnapshot().revalidating, true);
  while (!release) await tick();
  assert.ok(f.calls.slice(before).some(call => call.method === "GET" && call.url.endsWith(f.first.id)));
  release(Response.json(await f.bundle(f.first.id))); await checking;
  assert.equal(carried.client.getSnapshot().revalidating, false);
  assert.equal(carried.client.getSnapshot().input, "Keep my unsent question"); assert.equal(carried.client.getSnapshot().notes, "Keep private notes");
  const reads = f.calls.length; await f.sessions.activate(carried, "segment"); assert.equal(f.calls.length, reads);
});

test("ordinary boards start blank independently and restore only their own opaque pointers", async () => {
  const f = await fixture(); f.pointers.set("strategy",f.first.id);
  const strategy = f.sessions.get({scope:"strategy"}), segment = f.sessions.get({scope:"segment"});
  await f.sessions.activate(strategy);
  assert.equal(strategy.client.getSnapshot().bundle?.task.id,f.first.id);
  assert.equal(segment.client.getSnapshot().bundle,null);
  await f.sessions.activate(segment);
  assert.equal(segment.client.getSnapshot().bundle,null);
  assert.equal(strategy.client.getSnapshot().bundle?.task.id,f.first.id);
  assert.equal(f.sessions.get({scope:"strategy"}),strategy);
  await f.sessions.activate(strategy);
  assert.equal(strategy.client.getSnapshot().bundle?.task.id,f.first.id);
  assert.ok(f.calls.every(call => call.method === "GET"));
  assert.ok(!f.writes.some(write => write.scope === "segment" && write.id === f.first.id));
});

test("returning to a board revalidates and preserves its unsent input and dirty notes", async () => {
  const f = await fixture();f.pointers.set("strategy",f.first.id);f.pointers.set("segment",f.second.id);
  const strategy = f.sessions.get({scope:"strategy"}), segment = f.sessions.get({scope:"segment"});
  await f.sessions.activate(strategy);
  strategy.client.setInput("Keep the unfinished strategy question");strategy.client.setNotes("Keep the unsaved strategy decision");
  assert.equal(f.sessions.hasUnsaved(),true);
  await f.sessions.activate(segment);
  assert.equal(segment.client.getSnapshot().bundle?.task.id,f.second.id);
  assert.equal(segment.client.getSnapshot().input,"");assert.equal(segment.client.getSnapshot().notes,"");
  const before = f.calls.length;
  await f.sessions.activate(strategy);
  assert.ok(f.calls.slice(before).some(call => call.url.endsWith(f.first.id) && call.method === "GET"));
  assert.equal(strategy.client.getSnapshot().input,"Keep the unfinished strategy question");
  assert.equal(strategy.client.getSnapshot().notes,"Keep the unsaved strategy decision");
  assert.equal(strategy.client.getSnapshot().notesDirty,true);
  assert.ok(f.calls.every(call => call.method === "GET"));
});

test("unsent new-conversation input is separate for every board", async () => {
  const f = await fixture(), strategy = f.sessions.get({scope:"strategy"}), segment = f.sessions.get({scope:"segment"});
  await f.sessions.activate(strategy);strategy.client.setInput("New strategy question");
  await f.sessions.activate(segment);assert.equal(segment.client.getSnapshot().input,"");segment.client.setInput("New market question");
  await f.sessions.activate(strategy);assert.equal(strategy.client.getSnapshot().input,"New strategy question");
  await f.sessions.activate(segment);assert.equal(segment.client.getSnapshot().input,"New market question");
  assert.equal(f.sessions.hasUnsaved(),true);
  assert.equal(f.writes.length,0);
});

test("an explicit task bridge reuses the task's current client without changing another board default", async () => {
  const f = await fixture();f.pointers.set("strategy",f.first.id);f.pointers.set("segment",f.second.id);
  const strategy = f.sessions.get({scope:"strategy"}), segment = f.sessions.get({scope:"segment"});
  await f.sessions.activate(strategy);strategy.client.setNotes("Manual decision stays here");strategy.client.setInput("Draft question");
  await f.sessions.activate(segment);
  const bridge = f.sessions.get({scope:"segment",taskId:f.first.id,explicit:true});
  assert.equal(bridge,strategy);await f.sessions.activate(bridge);
  assert.equal(bridge.client.getSnapshot().notes,"Manual decision stays here");
  assert.equal(bridge.client.getSnapshot().input,"Draft question");
  assert.equal(f.pointers.get("segment"),f.second.id);
  assert.equal(f.clients.length,2);
});

test("a new explicit bridge never replaces a destination board's pointer", async () => {
  const f = await fixture();f.pointers.set("segment",f.second.id);
  const bridge = f.sessions.get({scope:"segment",taskId:f.first.id,explicit:true});
  await f.sessions.activate(bridge);
  assert.equal(bridge.key,`task:${f.first.id}`);
  assert.equal(bridge.client.getSnapshot().bundle?.task.id,f.first.id);
  assert.equal(f.writes.length,0);
  const segment = f.sessions.get({scope:"segment"});await f.sessions.activate(segment);
  assert.equal(segment.client.getSnapshot().bundle?.task.id,f.second.id);
  assert.equal(f.pointers.get("segment"),f.second.id);
  assert.equal(f.sessions.get({scope:"copilot",taskId:f.first.id.toUpperCase(),explicit:true}),bridge);
});

test("reopening an explicit URL restores its task after that bridge selected another task", async () => {
  const f = await fixture();
  const first = f.sessions.get({scope:"copilot",taskId:f.first.id,explicit:true});await f.sessions.activate(first);
  await first.client.select(f.second.id);
  first.client.setNotes("Second task's unsaved note");
  const reopened = f.sessions.get({scope:"copilot",taskId:f.first.id,explicit:true});
  assert.notEqual(reopened,first);await f.sessions.activate(reopened);
  assert.equal(reopened.client.getSnapshot().bundle?.task.id,f.first.id);
  assert.equal(first.client.getSnapshot().bundle?.task.id,f.second.id);
  assert.equal(first.client.getSnapshot().notes,"Second task's unsaved note");
  assert.equal(f.writes.length,0);
});

test("a denied explicit URL recovers in its stable bridge after permission or network recovery", async () => {
  for (const [code,status] of [["COPILOT_TASK_ACCESS_DENIED",403],["UNAVAILABLE",503]] as const) {
    const f=await fixture();
    const before=await f.bundle(f.first.id);
    await f.store.mutate(f.scope,f.first.id,before.task.revision,{ruleVersion:TASK_RULE_VERSION,draft:{key:"conversation-input",text:"Saved task question",contractVersion:"private-notes/1"}});
    f.setHook(async call=>call.url.endsWith(f.first.id)?Response.json({code},{status}):undefined);
    const route={scope:"copilot",taskId:f.first.id,explicit:true};
    const first=f.sessions.get(route);await f.sessions.activate(first);
    assert.equal(first.client.getSnapshot().bundle,null);
    const reads=f.calls.length;
    assert.equal(f.sessions.get(route),first);await f.sessions.activate(first);
    assert.equal(f.calls.length,reads);
    const strategy=f.sessions.get({scope:"strategy"});await f.sessions.activate(strategy);
    f.setHook(undefined);
    const reopened=f.sessions.get(route);assert.equal(reopened,first);await f.sessions.activate(reopened);
    assert.equal(reopened.client.getSnapshot().bundle?.task.id,f.first.id);
    assert.equal(reopened.client.getSnapshot().input,"Saved task question");
    assert.ok(f.calls.slice(reads).some(call=>call.url.endsWith(f.first.id)));
    assert.equal(f.writes.length,0);assert.ok(f.calls.every(call=>call.method==="GET"));
  }
});

test("snapshot updates keep the current history selection until actual navigation resolves an explicit URL", async () => {
  const f=await fixture(),route={scope:"copilot",taskId:f.first.id,explicit:true};
  // The provider resolves get(route) once per navigation, not per snapshot.
  const session=f.sessions.get(route);await f.sessions.activate(session);
  await session.client.select(f.second.id);
  session.client.setInput("Second task manual input");session.client.setNotes("Second task manual note");
  await session.client.refresh();
  assert.equal(session.client.getSnapshot().bundle?.task.id,f.second.id);
  assert.equal(session.client.getSnapshot().input,"Second task manual input");
  const strategy=f.sessions.get({scope:"strategy"});await f.sessions.activate(strategy);
  const reopened=f.sessions.get(route);assert.notEqual(reopened,session);await f.sessions.activate(reopened);
  assert.equal(reopened.client.getSnapshot().bundle?.task.id,f.first.id);
  assert.equal(session.client.getSnapshot().bundle?.task.id,f.second.id);
  assert.equal(session.client.getSnapshot().notes,"Second task manual note");
  assert.equal(session.client.getSnapshot().notesDirty,true);
  assert.equal(f.calls.filter(call=>call.method!=="GET").length,0);
});

test("failed explicit task reads keep one stable error session instead of creating clients on every render", async () => {
  for (const [code,status] of [["COPILOT_TASK_ACCESS_DENIED",403],["COPILOT_TASK_NOT_FOUND",404],["UNAVAILABLE",503]] as const) {
    const f = await fixture();
    f.setHook(async call => call.url.endsWith(f.first.id) ? Response.json({code},{status}) : undefined);
    const route = {scope:"copilot",taskId:f.first.id,explicit:true};
    const session = f.sessions.get(route);await f.sessions.activate(session);
    assert.equal(session.client.getSnapshot().bundle,null);
    const requests = f.calls.length;
    for (let render=0;render<5;render++) {
      assert.equal(f.sessions.get(route),session);
      await f.sessions.activate(session);
    }
    assert.equal(f.calls.length,requests);
    assert.equal(f.clients.length,1);
    assert.equal(f.writes.length,0);
  }
});

test("a cleared bridge for a subsequently selected task does not capture the original explicit URL", async () => {
  const f = await fixture(), route = {scope:"copilot",taskId:f.first.id,explicit:true};
  const first = f.sessions.get(route);await f.sessions.activate(first);
  await first.client.select(f.second.id);
  f.setHook(async call => call.url.endsWith(f.second.id) ? Response.json({code:"COPILOT_TASK_ACCESS_DENIED"},{status:403}) : undefined);
  await first.client.refresh(false);
  assert.equal(first.client.getSnapshot().bundle,null);
  const reopened = f.sessions.get(route);assert.notEqual(reopened,first);
  f.setHook(undefined);await f.sessions.activate(reopened);
  assert.equal(reopened.client.getSnapshot().bundle?.task.id,f.first.id);
});

test("a model result from a hidden board cannot navigate the foreground or automatically rerun", async () => {
  const f = await fixture();f.pointers.set("strategy",f.first.id);
  const strategy = f.sessions.get({scope:"strategy"}), segment = f.sessions.get({scope:"segment"});await f.sessions.activate(strategy);
  let finish!: (response:Response)=>void;
  f.setHook(async call => call.method === "POST" && call.url.endsWith("/turn") ? new Promise<Response>(resolve => {finish=resolve;}) : undefined);
  strategy.client.setInput("Prepare this correction");const sending = strategy.client.send();
  while (!finish) await tick();
  await f.sessions.activate(segment);
  assert.equal(f.sessions.isForeground(segment),true);assert.equal(f.sessions.isForegroundClient(strategy.client),false);
  finish(Response.json({navigation:`/copilot?task=${f.first.id}`}));await sending;
  assert.deepEqual(f.opens,[]);assert.equal(segment.client.getSnapshot().bundle,null);
  await f.sessions.activate(strategy);
  assert.equal(f.calls.filter(call => call.method === "POST" && call.url.endsWith("/turn")).length,1);
});

test("a foreground task may open its prepared editor", async () => {
  const f = await fixture();f.pointers.set("strategy",f.first.id);
  const strategy = f.sessions.get({scope:"strategy"});await f.sessions.activate(strategy);
  f.setHook(async call => call.method === "POST" && call.url.endsWith("/turn") ? Response.json({navigation:`/copilot?task=${f.first.id}`}) : undefined);
  strategy.client.setInput("Prepare this correction");await strategy.client.send();
  assert.deepEqual(f.opens,[`/copilot?task=${f.first.id}`]);
});

test("late initial reads remain in their own board and activation starts each client only once", async () => {
  const f = await fixture();f.pointers.set("strategy",f.first.id);
  const strategy = f.sessions.get({scope:"strategy"}), segment = f.sessions.get({scope:"segment"});
  let finish!: (response:Response)=>void;
  f.setHook(async call => call.client === 0 && call.url.endsWith(f.first.id) ? new Promise<Response>(resolve=>{finish=resolve;}) : undefined);
  const loading = f.sessions.activate(strategy), sameLoading = f.sessions.activate(strategy);
  assert.equal(loading,sameLoading);
  while (!finish) await tick();
  await f.sessions.activate(segment);
  finish(Response.json(await f.bundle(f.first.id)));await loading;
  assert.equal(segment.client.getSnapshot().bundle,null);assert.equal(f.sessions.isForeground(segment),true);
  assert.equal(strategy.client.getSnapshot().bundle?.task.id,f.first.id);
  assert.equal(f.calls.filter(call=>call.client===0 && call.url==="/api/copilot/tasks").length,1);
});

test("returning after source or permission revocation does not restore cached private content", async () => {
  for (const [code,status] of [["COPILOT_TASK_SOURCE_CHANGED",409],["COPILOT_TASK_ACCESS_DENIED",403]] as const) {
    const f = await fixture();f.pointers.set("strategy",f.first.id);
    const strategy = f.sessions.get({scope:"strategy"}), segment = f.sessions.get({scope:"segment"});
    await f.sessions.activate(strategy);strategy.client.setInput("Private unsent question");strategy.client.setNotes("Private note");
    await f.sessions.activate(segment);
    f.setHook(async call => call.client===0 ? Response.json({code},{status}) : undefined);
    await f.sessions.activate(strategy);
    const state = strategy.client.getSnapshot();
    assert.equal(state.bundle,null);assert.equal(state.input,"");assert.equal(state.notes,"");
    assert.equal(state.recoveryTaskId,status===409 ? f.first.id : null);
    assert.equal(segment.client.getSnapshot().bundle,null);
  }
});

test("identity suspension clears every hidden draft and strict effect replay can start stable entries again", async () => {
  const f = await fixture();f.pointers.set("strategy",f.first.id);
  const strategy = f.sessions.get({scope:"strategy"}), segment = f.sessions.get({scope:"segment"});
  await f.sessions.activate(strategy);strategy.client.setNotes("Secret note");strategy.client.setInput("Secret question");
  await f.sessions.activate(segment);segment.client.setInput("Other secret question");
  f.sessions.suspendAll();
  for (const client of f.clients) {assert.equal(client.getSnapshot().bundle,null);assert.equal(client.getSnapshot().input,"");assert.equal(client.getSnapshot().notes,"");}
  assert.equal(f.sessions.hasUnsaved(),false);assert.equal(f.sessions.isForeground(strategy),false);
  assert.equal(f.sessions.get({scope:"strategy"}),strategy);
  await f.sessions.activate(strategy);
  assert.equal(strategy.client.getSnapshot().bundle?.task.id,f.first.id);
  assert.equal(strategy.client.getSnapshot().notes,"");assert.equal(strategy.client.getSnapshot().input,"");
  f.sessions.dispose();assert.notEqual(f.sessions.get({scope:"strategy"}),strategy);
  assert.ok(f.writes.every(write=>write.id===null || /^[a-f0-9-]{36}$/.test(write.id)));
});

test("strict effect replay cancels a deferred initial start without late state or pointer writes", async () => {
  const f = await fixture();f.pointers.set("strategy",f.first.id);
  const strategy = f.sessions.get({scope:"strategy"});
  const cancelled = f.sessions.activate(strategy);
  f.sessions.suspendAll();
  const replayed = f.sessions.activate(strategy);
  await Promise.all([cancelled,replayed]);
  assert.equal(strategy.client.getSnapshot().bundle?.task.id,f.first.id);
  assert.equal(f.calls.filter(call=>call.url==="/api/copilot/tasks").length,1);
  assert.equal(f.writes.length,1);
});

test("deactivation suppresses navigation without clearing notes and invalid pointers never load tasks", async () => {
  const f = await fixture();f.pointers.set("strategy","not-a-task");
  const strategy = f.sessions.get({scope:"strategy"});await f.sessions.activate(strategy);
  assert.equal(strategy.client.getSnapshot().bundle,null);assert.ok(f.calls.every(call=>call.url==="/api/copilot/tasks"));
  strategy.client.setNotes("Unsaved local note");f.sessions.deactivate(strategy);
  assert.equal(f.sessions.isForeground(strategy),false);assert.equal(strategy.client.getSnapshot().notes,"Unsaved local note");
  assert.throws(()=>f.sessions.get({scope:"copilot",taskId:"invalid",explicit:true}),/invalid_conversation_task/);
});

test("an explicitly carried short request stays on its original identity and only checks its receipt on the next board", async () => {
  const f = await fixture(), taskId = crypto.randomUUID();
  f.setHook(async call => call.url === "/api/copilot/create" ? Response.json({ ok: true, state: {
    requestId: call.body.requestId, taskId, revision: 2, command: "Add a customer Acme", answers: [], fields: {}, status: "needs_input", missing: ["name"],
  } }) : undefined);
  const first = f.sessions.get({ scope: "account" }); await f.sessions.activate(first, "account");
  first.client.setInput("Add a customer Acme"); await first.client.send();
  assert.equal(f.sessions.carry(first), true);
  f.sessions.deactivate(first);
  const next = f.sessions.get({ scope: "pipeline" }); assert.equal(next, first);
  await f.sessions.activate(next, "pipeline");
  assert.equal(next.client.getSnapshot().direct?.taskId, taskId);
  assert.deepEqual(f.calls.filter(call => call.url === "/api/copilot/create").map(call => call.body.action), ["start", "check"]);
  f.sessions.dispose();
});
