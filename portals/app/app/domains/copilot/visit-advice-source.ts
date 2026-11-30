import { createHash } from "node:crypto";
import { readVisit, type VisitContext } from "../account/visit-service";
import { canonicalJson } from "./lib/briefing";
import { fail, ok, violation, type RuleResult } from "../shared/result";
import { VISIT_ADVICE_RULE_VERSION, visitAdviceSnapshot, type VisitAdviceCapability, type VisitAdviceFact, type VisitAdviceFeedback, type VisitAdviceInput } from "./lib/visit-advice";

export interface VisitAdviceSource {
  input: VisitAdviceInput;
  visitRevision: number;
  planRevisionId: string | null;
  feedbackRevisionId: string | null;
  opportunityIds: string[];
  sourceFingerprint: string;
}
export const visitSourceFingerprint = (value: unknown) => createHash("sha256").update(canonicalJson(value)).digest("hex");
const unavailable = <T>(field: string): RuleResult<T> => fail(violation("visit_advice_source_unavailable", "a required authorized business source is unavailable", field));
function fact(id: string, value: unknown, text = canonicalJson(value)): VisitAdviceFact {
  return { id, revision: visitSourceFingerprint(value), text, state: "known" };
}
function money(currency: string, value: number | null | undefined) { return value == null ? "unknown" : `${currency} ${value}`; }
function feedbackSources(id: string, revision: string, text: string, opportunities: VisitAdviceInput["opportunities"], goals: VisitAdviceInput["goals"], accountName: string): VisitAdviceFeedback[] {
  const opportunityIds = opportunities.map(row => row.id);
  const base = { id, revision, text, state: "known" as const, opportunityIds, goalIds: goals.filter(goal => goal.opportunityId === null ? opportunityIds.length === 0 : opportunityIds.includes(goal.opportunityId)).map(row => row.id) };
  if (!opportunities.length) return [base];
  // Only explicit, exact business-name headings create separate source spans.
  // No fuzzy name inference, keyword classifier or invented per-deal record.
  const headings = opportunities.flatMap(opportunity => {
    const suffixes = [":", "\uff1a", "\u8bae\u9898:", "\u8bae\u9898\uff1a"];
    const positions = suffixes.map(suffix => text.indexOf(opportunity.name + suffix)).filter(position => position >= 0);
    return positions.length ? [{ id: opportunity.id, start: Math.min(...positions) }] : [];
  }).sort((a, b) => a.start - b.start);
  if (headings.length !== opportunities.length) return [base];
  const scoped = headings.map((heading, index) => ({
    ...base, id: `${id}:${heading.id}`, text: text.slice(heading.start, headings[index + 1]?.start ?? text.length),
    opportunityIds: [heading.id], goalIds: goals.filter(goal => goal.opportunityId === heading.id).map(goal => goal.id),
  }));
  const prefix = text.slice(0, headings[0]!.start);
  const customerLabels = [accountName + ":", accountName + "\uff1a", "Customer summary:", "\u5ba2\u6237\u603b\u8ff0\uff1a", "\u5ba2\u6237\u603b\u8ff0:"];
  const customerGoals = goals.filter(goal => goal.opportunityId === null).map(row => row.id);
  if (customerGoals.length && customerLabels.some(label => prefix.trimStart().startsWith(label))) return [{ ...base, id: `${id}:account`, text: prefix, opportunityIds: [], goalIds: customerGoals }, ...scoped];
  return opportunities.length > 1 ? scoped : [base];
}

