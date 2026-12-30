import assert from "node:assert/strict";
import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
import type { AtlasClient } from "../../agent/atlas/client";
import type { RunosClient } from "../../agent/runos/client";
import type { ChatResponse } from "../../agent/atlas/types";
import { FIND_CAPABILITIES, LOAD_CAPABILITY, toolNameFor } from "../../agent/orchestrator/tools";
import type { DiscoveredCapability } from "../../agent/runos/types";
import { unwrap } from "../shared/result";
import { InMemoryTaskStore } from "./task-store";
import { InMemoryCopilotStore } from "./store";
import {
  createPrivateTask,
  runPrivateTaskTurn,
  changePrivateTask,
  readPrivateTask,
  type TaskContext,
} from "./task-service";
import {
  mergeForm,
  readBusinessForm,
  fieldsFor,
  formHref,
} from "./lib/business-form";
import type { TaskSource } from "./lib/task-contract";
const WS = randomUUID(),
  ACCESS = randomUUID(),
  SEG = randomUUID();
async function setup(question = "create a segment") {
  const store = new InMemoryTaskStore(),
    sessions = new InMemoryCopilotStore();
  const access: TaskSource = {
      kind: "access",
      id: ACCESS,
      version: "permissions-v1",
    },
    source: TaskSource = { kind: "segment", id: SEG, version: "market-v1" };
  const sources = new Map<string, TaskSource>([
    [ACCESS, access],
    [SEG, source],
  ]);
  const c: TaskContext = {
    workspaceId: WS,
    sub: "alice",
    holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) },
    entitlement: {
      ...EMPTY_ENTITLEMENT,
      workspace_id: WS,
      product: "yucer",
      tier: "enterprise",
    },
    store,
    sessions,
    source: async (o) => sources.get(o.id) ?? null,
    refresh: async () => c,
    business: {
      access,
      query: async () => ({
        records: [{ id: SEG, name: "GIS" }],
        sources: [access, source],
        limited: false,
        recordState: "current",
      }),
      prepare: async (form) => ({ ...form, sources: [access] }),
    },
  };
  let messages: Partial<ChatResponse["message"]>[] = [];
  let after: () => void = () => {};
  const prompts: string[] = [],
    profiles: string[] = [];
  let discoveries = 0;
  const deps = {
    tenantId: "tenant",
    atlasClient: {
      async chat(
        profile: string,
        request: { messages: { content?: string }[] },
      ) {
        profiles.push(profile);
        prompts.push(JSON.stringify(request));
        const message = messages.shift() ?? {
          content: "Draft ready for review",
        };
        after();
        return {
          id: randomUUID(),
          message: { role: "assistant", ...message },
          usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 },
          latencyMs: 1,
        };
      },
    } as unknown as AtlasClient,
    runosClient: { discover: async () => { discoveries++; return []; } } as unknown as RunosClient,
    meter: {
      admit: () => ({ ok: true as const }),
      record: async () => "charge",
    },
  };
  const task = unwrap(
    await createPrivateTask(c, {
      requestId: randomUUID(),
      goal: question,
      targets: [],
    }),
  );
  const turn = async () => {
    const b = await store.load(
      { workspaceId: WS, actorSub: "alice" },
      task.id,
      true,
    );
    return runPrivateTaskTurn(
      c,
      task.id,
      {
        requestId: randomUUID(),
        revision: b!.task.revision,
        question,
      },
      deps,
    );
  };
  const tools = (name: string, args: unknown) => ({
    toolCalls: [{ id: randomUUID(), name, arguments: JSON.stringify(args) }],
  });
  return {
    c,
    store,
    task,
    deps,
    sources,
    prompts,
    profiles,
    discoveryCount: () => discoveries,
    turn,
    tools,
    set: (next: typeof messages) => {
      messages = next;
    },
    after: (f: () => void) => {
      after = f;
    },
  };
}
test("a compound first question reads Runos evidence and prepares a bound native draft within one budget", async () => {
  const question = "Read https://example.org/market, then create a segment draft for human review. " +
    "Use explicit assumptions, do not save or publish. ".repeat(10).trimEnd();
  const f = await setup(question);
  const capabilityId = "example.public-research";
  const schema = { type: "object", properties: { url: { type: "string", format: "uri" } }, required: ["url"] };
  const capabilities: DiscoveredCapability[] = Array.from({ length: 20 }, (_, i) => ({
    capability_id: i === 0 ? capabilityId : `example.connector-${i}`,
    title: `Research connector ${i}`, primitive_type: "connector", provider: "example", admission_tier: "official",
    summary: "Read open market statistics and company reports. ".repeat(10),
    use_when: "Choose when retrieving currently published information. ".repeat(10),
    avoid_when: "Ignore unverified sources and paywalled materials. ".repeat(10),
    operations: [{ operation: "fetch", description: "Fetch a page", interaction_mode: "sync", risk_level: "read" }],
  }));
  const steps: string[] = [];
  f.deps.runosClient.discoverPage = async () => { steps.push("find"); return { capabilities, total: 20 }; };
  f.deps.runosClient.resolve = async (id) => {
    assert.equal(id, capabilityId);
    steps.push("load");
    return { capability_id: id, title: "Public research", state: "stable", version: "1.0.1", primitive_type: "connector", provider: "example", contract: {
      summary: "Retrieve official statistics", useWhen: "Read a named public page", avoidWhen: "Do not use for internal records",
      operations: [{ operation: "fetch", description: "Read URL", riskLevel: "read", interactionMode: "sync", inputSchema: schema, outputSchema: {}, idempotent: true }],
    } };
  };
  f.deps.runosClient.invoke = async (args) => {
    assert.deepEqual(args, { capability_id: capabilityId, operation: "fetch", arguments: { url: "https://example.org/market" }, version: "1.0.1" });
    steps.push("fetch");
    const content = [{ type: "text", text: "Source: https://example.org/market\nPublished permit records. " + "Public reference paragraph. ".repeat(600) }];
    return { content, structured: { content }, meta: { call_id: "fetch-1", version_resolved: "1.0.1" } };
  };
  f.set([
    f.tools(FIND_CAPABILITIES, { query: "fetch public webpage", primitive_type: "connector" }),
    f.tools(LOAD_CAPABILITY, { capability_id: capabilityId }),
    f.tools(toolNameFor(capabilityId, "fetch"), { url: "https://example.org/market" }),
    f.tools("business_form_contract", { module: "segment" }),
    f.tools("prepare_business_form", { module: "segment", key: "market", fields: { name: "Permit software users", priority: 1, criteria: { customerNeed: "Hypothesis: easier permit lookup." } } }),
    { content: "Study excerpt read [read-3-1]. Private draft ready for review." },
  ]);
  const chat = f.deps.atlasClient.chat.bind(f.deps.atlasClient);
  f.deps.atlasClient.chat = async (profile, request, context) => {
    // Local gateway stand-in approximates serialized request sizes; the real
    // tokenizer and routing remain part of the owner-reviewed live acceptance.
    const promptTokens = Math.ceil(Buffer.byteLength(JSON.stringify({ messages: request.messages, tools: request.tools })) / 3) + 400;
    return { ...await chat(profile, request, context), usage: { promptTokens, completionTokens: 100, totalTokens: promptTokens + 100 } };
  };
  const result = unwrap(await f.turn());
  const b = unwrap(await readPrivateTask(f.c, f.task.id));
  assert.equal(b.task.goal, question);
  assert.deepEqual(steps, ["find", "load", "fetch"]);
  assert.equal(f.discoveryCount(), 0);
  assert.equal("navigation" in result ? result.navigation : undefined, undefined);
  assert.equal(b.drafts.length, 1);
  assert.equal(readBusinessForm(b.drafts[0]!.text).fields.name, "Permit software users");
  assert.deepEqual(b.turns[0]!.artifacts!.research[0]!.links, ["https://example.org/market"]);
  const usage = b.turns[0]!.artifacts!.usage;
  assert.ok(usage.totalTokens < 40000);
  assert.equal(usage.modelUsage!.length, 5);
  assert.equal(usage.truncated, true);
  assert.deepEqual(JSON.parse(f.prompts[4]!).tools.map((t: { name: string }) => t.name), ["prepare_business_form"]);
  assert.equal(usage.modelUsage!.reduce((sum, row) => sum + row.totalTokens, 0), usage.totalTokens);
  assert.equal(usage.modelUsage![0]!.toolResultTokens, 0);
  assert.ok(usage.modelUsage![3]!.toolResultTokens > usage.modelUsage![2]!.toolResultTokens);
  assert.equal(b.capabilities.save, false);
  assert.equal(b.capabilities.publish, false);
  const first = JSON.parse(f.prompts[0]!);
  assert.equal(first.messages.at(-1).content, question);
  assert.ok(!first.messages[0].content.includes(question.trim()));
  const read = JSON.parse(f.prompts[2]!);
  assert.deepEqual(read.tools.find((t: {name: string}) => t.name === toolNameFor(capabilityId, "fetch")).parameters, schema);
});

