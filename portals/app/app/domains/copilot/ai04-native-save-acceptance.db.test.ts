import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { after, test } from "node:test";
import { Client } from "pg";
import { register, type NamespacedUnregister } from "tsx/esm/api";
import type { AppSession } from "../../(app)/lib/session";
import { businessBindings } from "../../api/copilot/tasks/business";
import { readTaskSource } from "../../api/copilot/tasks/context";
import { executionHttp } from "../../api/copilot/tasks/[taskId]/execution/handler";
import type { AtlasClient } from "../../agent/atlas/client";
import type { ChatResponse } from "../../agent/atlas/types";
import type { RunosClient } from "../../agent/runos/client";
import { FIND_CAPABILITIES, LOAD_CAPABILITY, toolNameFor } from "../../agent/orchestrator/tools";
import { PERM_CODES } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { getPrismaClient, inDomainTransaction, withDomainTransaction } from "../../lib/db";
import { PrismaAccountStore } from "../account/prisma-store";
import { getAccountStore, getPipelineStore, getSignalStore, getStrategyStore } from "../shared/registry";
import { unwrap } from "../shared/result";
import { upsertSegment } from "../strategy/service";
import { writeBusinessForm } from "./execution-domain";
import { executeStep, grantExecution, proposeExecution, readExecutions, saveNativeTaskForm, type ExecutionContext } from "./execution-service";
import { mergeForm, readBusinessForm, type FormModule } from "./lib/business-form";
import { TASK_RULE_VERSION, type TaskObject } from "./lib/task-contract";
import { PrismaCopilotStore } from "./prisma-store";
import { PrismaTaskStore } from "./task-prisma-store";
import { changePrivateTask, runPrivateTaskTurn, type TaskContext } from "./task-service";

const skip = process.env.DATABASE_URL ? false : "no DATABASE_URL";
// Next evaluates the same server source in independent page/route graphs.
// An explicit tsx namespace reproduces those separate module closures without
// query-import/CommonJS ambiguity, copied code or a fake PostgreSQL adapter.
let graphLoader: NamespacedUnregister | undefined;
after(async () => { await graphLoader?.unregister(); });
async function independentDomainGraph(): Promise<typeof import("../../lib/db")> {
  graphLoader ??= register({ namespace: "yucer-native-acceptance-graph" });
  const namespace = await graphLoader.import(pathToFileURL(resolve("app/lib/db.ts")).href,
    pathToFileURL(resolve("app/domains/copilot/ai04-native-save-acceptance.db.test.ts")).href);
  const graph = namespace.default ?? namespace;
  assert.equal(typeof graph.getPrismaClient, "function");
  assert.equal(typeof graph.withDomainTransaction, "function");
  assert.equal(typeof graph.inDomainTransaction, "function");
  return graph;
}
async function fixture(work: (f: Awaited<ReturnType<typeof setup>>) => Promise<void>) {
  const f = await setup();
  try { await work(f); }
  finally { await cleanup(f.admin, f.workspaceId); }
}
async function cleanup(admin: Client, workspaceId: string) {
  try {
    await admin.query("BEGIN");
    try {
      await admin.query("SET LOCAL session_replication_role=replica");
      const tables = await admin.query("SELECT c.table_schema,c.table_name FROM information_schema.columns c JOIN information_schema.tables t USING(table_schema,table_name) WHERE c.column_name='workspace_id' AND c.table_schema LIKE 'yucer\\_%' ESCAPE '\\' AND t.table_type='BASE TABLE' ORDER BY c.table_schema,c.table_name");
      for (const row of tables.rows) await admin.query(`DELETE FROM "${row.table_schema}"."${row.table_name}" WHERE workspace_id=$1`, [workspaceId]);
      await admin.query("COMMIT");
    } catch (error) { await admin.query("ROLLBACK"); throw error; }
  } finally { await admin.end(); }
}
async function setup() {
  if (!process.env.TEST_ADMIN_DATABASE_URL) throw Error("TEST_ADMIN_DATABASE_URL_required");
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL });
  await admin.connect();
  const workspaceId = randomUUID(), sub = "ai04-native-acceptance-owner";
  try {
    const session = { workspaceId, user: { sub }, scope: { kind: "workspace" }, authz: { permissions: new Set(PERM_CODES) },
      entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "enterprise" },
      stores: { account: () => getAccountStore(), pipeline: () => getPipelineStore(), signal: () => getSignalStore() } } as unknown as AppSession;
    const scope = { workspaceId, actorSub: sub }, store = new PrismaTaskStore();
    const source = (object: TaskObject) => readTaskSource(session, object);
    const task: TaskContext = { workspaceId, sub, holder: session.authz, entitlement: session.entitlement, store,
      sessions: new PrismaCopilotStore(), source, refresh: async () => task, business: businessBindings(session, source) };
    const execution: ExecutionContext = { task, sessionHash: createHash("sha256").update(`ai04-${workspaceId}`).digest("hex"),
      write: (...args) => writeBusinessForm(session, ...args) };
    const record = await store.create(scope, "Save the exact reviewed native form", TASK_RULE_VERSION, [], randomUUID());
    async function draft(key = "native", fields: Record<string, unknown> = { name: "AI04 exact native market", priority: 1, status: "active", criteria: { industries: [], regions: [], needSummary: "Reviewed user input" } }, targetId: string | null = null, module: FormModule = "segment") {
      const form = await task.business!.prepare(mergeForm(null, module, targetId, fields));
      const current = (await store.load(scope, record.id, true))!;
      assert.equal(await store.mutate(scope, record.id, current.task.revision, { ruleVersion: TASK_RULE_VERSION,
        draft: { key, contractVersion: "business-form/1", text: JSON.stringify(form) } }), true);
      const row = (await store.load(scope, record.id, true))!.drafts.find(row => row.key === key)!;
      return { row, form, input: { key, draftId: row.id, module: form.module, targetId: form.targetId, fields: structuredClone(form.fields) } };
    }
    const counts = async () => (await admin.query("SELECT (SELECT count(*)::int FROM yucer_gtm.market_segment WHERE workspace_id=$1) markets,(SELECT count(*)::int FROM yucer_agent.agent_execution_receipt WHERE workspace_id=$1) receipts", [workspaceId])).rows[0] as { markets: number; receipts: number };
    const strategy = { workspaceId, sub, holder: session.authz, entitlement: session.entitlement, store: getStrategyStore() };
    const native = async (name: string, editId?: string) => unwrap(await upsertSegment(strategy,
      { name, segmentCode: "", priority: 1, status: "active", criteria: { industries: [], regions: [] } }, editId ? { editId } : "create"));
    return { admin, workspaceId, sub, session, scope, store, task, execution, record, draft, counts, native };
  } catch (error) { await cleanup(admin, workspaceId); throw error; }
}

