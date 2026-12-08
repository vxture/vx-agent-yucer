import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import type { AtlasClient } from "../../agent/atlas/client";
import type { ChatRequest } from "../../agent/atlas/types";
import type { RunosClient } from "../../agent/runos/client";
import { permissionsForRoles } from "../../authz/catalog";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { InMemoryAuditStore, setAuditStore } from "../../audit/lib/store";
import { InMemoryAccountStore } from "../account/store";
import { InMemoryFieldStore } from "../account/field-store";
import { InMemoryVisitStore } from "../account/visit-store";
import { createVisit, confirmVisitPlan, recordVisitFeedback } from "../account/visit-service";
import type { VisitPlanContent } from "../account/lib/visit";
import { InMemoryPipelineStore, type OpportunityRecord } from "../pipeline/store";
import { unwrap } from "../shared/result";
import { InMemoryCopilotStore } from "./store";
import { InMemoryVisitAdviceReportStore } from "./visit-advice-store";
import { loadVisitAdviceSnapshot } from "./visit-advice-source";
import { listVisitAdvicePublications, listVisitAdviceReports, publishVisitAdvice, readVisitAdviceReport, runVisitAdvice, type VisitAdviceContext } from "./visit-advice-service";
import { admitVisitAdvice, type VisitAdvice, type VisitAdviceInput } from "./lib/visit-advice";