/** Read through the core's complete historical permission closure on every call. */
export async function loadVisitAdviceSnapshot(ctx: VisitContext, visitId: string, capability: VisitAdviceCapability): Promise<RuleResult<VisitAdviceSource>> {
  const result = await readVisit(ctx, visitId);
  if (!result.ok) return result;
  const bundle = result.value;
  if (bundle.visit.status === "cancelled") return unavailable("visit");
  const review = capability === "account.visit.review";
  const feedback = review ? bundle.feedback.find(row => row.id === bundle.visit.latestFeedbackId) : undefined;
  if (review && !feedback) return unavailable("feedback");
  const planId = review ? feedback!.planRevisionId : bundle.visit.currentPlanId;
  const plan = planId ? bundle.plans.find(row => row.id === planId) : undefined;
  if (planId && !plan) return unavailable("plan");
  const opportunityIds = [...new Set([...(plan?.content.opportunityIds ?? []), ...(feedback?.opportunityIds ?? [])])].sort((a, b) => { if (a === b) return 0; return a < b ? -1 : 1; });
  const account = await ctx.accountStore.getAccount(ctx.workspaceId, bundle.visit.accountId);
  if (!account || account.workspaceId !== ctx.workspaceId) return unavailable("account");
  const opportunities: VisitAdviceInput["opportunities"][number][] = [];
  for (const id of opportunityIds) {
    const row = await ctx.pipelineStore.getOpportunity(ctx.workspaceId, id);
    if (!row || row.workspaceId !== ctx.workspaceId || row.accountId !== account.id) return unavailable("opportunities");
    const content = { name: row.name, requirement: row.requirement, stage: row.stage, status: row.status, currency: row.currency, amount: row.amount?.amount ?? null, budget: row.customerBudget ?? null, expectedCloseAt: row.expectedCloseAt?.toISOString() ?? null };
    opportunities.push({ id: row.id, accountId: account.id, name: row.name, facts: [fact(`opportunity:${row.id}`, content,
      `Name: ${row.name}; requirement: ${row.requirement}; stage: ${row.stage}; status: ${row.status}; amount: ${money(row.currency, row.amount?.amount)}; recorded customer budget: ${money(row.currency, row.customerBudget)}; expected close: ${content.expectedCloseAt ?? "unknown"}.`)] });
  }
  const contacts = await ctx.accountStore.listContacts(ctx.workspaceId, account.id);
  const selected = review && feedback && ctx.fieldStore
    ? (await ctx.fieldStore.listParticipants(ctx.workspaceId, feedback.interactionId)).map(row => ({ id: row.id, contactId: row.contactId ?? null, externalName: row.externalName ?? null, roleAtTime: row.roleAtTime ?? null }))
    : (plan?.content.attendees ?? []).map((row, index) => ({ ...row, id: row.contactId ?? `external:${plan!.id}:${index}` }));
  const attendees: VisitAdviceInput["attendees"][number][] = [];
  for (const row of selected) {
    const contact = row.contactId ? contacts.find(contact => contact.id === row.contactId && contact.workspaceId === ctx.workspaceId && contact.accountId === account.id) : undefined;
    if (row.contactId && !contact) return unavailable("attendees");
    const name = contact?.name ?? row.externalName ?? "Workspace collaborator";
    const facts: VisitAdviceInput["attendees"][number]["facts"][number][] = [{ ...fact(`attendee:${row.id}`, { name, title: contact?.title ?? null, department: contact?.department ?? null, roleAtTime: row.roleAtTime }), opportunityId: null }];
    if (contact) for (const opportunity of opportunities) {
      const roles = (await ctx.accountStore.listOpportunityContacts(ctx.workspaceId, opportunity.id)).filter(role => role.personId === contact.id && role.workspaceId === ctx.workspaceId && role.opportunityId === opportunity.id);
      for (const role of roles) facts.push({ ...fact(`role:${role.id}`, { buyingRole: role.buyingRole, stance: role.stance, influence: role.influence, isPrimary: role.isPrimary }), opportunityId: opportunity.id });
    }
    attendees.push({ id: row.id, name, facts });
  }
  const goals = (plan?.content.goals ?? []).map(goal => ({ ...goal, evidenceState: feedback && (goal.opportunityId === null ? feedback.opportunityIds.length === 0 : feedback.opportunityIds.includes(goal.opportunityId)) ? "available" as const : "insufficient" as const }));
  const facts = [fact(`account:${account.id}`, { name: account.name, industry: account.industry, customerType: account.customerType, customerSize: account.customerSize, tier: account.tier, status: account.status, region: account.region, province: account.province })];
  if (plan) facts.push(fact(`plan:${plan.id}`, { subject: bundle.visit.subject, plannedAt: plan.content.plannedAt, durationMinutes: plan.content.durationMinutes, mode: plan.content.mode, partners: plan.content.partners, location: plan.content.location }));
  const feedbackOpportunities = opportunities.filter(row => feedback?.opportunityIds.includes(row.id));
  const feedbackRows = feedback ? feedbackSources(feedback.id, String(feedback.revision), feedback.interaction.rawNote, feedbackOpportunities, goals, account.name) : [];
  const scopedGoals = goals.map(goal => ({ ...goal, evidenceState: feedbackRows.some(row => row.goalIds.includes(goal.id)) ? "available" as const : "insufficient" as const }));
  const input = visitAdviceSnapshot({
    workspaceId: ctx.workspaceId, visitId: bundle.visit.id, planRevision: plan?.revision ?? null, feedbackRevision: feedback?.revision ?? null,
    account: { id: account.id, name: account.name, facts }, opportunities, goals: scopedGoals, attendees,
    feedback: feedbackRows,
  });
  if (!input.ok) return input;
  return ok({ input: input.value, visitRevision: bundle.visit.revision, planRevisionId: plan?.id ?? null, feedbackRevisionId: feedback?.id ?? null,
    opportunityIds, sourceFingerprint: visitSourceFingerprint({ ruleVersion: VISIT_ADVICE_RULE_VERSION, capability, input: input.value, planRevisionId: plan?.id ?? null, feedbackRevisionId: feedback?.id ?? null }) });
}
