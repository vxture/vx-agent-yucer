import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { Client } from "pg";
import { permissionsForRoles } from "../../authz/catalog";
import { scopeAccountStore, scopePipelineStore } from "../../authz/scoped-stores";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { PrismaAccountStore } from "../account/prisma-store";
import { PrismaFieldStore } from "../account/field-prisma-store";
import { PrismaVisitStore } from "../account/visit-prisma-store";
import { PrismaPipelineStore } from "../pipeline/prisma-store";
import { createVisit, confirmVisitPlan, readVisit, recordVisitFeedback } from "../account/visit-service";
import { visitFeedbackDraft, visitFeedbackInstant, type VisitView } from "../../(app)/components/visit-workspace/contract";
import type { VisitPlanContent } from "../account/lib/visit";
import { unwrap } from "../shared/result";
import { InMemoryCopilotStore } from "./store";
import { PrismaVisitAdviceReportStore } from "./visit-advice-prisma-store";
import { loadVisitAdviceSnapshot } from "./visit-advice-source";
import { publishVisitAdvice, readVisitAdviceReport, type VisitAdviceContext } from "./visit-advice-service";
import type { VisitAdviceReport } from "./visit-advice-store";

const skip = process.env.DATABASE_URL ? false : "no DATABASE_URL";
async function fixture(work: (value: { ctx: VisitAdviceContext; pg: Client; report: VisitAdviceReport; opportunityId: string; foreign: string }) => Promise<void>) {
  const pg = new Client({ connectionString: process.env.VISIT_TEST_ADMIN_URL ?? process.env.DATABASE_URL }); await pg.connect();
  const workspaceId = randomUUID(), accountId = randomUUID(), otherId = randomUUID(), opportunityId = randomUUID(), foreign = randomUUID(), sub = "advice-db-owner";
  try {
    await pg.query("INSERT INTO local_authz.member(workspace_id,sub) VALUES($1,$2)", [workspaceId, sub]);
    await pg.query("INSERT INTO yucer_pipeline.stage_definition(workspace_id,stage_code,name,sort_order,default_probability) VALUES($1,'qualify','Qualification',1,10)", [workspaceId]);
    await pg.query("INSERT INTO yucer_core.account(id,workspace_id,account_no,name,status,owner_sub) VALUES($1,$2,'ADVICE-A','Factory','active',$3),($4,$2,'ADVICE-B','Other','active',$3)", [accountId, workspaceId, sub, otherId]);
    await pg.query("INSERT INTO yucer_pipeline.opportunity(id,workspace_id,account_id,opportunity_no,name,owner_sub,requirement,stage,status,currency,forecast_category) VALUES($1,$2,$3,'ADVICE-OPP-A','Equipment',$4,'Pilot','qualify','open','CNY','pipeline'),($5,$2,$6,'ADVICE-OPP-B','Other deal',$4,'Other','qualify','open','CNY','pipeline')", [opportunityId, workspaceId, accountId, sub, foreign, otherId]);
    const ctx: VisitAdviceContext = { workspaceId, sub, holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: workspaceId, product: "yucer", tier: "enterprise" },
      store: new PrismaVisitStore(), fieldStore: new PrismaFieldStore(), accountStore: scopeAccountStore(new PrismaAccountStore(), { kind: "workspace" }), pipelineStore: scopePipelineStore(new PrismaPipelineStore(), { kind: "workspace" }),
      copilotStore: new InMemoryCopilotStore(), reportStore: new PrismaVisitAdviceReportStore(), tenantId: "tenant" };
    ctx.refresh = async () => ctx;
    const plan: VisitPlanContent = { schemaVersion: 1, opportunityIds: [opportunityId], goals: [{ id: randomUUID(), text: "Confirm pilot scope", opportunityId, expectation: "mostly", expectedResult: "Named data contact" }], attendees: [{ contactId: null, externalName: "Customer participant", roleAtTime: "To verify" }], plannedAt: "2026-12-10T06:00:00.000Z", timeZone: "Asia/Shanghai", durationMinutes: 60, mode: "solo", partners: [], location: null };
    let visit = unwrap(await createVisit(ctx, { requestId: randomUUID(), accountId, subject: "Advice source", plan }));
    visit = unwrap(await confirmVisitPlan(ctx, visit.visit.id, { requestId: randomUUID(), revision: visit.visit.revision, planRevisionId: visit.visit.currentPlanId }));
    const source = unwrap(await loadVisitAdviceSnapshot(ctx, visit.visit.id, "account.visit.prepare"));
    const report: VisitAdviceReport = { id: randomUUID(), workspaceId, visitId: visit.visit.id, accountId, capability: "account.visit.prepare", runId: randomUUID(), visitRevision: source.visitRevision,
      planRevisionId: source.planRevisionId, feedbackRevisionId: null, sourceFingerprint: source.sourceFingerprint, opportunityIds: [opportunityId], input: source.input,
      content: { schemaVersion: 1, capability: "account.visit.prepare", visitId: visit.visit.id, accountId, planRevision: source.input.planRevision, feedbackRevision: null,
        blocks: source.input.goals.map(goal => ({ id: `goal-preparation:${goal.id}`, type: "goal-preparation", schemaVersion: 1, goalId: goal.id, opportunityId, attendeeIds: source.input.attendees.map(row => row.id), focus: ["Clarify sample owner"], opening: "Please explain the pilot scope.", questions: ["Who will provide samples?"], prepare: ["Bring the handoff checklist."], fallback: "Record unresolved items.", sources: [] })) },
      modelCodes: ["contract-fixture"], createdBySub: sub, createdAt: new Date() };
    await work({ ctx, pg, report, opportunityId, foreign });
  } finally {
    await pg.query("RESET ROLE"); await pg.query("BEGIN"); await pg.query("SET CONSTRAINTS ALL DEFERRED");
    for (const table of ["visit_advice_publication", "visit_advice_report", "visit_command_receipt", "visit_action_result", "visit_action", "visit_feedback_scope", "visit_feedback_revision", "visit_opportunity_scope", "visit_plan_revision", "visit", "interaction_participant", "interaction"]) await pg.query(`DELETE FROM yucer_field.${table} WHERE workspace_id=$1`, [workspaceId]);
    await pg.query("DELETE FROM yucer_pipeline.opportunity WHERE workspace_id=$1", [workspaceId]);
    await pg.query("DELETE FROM yucer_pipeline.stage_definition WHERE workspace_id=$1", [workspaceId]);
    await pg.query("DELETE FROM yucer_core.account WHERE workspace_id=$1", [workspaceId]);
    await pg.query("DELETE FROM local_authz.member WHERE workspace_id=$1", [workspaceId]);
    await pg.query("COMMIT"); await pg.end();
  }
}