const RAW = "Buyer supplied the named sample owner and confirmed the pilot scope. Budget remains unapproved.";
function output(input: VisitAdviceInput, review: boolean): VisitAdvice {
  const envelope = { schemaVersion: 1 as const, visitId: input.visitId, accountId: input.account.id, planRevision: input.planRevision, feedbackRevision: input.feedbackRevision };
  if (!review) return { ...envelope, capability: "account.visit.prepare", blocks: input.goals.map(goal => ({ id: `goal-preparation:${goal.id}`, type: "goal-preparation", schemaVersion: 1, goalId: goal.id, opportunityId: goal.opportunityId, attendeeIds: input.attendees.map(row => row.id), focus: ["Clarify sample ownership"], opening: "Please explain the sample handoff.", questions: ["Who will provide the sample?"], prepare: ["Bring the handoff checklist."], fallback: "Record unresolved items for follow-up.", sources: [] })) };
  return { ...envelope, capability: "account.visit.review", blocks: input.goals.map(goal => ({ id: `goal-comparison:${goal.id}`, type: "goal-comparison", schemaVersion: 1, goalId: goal.id, opportunityId: goal.opportunityId, actual: goal.expectation === "explore" ? "explored" : "mostly", summary: "The scope and sample owner were clarified; budget remains unapproved.", evidence: [{ sourceId: input.feedback[0]!.id, sourceRevision: input.feedback[0]!.revision, quote: input.feedback[0]!.text }] })), positive: [], gaps: [], mistakes: [], uncertain: [], actions: [] };
}
async function fixture(recorded = false) {
  setAuditStore(new InMemoryAuditStore());
  const workspaceId = randomUUID(), sub = "owner", accountStore = new InMemoryAccountStore(), pipelineStore = new InMemoryPipelineStore();
  const account = await accountStore.createAccount(workspaceId, { name: "Factory", region: null, province: null, industryId: null, segmentId: null, customerTypeId: null, customerSizeId: null, customerNatureId: null, creditCode: null, website: null, employeeCount: null, ownerSub: sub });
  const opportunity: OpportunityRecord = { id: randomUUID(), workspaceId, accountId: account.id, name: "Equipment", opportunityNo: "OPP-A", ownerSub: sub, planId: null, campaignId: null, territoryId: null, requirement: "Trace failures", stage: "qualify", forecastCategory: "pipeline", amount: null, probability: null, expectedCloseAt: null, closedAt: null, status: "open", currency: "CNY", sourceProjectId: null, createdAt: new Date(), contractTypeId: null, businessFormId: null };
  pipelineStore.seed([opportunity]);
  const ctx: VisitAdviceContext = { workspaceId, sub, holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "enterprise" },
    store: new InMemoryVisitStore(), fieldStore: new InMemoryFieldStore(), accountStore: scopeAccountStore(accountStore, { kind: "workspace" }), pipelineStore: scopePipelineStore(pipelineStore, { kind: "workspace" }), copilotStore: new InMemoryCopilotStore(), reportStore: new InMemoryVisitAdviceReportStore(), tenantId: "tenant", subjectToken: "obo" };
  const plan: VisitPlanContent = { schemaVersion: 1, opportunityIds: [opportunity.id], goals: [{ id: randomUUID(), text: "Confirm pilot scope", opportunityId: opportunity.id, expectation: "mostly", expectedResult: "Named data contact" }], attendees: [{ contactId: null, externalName: "Customer participant", roleAtTime: "To verify" }], plannedAt: "2026-12-10T06:00:00.000Z", timeZone: "Asia/Shanghai", durationMinutes: 60, mode: "solo", partners: [], location: null };
  let visit = unwrap(await createVisit(ctx, { requestId: randomUUID(), accountId: account.id, subject: "Pilot", plan }));
  visit = unwrap(await confirmVisitPlan(ctx, visit.visit.id, { requestId: randomUUID(), revision: visit.visit.revision, planRevisionId: visit.visit.currentPlanId }));
  if (recorded) visit = unwrap(await recordVisitFeedback(ctx, visit.visit.id, { requestId: randomUUID(), revision: visit.visit.revision, occurredAt: new Date().toISOString(), channel: "visit", rawNote: RAW, attendees: plan.attendees, opportunityIds: [opportunity.id] }));
  const requests: ChatRequest[] = [], charges: string[] = [];
  let beforeReply: (() => Promise<void>) | undefined, malformed = false, offline = false;
  const deps = {
    atlasClient: { chat: async (_profile: string, request: ChatRequest) => {
      requests.push(request);
      if (offline) throw Error("model_offline");
      const source = unwrap(await loadVisitAdviceSnapshot(ctx, visit.visit.id, recorded ? "account.visit.review" : "account.visit.prepare"));
      const content = malformed ? "Not a structured answer" : JSON.stringify(output(source.input, recorded));
      await beforeReply?.();
      return { id: "answer", modelCode: "test-model", message: { role: "assistant", content }, usage: { promptTokens: 1, completionTokens: 1, totalTokens: 2 } };
    } } as unknown as AtlasClient,
    runosClient: { findCapabilities: async () => { throw Error("tools_must_not_be_discovered"); } } as unknown as RunosClient,
    advisorMeter: { admit: () => ({ ok: true as const }), record: async (_workspace: string, id: string) => { charges.push(id); return id; } },
  };
  return { ctx, account, accountStore, pipelineStore, opportunity, visit, plan, requests, charges, deps,
    beforeReply: (work: () => Promise<void>) => { beforeReply = work; }, malformed: () => { malformed = true; }, offline: () => { offline = true; } };
}

test("real advisor and fresh draft-only turn preserve metering, business sources and cache isolation", async () => {
  const f = await fixture();
  const privateSession = await f.ctx.copilotStore.createSession(f.ctx.workspaceId, { actorSub: f.ctx.sub, subjectType: "account", subjectId: f.account.id });
  await f.ctx.copilotStore.appendMessage(f.ctx.workspaceId, { sessionId: privateSession.id, role: "user", content: "DO_NOT_SEND_PRIVATE_CHAT" });
  const request = { visitId: f.visit.visit.id, capability: "account.visit.prepare" };
  const first = unwrap(await runVisitAdvice(f.ctx, request, f.deps));
  f.ctx.holder = { permissions: new Set([...f.ctx.holder.permissions].reverse()) };
  const second = unwrap(await runVisitAdvice(f.ctx, request, f.deps));
  assert.equal(first.report.id, second.report.id); assert.equal(second.cached, true);
  assert.equal(f.requests.length, 1); assert.equal(f.charges.length, 1);
  assert.doesNotMatch(JSON.stringify(f.requests), /DO_NOT_SEND_PRIVATE_CHAT|PRIVATE MEMORY REFERENCE DATA/);
  assert.equal(f.requests.every(request => !request.tools?.length), true);
  assert.equal((await f.ctx.copilotStore.listProposals(f.ctx.workspaceId)).length, 0);
  assert.deepEqual(first.report.modelCodes, ["test-model"]);
  assert.equal(first.report.current, true, "the POST result is already access-checked and usable without a second GET");
  assert.equal(unwrap(await readVisitAdviceReport(f.ctx, first.report.id)).current, true);
});