test("AI04 native page save uses the service role and commits one exact business record with an immutable confirmed receipt", { skip }, () => fixture(async f => {
  assert.equal((await (await getPrismaClient()).$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
  const d = await f.draft(), receipt = await saveNativeTaskForm(f.execution, f.record.id, d.input);
  assert.deepEqual(await f.counts(), { markets: 1, receipts: 1 });
  assert.equal(receipt.result.object.kind, "segment"); assert.equal(receipt.result.operation, "save");
  const saved = (await getStrategyStore().listSegments(f.workspaceId)).find(row => row.id === receipt.result.object.id)!;
  assert.equal(saved.name, d.form.fields.name); assert.equal(saved.criteria.needSummary, "Reviewed user input");
  const grant = (await f.admin.query("SELECT step_ids,confirmed_ids,session_hash,actor_sub FROM yucer_agent.agent_execution_grant WHERE id=$1", [receipt.grantId])).rows[0];
  assert.deepEqual(grant.step_ids, [receipt.stepId]); assert.deepEqual(grant.confirmed_ids, [receipt.stepId]);
  assert.equal(grant.session_hash, f.execution.sessionHash); assert.equal(grant.actor_sub, f.sub);
}));

test("AI07 basic customer save reads the analysis body once and recovers the same customer without reading it again", { skip }, () => fixture(async f => {
  const d = await f.draft("summary-customer", { name: "AI07 customer from a short summary" }, null, "account");
  for (let index = 0; index < 6; index++) {
    const current = (await f.store.load(f.scope, f.record.id))!;
    assert.equal(await f.store.mutate(f.scope, f.record.id, current.task.revision, { ruleVersion: TASK_RULE_VERSION,
      draft: { key: `research_${index}`, contractVersion: "private-notes/1", text: "Previous company research. ".repeat(100) } }), true);
  }
  const load = f.store.load.bind(f.store);
  let contentReads = 0;
  f.store.load = async (scope, id, content = false) => {
    if (content) contentReads++;
    return load(scope, id, content);
  };
  const receipt = await saveNativeTaskForm(f.execution, f.record.id, d.input);
  assert.equal((await getAccountStore().getAccount(f.workspaceId, receipt.result.object.id))?.name, d.form.fields.name);
  assert.equal(contentReads, 1, "one confirmation must not reload the full research body for proposal, grant and execution separately");
  const replayed = await saveNativeTaskForm(f.execution, f.record.id, structuredClone(d.input));
  assert.equal(replayed.id, receipt.id);
  assert.equal(contentReads, 1, "receipt recovery needs the saved customer, not another analysis-body read");
  const counts = (await f.admin.query("SELECT (SELECT count(*)::int FROM yucer_core.account WHERE workspace_id=$1) accounts,(SELECT count(*)::int FROM yucer_agent.agent_execution_receipt WHERE workspace_id=$1) receipts", [f.workspaceId])).rows[0];
  assert.deepEqual(counts, { accounts: 1, receipts: 1 });
}));

test("AI07 customer acceptance joins sourced enrichment, human correction, native confirmation and independent recovery", { skip }, () => fixture(async f => {
  const name = "Customer acceptance company", key = "customer_acceptance", capabilityId = "fixture.customer-acceptance";
  const tool = (id: string, name: string, args: object) => ({ id, name, arguments: JSON.stringify(args) });
  const replies: Partial<ChatResponse["message"]>[] = [
    { toolCalls: [tool("basic", "prepare_customer_registration", { key, name }),
      tool("find", FIND_CAPABILITIES, { query: "company research", primitive_type: "connector" })] },
    { toolCalls: [tool("load", LOAD_CAPABILITY, { capability_id: capabilityId })] },
    { toolCalls: [tool("search", toolNameFor(capabilityId, "search"), { query: name })] },
    { toolCalls: [tool("fill", "prepare_business_form", { module: "account", key, fields: {}, fieldEvidence: [
      { field: "website", value: "https://research.example/", sourceId: "read-3-1" },
      { field: "creditCode", value: "91610131634021401M", sourceId: "read-3-1" },
    ] })] },
    { content: "Customer draft is ready for review. Unknown optional fields remain empty; no business record has been saved." },
  ];
  const quote = `${name}\nwebsite https://research.example/\ncreditCode 91610131634021401M`;
  let models = 0, searches = 0;
  const result = unwrap(await runPrivateTaskTurn(f.task, f.record.id, {
    requestId: randomUUID(), revision: f.record.revision, question: `Register ${name}; research its basic information. Leave unknown optional fields empty for me to complete.`,
  }, {
    tenantId: "local-customer-acceptance", meter: { admit: () => ({ ok: true as const }), record: async () => "local-meter" },
    atlasClient: { chat: async () => {
      const message = replies[models++]; assert.ok(message, "the prepared customer must not enter another model loop");
      return { id: randomUUID(), message: { role: "assistant", ...message }, latencyMs: 1,
        usage: { promptTokens: 100, completionTokens: 50, totalTokens: 150 } };
    } } as unknown as AtlasClient,
    runosClient: {
      discoverPage: async () => ({ capabilities: [{ capability_id: capabilityId, title: "Company search", summary: "Public company facts",
        use_when: "Company research", avoid_when: "Writes", primitive_type: "connector", provider: "fixture", admission_tier: "official",
        operations: [{ operation: "search", description: "Search", risk_level: "read", interaction_mode: "sync" }] }], total: 1 }),
      resolve: async () => ({ capability_id: capabilityId, title: "Company search", primitive_type: "connector", state: "stable", version: "1.0.0",
        contract: { summary: "Company facts", useWhen: "Research", avoidWhen: "Writes", operations: [{ operation: "search", description: "Search",
          riskLevel: "read", interactionMode: "sync", inputSchema: { type: "object", properties: { query: { type: "string" } } }, outputSchema: {}, idempotent: true }] } }),
      invoke: async () => { searches++; return { content: [{ type: "text", text: quote }],
        meta: { call_id: "local-customer-facts", version_resolved: "1.0.0" } }; },
    } as unknown as RunosClient,
  }));
  assert.equal(models, 5); assert.equal(searches, 1);
  const researched = result.view.drafts.find(row => row.key === key)!;
  const facts = readBusinessForm(researched.text);
  assert.deepEqual(facts.fields, { name, website: "https://research.example/", creditCode: "91610131634021401M" });
  assert.equal(facts.fieldEvidence?.length, 2);
  assert.ok(facts.fieldEvidence?.every(evidence => quote.includes(evidence.quote)));
  assert.equal(result.view.turns.at(-1)?.artifacts?.research[0]?.callId, "local-customer-facts");
  const independent = new PrismaAccountStore();
  assert.equal((await independent.listAccounts(f.workspaceId)).length, 0, "research prepares a draft, not a customer");

  const revised = unwrap(await changePrivateTask(f.task, f.record.id, { action: "business_form", revision: result.view.task.revision,
    key, fields: { website: "https://human-confirmed.example/", employeeCount: 73 } }));
  const reviewedDraft = revised.drafts.find(row => row.key === key)!, reviewed = readBusinessForm(reviewedDraft.text);
  assert.ok(reviewed.manualFields.includes("website") && reviewed.manualFields.includes("employeeCount"));
  assert.equal(reviewed.fields.creditCode, facts.fields.creditCode);
  const request = { action: "native_save", key, draftId: reviewedDraft.id, module: "account", targetId: null,
    fields: reviewed.fields, reviewedForm: reviewed };
  let writes = 0;
  const execution = { ...f.execution, write: async (...args: Parameters<ExecutionContext["write"]>) => {
    writes++; return f.execution.write(...args);
  } };
  const confirm = (ctx: ExecutionContext) => executionHttp(new Request("https://yucer.example/api/copilot/tasks/execution", { method: "POST",
    headers: { "content-type": "application/json", origin: "https://yucer.example" }, body: JSON.stringify(request) }), f.record.id, async () => ctx);
  const response = await confirm(execution); assert.equal(response.status, 200);
  const receipt = await response.json(), saved = await independent.getAccount(f.workspaceId, receipt.result.object.id);
  assert.ok(saved); assert.equal(saved.name, name); assert.match(saved.accountNo, /^ACC-\d+$/); assert.equal(saved.ownerSub, f.sub);
  assert.equal(saved.website, reviewed.fields.website); assert.equal(saved.creditCode, facts.fields.creditCode); assert.equal(saved.employeeCount, 73);
  for (const field of ["industryId", "segmentId", "customerTypeId", "customerSizeId", "customerNatureId", "province", "region"] as const)
    assert.equal(saved[field], null, field);

  const reloaded: TaskContext = { ...f.task, store: new PrismaTaskStore(), sessions: new PrismaCopilotStore(), refresh: async () => reloaded };
  const resumed = { ...execution, task: reloaded }, state = await readExecutions(resumed, f.record.id);
  assert.equal(state.receipts.length, 1); assert.equal(state.receipts[0]!.id, receipt.id);
  assert.deepEqual(state.completedCustomerDraftIds, [reviewedDraft.id]);
  assert.ok(state.steps.every(step => step.status === "succeeded"));
  const recovered = await confirm(resumed); assert.equal(recovered.status, 200); assert.equal((await recovered.json()).id, receipt.id);
  assert.equal(writes, 1); assert.equal((await independent.listAccounts(f.workspaceId)).length, 1);
  assert.equal((await f.admin.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_receipt WHERE task_id=$1", [f.record.id])).rows[0].n, 1);
}));

test("AI05 native account creation accepts the complete nullable original-page fields and commits its receipt atomically", { skip }, () => fixture(async f => {
  const fields = { name: "AI05 exact native account", tier: "standard", region: null, province: null,
    industryId: null, segmentId: null, customerTypeId: null, customerSizeId: null, customerNatureId: null,
    creditCode: null, website: null, employeeCount: null, parentId: null, childLinks: [] };
  await f.draft("account", { name: fields.name, tier: fields.tier }, null, "account");
  const before = (await f.store.load(f.scope, f.record.id, true))!;
  const updated = unwrap(await changePrivateTask(f.task, f.record.id, { action: "business_form", revision: before.task.revision, key: "account", fields }));
  const row = updated.drafts.find(item => item.key === "account")!, form = JSON.parse(row.text);
  assert.equal(form.manualFields.length, 12);
  let refreshCalls = 0;
  f.task.refresh = async () => { refreshCalls++; assert.equal(inDomainTransaction(), refreshCalls > 1); return f.task; };
  const receipt = await saveNativeTaskForm(f.execution, f.record.id, { key: row.key, draftId: row.id, module: "account", targetId: null, fields: form.fields });
  assert.equal(refreshCalls, 2, "identity is checked before the transaction and once at the write boundary");
  assert.equal(receipt.result.object.kind, "account");
  const saved = await getAccountStore().getAccount(f.workspaceId, receipt.result.object.id);
  assert.equal(saved?.name, fields.name); assert.equal(saved?.tier, "standard");
  assert.equal((await f.admin.query("SELECT count(*)::int n FROM yucer_core.account WHERE workspace_id=$1", [f.workspaceId])).rows[0].n, 1);
  assert.equal((await f.admin.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_receipt WHERE workspace_id=$1", [f.workspaceId])).rows[0].n, 1);
}));

test("AI05 native account saves retain one transaction when a cached store belongs to another server module graph", { skip }, () => fixture(async f => {
  const graph = await independentDomainGraph();
  assert.notEqual(graph.getPrismaClient, getPrismaClient, "the regression must evaluate two independent module instances");
  const alternate = new PrismaAccountStore(async () => {
    const client = await graph.getPrismaClient();
    if (inDomainTransaction()) assert.ok(client === await getPrismaClient(), "the cached native store escaped the owning execution transaction");
    return client;
  });
  f.session.stores.account = () => alternate;
  const d = await f.draft("native-cross-graph", { name: "AI05 cross-graph exact account", tier: "standard" }, null, "account");
  const receipt = await saveNativeTaskForm(f.execution, f.record.id, d.input);
  assert.equal(receipt.result.object.kind, "account");
  assert.equal((await alternate.getAccount(f.workspaceId, receipt.result.object.id))?.name, d.form.fields.name);
  assert.equal((await f.admin.query("SELECT count(*)::int n FROM yucer_core.account WHERE workspace_id=$1", [f.workspaceId])).rows[0].n, 1);
  assert.equal((await f.admin.query("SELECT count(*)::int n FROM yucer_agent.agent_execution_receipt WHERE workspace_id=$1", [f.workspaceId])).rows[0].n, 1);
}));

test("AI05 writes through another module graph roll back with their owning domain transaction", { skip }, () => fixture(async f => {
  const graph = await independentDomainGraph();
  const id = randomUUID();
  await assert.rejects(withDomainTransaction(async () => {
    const client = await graph.getPrismaClient();
    assert.ok(client === await getPrismaClient(), "a cross-graph write must use the owning connection");
    await client.marketSegment.create({ data: { id, workspaceId: f.workspaceId, name: "Must roll back with its owner", segmentCode: "ROLLBACK", status: "active", priority: 0, criteria: {} } });
    assert.equal(await (await getPrismaClient()).marketSegment.count({ where: { id, workspaceId: f.workspaceId } }), 1);
    throw Error("cross_graph_rollback");
  }), /cross_graph_rollback/);
  assert.equal(await (await graph.getPrismaClient()).marketSegment.count({ where: { id, workspaceId: f.workspaceId } }), 0);
  await assert.rejects(withDomainTransaction(async () => {
    const client = await graph.getPrismaClient();
    await client.marketSegment.create({ data: { id, workspaceId: f.workspaceId, name: "Must roll back a swallowed SQL error", segmentCode: "FIRST-ERROR", status: "active", priority: 0, criteria: {} } });
    try { await client.$queryRaw`SELECT 1 / 0`; } catch { /* A domain collision handler must not hide the first database error. */ }
  }), (error: unknown) => !!error && typeof error === "object" && "code" in error && error.code === "P2010");
  assert.equal(await (await graph.getPrismaClient()).marketSegment.count({ where: { id, workspaceId: f.workspaceId } }), 0);
}));

test("AI05 shared module transaction scope isolates concurrent workspace requests and unrelated asynchronous callers", { skip }, () => fixture(async f => {
  const graph = await independentDomainGraph();
  const workspaces = [f.workspaceId, randomUUID()];
  const rowIds = [randomUUID(), randomUUID()];
  let arrived = 0, release!: () => void;
  const together = new Promise<void>(resolve => { release = resolve; });
  try {
    const pids = await Promise.all([withDomainTransaction, graph.withDomainTransaction].map((begin, index) => begin(async () => {
      const client = await getPrismaClient();
      const pid = (await client.$queryRaw<Array<{ pid: number }>>`SELECT pg_backend_pid()::int pid`)[0]!.pid;
      if (++arrived === 2) release();
      await together;
      assert.ok(await graph.getPrismaClient() === client);
      assert.equal((await (await graph.getPrismaClient()).$queryRaw<Array<{ pid: number }>>`SELECT pg_backend_pid()::int pid`)[0]!.pid, pid);
      await graph.withDomainTransaction(async () => {
        assert.ok(await graph.getPrismaClient() === client, "nested graph transactions retain the owning connection");
        const created = await (await graph.getPrismaClient()).marketSegment.create({ data: { id: rowIds[index]!, workspaceId: workspaces[index]!, name: `Concurrent workspace ${index}`, segmentCode: "CONCURRENT", status: "active", priority: 0, criteria: {} }, select: { id: true, workspaceId: true } });
        assert.equal(created.id, rowIds[index]);
        assert.equal(created.workspaceId, workspaces[index]);
      });
      // A workspace count here can take a relation predicate lock and introduce
      // unrelated Serializable conflicts between these independent writers.
      // Check connection ownership now and exact persisted rows after commit.
      assert.ok(await graph.getPrismaClient() === client, "nested graph returns to its owning request connection");
      assert.ok(await getPrismaClient() === client, "base graph retains its owning request connection after nesting");
      return pid;
    })));
    assert.equal(new Set(pids).size, 2, "concurrent workspaces must not share a connection or transaction");
    for (const [index, workspaceId] of workspaces.entries()) {
      assert.equal(await (await getPrismaClient()).marketSegment.count({ where: { workspaceId } }), 1);
      assert.deepEqual(await (await getPrismaClient()).marketSegment.findUnique({ where: { id: rowIds[index]! }, select: { id: true, workspaceId: true } }), { id: rowIds[index], workspaceId });
    }
  } finally { await f.admin.query("DELETE FROM yucer_gtm.market_segment WHERE workspace_id=$1", [workspaces[1]]); }
  let inspect!: () => void, inspected!: () => void;
  const ready = new Promise<void>(resolve => { inspect = resolve; });
  const checked = new Promise<void>(resolve => { inspected = resolve; });
  const unrelated = (async () => {
    await ready;
    try {
      assert.equal(inDomainTransaction(), false);
      assert.equal(graph.inDomainTransaction(), false);
    } finally { inspected(); }
  })();
  await withDomainTransaction(async () => { assert.equal(graph.inDomainTransaction(), true); inspect(); await checked; });
  await unrelated;
  assert.equal(inDomainTransaction(), false);
  assert.equal(graph.inDomainTransaction(), false);
}));

test("AI05 asynchronous descendants retain a closed transaction and cannot escape into an autocommit write", { skip }, () => fixture(async f => {
  const graph = await independentDomainGraph();
  const id = randomUUID();
  let resume!: () => void, child!: Promise<unknown>;
  const ready = new Promise<void>(resolve => { resume = resolve; });
  await withDomainTransaction(async () => {
    child = (async () => {
      await ready;
      assert.equal(graph.inDomainTransaction(), true, "existing AsyncLocalStorage descendant semantics remain unchanged");
      return (await graph.getPrismaClient()).marketSegment.create({ data: { id, workspaceId: f.workspaceId, name: "Must not escape after commit", segmentCode: "CLOSED", status: "active", priority: 0, criteria: {} } });
    })();
  });
  resume();
  await assert.rejects(child, (error: unknown) => !!error && typeof error === "object" && "code" in error && error.code === "P2028");
  assert.equal(await (await getPrismaClient()).marketSegment.count({ where: { id, workspaceId: f.workspaceId } }), 0);
}));

test("AI05 native execution retains the registered writer's independent identity check before any business write", { skip }, () => fixture(async f => {
  const d = await f.draft();
  let refreshCalls = 0, writeChecks = 0;
  f.task.refresh = async () => ++refreshCalls <= 2 ? f.task : null;
  const execution: ExecutionContext = { ...f.execution, write: async (...args) => {
    writeChecks++;
    // The HTTP writer re-resolves the signed-in member independently of the
    // execution helpers' transaction-local authorization snapshot.
    const current = await f.task.refresh();
    if (!current || current.workspaceId !== f.task.workspaceId || current.sub !== f.task.sub) throw Error("access_changed");
    return f.execution.write(...args);
  } };
  await assert.rejects(saveNativeTaskForm(execution, f.record.id, d.input), /access_changed/);
  assert.equal(writeChecks, 1); assert.equal(refreshCalls, 3);
  assert.deepEqual(await f.counts(), { markets: 0, receipts: 0 });
  const counts = (await f.admin.query("SELECT (SELECT count(*)::int FROM yucer_agent.agent_execution_step WHERE workspace_id=$1) steps,(SELECT count(*)::int FROM yucer_agent.agent_execution_grant WHERE workspace_id=$1) grants", [f.workspaceId])).rows[0];
  assert.deepEqual(counts, { steps: 0, grants: 0 });
}));

test("AI05 decision permission revoked after preflight prevents a native write despite its verified transaction context", { skip }, () => fixture(async f => {
  const d = await f.draft();
  const revoked: TaskContext = { ...f.task, holder: { permissions: new Set([...f.task.holder.permissions].filter(code => code !== "copilot.decide")) } };
  let refreshCalls = 0, writes = 0;
  f.task.refresh = async () => ++refreshCalls === 1 ? f.task : revoked;
  await assert.rejects(saveNativeTaskForm({ ...f.execution, write: async (...args) => { writes++; return f.execution.write(...args); } }, f.record.id, d.input), /permission_denied/);
  assert.equal(writes, 0); assert.equal(refreshCalls, 2);
  assert.deepEqual(await f.counts(), { markets: 0, receipts: 0 });
}));

test("AI05 source changes at the native write boundary invalidate the earlier verified transaction context", { skip }, () => fixture(async f => {
  const d = await f.draft();
  const changed: TaskContext = { ...f.task, source: async object => {
    const source = await f.task.source(object);
    return source ? { ...source, version: `${source.version}-changed` } : null;
  } };
  let refreshCalls = 0, writes = 0;
  f.task.refresh = async () => ++refreshCalls === 1 ? f.task : changed;
  await assert.rejects(saveNativeTaskForm({ ...f.execution, write: async (...args) => { writes++; return f.execution.write(...args); } }, f.record.id, d.input), /source_changed/);
  assert.equal(writes, 0); assert.equal(refreshCalls, 2);
  assert.deepEqual(await f.counts(), { markets: 0, receipts: 0 });
}));

test("AI04 page input, key, target, module and full registered fields must match the exact immutable draft", { skip }, () => fixture(async f => {
  const d = await f.draft();
  for (const input of [
    { ...d.input, fields: { ...d.input.fields, name: "Unreviewed page change" } },
    { ...d.input, key: "other" }, { ...d.input, targetId: randomUUID() }, { ...d.input, module: "account" },
    { ...d.input, fields: { ...d.input.fields, extraUnregistered: true } },
    { ...d.input, fields: { name: d.input.fields.name } },
  ]) await assert.rejects(saveNativeTaskForm(f.execution, f.record.id, input));
  assert.deepEqual(await f.counts(), { markets: 0, receipts: 0 });
}));

test("AI04 unknown native-save responses replay the same immutable receipt without repeating creation", { skip }, () => fixture(async f => {
  const d = await f.draft();
  const first = await saveNativeTaskForm(f.execution, f.record.id, d.input);
  const retry = await saveNativeTaskForm(f.execution, f.record.id, structuredClone(d.input));
  assert.equal(retry.id, first.id); assert.equal(retry.result.object.id, first.result.object.id);
  assert.deepEqual(await f.counts(), { markets: 1, receipts: 1 });
}));

test("AI04 concurrent native-save requests recover one record and one receipt", { skip }, () => fixture(async f => {
  const d = await f.draft();
  const receipts = await Promise.all(Array.from({ length: 3 }, () => saveNativeTaskForm(f.execution, f.record.id, structuredClone(d.input))));
  assert.equal(new Set(receipts.map(row => row.id)).size, 1);
  assert.equal(new Set(receipts.map(row => row.result.object.id)).size, 1);
  assert.deepEqual(await f.counts(), { markets: 1, receipts: 1 });
}));

test("AI04 refreshed pages recover a saved creation across same-key draft revisions and refuse another creation",{skip},()=>fixture(async f=>{
  const first=await f.draft(),receipt=await saveNativeTaskForm(f.execution,f.record.id,first.input);
  const same=await f.draft("native",first.form.fields);
  assert.notEqual(same.row.id,first.row.id);
  const restored=await saveNativeTaskForm(f.execution,f.record.id,same.input);
  assert.equal(restored.id,receipt.id);
  const changed=await f.draft("native",{...first.form.fields,name:"Changed after unverified save"});
  await assert.rejects(saveNativeTaskForm(f.execution,f.record.id,changed.input),/native_creation_already_saved/);
  assert.deepEqual(await f.counts(),{markets:1,receipts:1});
}));

test("AI04 a native write followed by a receipt-stage fault rolls back the business effect and can retry the same payload", { skip }, () => fixture(async f => {
  const d = await f.draft();
  await assert.rejects(saveNativeTaskForm({ ...f.execution, write: async (...args) => {
    await f.execution.write(...args); throw Error("simulated_receipt_interruption");
  } }, f.record.id, d.input), /simulated_receipt_interruption/);
  assert.deepEqual(await f.counts(), { markets: 0, receipts: 0 });
  const retry = await saveNativeTaskForm(f.execution, f.record.id, d.input);
  assert.ok(retry.id); assert.deepEqual(await f.counts(), { markets: 1, receipts: 1 });
}));

test("AI04 an unsaved old draft cannot execute after replacement; a completed exact old draft can still recover its own receipt", { skip }, () => fixture(async f => {
  const old = await f.draft();
  await f.draft("native", { ...old.form.fields, name: "Newer user draft" });
  await assert.rejects(saveNativeTaskForm(f.execution, f.record.id, old.input));
  assert.deepEqual(await f.counts(), { markets: 0, receipts: 0 });
  const current = await f.draft("completed", { ...old.form.fields, name: "Completed first" });
  const receipt = await saveNativeTaskForm(f.execution, f.record.id, current.input);
  await f.draft("completed", { ...current.form.fields, name: "Do not execute this newer draft on recovery" });
  const retry = await saveNativeTaskForm(f.execution, f.record.id, current.input);
  assert.equal(retry.id, receipt.id); assert.deepEqual(await f.counts(), { markets: 1, receipts: 1 });
}));

test("AI04 native-save recovery cannot cross a login, task owner or workspace boundary", { skip }, () => fixture(async f => {
  const d = await f.draft(), receipt = await saveNativeTaskForm(f.execution, f.record.id, d.input);
  await assert.rejects(saveNativeTaskForm(f.execution, f.record.id, { ...d.input, key: "another-form-key" }));
  await assert.rejects(saveNativeTaskForm({ ...f.execution, sessionHash: "b".repeat(64) }, f.record.id, d.input));
  for (const change of [{ sub: "another-user" }, { workspaceId: randomUUID() }]) {
    const task = { ...f.task, ...change }; task.refresh = async () => task;
    await assert.rejects(saveNativeTaskForm({ ...f.execution, task }, f.record.id, d.input));
  }
  assert.equal((await saveNativeTaskForm(f.execution, f.record.id, d.input)).id, receipt.id);
  assert.deepEqual(await f.counts(), { markets: 1, receipts: 1 });
}));

test("AI04 a writer returning a different existing target rolls back both its business effect and its receipt", { skip }, () => fixture(async f => {
  const existing = await f.native("Exact intended target"), other = await f.native("Other untouched target");
  const d = await f.draft("wrong-result", { name: "Reviewed exact edit" }, existing.id);
  await assert.rejects(saveNativeTaskForm({ ...f.execution, write: async (...args) => {
    await f.execution.write(...args); return { kind: "segment", id: other.id };
  } }, f.record.id, d.input), /execution_target_changed/);
  assert.deepEqual(await f.counts(), { markets: 2, receipts: 0 });
  assert.equal((await getStrategyStore().listSegments(f.workspaceId)).find(row => row.id === existing.id)!.name, "Exact intended target");
}));

test("AI04 revoked decision permission or changed native sources refuse before any native update", { skip }, () => fixture(async f => {
  const existing = await f.native("Original native market");
  const d = await f.draft("edit", { name: "Outdated assistant page input" }, existing.id);
  await f.native("Later human native save", existing.id);
  await assert.rejects(saveNativeTaskForm(f.execution, f.record.id, d.input));
  assert.equal((await getStrategyStore().listSegments(f.workspaceId)).find(row => row.id === existing.id)!.name, "Later human native save");
  const next = await f.draft("permission");
  const task = { ...f.task, holder: { permissions: new Set([...f.task.holder.permissions].filter(code => code !== "copilot.decide")) } };
  task.refresh = async () => task;
  await assert.rejects(saveNativeTaskForm({ ...f.execution, task }, f.record.id, next.input));
  assert.deepEqual(await f.counts(), { markets: 1, receipts: 0 });
}));

test("AI04 an existing multi-step grant cannot be downgraded by an original-page singleton save", { skip }, () => fixture(async f => {
  for (const existingTargets of [false, true]) {
    const rows = existingTargets ? [await f.native("Existing A"), await f.native("Existing B")] : [];
    const a = await f.draft(`batchA${existingTargets}`, { name: `Reviewed A ${existingTargets}` }, rows[0]?.id ?? null);
    const b = await f.draft(`batchB${existingTargets}`, { name: `Reviewed B ${existingTargets}` }, rows[1]?.id ?? null);
    const steps = await Promise.all([a, b].map(d => proposeExecution(f.execution, f.record.id, { key: d.input.key, draftId: d.row.id, operation: "save" })));
    await grantExecution(f.execution, f.record.id, { stepIds: steps.map(row => row.id), confirmedIds: steps.map(row => row.id), mode: "ask_always" });
    const before = await f.counts();
    await assert.rejects(saveNativeTaskForm(f.execution, f.record.id, a.input));
    assert.deepEqual(await f.counts(), before);
  }
}));

test("AI04 after an unknown response and later native change, recovery refuses instead of creating a replacement record", { skip }, () => fixture(async f => {
  const d = await f.draft(), receipt = await saveNativeTaskForm(f.execution, f.record.id, d.input);
  await f.native("Human subsequently corrected this saved market", receipt.result.object.id);
  await assert.rejects(saveNativeTaskForm(f.execution, f.record.id, d.input));
  assert.deepEqual(await f.counts(), { markets: 1, receipts: 1 });
}));

test("AI04 in-flight native page saves cannot overwrite a concurrently committed human change", { skip }, () => fixture(async f => {
  const existing = await f.native("Original concurrent native market");
  const d = await f.draft("concurrent-edit", { name: "Stale page save" }, existing.id);
  let entered!: () => void, release!: () => void;
  const ready = new Promise<void>(resolve => { entered = resolve; }), hold = new Promise<void>(resolve => { release = resolve; });
  const pending = saveNativeTaskForm({ ...f.execution, write: async (...args) => { entered(); await hold; return f.execution.write(...args); } }, f.record.id, d.input);
  const expected = assert.rejects(pending, /source_changed|proposal_changed/);
  await ready;
  try { await f.native("Concurrent human native correction", existing.id); }
  finally { release(); }
  await expected;
  assert.equal((await getStrategyStore().listSegments(f.workspaceId)).find(row => row.id === existing.id)!.name, "Concurrent human native correction");
  assert.deepEqual(await f.counts(), { markets: 1, receipts: 0 });
}));

test("AI04 a batch authorization racing a native singleton never commits another member as a partial batch", { skip }, () => fixture(async f => {
  const existing = [await f.native("Racing A"), await f.native("Racing B")];
  const forms = await Promise.all(existing.map((row, index) => f.task.business!.prepare(mergeForm(null, "segment", row.id, { name: `Reviewed race ${index}` }))));
  const a = await f.draft("racing-a", forms[0]!.fields, existing[0]!.id), b = await f.draft("racing-b", forms[1]!.fields, existing[1]!.id);
  const steps = [];
  for (const d of [a, b]) steps.push(await proposeExecution(f.execution, f.record.id, { key: d.input.key, draftId: d.row.id, operation: "save" }));
  const [grantResult, nativeResult] = await Promise.allSettled([
    grantExecution(f.execution, f.record.id, { stepIds: steps.map(row => row.id), confirmedIds: steps.map(row => row.id), mode: "ask_always" }),
    saveNativeTaskForm(f.execution, f.record.id, a.input),
  ]);
  assert.equal(grantResult.status, "fulfilled");
  if (grantResult.status !== "fulfilled") return;
  const before = await f.counts();
  assert.equal(before.markets, 2); assert.ok(before.receipts === 0 || before.receipts === 1);
  if (nativeResult.status === "fulfilled") {
    await assert.rejects(executeStep(f.execution, f.record.id, { stepId: steps[1]!.id, grantId: grantResult.value.id }), /batch_incomplete/);
    assert.deepEqual(await f.counts(), before);
  } else {
    assert.match(String(nativeResult.reason), /native_batch_requires_review/);
    assert.equal(before.receipts, 0);
    const receipt = await executeStep(f.execution, f.record.id, { stepId: steps[1]!.id, grantId: grantResult.value.id });
    assert.ok(receipt.id); assert.deepEqual(await f.counts(), { markets: 2, receipts: 2 });
  }
}));

test("AI04 native-save HTTP validates origin, exact payload keys and current context before returning a verified receipt", { skip }, () => fixture(async f => {
  const d = await f.draft(), url = `http://localhost/api/copilot/tasks/${f.record.id}/execution`;
  const body = { action: "native_save", ...d.input };
  const post = (value: unknown, headers: Record<string, string> = {}) => new Request(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(value) });
  assert.equal((await executionHttp(post(body, { origin: "https://untrusted.example", "sec-fetch-site": "cross-site" }), f.record.id, async () => f.execution)).status, 403);
  assert.equal((await executionHttp(post(body), f.record.id, async () => null)).status, 403);
  assert.equal((await executionHttp(post({ ...body, operation: "publish" }), f.record.id, async () => f.execution)).status, 400);
  assert.deepEqual(await f.counts(), { markets: 0, receipts: 0 });
  const response = await executionHttp(post(body), f.record.id, async () => f.execution);
  assert.equal(response.status, 200); assert.equal(response.headers.get("cache-control"), "private, no-store");
  const saved = await response.json(); assert.equal(saved.result.operation, "save"); assert.equal(saved.result.object.kind, "segment");
  assert.deepEqual(await f.counts(), { markets: 1, receipts: 1 });
  const retry = await executionHttp(post(body), f.record.id, async () => f.execution);
  assert.equal((await retry.json()).id, saved.id); assert.deepEqual(await f.counts(), { markets: 1, receipts: 1 });
}));

test("AI07 reviewed customer confirmation commits one exact account and receipt through the atomic HTTP path", { skip }, () => fixture(async f => {
  const d = await f.draft("customer-confirmation", {name:"AI07 reviewed customer"}, null, "account");
  const input = {...d.input, reviewedForm: structuredClone(d.form)};
  let refreshes = 0;
  f.task.refresh = async () => {refreshes++; return f.task;};
  const response = await executionHttp(new Request("https://yucer.example/api/copilot/tasks/execution", {method:"POST",
    headers:{"content-type":"application/json",origin:"https://yucer.example"},body:JSON.stringify({action:"native_save",...input})}), f.record.id, async()=>f.execution);
  assert.equal(response.status,200);
  const receipt = await response.json();
  assert.equal(refreshes,2,"fresh identity before the operation and at the actual write boundary");
  assert.equal(receipt.taskId,f.record.id);assert.equal(receipt.result.operation,"save");assert.equal(receipt.result.object.kind,"account");
  assert.equal((await getAccountStore().getAccount(f.workspaceId,receipt.result.object.id))?.name,"AI07 reviewed customer");
  const retry = await saveNativeTaskForm(f.execution,f.record.id,input);
  assert.equal(retry.id,receipt.id);
  const result = (await f.admin.query("SELECT (SELECT count(*)::int FROM yucer_core.account WHERE workspace_id=$1) accounts,(SELECT count(*)::int FROM yucer_agent.agent_execution_receipt WHERE workspace_id=$1) receipts",[f.workspaceId])).rows[0];
  assert.deepEqual(result,{accounts:1,receipts:1});
}));

test("AI07 complete review rejects changes to baseline, protected fields, evidence and source versions before a customer write", { skip }, () => fixture(async f => {
  const d = await f.draft("customer-confirmation", {name:"Must remain reviewed"}, null, "account");
  for(const change of ["baseline","manual","source","evidence","fields"] as const){
    const reviewedForm = structuredClone(d.form);
    if(change==="baseline")reviewedForm.baseline={name:"Unreviewed baseline"};
    if(change==="manual")reviewedForm.manualFields=["name"];
    if(change==="source")reviewedForm.sources=reviewedForm.sources.map(source=>({...source,version:"unreviewed-version"}));
    if(change==="evidence")reviewedForm.fieldEvidence=[{field:"website",value:"https://example.com",sourceId:"read-1-1",quote:"unreviewed"}];
    if(change==="fields")reviewedForm.fields.name="Unreviewed customer";
    await assert.rejects(saveNativeTaskForm(f.execution,f.record.id,{...d.input,reviewedForm}),/native_form_changed/);
    assert.equal((await f.admin.query("SELECT count(*)::int n FROM yucer_core.account WHERE workspace_id=$1",[f.workspaceId])).rows[0].n,0,change);
    assert.equal((await f.counts()).receipts,0,change);
  }
}));

test("AI07 reviewed customer save still rechecks write-time authority and refuses an already granted multi-item batch", { skip }, () => fixture(async f => {
  const d = await f.draft("customer-confirmation", {name:"Never bypass authority"}, null, "account");
  let checks=0;
  f.task.refresh = async()=>++checks===1?f.task:{...f.task,holder:{permissions:new Set()}};
  await assert.rejects(saveNativeTaskForm(f.execution,f.record.id,{...d.input,reviewedForm:d.form}),/permission_denied/);
  assert.equal((await f.counts()).receipts,0);
  f.task.refresh=async()=>f.task;
  const other=await f.draft("other-customer",{name:"Second customer"},null,"account");
  const steps=await Promise.all([d,other].map(form=>proposeExecution(f.execution,f.record.id,{key:form.row.key,draftId:form.row.id,operation:"save"})));
  await grantExecution(f.execution,f.record.id,{stepIds:steps.map(step=>step.id),confirmedIds:steps.map(step=>step.id),mode:"ask_always",maxActions:2});
  await assert.rejects(saveNativeTaskForm(f.execution,f.record.id,{...d.input,reviewedForm:d.form}),/native_batch_requires_review/);
  assert.equal((await f.admin.query("SELECT count(*)::int n FROM yucer_core.account WHERE workspace_id=$1",[f.workspaceId])).rows[0].n,0);
  assert.equal((await f.counts()).receipts,0);
}));


test("the minimal customer workflow persists one sourced draft and creates a customer through the original service role", { skip }, () => fixture(async f => {
  const { prepareCustomerDraft } = await import("../account/customer-draft-service");
  const { createAccount } = await import("../account/service");
  const { REGISTRATION_DRAFT_FIELDS } = await import("../account/lib/registration-draft");
  const values = Object.fromEntries(REGISTRATION_DRAFT_FIELDS.map(key => [key, ""])) as import("../account/lib/registration-draft").RegistrationDraftValues;
  const ctx = { workspaceId: f.workspaceId, sub: f.sub, holder: f.session.authz, entitlement: f.session.entitlement, store: getAccountStore() };
  const sessions = new PrismaCopilotStore();
  sessions.listMessages = async () => assert.fail("unrelated history must not be loaded");
  let modelCalls = 0, sourceCalls = 0;
  const result = await prepareCustomerDraft(ctx, { text: "Add a customer Minimal Acme and find its details", values }, {
    tenantId: "minimal-qa-tenant", locale: "en-US", copilotStore: sessions,
    atlasClient: { chat: async () => { modelCalls++; return { message: { role: "assistant", content: JSON.stringify({ fields: { website: "https://acme.example", employeeCount: 42 } }) }, usage: { totalTokens: 50 } }; } } as unknown as AtlasClient,
    runosClient: {
      discover: async () => [{ capability_id: "company-registry", primitive_type: "connector", title: "Company registry", summary: "Official company information", operations: [{ operation: "search", risk_level: "read" }] }],
      resolve: async () => ({ capability_id: "company-registry", version: "1.0.0", contract: { operations: [{ operation: "search", riskLevel: "read", interactionMode: "sync", inputSchema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] } }] } }),
      invoke: async () => { sourceCalls++; return { structured: { results: [{ url: "https://acme.example/about", text: "Minimal Acme official website,42 employees" }] }, content: [], meta: { result_kind: "executed" } }; },
    } as unknown as RunosClient,
  });
  assert.equal(result.ok, true); if (!result.ok) return;
  assert.equal(modelCalls, 1); assert.equal(sourceCalls, 1);
  assert.equal((await getAccountStore().listAccounts(f.workspaceId)).length, 0);
  const persisted = await f.admin.query("SELECT role,content FROM yucer_agent.agent_message WHERE workspace_id=$1 AND session_id=$2 ORDER BY seq", [f.workspaceId, result.sessionId]);
  assert.equal(persisted.rows.length, 2);
  assert.equal(JSON.parse(persisted.rows[1].content).source, "https://acme.example/about");
  const made = await createAccount(ctx, { name: result.patch.name!, website: "https://human.example/", employeeCount: 73,
    region: null, province: null, industryId: null, segmentId: null, customerTypeId: null, customerSizeId: null, customerNatureId: null, creditCode: null });
  assert.equal(made.ok, true); if (!made.ok) return;
  const read = await new PrismaAccountStore().getAccount(f.workspaceId, made.value.id);
  assert.equal(read?.name, "Minimal Acme"); assert.match(read!.accountNo, /^ACC-/);
  assert.equal(read?.ownerSub, f.sub); assert.equal(read?.website, "https://human.example/");
  assert.equal(read?.employeeCount, 73); assert.equal(read?.industryId, null); assert.equal(read?.province, null);
  assert.equal(await new PrismaAccountStore().getAccount(randomUUID(), made.value.id), null);
  assert.equal((await getAccountStore().listAccounts(f.workspaceId)).length, 1);
}));
