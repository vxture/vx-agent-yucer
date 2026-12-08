import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { afterEach, test } from "node:test";
import type { AppSession } from "../../(app)/lib/session";
import type { AtlasClient } from "../../agent/atlas/client";
import type { RunosClient } from "../../agent/runos/client";
import { permissionsForRoles } from "../../authz/catalog";
import type { DataScope } from "../../authz/scope";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { InMemoryAccountStore } from "../../domains/account/store";
import { InMemoryFieldStore } from "../../domains/account/field-store";
import { InMemoryVisitStore } from "../../domains/account/visit-store";
import { createVisit, readVisit } from "../../domains/account/visit-service";
import { InMemoryPipelineStore } from "../../domains/pipeline/store";
import { InMemoryCopilotStore } from "../../domains/copilot/store";
import { InMemoryVisitAdviceReportStore, type VisitAdviceReport } from "../../domains/copilot/visit-advice-store";
import { loadVisitAdviceSnapshot } from "../../domains/copilot/visit-advice-source";
import { listVisitAdviceReports, runVisitAdvice } from "../../domains/copilot/visit-advice-service";
import { setFieldStore, setVisitStore } from "../../domains/shared/registry";
import { unwrap } from "../../domains/shared/result";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { visitAdviceContext, type VisitAdviceContextDependencies } from "./advice-context";
import { createVisitAdviceHandlers } from "./advice-handler";
import type { VisitAdviceDiagnostic } from "./advice-diagnostics";
import { visitContext } from "./context";

afterEach(() => { setVisitStore(null); setFieldStore(null); });

async function fixture() {
  const workspaceId = randomUUID(), accountStore = new InMemoryAccountStore();
  const pipelineStore = new InMemoryPipelineStore();
  const account = await accountStore.createAccount(workspaceId, {
    name: "Private customer", region: null, province: null, industryId: null,
    segmentId: null, customerTypeId: null, customerSizeId: null, customerNatureId: null,
    creditCode: null, website: null, employeeCount: null, ownerSub: "alice",
  });
  setVisitStore(new InMemoryVisitStore()); setFieldStore(new InMemoryFieldStore());
  let tokenCalls = 0, contextCalls = 0;
  let token: () => Promise<string | null> = async () => { throw Error("ticket-refresh-unavailable"); };
  const makeSession = (scope: DataScope = { kind: "workspace" }): AppSession => ({
    workspaceId, user: { sub: "alice", activeOrg: "tenant" }, scope,
    authz: { permissions: new Set(permissionsForRoles(["sales_leader"])) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "enterprise" },
    accessToken: async () => { tokenCalls++; return token(); },
    stores: {
      account: () => scopeAccountStore(accountStore, scope),
      pipeline: () => scopePipelineStore(pipelineStore, scope),
    },
  } as unknown as AppSession);
  let current: AppSession | null = makeSession();
  const visit = unwrap(await createVisit(visitContext(current), {
    requestId: randomUUID(), accountId: account.id, subject: "Visit",
    plan: { schemaVersion: 1, opportunityIds: [],
      goals: [{ id: randomUUID(), text: "Clarify the need", opportunityId: null,
        expectation: "mostly", expectedResult: "Understand unresolved questions" }],
      attendees: [{ contactId: null, externalName: "Customer participant", roleAtTime: "To verify" }],
      plannedAt: null, timeZone: "Asia/Shanghai", durationMinutes: 60, mode: "solo", partners: [], location: null },
  }));
  const copilotStore = new InMemoryCopilotStore(), reportStore = new InMemoryVisitAdviceReportStore();
  const dependencies: VisitAdviceContextDependencies = {
    requestContext: async () => { contextCalls++; return current ? { session: current, context: visitContext(current) } : null; },
    copilotStore: () => copilotStore, reportStore: () => reportStore,
  };
  return { dependencies, visit, makeSession, reportStore,
    setSession: (session: AppSession | null) => { current = session; },
    setToken: (next: () => Promise<string | null>) => { token = next; },
    tokenCalls: () => tokenCalls, contextCalls: () => contextCalls,
  };
}

test("read and its refresh use fresh scoped visit contexts without invoking the throwing token provider", async () => {
  const f = await fixture(), context = await visitAdviceContext("read", f.dependencies);
  assert.ok(context); assert.equal(context.subjectToken, undefined);
  assert.equal(unwrap(await readVisit(context, f.visit.visit.id)).visit.id, f.visit.visit.id);
  const nextScope: DataScope = { kind: "own", sub: "alice", accountIds: [] };
  f.setSession(f.makeSession(nextScope));
  const refreshed = await context.refresh!();
  assert.ok(refreshed); assert.equal(refreshed.scope, nextScope);
  assert.deepEqual(unwrap(await listVisitAdviceReports(context, f.visit.visit.id)), []);
  assert.equal(f.tokenCalls(), 0); assert.equal(f.contextCalls(), 3);
});