test("source scope is empty before planning and comes only from actual feedback on an unprepared visit", async () => {
  const f = await fixture();
  let visit = unwrap(await createVisit(f.ctx, { requestId: randomUUID(), accountId: f.account.id, subject: "Unprepared follow-up" }));
  const before = unwrap(await loadVisitAdviceSnapshot(f.ctx, visit.visit.id, "account.visit.prepare"));
  assert.deepEqual(before.opportunityIds, []);
  assert.deepEqual(before.input.opportunities, []);
  assert.deepEqual(before.input.goals, []);
  assert.deepEqual(before.input.feedback, []);
  assert.equal(before.planRevisionId, null);
  assert.equal(before.feedbackRevisionId, null);
  assert.equal((await loadVisitAdviceSnapshot(f.ctx, visit.visit.id, "account.visit.review")).ok, false);
  visit = unwrap(await recordVisitFeedback(f.ctx, visit.visit.id, { requestId: randomUUID(), revision: visit.visit.revision, occurredAt: new Date().toISOString(), channel: "visit", rawNote: RAW, attendees: f.plan.attendees, opportunityIds: [f.opportunity.id] }));
  const after = unwrap(await loadVisitAdviceSnapshot(f.ctx, visit.visit.id, "account.visit.review"));
  assert.deepEqual(after.opportunityIds, [f.opportunity.id]);
  assert.deepEqual(after.input.opportunities.map(row => row.id), [f.opportunity.id]);
  assert.deepEqual(after.input.feedback[0]!.opportunityIds, [f.opportunity.id]);
  assert.deepEqual(after.input.goals, []);
  assert.equal(after.planRevisionId, null);
  assert.equal(after.feedbackRevisionId, visit.visit.latestFeedbackId);
});

test("planned and actual deal scopes are deduplicated in stable ID order regardless of entry order", async () => {
  const f = await fixture();
  const low = { ...f.opportunity, id: "00000000-0000-4000-8000-000000000001", name: "Equipment" };
  const high = { ...f.opportunity, id: "ffffffff-ffff-4fff-8fff-ffffffffffff", name: "Knowledge", opportunityNo: "OPP-B" };
  f.pipelineStore.seed([low, high]);
  for (const opportunityIds of [[high.id, low.id], [low.id, high.id]]) {
    const plan = { ...f.plan, opportunityIds, goals: opportunityIds.map(opportunityId => ({ ...f.plan.goals[0]!, id: randomUUID(), opportunityId })) };
    let visit = unwrap(await createVisit(f.ctx, { requestId: randomUUID(), accountId: f.account.id, subject: "Ordered scope", plan }));
    const before = unwrap(await loadVisitAdviceSnapshot(f.ctx, visit.visit.id, "account.visit.prepare"));
    assert.deepEqual(before.opportunityIds, [low.id, high.id]);
    assert.deepEqual(before.input.opportunities.map(row => row.id), [low.id, high.id]);
    assert.deepEqual(before.input.feedback, []);
    visit = unwrap(await confirmVisitPlan(f.ctx, visit.visit.id, { requestId: randomUUID(), revision: visit.visit.revision, planRevisionId: visit.visit.currentPlanId }));
    visit = unwrap(await recordVisitFeedback(f.ctx, visit.visit.id, { requestId: randomUUID(), revision: visit.visit.revision, occurredAt: new Date().toISOString(), channel: "visit", rawNote: "Equipment: Buyer confirmed trial scope.\nKnowledge: Access approval remains unknown.", attendees: plan.attendees, opportunityIds: [...opportunityIds].reverse() }));
    const after = unwrap(await loadVisitAdviceSnapshot(f.ctx, visit.visit.id, "account.visit.review"));
    assert.deepEqual(after.opportunityIds, [low.id, high.id]);
    assert.deepEqual(after.input.opportunities.map(row => row.id), [low.id, high.id]);
    assert.equal(after.input.feedback.length, 2);
  }
});