test("research prepares and opens a sourced private form; human corrections survive the next model turn", async () => {
  const f = await setup();
  f.set([
    f.tools("query_business", { kind: "segment" }),
    f.tools("business_form_contract", { module: "segment" }),
    f.tools("prepare_business_form", {
      module: "segment",
      key: "market",
      fields: {
        name: "GIS pilot",
        priority: 1,
        status: "active",
        criteria: {
          industries: [],
          regions: [],
          sizes: [],
          needSummary: "Agent-assisted mapping",
        },
      },
    }),
    f.tools("open_business_page", { module: "segment", create: true, navigate: true }),
    { content: "successfully saved" },
  ]);
  const result = unwrap(await f.turn());
  assert.equal(f.discoveryCount(), 0);
  assert.equal("navigation" in result ? result.navigation : undefined,
    `/copilot?task=${f.task.id}`);
  assert.doesNotMatch(result.answer, /successfully saved/);
  const b = unwrap(await readPrivateTask(f.c, f.task.id));
  assert.equal(b.drafts.length, 1);
  assert.equal(readBusinessForm(b.drafts[0]!.text).fields.name, "GIS pilot");
  assert.ok(b.references.some((s) => s.id === SEG));
  assert.equal(b.capabilities.save, false);
  assert.equal(f.profiles[0], "drafting");
  const changed = unwrap(
    await changePrivateTask(f.c, f.task.id, {
      action: "business_form",
      revision: b.task.revision,
      key: "market",
      fields: { name: "Human corrected" },
    }),
  );
  assert.equal(
    readBusinessForm(changed.drafts[0]!.text).fields.name,
    "Human corrected",
  );
  f.set([
    f.tools("prepare_business_form", {
      module: "segment",
      key: "market",
      fields: { name: "Model overwrite", priority: 2 },
    }),
    { content: "Refined" },
  ]);
  unwrap(await f.turn());
  const updated = unwrap(await readPrivateTask(f.c, f.task.id));
  const form = readBusinessForm(updated.drafts[0]!.text);
  assert.equal(form.fields.name, "Human corrected");
  assert.equal(form.fields.priority, 2);
  assert.ok(f.prompts.some((p) => p.includes("Human corrected")));
  assert.ok(form.manualFields.includes("name"));
});

