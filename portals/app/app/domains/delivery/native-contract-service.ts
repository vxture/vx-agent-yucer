import { can } from "../../authz/decide";
import { fail, violation, type RuleResult } from "../shared/result";
import type { AccountStore } from "../account/store";
import type { PipelineStore } from "../pipeline/store";
import { validCloseDate } from "../pipeline/lib/opportunity-draft";
import { upsertContract, type DeliveryContext } from "./service";
import type { ContractRecord } from "./store";
export interface NativeContractInput { createId: string; accountId: string; contractNo: string; name: string; opportunityId: string | null; totalAmount: number | null; currency: string; termStart: string | null; termEnd: string | null; signedAt: string | null; noticeDays: number }
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
function validAmount(value: unknown): boolean {
  return value === null || typeof value === "number" && Number.isFinite(value) && value < 1e16 && /^\d+(?:\.\d{1,2})?$/.test(String(value));
}
export async function createNativeContract(ctx: DeliveryContext & { accounts: AccountStore; pipeline: PipelineStore }, input: NativeContractInput): Promise<RuleResult<ContractRecord>> {
  if (ctx.workspaceId !== ctx.entitlement.workspace_id || !(["delivery.contract.upsert", "account.view"] as const).every(p => can(ctx.holder, ctx.entitlement, p, "data").allowed)) return fail(violation("denied", "contract creation unavailable"));
  if (!input || typeof input.createId !== "string" || !uuid.test(input.createId) || typeof input.accountId !== "string" || !uuid.test(input.accountId) || typeof input.name !== "string" || typeof input.contractNo !== "string" || typeof input.currency !== "string" || !/^[A-Z]{3}$/.test(input.currency) || input.opportunityId !== null && (typeof input.opportunityId !== "string" || !uuid.test(input.opportunityId)) || !validAmount(input.totalAmount) || typeof input.noticeDays !== "number") return fail(violation("invalid_form_fields", "invalid contract fields"));
  if (![input.termStart, input.termEnd, input.signedAt].every(day => day === null || typeof day === "string" && validCloseDate(day))) return fail(violation("invalid_date", "use calendar dates"));
  if (!await ctx.accounts.getAccount(ctx.workspaceId, input.accountId)) return fail(violation("account_unavailable", "choose an available customer"));
  if (input.opportunityId) {
    const opportunity = can(ctx.holder, ctx.entitlement, "pipeline.view", "data").allowed ? await ctx.pipeline.getOpportunity(ctx.workspaceId, input.opportunityId) : null;
    if (opportunity?.accountId !== input.accountId || opportunity?.workspaceId !== ctx.workspaceId) return fail(violation("opportunity_unavailable", "choose this customer's opportunity"));
  }
  const date = (day: string | null) => day ? new Date(`${day}T00:00:00Z`) : null;
  try { return await upsertContract(ctx, { ...input, status: "draft", termStart: date(input.termStart), termEnd: date(input.termEnd), signedAt: date(input.signedAt) }, undefined, input.createId); }
  catch (error) {
    if (error instanceof Error && error.message === "contract_creation_conflict") {
      return fail(violation("creation_changed", "original contract creation differs"));
    }
    throw error;
  }
}