test("source changes during generation refuse persistence and do not lose formal feedback", async () => {
  const f = await fixture(true);
  f.beforeReply(async () => { await f.accountStore.updateAccount(f.ctx.workspaceId, f.account.id, { name: "Changed customer name" }); });
  const result = await runVisitAdvice(f.ctx, { visitId: f.visit.visit.id, capability: "account.visit.review" }, f.deps);
  assert.equal(result.ok, false);
  assert.equal((await f.ctx.reportStore.reports(f.ctx.workspaceId, f.visit.visit.id)).length, 0);
  assert.equal((await f.ctx.fieldStore!.getInteraction(f.ctx.workspaceId, f.visit.feedback[0]!.interactionId))!.rawNote, RAW);
});

test("refresh observes a new permission set and workspace change after the model returns", async () => {
  for (const changeWorkspace of [false, true]) {
    const f = await fixture(); let revoked = false;
    f.ctx.refresh = async () => revoked ? changeWorkspace ? { ...f.ctx, workspaceId: randomUUID() } : { ...f.ctx, holder: { permissions: new Set() } } : f.ctx;
    f.beforeReply(async () => { revoked = true; });
    assert.equal((await runVisitAdvice(f.ctx, { visitId: f.visit.visit.id, capability: "account.visit.prepare" }, f.deps)).ok, false);
    assert.equal((await f.ctx.reportStore.reports(f.ctx.workspaceId, f.visit.visit.id)).length, 0);
  }
});

test("model failure or invalid output does not create a success-shaped report", async () => {
  for (const invalid of [false, true]) {
    const f = await fixture(true); if (invalid) f.malformed(); else f.offline();
    assert.equal((await runVisitAdvice(f.ctx, { visitId: f.visit.visit.id, capability: "account.visit.review" }, f.deps)).ok, false);
    assert.equal((await f.ctx.reportStore.reports(f.ctx.workspaceId, f.visit.visit.id)).length, 0);
    assert.equal(f.requests.length, invalid ? 2 : 1, "one bounded correction only");
  }
});

test("explicit publication copies selected report content, reuses receipts and rejects stale source", async () => {
  const f = await fixture(true);
  const report = unwrap(await runVisitAdvice(f.ctx, { visitId: f.visit.visit.id, capability: "account.visit.review" }, f.deps)).report;
  const request = { reportId: report.id, requestId: randomUUID(), targetOpportunityId: f.opportunity.id, blockIds: report.content.blocks.map(row => row.id) };
  const first = unwrap(await publishVisitAdvice(f.ctx, request));
  const again = unwrap(await publishVisitAdvice(f.ctx, request));
  assert.equal(again.replayed, true); assert.equal(again.publication.id, first.publication.id);
  assert.equal(unwrap(await listVisitAdvicePublications(f.ctx, { opportunityId: f.opportunity.id })).length, 1);
  assert.equal((await f.ctx.fieldStore!.listCommitments(f.ctx.workspaceId)).length, 0);
  assert.equal((await publishVisitAdvice(f.ctx, { ...request, targetOpportunityId: null })).ok, false);
  await f.accountStore.updateAccount(f.ctx.workspaceId, f.account.id, { name: "Changed customer" });
  assert.equal(unwrap(await readVisitAdviceReport(f.ctx, report.id)).current, false);
  const staleReplay = unwrap(await publishVisitAdvice(f.ctx, request));
  assert.equal(staleReplay.replayed, true);
  assert.deepEqual(staleReplay.publication, first.publication, "an authorized retry retains its original published snapshot");
  assert.equal((await publishVisitAdvice(f.ctx, { ...request, requestId: randomUUID() })).ok, false);
  const revoked = { ...f.ctx, pipelineStore: scopePipelineStore(new InMemoryPipelineStore(), { kind: "workspace" }) };
  const hidden = await readVisitAdviceReport(revoked, report.id);
  assert.equal(hidden.ok, false);
  assert.equal("value" in hidden, false, "revoked historical input and report body are not delivered");
  assert.equal(JSON.stringify(hidden).includes(RAW), false);
});