test("returning a business entry stays in the conversation; only explicit navigation changes pages",async()=>{
  for(const navigate of [undefined,false,true]){
    const f=await setup("Give me the current record link");
    f.set([f.tools("open_business_page",{module:"segment",id:SEG,...(navigate===undefined?{}:{navigate})}),{content:"Here is the current record."}]);
    const result=unwrap(await f.turn());
    assert.equal("navigation" in result?result.navigation:undefined,navigate?`/segment/${SEG}`:undefined);
    const tool=JSON.parse(f.prompts[1]!).messages.find((m:{role:string})=>m.role==="tool");
    assert.match(tool.content,/\/segment\//);
    assert.equal((await f.store.load({workspaceId:WS,actorSub:"alice"},f.task.id,true))!.drafts.length,0);
  }
});
test("a source change during generation suppresses answer, forms and navigation", async () => {
  const f = await setup();
  f.set([
    f.tools("query_business", { kind: "segment" }),
    f.tools("prepare_business_form", {
      module: "segment",
      key: "m",
      fields: { name: "private" },
    }),
    { content: "sensitive result" },
  ]);
  let calls = 0;
  f.after(() => {
    if (++calls === 3)
      f.sources.set(SEG, { kind: "segment", id: SEG, version: "changed" });
  });
  assert.equal((await f.turn()).ok, false);
  const b = await f.store.load(
    { workspaceId: WS, actorSub: "alice" },
    f.task.id,
    true,
  );
  assert.equal(b!.drafts.length, 0);
  assert.equal(b!.messages.filter((m) => m.role === "assistant").length, 0);
});
test("arbitrary modules and model-supplied workspace identity are refused", async () => {
  for (const args of [
    { module: "sql", key: "x", fields: {} },
    {
      module: "segment",
      key: "x",
      fields: { name: "x" },
      workspaceId: randomUUID(),
    },
  ]) {
    const f = await setup();
    f.set([f.tools("prepare_business_form", args)]);
    assert.equal((await f.turn()).ok, false);
    assert.equal(
      (await f.store.load(
        { workspaceId: WS, actorSub: "alice" },
        f.task.id,
        true,
      ))!.drafts.length,
      0,
    );
  }
});
test("native form contract validates field limits, enums, quantities and UUID links", () => {
  for (const fields of [
    { name: "x".repeat(51) },
    { criteria: { needSummary: "x".repeat(61) } },
    { status: "published" },
    { priority: -1 },
    { productIds: ["PRD-1"] },
    { workspaceId: WS },
  ])
    assert.throws(() => fieldsFor("segment", fields));
  assert.throws(() =>
    fieldsFor("solution", {
      items: [{ productId: SEG, quantity: 0, optional: false, note: null }],
    }),
  );
  const human = mergeForm(
    mergeForm(null, "segment", null, { name: "Initial" }),
    "segment",
    null,
    { name: "Corrected" },
    true,
  );
  assert.equal(
    mergeForm(human, "segment", null, { name: "Again" }).fields.name,
    "Corrected",
  );
  assert.throws(() => mergeForm(human, "solution", null, {}));
  assert.match(formHref(human, WS, "m"), /^\/segment\/new\?/);
});
test("completion validates every source before making any in-memory side effect", async () => {
  const store = new InMemoryTaskStore(),
    scope = { workspaceId: WS, actorSub: "alice" };
  const ref = {
    kind: "segment" as const,
    id: SEG,
    version: "v1",
    role: "context" as const,
  };
  const t = await store.create(scope, "test", "xiaoyu/1", [ref], randomUUID());
  const turn = await store.beginTurn(
    scope,
    t.id,
    t.revision,
    randomUUID(),
    "q",
    "hash",
    "xiaoyu/1",
  );
  await assert.rejects(
    store.finishTurn(scope, t.id, turn!.id, {
      answer: "not committed",
      tokens: 1,
      references: [
        { ...ref, id: ACCESS },
        { ...ref, version: "v2" },
      ],
      forms: [{ key: "x", text: "unsafe" }],
    }),
  );
  const b = await store.load(scope, t.id, true);
  assert.equal(b!.references.length, 1);
  assert.equal(b!.drafts.length, 0);
  assert.equal(b!.messages.length, 1);
  assert.equal(b!.turns[0]!.status, "running");
});

test("correcting one need leaves other nested market fields available for model refinement",()=>{
 const initial=mergeForm(null,"segment",null,{name:"GIS",criteria:{needSummary:"Initial",customerNeed:"Initial need"}});
 const human=mergeForm(initial,"segment",null,{criteria:{needSummary:"Corrected",customerNeed:"Initial need"}},true);
 const next=mergeForm(human,"segment",null,{criteria:{needSummary:"Overwrite",customerNeed:"Refined need"}});
 assert.deepEqual(next.fields.criteria,{needSummary:"Corrected",customerNeed:"Refined need"});assert.deepEqual(next.manualFields,["criteria.needSummary"]);assert.deepEqual(readBusinessForm(JSON.stringify(next)),next);
});

test("execution requests only prepare reviewed proposals after immutable forms are persisted",async()=>{
 const f=await setup(),proposals:unknown[]=[];
 f.c.execution={propose:async(id,key,operation)=>{
  const b=await f.store.load({workspaceId:WS,actorSub:"alice"},id,true);
  assert.ok(b?.drafts.some(d=>d.key===key&&d.contractVersion==="business-form/1"));
  assert.equal(b?.turns.at(-1)?.status,"succeeded");
  proposals.push({key,operation});return {id:randomUUID()};
 },receipts:async()=>[]};
 f.set([f.tools("prepare_business_form",{module:"segment",key:"market",fields:{name:"Review me"}}),f.tools("request_business_execution",{key:"market",operation:"save"}),f.tools("read_execution_receipts",{}),{content:"Ready for your authorization"}]);
 const result=unwrap(await f.turn());assert.equal(proposals.length,1);assert.equal((result as {proposals?:unknown[]}).proposals?.length,1);
 assert.ok(!JSON.stringify(proposals).includes("grant"));
});

test("precise opportunity reads, private action drafts and queued execution share one task without granting a write",async()=>{
  const f=await setup("Review a pilot and prepare the promised sample delivery"), deal=randomUUID();
  const ref:TaskSource={kind:"opportunity",id:deal,version:"full-relations-v1"};f.sources.set(deal,ref);
  let read:Record<string,unknown>|undefined,proposals=0;
  f.c.business!.query=async input=>{read=input;return {records:[{recordId:"note_1",record:{rawNote:"Send sample next Tuesday"}}],sources:[f.c.business!.access,ref],limited:false,recordState:"current authorized opportunity interactions"};};
  f.c.business!.prepare=async form=>({...form,baseVersion:ref.version,sources:[f.c.business!.access,ref]});
  f.c.execution={propose:async(taskId,key,operation)=>{
    const saved=await f.store.load({workspaceId:WS,actorSub:"alice"},taskId,true);
    const form=readBusinessForm(saved!.drafts.find(d=>d.key===key)!.text);
    assert.equal(operation,"save");assert.equal(form.targetId,deal);assert.equal(form.fields.action,"commitment");
    assert.ok(saved!.references.some(source=>source.kind==="opportunity"&&source.id===deal&&source.version===ref.version));
    proposals++;return {id:randomUUID()};
  },receipts:async()=>[]};
  f.set([
    f.tools("query_business",{kind:"opportunity",id:deal,section:"interactions",recordId:"note_1",fields:["rawNote"],textOffset:0}),
    f.tools("business_form_contract",{module:"opportunity"}),
    f.tools("prepare_business_form",{module:"opportunity",key:"sample",targetId:deal,fields:{action:"commitment",statement:"Send sample",direction:"we_owe",dueAt:"2026-12-08"}}),
    f.tools("request_business_execution",{key:"sample",operation:"save"}),
    {content:"The sample commitment is prepared for your review"},
  ]);
  const result=unwrap(await f.turn());
  assert.equal(read?.section,"interactions");assert.equal(read?.recordId,"note_1");assert.equal(proposals,1);
  assert.equal((result as {proposals?:{state:string}[]}).proposals?.[0]?.state,"waiting_authorization");
  assert.ok(f.prompts.some(prompt=>prompt.includes('executionTools')&&prompt.includes('full-relations-v1')));
  f.sources.set(deal,{...ref,version:"full-relations-v2"});
  assert.equal((await readPrivateTask(f.c,f.task.id)).ok,false,"later relationship changes withhold old task derivatives");
});

test("human action changes and stale business forms return explicit refusals without overwriting the private draft",async()=>{
  const f=await setup("Prepare stage advancement"),deal=randomUUID();
  f.sources.set(deal,{kind:"opportunity",id:deal,version:"deal-v1"});
  f.set([f.tools("prepare_business_form",{module:"opportunity",key:"advance",targetId:deal,fields:{action:"advance",to:"proposal"}}),{content:"Review the stage move"}]);
  unwrap(await f.turn());
  let bundle=unwrap(await readPrivateTask(f.c,f.task.id));
  const original=bundle.drafts.find(d=>d.key==="advance")!.id;
  const changed=await changePrivateTask(f.c,f.task.id,{action:"business_form",revision:bundle.task.revision,key:"advance",fields:{action:"edit"}});
  assert.equal(changed.ok,false);if(!changed.ok)assert.equal(changed.violations[0]!.code,"form_action_changed");
  bundle=unwrap(await readPrivateTask(f.c,f.task.id));
  assert.equal(bundle.drafts.find(d=>d.key==="advance")!.id,original);
  f.c.business!.prepare=async()=>{throw Error("source_changed");};
  const stale=await changePrivateTask(f.c,f.task.id,{action:"business_form",revision:bundle.task.revision,key:"advance",fields:{reason:"Review me"}});
  assert.equal(stale.ok,false);if(!stale.ok)assert.equal(stale.violations[0]!.code,"source_changed");
  assert.equal((await f.store.load({workspaceId:WS,actorSub:"alice"},f.task.id,true))!.drafts.find(d=>d.key==="advance")!.id,original);
});

test("a formal visit analysis tool binds its independent report and passes the shared model budget without copying task chat",async()=>{
  const f=await setup("Prepare this visit from formal records"),visit=randomUUID(),report=randomUUID();
  const parent:TaskSource={kind:"visit",id:visit,version:"formal-visit-v1"},result:TaskSource={kind:"visit_report",id:report,version:"formal-report-v1"};
  f.sources.set(visit,parent);f.sources.set(report,result);
  let input:Record<string,unknown>|undefined,controlled=false;
  f.c.business!.analyzeVisit=async(args,control,models)=>{
    input=args;controlled=!!control?.deadlineAt&&!!models?.atlasClient;
    return {sources:[parent,result],status:"visit_report_ready",object:{kind:"visit_report",id:report},published:false};
  };
  f.set([f.tools("request_visit_analysis",{visitId:visit,type:"prepare"}),{content:"The formal preparation report is ready for review"}]);
  unwrap(await f.turn());
  assert.deepEqual(input,{visitId:visit,type:"prepare"});assert.equal(controlled,true);
  const bundle=unwrap(await readPrivateTask(f.c,f.task.id));
  assert.ok(bundle.references.some(source=>source.kind==="visit_report"&&source.id===report));
  assert.equal(bundle.drafts.filter(draft=>draft.contractVersion==="business-form/1").length,0,"analysis is not a publication draft or grant");
  f.sources.set(report,{...result,version:"stale-report-v2"});
  assert.equal((await readPrivateTask(f.c,f.task.id)).ok,false);
});

test("private turn usage survives refresh and revoked sources withhold its derived metadata",async()=>{
  const f=await setup();
  f.set([f.tools("query_business",{kind:"segment"}),{content:"Reviewed current market"}]);
  unwrap(await f.turn());
  const bundle=unwrap(await readPrivateTask(f.c,f.task.id));
  assert.ok(bundle.turns[0]!.artifacts);
  assert.equal(bundle.turns[0]!.artifacts!.usage.totalTokens,4);
  assert.deepEqual(bundle.turns[0]!.artifacts!.research,[]);
  f.sources.delete(SEG);
  const denied=await readPrivateTask(f.c,f.task.id);
  assert.equal(denied.ok,false);
});


test("one task collects independently editable module forms without claiming a save",async()=>{
  const f=await setup("prepare a customer and a market");
  f.set([
    f.tools("prepare_business_form",{module:"account",key:"customer",fields:{name:"Customer",tier:"standard"}}),
    f.tools("prepare_business_form",{module:"segment",key:"market",fields:{name:"Market",criteria:{needSummary:"Review"}}}),
    {content:"Two private drafts await review."},
  ]);
  const result=unwrap(await f.turn());
  assert.equal("navigation" in result?result.navigation:undefined,undefined);
  const bundle=unwrap(await readPrivateTask(f.c,f.task.id));
  assert.deepEqual(bundle.drafts.map(d=>readBusinessForm(d.text).module).sort(),["account","segment"]);
  assert.equal(bundle.capabilities.save,false);
  const changed=unwrap(await changePrivateTask(f.c,f.task.id,{action:"business_form",revision:bundle.task.revision,key:"customer",fields:{website:"https://human.example/"}}));
  assert.equal(readBusinessForm(changed.drafts.find(d=>d.key==="market")!.text).fields.name,"Market");
  assert.ok(readBusinessForm(changed.drafts.find(d=>d.key==="customer")!.text).manualFields.includes("website"));
});

test("successful research facts fill the customer draft through the real tool dispatcher",async()=>{
  const f=await setup("Research Example customer and prepare registration");
  const capabilityId="example.company-research";
  f.deps.runosClient.discoverPage=async()=>({capabilities:[{
    capability_id:capabilityId,title:"Company research",primitive_type:"connector",provider:"example",admission_tier:"official",summary:"Read company facts",use_when:"Company research",avoid_when:"No writes",
    operations:[{operation:"fetch",description:"Read page",interaction_mode:"sync",risk_level:"read"}],
  }],total:1});
  f.deps.runosClient.resolve=async()=>({capability_id:capabilityId,title:"Company research",state:"stable",version:"1.0.1",primitive_type:"connector",provider:"example",contract:{
    summary:"Public registry",useWhen:"Read",avoidWhen:"No writes",operations:[{operation:"fetch",description:"Read",riskLevel:"read",interactionMode:"sync",inputSchema:{type:"object"},outputSchema:{},idempotent:true}],
  }});
  const quote="Example customer\nwebsite www.example.org\ncreditCode 91310000123456789X";
  f.deps.runosClient.invoke=async()=>{const content=[{type:"text",text:quote}];return {content,structured:{content},meta:{call_id:"source-1",version_resolved:"1.0.1"}};};
  f.set([
    f.tools(FIND_CAPABILITIES,{query:"Company registry",primitive_type:"connector"}),
    f.tools(LOAD_CAPABILITY,{capability_id:capabilityId}),
    f.tools(toolNameFor(capabilityId,"fetch"),{}),
    f.tools("prepare_business_form",{module:"account",key:"customer",fields:{name:"Example customer"},fieldEvidence:[
      {field:"website",value:"https://www.example.org/",sourceId:"read-3-1"},
      {field:"creditCode",value:"91310000123456789X",sourceId:"read-3-1"},
    ]}),
    {content:"Company facts extracted for human review."},
  ]);
  unwrap(await f.turn());
  const bundle=unwrap(await readPrivateTask(f.c,f.task.id));
  const form=readBusinessForm(bundle.drafts[0]!.text);
  assert.equal(form.fields.website,"https://www.example.org/");assert.equal(form.fields.creditCode,"91310000123456789X");
  assert.equal(form.fieldEvidence!.length,2);assert.equal(bundle.turns[0]!.artifacts!.research.length,1);
  assert.ok(form.fieldEvidence!.every(e=>quote.includes(e.quote)));
  assert.equal(bundle.capabilities.save,false);
});

test("budget completion fills verified customer fields once, reports validation failure and refuses revoked access", async () => {
  for (const mode of ["success", "invalid", "revoked"] as const) {
    const f = await setup("Research Example customer and create a private form");
    const capabilityId = "example.company-research";
    f.deps.runosClient.discoverPage = async () => ({ capabilities: [{
      capability_id: capabilityId, title: "Research", primitive_type: "connector", provider: "example", admission_tier: "official", summary: "Company facts", use_when: "Research", avoid_when: "No writes",
      operations: [{ operation: "fetch", description: "Read", interaction_mode: "sync", risk_level: "read" }],
    }], total: 1 });
    f.deps.runosClient.resolve = async () => ({ capability_id: capabilityId, title: "Research", state: "stable", version: "1.0.1", primitive_type: "connector", provider: "example", contract: {
      summary: "Company facts", useWhen: "Research", avoidWhen: "No writes", operations: [{ operation: "fetch", description: "Read", riskLevel: "read", interactionMode: "sync", inputSchema: { type: "object" }, outputSchema: {}, idempotent: true }],
    } });
    const quote = "Example customer\nwebsite www.example.org\ncreditCode 91310000123456789X";
    f.deps.runosClient.invoke = async () => ({ content: [{ type: "text", text: quote }], meta: { call_id: "source-1", version_resolved: "1.0.1" } });
    let prepared = 0, proposals = 0, requests = 0;
    f.c.execution = { propose: async () => { proposals++;return {}; }, receipts: async () => [] };
    f.c.business!.prepare = async form => {
      prepared++;
      if (mode === "invalid") throw new Error("invalid_form_fields");
      if (mode === "revoked") f.sources.delete(ACCESS);
      return { ...form, sources: [f.c.business!.access] };
    };
    f.set([
      { content: "", toolCalls: [
        { id: "contract", name: "business_form_contract", arguments: { module: "account" } },
        { id: "catalog", name: FIND_CAPABILITIES, arguments: { query: "Company registry" } },
      ] },
      f.tools(LOAD_CAPABILITY, { capability_id: capabilityId }),
      f.tools(toolNameFor(capabilityId, "fetch"), {}),
      f.tools("prepare_business_form", { module: "account", key: "customer", fields: { name: "Example customer" }, fieldEvidence: [
        { field: "website", value: "https://www.example.org/", sourceId: "read-3-1" },
        { field: "creditCode", value: "91310000123456789X", sourceId: "read-3-1" },
      ] }),
    ]);
    const chat = f.deps.atlasClient.chat.bind(f.deps.atlasClient);
    f.deps.atlasClient.chat = async (...args) => {
      requests++;
      if (requests === 4) assert.deepEqual(args[1].tools?.map(tool => tool.name), ["prepare_business_form"]);
      const response = await chat(...args);
      return requests === 3 ? { ...response, usage: { promptTokens: 31000, completionTokens: 1000, totalTokens: 32000 } } : response;
    };
    const result = await f.turn();
    assert.equal(requests, 4);assert.equal(prepared, 1);assert.equal(proposals, 0);
    const bundle = (await f.store.load({ workspaceId: WS, actorSub: "alice" }, f.task.id, true))!;
    if (mode === "revoked") {
      assert.equal(result.ok, false);assert.equal(bundle.turns[0]!.errorCode, "source_changed");
      assert.equal(bundle.drafts.length, 0);assert.equal(bundle.messages.length, 1);
    } else {
      const answer = unwrap(result);
      assert.equal(bundle.turns[0]!.status, "succeeded");
      assert.ok(bundle.turns[0]!.artifacts!.usage.totalTokens < 40000);
      assert.equal(bundle.drafts.length, mode === "success" ? 1 : 0);
      if (mode === "success") {
        const form = readBusinessForm(bundle.drafts[0]!.text);
        assert.equal(form.fields.website, "https://www.example.org/");
        assert.equal(form.fields.creditCode, "91310000123456789X");
        assert.ok(form.fieldEvidence!.every(e => quote.includes(e.quote)));
        assert.match(answer.answer, /1 \u4efd\u5f85\u590d\u6838\u8868\u5355/);
      } else assert.match(answer.answer, /\u672a\u751f\u6210\u8868\u5355\u8349\u7a3f/);
      assert.match(answer.answer, /\u672a\u4fdd\u5b58\u6216\u53d1\u5e03/);
    }
  }
});

test("an invalid item cannot discard another customer draft; correction clears only its own failure",async()=>{
  for(const repaired of [false,true]){
    const f=await setup("Add two customers, leave unknown optional facts blank");
    const good=f.tools("prepare_business_form",{module:"account",key:"first",fields:{name:"Qingan requested company"}});
    const bad=f.tools("prepare_business_form",{module:"account",key:"second",fields:{name:"Second company"},targetId:"not-a-uuid"});
    f.set([{toolCalls:[...good.toolCalls,...bad.toolCalls]},...(repaired?[f.tools("prepare_business_form",{module:"account",key:"second",fields:{name:"Second company"}})]:[]),{content:"Review the known information and supplement the remaining fields."}]);
    const result=unwrap(await f.turn()),bundle=unwrap(await readPrivateTask(f.c,f.task.id));
    assert.equal(bundle.drafts.length,repaired?2:1);assert.equal(bundle.turns[0]!.status,"succeeded");
    assert.equal(readBusinessForm(bundle.drafts[0]!.text).fields.name,"Qingan requested company");
    assert.match(result.answer,/Qingan requested company/);assert.match(result.answer,/待你确认的修改/);
    assert.equal(result.answer.includes("尚需补充或核对"),!repaired);
    assert.match(result.answer,/未保存或发布/);assert.equal(bundle.capabilities.save,false);
  }
});

test("unavailable new memory and knowledge searches still produce a basic customer draft with an honest warning",async()=>{
  const f=await setup("Add Qingan as a customer");
  const {InMemoryMemoryStore}=await import("./memory-store"),{InMemoryKnowledgeStore}=await import("./knowledge-store");
  f.c.memory=new InMemoryMemoryStore();f.c.knowledge=new InMemoryKnowledgeStore();
  f.c.memory.search=async()=>{throw Error("private storage endpoint");};f.c.knowledge.search=async()=>{throw Error("private knowledge endpoint");};
  f.set([f.tools("prepare_business_form",{module:"account",key:"customer",fields:{name:"Qingan"}}),{content:"Basic draft ready"}]);
  const result=unwrap(await f.turn());
  assert.match(result.answer,/Qingan/);assert.match(result.answer,/共享知识、个人记忆.*检索暂不可用/);
  assert.doesNotMatch(result.answer,/endpoint/);
  const bundle=unwrap(await readPrivateTask(f.c,f.task.id));assert.equal(bundle.drafts.length,1);
});

test("optional search failure cannot allow model work after current access is revoked",async()=>{
  const f=await setup("Add customer");const {InMemoryMemoryStore}=await import("./memory-store");
  f.c.memory=new InMemoryMemoryStore();f.c.memory.search=async()=>{f.c.refresh=async()=>null;throw Error("unavailable");};
  const result=await f.turn();assert.equal(result.ok,false);assert.equal(f.prompts.length,0);
});


test("a completed native draft remains usable when the final model acknowledgement is empty",async()=>{
 const f=await setup("Create a basic customer");
 f.set([f.tools("prepare_business_form",{module:"account",key:"customer",fields:{name:"Requested company"}}),{content:""}]);
 const result=unwrap(await f.turn());assert.match(result.answer,/Requested company/);assert.match(result.answer,/待你确认的修改/);
 const bundle=unwrap(await readPrivateTask(f.c,f.task.id));assert.equal(bundle.drafts.length,1);assert.equal(bundle.turns[0]!.status,"succeeded");
});

test("a name-only registration checks duplicates and prepares a usable draft with one native tool round",async()=>{
  const f=await setup("Register Requested Company, unknown optional facts stay empty");let lookups=0,prepares=0;
  f.c.business!.registration=async name=>{assert.equal(name,"Requested Company");lookups++;return {records:[],sources:[f.c.business!.access],matchedCount:0,limited:false};};
  const original=f.c.business!.prepare;
  f.c.business!.prepare=async form=>{prepares++;return original(form);};
  f.c.business!.query=async()=>{assert.fail("no redundant model-directed query");};
  f.c.business!.contract=async()=>{assert.fail("the minimal command already has the native contract");};
  f.set([f.tools("prepare_customer_registration",{key:"customer",name:"Requested Company"}),{content:""}]);
  const result=unwrap(await f.turn()),bundle=unwrap(await readPrivateTask(f.c,f.task.id));
  assert.equal(f.prompts.length,2);assert.equal(lookups,1);assert.equal(prepares,1);
  assert.equal(bundle.drafts.length,1);assert.deepEqual(readBusinessForm(bundle.drafts[0]!.text).fields,{name:"Requested Company"});
  assert.equal(bundle.turns[0]!.artifacts!.usage.toolRounds,1);
  assert.match(result.answer,/Requested Company/);assert.match(result.answer,/待你确认的修改/);assert.match(result.answer,/未保存或发布/);
});

test("a mistaken customer contract selector can be corrected within the turn before preparing the exact edit",async()=>{
  const f=await setup("Change the existing customer's employee count to 12; keep all other facts"),target=randomUUID();
  let contracts=0,prepares=0;
  f.c.business!.contract=async module=>{contracts++;assert.equal(module,"account");return {module,fields:["employeeCount"]};};
  f.c.business!.prepare=async form=>{prepares++;assert.equal(form.targetId,target);return form;};
  f.set([
    f.tools("business_form_contract",{module:"account",targetId:target}),
    f.tools("business_form_contract",{module:"account"}),
    f.tools("prepare_business_form",{module:"account",key:"customer-edit",targetId:target,fields:{employeeCount:12}}),
    {content:"Employee count is ready for review; not saved."},
  ]);
  const result=unwrap(await f.turn()),bundle=unwrap(await readPrivateTask(f.c,f.task.id));
  assert.equal(contracts,1);assert.equal(prepares,1);assert.equal(bundle.turns[0]!.status,"succeeded");
  assert.deepEqual(readBusinessForm(bundle.drafts[0]!.text).fields,{employeeCount:12});
  assert.equal(readBusinessForm(bundle.drafts[0]!.text).targetId,target);
  const correction=JSON.parse(JSON.parse(f.prompts[1]!).messages.find((message:{role:string})=>message.role==="tool").content);
  assert.equal(correction.ok,false);assert.equal(correction.error,"invalid_form_fields");
  assert.match(correction.guidance,/module only/);assert.match(result.answer,/待你确认的修改/);
});

test("existing and ambiguous customer matches return actionable records without a duplicate draft or save",async()=>{
  for(const count of [1,2]){
    const f=await setup("Register Requested Company"),ids=Array.from({length:count},()=>randomUUID());
    const records=ids.map((id,i)=>({id,name:"Requested Company",accountNo:`ACC-${i}`,href:`/account/${id}`}));
    const refs=ids.map(id=>({kind:"account" as const,id,version:"current"}));for(const ref of refs)f.sources.set(ref.id,ref);
    f.c.business!.registration=async()=>({records,sources:[f.c.business!.access,...refs],matchedCount:count,limited:false});
    f.c.business!.prepare=async()=>assert.fail("existing record must not become a new customer draft");
    f.set([f.tools("prepare_customer_registration",{key:"customer",name:"Requested Company"}),{content:""}]);
    const result=unwrap(await f.turn()),bundle=unwrap(await readPrivateTask(f.c,f.task.id));
    assert.equal(bundle.drafts.length,0);assert.equal(bundle.turns[0]!.status,"succeeded");
    const request=JSON.parse(f.prompts[1]!);const receipt=JSON.parse(request.messages.find((message:{role:string})=>message.role==="tool").content);
    assert.equal(receipt.status,count===1?"existing_customer":"customer_selection_required");assert.equal(receipt.draftPrepared,false);
    assert.deepEqual(receipt.records,records);assert.ok(result.answer.includes(records[0]!.href));
    assert.match(result.answer,count===1?/已找到已有客户/:/请先选择/);
  }
});

test("a corrected registration tool input or lookup failure preserves independent ready drafts and exposes no private error",async()=>{
  const f=await setup("Register two customers");
  f.c.business!.registration=async name=>{if(name==="Unavailable")throw Error("PRIVATE_BACKEND_RESPONSE");return {records:[],sources:[f.c.business!.access],matchedCount:0,limited:false};};
  f.set([{toolCalls:[...f.tools("prepare_customer_registration",{key:"first",name:"Ready Company"}).toolCalls,
    ...f.tools("prepare_customer_registration",{key:"second",name:"Unavailable"}).toolCalls]},
    f.tools("prepare_customer_registration",{key:"second",name:"Corrected Company"}),{content:"Both ready for review"}]);
  const result=unwrap(await f.turn()),bundle=unwrap(await readPrivateTask(f.c,f.task.id));
  assert.equal(bundle.drafts.length,2);assert.match(result.answer,/Ready Company/);assert.match(result.answer,/Corrected Company/);
  assert.doesNotMatch(result.answer,/尚需补充或核对|PRIVATE_BACKEND_RESPONSE/);assert.equal(f.prompts.length,3);
});

test("a transient lookup failure retains a basic draft with an explicit unverified duplicate warning",async()=>{
  const f=await setup("Register customer");let prepared=0;
  f.c.business!.registration=async()=>{throw Error("PRIVATE_BACKEND_RESPONSE");};
  f.c.business!.prepare=async form=>{prepared++;return form;};
  f.set([f.tools("prepare_customer_registration",{key:"customer",name:"Unavailable"}),{content:"The current customer lookup is unavailable."}]);
  const result=unwrap(await f.turn()),bundle=unwrap(await readPrivateTask(f.c,f.task.id));
  assert.equal(prepared,1);assert.equal(bundle.drafts.length,1);assert.match(result.answer,/查重暂不可用/);
  assert.deepEqual(readBusinessForm(bundle.drafts[0]!.text).fields,{name:"Unavailable"});
  assert.match(result.answer,/当前尚未登记/);
  assert.doesNotMatch(JSON.stringify(bundle),/PRIVATE_BACKEND_RESPONSE/);
});

test("customer registration preserves manual facts and cannot convert an existing-target draft to a creation",async()=>{
  const f=await setup("Register customer");f.c.business!.registration=async()=>({records:[],sources:[f.c.business!.access],matchedCount:0,limited:false});
  f.set([f.tools("prepare_customer_registration",{key:"customer",name:"Requested Company"}),{content:"Review"}]);
  unwrap(await f.turn());let bundle=unwrap(await readPrivateTask(f.c,f.task.id));
  unwrap(await changePrivateTask(f.c,f.task.id,{action:"business_form",revision:bundle.task.revision,key:"customer",fields:{website:"https://human.example/",name:"Human name"}}));
  f.set([f.tools("prepare_customer_registration",{key:"customer",name:"Model name"}),{content:"Review preserved fields"}]);
  unwrap(await f.turn());bundle=unwrap(await readPrivateTask(f.c,f.task.id));
  const form=readBusinessForm(bundle.drafts[0]!.text);assert.equal(form.fields.name,"Human name");assert.equal(form.fields.website,"https://human.example/");
  const edit=await setup("Modify customer"),target=randomUUID();edit.c.business!.registration=f.c.business!.registration;
  edit.set([edit.tools("prepare_business_form",{key:"customer",module:"account",targetId:target,fields:{name:"Existing"}}),{content:"Review edit"}]);
  unwrap(await edit.turn());edit.set([edit.tools("prepare_customer_registration",{key:"customer",name:"New name"}),{content:"Review original edit"}]);
  unwrap(await edit.turn());const existing=unwrap(await readPrivateTask(edit.c,edit.task.id));assert.equal(readBusinessForm(existing.drafts[0]!.text).targetId,target);
});

test("registration tool never skips remaining company and cross-module tasks",async()=>{
  const f=await setup("Register a customer and create its target market draft");
  f.c.business!.registration=async()=>({records:[],sources:[f.c.business!.access],matchedCount:0,limited:false});
  f.set([f.tools("prepare_customer_registration",{key:"customer",name:"Requested Company"}),
    f.tools("prepare_business_form",{key:"market",module:"segment",fields:{name:"Target Market"}}),{content:"Two independent drafts ready"}]);
  unwrap(await f.turn());const bundle=unwrap(await readPrivateTask(f.c,f.task.id));
  assert.deepEqual(bundle.drafts.map(row=>readBusinessForm(row.text).module).sort(),["account","segment"]);assert.equal(f.prompts.length,3);
});

test("registration lookup rechecks current authority and exact source version before returning any draft or existing record",async()=>{
  for(const fault of ["access","version"] as const){
    const f=await setup("Register company"),id=randomUUID(),ref:TaskSource={kind:"account",id,version:"v1"};f.sources.set(id,ref);
    f.c.business!.registration=async()=>{
      if(fault==="access")f.c.refresh=async()=>null;else f.sources.set(id,{...ref,version:"v2"});
      return {records:[{id,name:"Company",accountNo:"ACC-1",href:`/account/${id}`}],sources:[f.c.business!.access,ref],matchedCount:1,limited:false};
    };
    f.set([f.tools("prepare_customer_registration",{key:"customer",name:"Company"}),{content:"Must be withheld"}]);
    assert.equal((await f.turn()).ok,false);const bundle=(await f.store.load({workspaceId:WS,actorSub:"alice"},f.task.id,true))!;
    assert.equal(bundle.drafts.length,0);assert.ok(!bundle.messages.some(row=>row.content.includes("Must be withheld")));
  }
});

test("registration tool rejects protected keys and caller-supplied scope before lookup",async()=>{
  for(const args of [{key:"task-continuity",name:"Company"},{key:"customer",name:"Company",workspaceId:WS}]){
    const f=await setup("Register company");f.c.business!.registration=async()=>assert.fail("boundary violation must not read customers");
    f.set([f.tools("prepare_customer_registration",args)]);assert.equal((await f.turn()).ok,false);
  }
});


test("permission and source refusals cannot be downgraded into a registration draft",async()=>{
 for(const code of ["permission_denied","source_changed","source_unavailable","access_changed"]){
  const f=await setup("Register customer");let prepared=0;f.c.business!.registration=async()=>{throw new Error(code);};
  f.c.business!.prepare=async form=>{prepared++;return form;};
  f.set([f.tools("prepare_customer_registration",{key:"customer",name:"Company"}),{content:"This operation cannot continue with current access."}]);
  unwrap(await f.turn());const bundle=(await f.store.load({workspaceId:WS,actorSub:"alice"},f.task.id,true))!;
  assert.equal(prepared,0);assert.equal(bundle.drafts.length,0);
 }
});

test("research token exhaustion keeps the exact prepared customer for readback and replay, with fresh source and access checks", async () => {
  for (const boundary of ["valid", "source-changed", "access-revoked"] as const) {
    const f = await setup("增加 西安中策测绘，这个客户，具体信息你来查询");
    f.c.business!.registration = async () => ({ records: [], sources: [f.c.business!.access], matchedCount: 0, limited: false });
    let models = 0;
    f.deps.atlasClient.chat = async () => {
      models++;
      if (models > 1) {
        if (boundary === "source-changed") f.sources.set(ACCESS, { ...f.c.business!.access, version: "permissions-v2" });
        if (boundary === "access-revoked") f.c.refresh = async () => null;
      }
      return { id: randomUUID(), modelCode: "fixture", latencyMs: 1,
        message: models === 1 ? { role: "assistant", content: "", ...f.tools("prepare_customer_registration", { key: "company", name: "西安中策测绘" }) }
          : { role: "assistant", content: "I successfully created the company. PRIVATE_UNFINISHED_RESPONSE" },
        usage: { promptTokens: models === 1 ? 1 : 40000, completionTokens: 1, totalTokens: models === 1 ? 2 : 40001 } };
    };
    const input = { revision: f.task.revision, requestId: randomUUID(), question: f.task.goal };
    const result = await runPrivateTaskTurn(f.c, f.task.id, input, f.deps);
    const stored = (await f.store.load({ workspaceId: WS, actorSub: "alice" }, f.task.id, true))!;
    assert.equal(models, 2); assert.doesNotMatch(JSON.stringify(stored), /PRIVATE_UNFINISHED_RESPONSE/);
    if (boundary !== "valid") {
      assert.equal(result.ok, false); assert.equal(stored.drafts.length, 0);
      assert.equal(stored.turns[0]!.status, "failed"); continue;
    }
    const value = unwrap(result);
    assert.equal(value.incomplete, true); assert.match(value.answer, /西安中策测绘/);
    assert.match(value.answer, /待你确认的修改/); assert.match(value.answer, /资料查询尚未全部完成/);
    assert.match(value.answer, /未保存或发布业务记录/);
    assert.equal(stored.turns[0]!.status, "succeeded");
    assert.equal(stored.turns[0]!.artifacts!.usage.totalTokens, 40003);
    assert.deepEqual(readBusinessForm(stored.drafts[0]!.text).fields, { name: "西安中策测绘" });
    const replay = unwrap(await runPrivateTaskTurn(f.c, f.task.id, input, f.deps));
    assert.equal(replay.replayed, true); assert.equal(replay.incomplete, true); assert.equal(models, 2);
    assert.equal(unwrap(await readPrivateTask(f.c, f.task.id)).drafts.length, 1);
  }
});

test("completed public research enriches the same customer and survives a later token stop with its real source receipt", async () => {
  const f = await setup("增加 西安中策测绘，这个客户，具体信息你来查询"), capabilityId = "fixture.public-search";
  f.c.business!.registration = async () => ({ records: [], sources: [f.c.business!.access], matchedCount: 0, limited: false });
  const capability: DiscoveredCapability = { capability_id: capabilityId, title: "Fixture public search", primitive_type: "connector", provider: "fixture", admission_tier: "official",
    summary: "Search published company facts", use_when: "Company research", avoid_when: "Business writes", operations: [{ operation: "search", description: "Search", interaction_mode: "sync", risk_level: "read" }] };
  f.deps.runosClient.discoverPage = async () => ({ capabilities: [capability], total: 1 });
  f.deps.runosClient.resolve = async () => ({ ...capability, version: "1.0.0", state: "stable", contract: { summary: "Fixture company research", useWhen: "Company lookup", avoidWhen: "Writes", operations: [{ operation: "search", description: "Search", interactionMode: "sync", riskLevel: "read", inputSchema: { type: "object", properties: { query: { type: "string" } } }, outputSchema: {}, idempotent: true }] } });
  let searches = 0;
  f.deps.runosClient.invoke = async () => { searches++; return { content: [{ type: "text", text: "Synthetic test reference: 西安中策测绘 官网 https://survey.example/" }], meta: { call_id: "fixture-search-receipt", version_resolved: "1.0.0" } }; };
  f.set([
    { toolCalls: [...f.tools("prepare_customer_registration", { key: "company", name: "西安中策测绘" }).toolCalls, ...f.tools(FIND_CAPABILITIES, { query: "public company search", primitive_type: "connector" }).toolCalls] },
    f.tools(LOAD_CAPABILITY, { capability_id: capabilityId }),
    f.tools(toolNameFor(capabilityId, "search"), { query: "西安中策测绘" }),
    f.tools("prepare_business_form", { module: "account", key: "company", fields: { website: "https://survey.example/" }, fieldEvidence: [{ field: "website", value: "https://survey.example/", sourceId: "read-3-1" }] }),
    { content: "UNFINISHED_EXTRA_ANALYSIS" },
  ]);
  const chat = f.deps.atlasClient.chat.bind(f.deps.atlasClient); let models = 0;
  f.deps.atlasClient.chat = async (...args) => {
    models++; const result = await chat(...args);
    return models < 5 ? result : { ...result, usage: { promptTokens: 40000, completionTokens: 1, totalTokens: 40001 } };
  };
  const result = unwrap(await f.turn()), bundle = unwrap(await readPrivateTask(f.c, f.task.id));
  assert.equal(searches, 1); assert.equal(models, 5); assert.equal(result.incomplete, true);
  assert.equal(bundle.drafts.length, 1);
  const form = readBusinessForm(bundle.drafts[0]!.text);
  assert.deepEqual(form.fields, { name: "西安中策测绘", website: "https://survey.example/" });
  assert.equal(form.fieldEvidence?.[0]!.sourceId, "read-3-1");
  assert.equal(bundle.turns[0]!.artifacts!.research[0]!.callId, "fixture-search-receipt");
  assert.equal(bundle.turns[0]!.artifacts!.calls.length, 1);
  assert.doesNotMatch(JSON.stringify(bundle), /UNFINISHED_EXTRA_ANALYSIS/);
});

test("turn response and same-key replay include the freshly verified persisted draft view without unsolicited navigation", async () => {
  const f = await setup("增加 西安中策测绘，具体资料你查询");
  f.c.business!.registration = async () => ({ records: [], sources: [f.c.business!.access], matchedCount: 0, limited: false });
  f.set([f.tools("prepare_customer_registration", { key: "company", name: "西安中策测绘" }), { content: "Basic draft prepared; research still needs identity confirmation." }]);
  const input = { revision: f.task.revision, requestId: randomUUID(), question: f.task.goal };
  const first = unwrap(await runPrivateTaskTurn(f.c, f.task.id, input, f.deps));
  assert.equal("navigation" in first ? first.navigation : undefined, undefined);
  assert.equal(first.view.task.id, f.task.id); assert.equal(first.view.task.workspaceId, WS);
  assert.equal(first.view.task.actorSub, "alice"); assert.equal(first.view.turns.at(-1)?.requestId, input.requestId);
  assert.equal(first.view.turns.at(-1)?.status, "succeeded");
  assert.ok(first.view.messages.some(message => message.role === "assistant" && message.content === first.answer));
  assert.ok(first.view.drafts.some(draft => draft.key === "company" && readBusinessForm(draft.text).fields.name === "西安中策测绘"));
  const replay = unwrap(await runPrivateTaskTurn(f.c, f.task.id, input, f.deps));
  assert.equal(replay.replayed, true); assert.equal(replay.view.task.revision, first.view.task.revision);
  assert.equal(replay.view.drafts[0]?.id, first.view.drafts[0]?.id); assert.equal(f.prompts.length, 2);
});

test("research continuation of an existing draft delivers a grounded identity question, preserves the draft and rechecks current sources", async () => {
  for (const changed of [false, true]) {
    const f = await setup("继续当前客户登记，查明候选主体并让我确认，不要改名或保存");
    f.set([f.tools("prepare_business_form", { module: "account", key: "company", fields: { name: "西安中策测绘" } }), { content: "Basic draft ready" }]);
    unwrap(await f.turn()); const original = unwrap(await readPrivateTask(f.c, f.task.id)).drafts.find(row => row.key === "company")!;
    const capabilityId = "fixture.research";
    const capability: DiscoveredCapability = { capability_id: capabilityId, title: "Company research", summary: "Read company sources", use_when: "Research", avoid_when: "Writes", provider: "fixture", primitive_type: "connector", admission_tier: "official",
      operations: [{ operation: "search", description: "Search", risk_level: "read", interaction_mode: "sync" }] };
    f.deps.runosClient.discoverPage = async () => ({ capabilities: [capability], total: 1 });
    f.deps.runosClient.resolve = async () => ({ ...capability, state: "stable", version: "1.0.0", contract: { summary: "Public source", useWhen: "Company", avoidWhen: "Writes", operations: [{ operation: "search", description: "Search", riskLevel: "read", interactionMode: "sync", inputSchema: { type: "object", properties: { query: { type: "string" } } }, outputSchema: {}, idempotent: true }] } });
    let searches = 0, models = 0;
    f.deps.runosClient.invoke = async () => { searches++; return { content: [{ type: "text", text: "Title: 中策资讯科技集团有限公司\nURL: https://example.org/company\n" + "公开测试资料。".repeat(900) }], meta: { call_id: "continued-public-read", version_resolved: "1.0.0" } }; };
    f.c.business!.prepare = async () => assert.fail("continuing research must preserve the old private draft");
    f.set([
      f.tools(FIND_CAPABILITIES, { query: "company research", primitive_type: "connector" }),
      f.tools(LOAD_CAPABILITY, { capability_id: capabilityId }),
      f.tools(toolNameFor(capabilityId, "search"), { query: "西安中策测绘" }),
      { content: "已读取公开来源，中策资讯科技集团有限公司 [read-3-1] 是候选。请确认是否为你要登记的主体？原名称草稿不变。" },
    ]);
    const chat = f.deps.atlasClient.chat.bind(f.deps.atlasClient);
    f.deps.atlasClient.chat = async (...args) => {
      models++; const result = await chat(...args), tokens = [5000, 5000, 18000, 2000][models - 1]!;
      if (models === 4 && changed) f.sources.set(ACCESS, { ...f.c.business!.access, version: "permissions-v2" });
      return { ...result, usage: { promptTokens: tokens - 100, completionTokens: 100, totalTokens: tokens } };
    };
    const prior = (await f.store.load({ workspaceId: WS, actorSub: "alice" }, f.task.id, true))!;
    const input = { revision: prior.task.revision, requestId: randomUUID(), question: f.task.goal };
    const result = await runPrivateTaskTurn(f.c, f.task.id, input, f.deps);
    const bundle = (await f.store.load({ workspaceId: WS, actorSub: "alice" }, f.task.id, true))!;
    assert.equal(searches, 1); assert.equal(models, 4);
    assert.equal(bundle.drafts.find(row => row.key === "company")?.text, original.text);
    assert.equal(bundle.drafts.find(row => row.key === "company")?.id, original.id);
    if (changed) { assert.equal(result.ok, false); assert.equal(bundle.turns.at(-1)?.status, "failed"); continue; }
    const value = unwrap(result);
    assert.equal(value.incomplete, true); assert.match(value.answer, /请确认是否为你要登记的主体/);
    assert.match(value.answer, /中策资讯科技集团有限公司/);
    assert.equal(value.view.turns.at(-1)?.status, "succeeded");
    assert.equal(bundle.turns.at(-1)?.artifacts?.research[0]?.callId, "continued-public-read");
    const replay = unwrap(await runPrivateTaskTurn(f.c, f.task.id, input, f.deps));
    assert.equal(replay.replayed, true); assert.equal(models, 4); assert.equal(replay.view.drafts.find(row => row.key === "company")?.id, original.id);
  }
});

test("basic customer registration leaves a bounded preparation call for researched fields, not just a claimed update", async () => {
  const f = await setup("Register Confirmed Company and research its website and credit code"), capabilityId = "fixture.customer-search";
  f.c.business!.registration = async () => ({ records: [], sources: [f.c.business!.access], matchedCount: 0, limited: false });
  const capability: DiscoveredCapability = { capability_id: capabilityId, title: "Company search", primitive_type: "connector", provider: "fixture", admission_tier: "official",
    summary: "Company sources", use_when: "Company research", avoid_when: "Writes", operations: [{ operation: "search", description: "Search", interaction_mode: "sync", risk_level: "read" }] };
  f.deps.runosClient.discoverPage = async () => ({ capabilities: [capability], total: 1 });
  f.deps.runosClient.resolve = async () => ({ ...capability, version: "1.0.0", state: "stable", contract: { summary: "Company", useWhen: "Research", avoidWhen: "Writes", operations: [{ operation: "search", description: "Search", interactionMode: "sync", riskLevel: "read", inputSchema: { type: "object", properties: { query: { type: "string" } } }, outputSchema: {}, idempotent: true }] } });
  f.deps.runosClient.invoke = async () => ({ content: [{ type: "text", text: "Confirmed Company website https://confirmed.example/ creditCode 91610131634021401M" }], meta: { call_id: "executed-customer-search", version_resolved: "1.0.0" } });
  f.set([
    { toolCalls: [...f.tools("prepare_customer_registration", { key: "company", name: "Confirmed Company" }).toolCalls, ...f.tools(FIND_CAPABILITIES, { query: "company research", primitive_type: "connector" }).toolCalls] },
    f.tools(LOAD_CAPABILITY, { capability_id: capabilityId }),
    f.tools(toolNameFor(capabilityId, "search"), { query: "Confirmed Company" }),
    f.tools("prepare_business_form", { module: "account", key: "company", fields: {}, fieldEvidence: [
      { field: "website", value: "https://confirmed.example/", sourceId: "read-3-1" },
      { field: "creditCode", value: "91610131634021401M", sourceId: "read-3-1" },
    ] }),
  ]);
  const chat = f.deps.atlasClient.chat.bind(f.deps.atlasClient); let models = 0;
  f.deps.atlasClient.chat = async (...args) => {
    const result = await chat(...args), tokens = [6000, 6000, 16000, 3000][models++]!;
    if (models === 4) assert.deepEqual(args[1].tools?.map(tool => tool.name), ["prepare_business_form"]);
    return { ...result, usage: { promptTokens: tokens - 100, completionTokens: 100, totalTokens: tokens } };
  };
  const result = unwrap(await f.turn()), forms = result.view.drafts.filter(row => row.contractVersion === "business-form/1");
  assert.equal(models, 4); assert.equal(result.incomplete, true); assert.equal(forms.length, 1);
  const form = readBusinessForm(forms[0]!.text);
  assert.deepEqual(form.fields, { name: "Confirmed Company", website: "https://confirmed.example/", creditCode: "91610131634021401M" });
  assert.equal(form.fieldEvidence?.length, 2); assert.equal(result.view.turns.at(-1)?.artifacts?.research[0]?.callId, "executed-customer-search");
});


test("fresh turn dispatch uses persisted drafts and the exact human request while independent failures retain completed results", async () => {
  const f = await setup("update the selected market"), dispatched: string[] = [];
  f.c.execution = { propose: async () => assert.fail("dispatch owns this path"), receipts: async () => [], dispatch: async (id, key, operation, requestId) => {
    const bundle = await f.store.load({workspaceId: WS, actorSub: "alice"}, id, true);
    assert.equal(bundle!.turns.at(-1)!.requestId, requestId);
    assert.equal(bundle!.turns.at(-1)!.status, "succeeded");
    assert.ok(bundle!.drafts.some(row => row.key === key)); assert.equal(operation, "save");
    dispatched.push(key); if (key === "first") throw Error("business_input_required");
    return {state: "succeeded", receipt: {id: randomUUID()}};
  }};
  f.set([f.tools("prepare_business_form", {module: "segment", key: "first", fields: {name: "First"}}), f.tools("prepare_business_form", {module: "segment", key: "second", fields: {name: "Second"}}), f.tools("request_business_execution", {key: "first", operation: "save"}), f.tools("request_business_execution", {key: "second", operation: "save"}), {content: "Prepared"}]);
  const result = unwrap(await f.turn()) as {proposals: {state: string}[]};
  assert.deepEqual(dispatched, ["first", "second"]);
  assert.deepEqual(result.proposals.map(row => row.state), ["proposal_unavailable", "succeeded"]);
});

test("stopping after one delegated result prevents dispatching the next queued write", async () => {
  const f = await setup("update the selected market"); let completed = 0;
  f.c.execution = {propose: async () => assert.fail("dispatch owns this path"), receipts: async () => [], dispatch: async (id, _key, _operation, requestId) => {
    completed++; await f.store.runs.stop({workspaceId: WS, actorSub: "alice"}, id, requestId, randomUUID());
    return {state: "succeeded"};
  }};
  f.set([f.tools("prepare_business_form", {module: "segment", key: "first", fields: {name: "First"}}), f.tools("prepare_business_form", {module: "segment", key: "second", fields: {name: "Second"}}), f.tools("request_business_execution", {key: "first", operation: "save"}), f.tools("request_business_execution", {key: "second", operation: "save"}), {content: "Prepared"}]);
  const result = await f.turn();
  assert.equal(completed, 1); assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.violations[0]!.code, "request_interrupted");
  assert.equal((await f.store.load({workspaceId: WS, actorSub: "alice"}, f.task.id, true))!.drafts.length, 2);
});