test("real service-role report and chosen publication survive store instances with exact replay", { skip }, async () => fixture(async f => {
  const report = await f.ctx.reportStore.saveReport(f.report);
  assert.equal((await new PrismaVisitAdviceReportStore().report(f.ctx.workspaceId, report.id))!.content.blocks[0]!.goalId, report.content.blocks[0]!.goalId);
  assert.equal((await f.ctx.reportStore.saveReport({ ...report, id: randomUUID() })).id, report.id);
  const request = { reportId: report.id, requestId: randomUUID(), targetOpportunityId: f.opportunityId, blockIds: report.content.blocks.map(row => row.id) };
  const first = unwrap(await publishVisitAdvice(f.ctx, request));
  const again = unwrap(await publishVisitAdvice({ ...f.ctx, reportStore: new PrismaVisitAdviceReportStore() }, request));
  assert.equal(again.replayed, true); assert.equal(again.publication.id, first.publication.id);
  assert.deepEqual(again.publication.content, first.publication.content);
  assert.equal((await f.pg.query("SELECT count(*)::int AS n FROM yucer_field.visit_advice_publication WHERE workspace_id=$1", [f.ctx.workspaceId])).rows[0].n, 1);
}));

test("database refuses source forgery, cross-customer publication and publication edits", { skip }, async () => fixture(async f => {
  const bad = { ...f.report, id: randomUUID(), runId: randomUUID(), accountId: randomUUID() };
  await assert.rejects(f.ctx.reportStore.saveReport(bad));
  const report = await f.ctx.reportStore.saveReport(f.report);
  await f.pg.query("SET ROLE yucer_svc");
  try {
    await assert.rejects(f.pg.query("UPDATE yucer_field.visit_advice_report SET content='{}' WHERE id=$1", [report.id]), /permission denied/);
    const args = [f.ctx.workspaceId, report.visitId, report.accountId, report.id, f.foreign, report.content.blocks.map(row => row.id), JSON.stringify(report.content), report.sourceFingerprint, f.ctx.sub, randomUUID(), "a".repeat(64)];
    await assert.rejects(f.pg.query("INSERT INTO yucer_field.visit_advice_publication(workspace_id,visit_id,account_id,report_id,target_opportunity_id,block_ids,content,source_fingerprint,actor_sub,request_id,request_hash) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11)", args), /visit_advice_invalid_scope/);
    args[4] = f.opportunityId; args[6] = JSON.stringify({ ...report.content, blocks: [{ ...report.content.blocks[0], opening: "Forged published wording" }] });
    await assert.rejects(f.pg.query("INSERT INTO yucer_field.visit_advice_publication(workspace_id,visit_id,account_id,report_id,target_opportunity_id,block_ids,content,source_fingerprint,actor_sub,request_id,request_hash) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11)", args), /visit_advice_publication_not_copy/);
  } finally { await f.pg.query("RESET ROLE"); }
}));