test("publication receipt replay rechecks source scope and identity after the initial report read", async () => {
  for (const change of ["scope", "workspace", "subject", "tenant"] as const) for (const changeAt of [3, 4]) {
    const f = await fixture(true);
    const report = unwrap(await runVisitAdvice(f.ctx, { visitId: f.visit.visit.id, capability: "account.visit.review" }, f.deps)).report;
    const request = { reportId: report.id, requestId: randomUUID(), targetOpportunityId: f.opportunity.id, blockIds: report.content.blocks.map(row => row.id) };
    unwrap(await publishVisitAdvice(f.ctx, request));
    const changed = { ...f.ctx,
      ...(change === "scope" ? { pipelineStore: scopePipelineStore(new InMemoryPipelineStore(), { kind: "workspace" }) } : {}),
      ...(change === "workspace" ? { workspaceId: randomUUID() } : {}),
      ...(change === "subject" ? { sub: "another-member" } : {}),
      ...(change === "tenant" ? { tenantId: "another-tenant" } : {}),
    };
    let refreshes = 0;
    f.ctx.refresh = async () => ++refreshes >= changeAt ? changed : f.ctx;
    const replay = await publishVisitAdvice(f.ctx, request);
    assert.equal(replay.ok, false, `${change} changes at refresh ${changeAt} must refuse the receipt body`);
    assert.equal("value" in replay, false);
    assert.equal(JSON.stringify(replay).includes(RAW), false);
    assert.ok(refreshes >= changeAt);
  }
});

test("multi-opportunity sources retain exact named spans and frozen goal bindings", async () => {
  const f = await fixture();
  const second = { ...f.opportunity, id: randomUUID(), opportunityNo: "OPP-B", name: "Knowledge" };
  f.pipelineStore.seed([f.opportunity, second]);
  const customerGoal = { id: randomUUID(), text: "Clarify overall service focus", opportunityId: null, expectation: "explore" as const, expectedResult: "Shared service priorities" };
  const plan = { ...f.plan, opportunityIds: [f.opportunity.id, second.id], goals: [...f.plan.goals, { id: randomUUID(), text: "Explore access", opportunityId: second.id, expectation: "explore" as const, expectedResult: "Access questions" }, customerGoal] };
  let visit = unwrap(await createVisit(f.ctx, { requestId: randomUUID(), accountId: f.account.id, subject: "Multi-opportunity", plan }));
  visit = unwrap(await confirmVisitPlan(f.ctx, visit.visit.id, { requestId: randomUUID(), revision: visit.visit.revision, planRevisionId: visit.visit.currentPlanId }));
  const rawNote = "Customer summary: Buyer confirmed the overall service focus.\nEquipment: Buyer confirmed trial scope.\nKnowledge: Access approval remains unknown.";
  visit = unwrap(await recordVisitFeedback(f.ctx, visit.visit.id, { requestId: randomUUID(), revision: visit.visit.revision, occurredAt: new Date().toISOString(), channel: "visit", rawNote, attendees: plan.attendees, opportunityIds: plan.opportunityIds }));
  const source = unwrap(await loadVisitAdviceSnapshot(f.ctx, visit.visit.id, "account.visit.review"));
  assert.equal(source.input.feedback.length, 3);
  const equipment = source.input.feedback.find(row => row.opportunityIds[0] === f.opportunity.id)!;
  assert.equal(rawNote.includes(equipment.text), true);
  assert.equal(equipment.text.includes("Knowledge"), false);
  assert.deepEqual(equipment.goalIds, [f.plan.goals[0]!.id]);
  const customer = source.input.feedback.find(row => !row.opportunityIds.length)!;
  assert.deepEqual(customer.goalIds, [customerGoal.id]);
  assert.equal(customer.text, "Customer summary: Buyer confirmed the overall service focus.\n");
  assert.equal(source.input.goals.find(row => row.id === customerGoal.id)!.evidenceState, "available");
  assert.equal(source.input.planRevision, visit.plans.find(row => row.id === visit.feedback[0]!.planRevisionId)!.revision);
});