test("default access mode keeps export and publications reads independent of inference tickets", async () => {
  const f = await fixture(), context = await visitAdviceContext(undefined, f.dependencies);
  assert.ok(context); assert.equal(context.subjectToken, undefined);
  assert.ok(await context.refresh!()); assert.equal(f.tokenCalls(), 0);
});

test("generation obtains a new member ticket on every refresh", async () => {
  const f = await fixture(); let sequence = 0;
  f.setToken(async () => `member-ticket-${++sequence}`);
  const context = await visitAdviceContext("generate", f.dependencies);
  assert.ok(context); assert.equal(context.subjectToken, "member-ticket-1");
  const refreshed = await context.refresh!();
  assert.ok(refreshed); assert.equal(refreshed.subjectToken, "member-ticket-2");
  assert.equal(f.tokenCalls(), 2); assert.equal(f.contextCalls(), 2);
});

test("generation token failure is closed and its refresh cannot downgrade into read mode", async () => {
  const f = await fixture();
  await assert.rejects(visitAdviceContext("generate", f.dependencies), /ticket-refresh-unavailable/);
  f.setToken(async () => "initial-member-ticket");
  const context = await visitAdviceContext("generate", f.dependencies); assert.ok(context);
  f.setToken(async () => { throw Error("fresh-ticket-unavailable"); });
  let modelCalls = 0;
  await assert.rejects(runVisitAdvice(context, { visitId: f.visit.visit.id, capability: "account.visit.prepare" }, {
    atlasClient: { chat: async () => { modelCalls++; throw Error("unexpected-model-call"); } } as unknown as AtlasClient,
    runosClient: {} as RunosClient,
  }), /fresh-ticket-unavailable/);
  assert.equal(modelCalls, 0); assert.equal(f.tokenCalls(), 3);
});

test("missing generation tickets reach the existing member guard without selecting service identity", async () => {
  for (const ticket of [null, "", " \t"]) {
    const f = await fixture(); f.setToken(async () => ticket);
    const context = await visitAdviceContext("generate", f.dependencies); assert.ok(context);
    const result = await runVisitAdvice(context, { visitId: f.visit.visit.id, capability: "account.visit.prepare" });
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.violations[0]!.code, "member_token_required");
    assert.equal(f.tokenCalls(), 2);
  }
});

test("read refresh does not reuse an old broader data scope", async () => {
  const f = await fixture(), context = await visitAdviceContext("read", f.dependencies); assert.ok(context);
  f.setSession(f.makeSession({ kind: "own", sub: "other-owner", accountIds: [] }));
  const result = await listVisitAdviceReports(context, f.visit.visit.id);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.violations[0]!.code, "not_found");
  assert.equal(f.tokenCalls(), 0);
});

test("the existing fresh identity and authorization gates still reject changed users, tenants, workspaces and permissions", async () => {
  for (const change of ["user", "tenant", "workspace", "permissions", "signed-out"] as const) {
    const f = await fixture(), context = await visitAdviceContext("read", f.dependencies); assert.ok(context);
    const session = f.makeSession();
    if (change === "user") session.user = { ...session.user, sub: "another-user" };
    if (change === "tenant") session.user = { ...session.user, activeOrg: "another-tenant" };
    if (change === "workspace") session.workspaceId = randomUUID();
    if (change === "permissions") session.authz = { ...session.authz, permissions: new Set() };
    f.setSession(change === "signed-out" ? null : session);
    const result = await listVisitAdviceReports(context, f.visit.visit.id);
    assert.equal(result.ok, false);
    if (!result.ok) assert.equal(result.violations[0]!.code, change === "permissions" ? "permission_denied" : "visit_advice_session_changed");
    assert.equal(f.tokenCalls(), 0);
  }
});

test("a refused request context never acquires stores or an inference ticket", async () => {
  let storeCalls = 0;
  for (const mode of ["read", "generate"] as const) assert.equal(await visitAdviceContext(mode, {
    requestContext: async () => null,
    copilotStore: () => { storeCalls++; throw Error("unexpected-store"); },
    reportStore: () => { storeCalls++; throw Error("unexpected-store"); },
  }), null);
  assert.equal(storeCalls, 0);
});

function request(body: unknown) {
  return new Request("https://yucer.example/api/visits/visit/advice", {
    method: "POST", headers: { "Content-Type": "application/json", Origin: "https://yucer.example" }, body: JSON.stringify(body),
  });
}

