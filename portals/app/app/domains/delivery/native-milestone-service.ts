import type { MilestoneChoice } from "./lib/milestone-creation";
import type { MilestoneRecord } from "./store";
import { can } from "../../authz/decide";
import { fail, ok, violation, type RuleResult } from "../shared/result";
import { validCloseDate } from "../pipeline/lib/opportunity-draft";
import { planMilestone } from "./lib/milestone";
import { nextSequence } from "./lib/suggest";
import type { DeliveryContext } from "./service";

export interface NativeMilestoneInput { createId: string; projectId: string; name: string; sequence: number; dueAt: string | null }
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
function allowed(ctx: DeliveryContext) {
  return ctx.workspaceId === ctx.entitlement.workspace_id && (["delivery.project.view", "delivery.milestone.upsert"] as const).every(p => can(ctx.holder, ctx.entitlement, p, "data").allowed);
}
function validInput(input: NativeMilestoneInput) {
  return input && typeof input.createId === "string" && uuid.test(input.createId) && typeof input.projectId === "string" && uuid.test(input.projectId) && typeof input.name === "string" && input.name.length <= 255 && Number.isInteger(input.sequence) && input.sequence >= 0 && input.sequence <= 2147483647;
}
export async function milestoneCreationChoices(ctx: DeliveryContext): Promise<RuleResult<MilestoneChoice[]>> {
  if (!allowed(ctx)) return fail(violation("denied", "milestone creation unavailable"));
  const [projects, milestones] = await Promise.all([ctx.store.listProjects(ctx.workspaceId), ctx.store.listMilestones(ctx.workspaceId)]);
  return ok(projects.filter(p => ["planning", "active", "on_hold"].includes(p.status)).map(p => ({ id: p.id, name: p.name, projectNo: p.projectNo, nextSequence: nextSequence(milestones, p.id) })));
}
export async function createNativeMilestone(ctx: DeliveryContext, input: NativeMilestoneInput): Promise<RuleResult<MilestoneRecord>> {
  if (!allowed(ctx)) return fail(violation("denied", "milestone creation unavailable"));
  if (!validInput(input)) return fail(violation("invalid_form_fields", "invalid milestone fields"));
  if (input.dueAt !== null && !(typeof input.dueAt === "string" && validCloseDate(input.dueAt))) return fail(violation("invalid_date", "use a calendar date"));
  const project = await ctx.store.getProject(ctx.workspaceId, input.projectId);
  if (!project) return fail(violation("not_found", "project unavailable"));
  if (!["planning", "active", "on_hold"].includes(project.status)) return fail(violation("project_settled", "project has ended"));
  const plan = planMilestone({ sequence: input.sequence, name: input.name, dueAt: input.dueAt ? new Date(`${input.dueAt}T00:00:00Z`) : null, status: "pending", completedAt: null, baselineDueAt: null, acceptance: null });
  if (!plan.ok) return plan;
  try { return ok(await ctx.store.upsertMilestone(ctx.workspaceId, project.id, plan.value, input.createId)); }
  catch (error) {
    if (error instanceof Error && error.message === "milestone_creation_conflict") return fail(violation("creation_changed", "original milestone creation differs"));
    if (error instanceof Error && error.message === "milestone_sequence_taken") return fail(violation("sequence_taken", "milestone sequence exists"));
    throw error;
  }
}