test("the same selected contact keeps independent buying roles on each opportunity", async () => {
  const f = await fixture(), second = { ...f.opportunity, id: randomUUID(), opportunityNo: "OPP-B", name: "Knowledge" }, contactId = randomUUID();
  f.pipelineStore.seed([f.opportunity, second]);
  f.accountStore.seed({ contacts: [{ id: contactId, workspaceId: f.ctx.workspaceId, accountId: f.account.id, name: "Technical contact", status: "active", title: "Engineer", department: "Operations", email: null, mobile: null, wechat: null, sortOrder: 0 }] });
  await f.accountStore.setOpportunityContact(f.ctx.workspaceId, f.opportunity.id, contactId, { buyingRole: "technical", influence: 75, isPrimary: true });
  await f.accountStore.setOpportunityContact(f.ctx.workspaceId, second.id, contactId, { buyingRole: "user", influence: 20, isPrimary: false });
  const plan = { ...f.plan, opportunityIds: [f.opportunity.id, second.id], attendees: [{ contactId, externalName: null, roleAtTime: "Participant" }], goals: [...f.plan.goals, { ...f.plan.goals[0]!, id: randomUUID(), opportunityId: second.id }] };
  const visit = unwrap(await createVisit(f.ctx, { requestId: randomUUID(), accountId: f.account.id, subject: "Distinct roles", plan }));
  const source = unwrap(await loadVisitAdviceSnapshot(f.ctx, visit.visit.id, "account.visit.prepare"));
  const roles = source.input.attendees[0]!.facts.filter(row => row.opportunityId !== null);
  assert.equal(roles.length, 2);
  assert.match(roles.find(row => row.opportunityId === f.opportunity.id)!.text, /technical/);
  const otherRole = roles.find(row => row.opportunityId === second.id)!;
  assert.match(otherRole.text, /"buyingRole":"user"/);
  const advice = output(source.input, false);
  if (advice.capability !== "account.visit.prepare") throw Error("wrong fixture");
  advice.blocks[0]!.sources = [{ sourceId: otherRole.id, sourceRevision: otherRole.revision, quote: otherRole.text }];
  assert.equal(admitVisitAdvice(JSON.stringify(advice), source.input, advice.capability).ok, false);
  await f.accountStore.setOpportunityContact(f.ctx.workspaceId, second.id, contactId, { buyingRole: "user", influence: 20, isPrimary: true });
  assert.notEqual(unwrap(await loadVisitAdviceSnapshot(f.ctx, visit.visit.id, "account.visit.prepare")).sourceFingerprint, source.sourceFingerprint);
});