test("historical report stays readable but source changes cannot be published", { skip }, async () => fixture(async f => {
  const report = await f.ctx.reportStore.saveReport(f.report);
  await f.pg.query("UPDATE yucer_core.account SET name='Changed after generation' WHERE id=$1", [report.accountId]);
  assert.equal(unwrap(await readVisitAdviceReport(f.ctx, report.id)).current, false);
  const result = await publishVisitAdvice(f.ctx, { reportId: report.id, requestId: randomUUID(), targetOpportunityId: null, blockIds: report.content.blocks.map(row => row.id) });
  assert.equal(result.ok, false);
  assert.equal((await f.pg.query("SELECT count(*)::int AS n FROM yucer_field.visit_advice_publication WHERE workspace_id=$1", [f.ctx.workspaceId])).rows[0].n, 0);
}));

test("minute-precision native feedback preserves a confirmed baseline and note-only corrections retain the actual instant", { skip }, async () => fixture(async f => {
  let visit=unwrap(await readVisit(f.ctx,f.report.visitId));
  const confirmed=visit.plans.find(row=>row.id===visit.visit.confirmedPlanId)!;
  const now=new Date(Math.max(Date.now(),confirmed.createdAt.getTime()+1));
  const draft=visitFeedbackDraft(JSON.parse(JSON.stringify(visit)) as VisitView,now);
  const input={requestId:randomUUID(),revision:visit.visit.revision,occurredAt:visitFeedbackInstant(draft.actualAt,draft.actualInstant),channel:"visit",rawNote:"Buyer confirmed the pilot scope; approval remains unknown.",attendees:draft.attendees,opportunityIds:[f.opportunityId]};
  visit=unwrap(await recordVisitFeedback(f.ctx,visit.visit.id,input));
  const original=visit.feedback.find(row=>row.id===visit.visit.latestFeedbackId)!;
  assert.equal(original.planRevisionId,confirmed.id);
  assert.equal(original.interaction.occurredAt.toISOString(),now.toISOString());
  const correction=visitFeedbackDraft(JSON.parse(JSON.stringify(visit)) as VisitView);
  visit=unwrap(await recordVisitFeedback(f.ctx,visit.visit.id,{...input,requestId:randomUUID(),revision:visit.visit.revision,correctsFeedbackId:original.id,occurredAt:visitFeedbackInstant(correction.actualAt,correction.actualInstant),rawNote:"Buyer confirmed the pilot scope; budget approval remains unknown."}));
  const source=unwrap(await loadVisitAdviceSnapshot(f.ctx,visit.visit.id,"account.visit.review"));
  assert.equal(source.planRevisionId,confirmed.id);assert.equal(source.input.goals.length,1);assert.equal(source.input.goals[0]!.expectation,"mostly");
  assert.equal(visit.feedback.find(row=>row.id===visit.visit.latestFeedbackId)!.interaction.occurredAt.toISOString(),now.toISOString());
}));
