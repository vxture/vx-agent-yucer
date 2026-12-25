import { can } from "../../authz/decide";
import { validCloseDate } from "../pipeline/lib/opportunity-draft";
import { fail, ok, violation, type RuleResult } from "../shared/result";
import type { AccountContext } from "../account/service";
import type { InstalmentChoices } from "./lib/instalment-creation";
import type { InstalmentRecord } from "./store";
import { createInstalment, type DeliveryContext } from "./service";
export interface NativeInstalmentInput { createId: string; projectId: string; milestoneId: string; plannedAmount: number; currency: string; dueAt: string | null }
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
function allowed(ctx: DeliveryContext) {
  return ctx.workspaceId === ctx.entitlement.workspace_id && (["delivery.project.view", "delivery.revenue.upsert"] as const).every(p => can(ctx.holder, ctx.entitlement, p, "data").allowed);
}
export async function instalmentCreationChoices(ctx: DeliveryContext, account: AccountContext, scope: { account?: string; project?: string }): Promise<RuleResult<InstalmentChoices & { accountName: string | null }>> {
  if (!allowed(ctx)) return fail(violation("denied", "instalment creation unavailable"));
  if ([scope.project, scope.account].some(id => id !== undefined && !uuid.test(id))) return fail(violation("not_found", "scope unavailable"));
  let accountName: string | null = null;
  if (scope.account !== undefined) {
    if (account.workspaceId !== ctx.workspaceId || account.entitlement.workspace_id !== ctx.workspaceId || !can(account.holder, account.entitlement, "account.view", "data").allowed) return fail(violation("denied", "customer unavailable"));
    const row = await account.store.getAccount(ctx.workspaceId, scope.account);
    if (!row) return fail(violation("not_found", "customer unavailable"));
    accountName = row.name;
  }
  const [all, milestones] = await Promise.all([ctx.store.listProjects(ctx.workspaceId, scope.account ? { accountId: scope.account } : {}), ctx.store.listMilestones(ctx.workspaceId, scope.project)]);
  const projects = all.filter(p => !["closed", "cancelled"].includes(p.status) && (scope.account === undefined || p.accountId === scope.account) && (scope.project === undefined || p.id === scope.project));
  if (scope.project !== undefined && !projects.length) return fail(violation("not_found", "project unavailable"));
  const ids = new Set(projects.map(p => p.id));
  return ok({ accountName, projects: projects.map(p => ({ id: p.id, name: p.name, projectNo: p.projectNo, currency: p.currency })), milestones: milestones.filter(m => ids.has(m.projectId)).map(m => ({ id: m.id, projectId: m.projectId, name: m.name, sequence: m.sequence })) });
}
export async function createNativeInstalment(ctx: DeliveryContext, input: NativeInstalmentInput): Promise<RuleResult<InstalmentRecord>> {
  if (!allowed(ctx)) return fail(violation("denied", "instalment creation unavailable"));
  if (!input || ![input.createId, input.projectId, input.milestoneId].every(value => typeof value === "string" && uuid.test(value)) || typeof input.plannedAmount !== "number" || !Number.isFinite(input.plannedAmount) || input.plannedAmount <= 0 || input.plannedAmount >= 1e16 || !/^\d+(?:\.\d{1,2})?$/.test(String(input.plannedAmount)) || typeof input.currency !== "string" || !/^[a-z]{3}$/i.test(input.currency.trim())) return fail(violation("invalid_form_fields", "invalid instalment fields"));
  if (input.dueAt !== null && !(typeof input.dueAt === "string" && validCloseDate(input.dueAt))) return fail(violation("invalid_date", "use a calendar date"));
  return createInstalment(ctx, { projectId: input.projectId, milestoneId: input.milestoneId, plannedAmount: input.plannedAmount, currency: input.currency.trim().toUpperCase(), dueAt: input.dueAt ? new Date(`${input.dueAt}T00:00:00Z`) : null }, input.createId);
}