test("an unprepared customer visit can publish reviewed customer findings without inventing goals", async () => {
  const f = await fixture();
  let visit = unwrap(await createVisit(f.ctx, { requestId: randomUUID(), accountId: f.account.id, subject: "Customer follow-up" }));
  visit = unwrap(await recordVisitFeedback(f.ctx, visit.visit.id, { requestId: randomUUID(), revision: visit.visit.revision, occurredAt: new Date().toISOString(), channel: "visit", rawNote: RAW, attendees: f.plan.attendees, opportunityIds: [] }));
  const source = unwrap(await loadVisitAdviceSnapshot(f.ctx, visit.visit.id, "account.visit.review")), content = output(source.input, true);
  if (content.capability !== "account.visit.review") throw Error("wrong fixture");
  content.positive = [{ goalId: null, opportunityId: null, text: "The customer clarified the sample owner.", evidence: [{ sourceId: source.input.feedback[0]!.id, sourceRevision: source.input.feedback[0]!.revision, quote: RAW }] }];
  const report = await f.ctx.reportStore.saveReport({ id: randomUUID(), workspaceId: f.ctx.workspaceId, visitId: visit.visit.id, accountId: f.account.id, capability: content.capability, runId: randomUUID(), visitRevision: source.visitRevision, planRevisionId: null, feedbackRevisionId: source.feedbackRevisionId,
    sourceFingerprint: source.sourceFingerprint, opportunityIds: [], input: source.input, content, modelCodes: ["contract-fixture"], createdBySub: f.ctx.sub, createdAt: new Date() });
  const published = unwrap(await publishVisitAdvice(f.ctx, { reportId: report.id, requestId: randomUUID(), targetOpportunityId: null, blockIds: [] }));
  assert.equal(published.publication.content.capability, "account.visit.review");
  if (published.publication.content.capability !== "account.visit.review") throw Error("wrong publication");
  assert.equal(published.publication.content.positive.length, 1);
  assert.equal(published.publication.content.planRevision, null);
  assert.deepEqual(published.publication.content.blocks, []);
});

test("feedback-only generation corrects an empty review once and never stores an empty success", async () => {
  for (const correct of [false,true]) {
    const f=await fixture();
    let visit=unwrap(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.account.id,subject:"Feedback-only review"}));
    visit=unwrap(await recordVisitFeedback(f.ctx,visit.visit.id,{requestId:randomUUID(),revision:visit.visit.revision,occurredAt:new Date().toISOString(),channel:"visit",rawNote:RAW,attendees:f.plan.attendees,opportunityIds:[]}));
    const source=unwrap(await loadVisitAdviceSnapshot(f.ctx,visit.visit.id,"account.visit.review"));
    let calls=0;
    const deps={...f.deps,atlasClient:{chat:async()=>{
      const content=output(source.input,true);calls++;
      if(content.capability!=="account.visit.review")throw Error("wrong fixture");
      if(correct&&calls>1)content.uncertain=[{goalId:null,opportunityId:null,text:"Budget approval remains unresolved.",evidence:[{sourceId:source.input.feedback[0]!.id,sourceRevision:source.input.feedback[0]!.revision,quote:RAW}]}];
      return {id:"review",modelCode:"test-model",message:{role:"assistant",content:JSON.stringify(content)},usage:{promptTokens:1,completionTokens:1,totalTokens:2}};
    }} as unknown as AtlasClient};
    const result=await runVisitAdvice(f.ctx,{visitId:visit.visit.id,capability:"account.visit.review"},deps);
    assert.equal(calls,2,"only the existing bounded correction is used");
    assert.equal(result.ok,correct);
    const reports=await f.ctx.reportStore.reports(f.ctx.workspaceId,visit.visit.id);
    assert.equal(reports.length,correct?1:0);
    if(result.ok){assert.equal(result.value.report.current,true);assert.equal(result.value.report.planRevisionId,null);assert.deepEqual(result.value.report.content.blocks,[]);}
  }
});