test("HTTP history and actual publication use read mode throughout without a model ticket", async () => {
  const f = await fixture(), modes: string[] = [], diagnostics: VisitAdviceDiagnostic[] = [];
  const context = await visitAdviceContext("read", f.dependencies); assert.ok(context);
  const source = unwrap(await loadVisitAdviceSnapshot(context, f.visit.visit.id, "account.visit.prepare"));
  const report: VisitAdviceReport = {
    id: randomUUID(), workspaceId: context.workspaceId, visitId: f.visit.visit.id,
    accountId: source.input.account.id, capability: "account.visit.prepare", runId: randomUUID(),
    visitRevision: source.visitRevision, planRevisionId: source.planRevisionId, feedbackRevisionId: source.feedbackRevisionId,
    sourceFingerprint: source.sourceFingerprint, opportunityIds: source.opportunityIds, input: source.input,
    content: {
      schemaVersion: 1, visitId: source.input.visitId, accountId: source.input.account.id,
      planRevision: source.input.planRevision, feedbackRevision: source.input.feedbackRevision, capability: "account.visit.prepare",
      blocks: source.input.goals.map(goal => ({
        id: `goal-preparation:${goal.id}`, type: "goal-preparation", schemaVersion: 1, goalId: goal.id,
        opportunityId: goal.opportunityId, attendeeIds: [], focus: ["Clarify the need"], opening: "Please explain the need.",
        questions: ["Which questions remain unresolved?"], prepare: [], fallback: "Record unresolved questions.", sources: [],
      })),
    }, modelCodes: ["fixture-model"], createdBySub: context.sub, createdAt: new Date(),
  };
  await f.reportStore.saveReport(report);
  const handlers = createVisitAdviceHandlers({
    context: mode => { modes.push(mode); return visitAdviceContext(mode, f.dependencies); },
    diagnosticSink: (_label, row) => diagnostics.push(row),
  });
  const params = { params: Promise.resolve({ visitId: f.visit.visit.id }) };
  const published = await handlers.POST(request({ command: "publish", input: {
    reportId: report.id, requestId: randomUUID(), targetOpportunityId: null, blockIds: report.content.blocks.map(block => block.id),
  } }), params);
  assert.equal(published.status, 200, await published.clone().text());
  const history = await handlers.GET(new Request("https://yucer.example/api/visits/visit/advice"), params);
  assert.equal(history.status, 200); assert.equal(history.headers.get("Cache-Control"), "private, no-store");
  const value = await history.json(); assert.equal(value.reports[0].id, report.id); assert.equal(value.publications.length, 1);
  assert.deepEqual(modes, ["read", "read"]); assert.equal(f.tokenCalls(), 0); assert.deepEqual(diagnostics, []);
});

test("HTTP generation selects fresh tickets and returns a safe exception diagnostic when acquisition throws", async () => {
  const f = await fixture(), modes: string[] = [], diagnostics: VisitAdviceDiagnostic[] = [];
  const handlers = createVisitAdviceHandlers({
    context: mode => { modes.push(mode); return visitAdviceContext(mode, f.dependencies); },
    diagnosticSink: (_label, row) => diagnostics.push(row),
  });
  const response = await handlers.POST(request({ command: "generate", capability: "account.visit.prepare" }), { params: Promise.resolve({ visitId: f.visit.visit.id }) });
  assert.equal(response.status, 503); assert.equal((await response.json()).code, "VISIT_ADVICE_UNAVAILABLE");
  assert.deepEqual(modes, ["generate"]); assert.equal(f.tokenCalls(), 1);
  assert.equal(diagnostics.length, 1); assert.equal(diagnostics[0]!.stage, "context");
  assert.equal(diagnostics[0]!.errorKind, "unexpected");
  assert.doesNotMatch(JSON.stringify(diagnostics), /ticket-refresh-unavailable|Private customer|https:|member-ticket/);
});

test("HTTP domain refusals log only a known code and invalid commands never request model tickets", async () => {
  const f = await fixture(), diagnostics: VisitAdviceDiagnostic[] = [];
  const handlers = createVisitAdviceHandlers({
    context: mode => visitAdviceContext(mode, f.dependencies), diagnosticSink: (_label, row) => diagnostics.push(row),
  });
  const missing = await handlers.GET(new Request("https://yucer.example/api/visits/missing/advice"), { params: Promise.resolve({ visitId: randomUUID() }) });
  assert.equal(missing.status, 404); assert.equal((await missing.json()).code, "VISIT_NOT_FOUND");
  assert.equal(diagnostics[0]!.refusalCode, "not_found"); assert.equal(diagnostics[0]!.stage, "visit");
  for (const body of [{ command: "unknown" }, { command: "generate", capability: "account.visit.prepare", extra: true }]) {
    const response = await handlers.POST(request(body), { params: Promise.resolve({ visitId: f.visit.visit.id }) });
    assert.equal(response.status, 400); assert.equal((await response.json()).code, "VISIT_INVALID_COMMAND");
  }
  assert.equal(f.tokenCalls(), 0); assert.equal(diagnostics.length, 1);
});