test("legacy empty reviews stay stored but cannot hide valid report history or be published", async () => {
  const f=await fixture();
  let visit=unwrap(await createVisit(f.ctx,{requestId:randomUUID(),accountId:f.account.id,subject:"Earlier empty review"}));
  visit=unwrap(await recordVisitFeedback(f.ctx,visit.visit.id,{requestId:randomUUID(),revision:visit.visit.revision,occurredAt:new Date().toISOString(),channel:"visit",rawNote:RAW,attendees:f.plan.attendees,opportunityIds:[]}));
  const source=unwrap(await loadVisitAdviceSnapshot(f.ctx,visit.visit.id,"account.visit.review")),content=output(source.input,true);
  const empty=await f.ctx.reportStore.saveReport({id:randomUUID(),workspaceId:f.ctx.workspaceId,visitId:visit.visit.id,accountId:f.account.id,capability:content.capability,runId:randomUUID(),visitRevision:source.visitRevision,planRevisionId:null,feedbackRevisionId:source.feedbackRevisionId,sourceFingerprint:source.sourceFingerprint,opportunityIds:[],input:source.input,content,modelCodes:["legacy"],createdBySub:f.ctx.sub,createdAt:new Date()});
  assert.deepEqual(unwrap(await listVisitAdviceReports(f.ctx,visit.visit.id)),[]);
  assert.equal((await f.ctx.reportStore.reports(f.ctx.workspaceId,visit.visit.id)).length,1,"history is never rewritten or deleted");
  assert.equal((await publishVisitAdvice(f.ctx,{reportId:empty.id,requestId:randomUUID(),targetOpportunityId:null,blockIds:[]})).ok,false);
  await f.ctx.reportStore.publish({id:randomUUID(),workspaceId:f.ctx.workspaceId,visitId:visit.visit.id,accountId:f.account.id,reportId:empty.id,targetOpportunityId:null,blockIds:[],content,sourceFingerprint:source.sourceFingerprint,actorSub:f.ctx.sub,requestId:randomUUID(),requestHash:"legacy-empty",createdAt:new Date()});
  assert.deepEqual(unwrap(await listVisitAdvicePublications(f.ctx,{accountId:f.account.id,visitId:visit.visit.id})),[]);
  if(content.capability!=="account.visit.review")throw Error("wrong fixture");
  const valid={...content,uncertain:[{goalId:null,opportunityId:null,text:"Budget approval remains unresolved.",evidence:[{sourceId:source.input.feedback[0]!.id,sourceRevision:source.input.feedback[0]!.revision,quote:RAW}]}]};
  const saved=await f.ctx.reportStore.saveReport({...empty,id:randomUUID(),runId:randomUUID(),content:valid});
  assert.deepEqual(unwrap(await listVisitAdviceReports(f.ctx,visit.visit.id)).map(row=>row.id),[saved.id]);
  const published=unwrap(await publishVisitAdvice(f.ctx,{reportId:saved.id,requestId:randomUUID(),targetOpportunityId:null,blockIds:[]}));
  assert.deepEqual(unwrap(await listVisitAdvicePublications(f.ctx,{accountId:f.account.id,visitId:visit.visit.id})).map(row=>row.id),[published.publication.id]);
});

test("a failed post-persistence identity read preserves the report for verified GET recovery without a new model call", async () => {
  const f=await fixture();let refreshes=0;
  f.ctx.refresh=async()=>{if(++refreshes===3)throw Error("identity_read_unavailable");return f.ctx;};
  await assert.rejects(runVisitAdvice(f.ctx,{visitId:f.visit.visit.id,capability:"account.visit.prepare"},f.deps),/identity_read_unavailable/);
  assert.equal((await f.ctx.reportStore.reports(f.ctx.workspaceId,f.visit.visit.id)).length,1);
  f.ctx.refresh=async()=>f.ctx;
  const recovered=unwrap(await listVisitAdviceReports(f.ctx,f.visit.visit.id));
  assert.equal(recovered.length,1);assert.equal(recovered[0]!.current,true);assert.equal(f.requests.length,1);
});
