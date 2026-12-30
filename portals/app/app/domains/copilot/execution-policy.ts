import { formChanges, type BusinessForm } from "./lib/business-form";
import type { AutonomyMode, OperationRisk } from "./lib/autonomy";
import { settlementFormRequiresConfirmation } from "./lib/settlement-form";
export const EXECUTION_RULE_VERSION = "xiaoyu-execution/1";
/** Classify the actual business effect, not whether a form has an existing ID. */
export function executionRisk(form: BusinessForm, operation: "save" | "publish", stageTerminal?: boolean): OperationRisk {
  if (operation === "publish" || settlementFormRequiresConfirmation(form)) return "destructive";
  const fields = form.fields, action = String(fields.action ?? "");
  if (form.module === "visit") return ["confirm_plan", "feedback", "correct_feedback", "action_result", "publish_report"].includes(action) ? "destructive" : action === "schedule_action" ? "important" : "routine";
  if (form.module === "project" && action === "milestone") {
    if (fields.acceptanceAt || fields.completedAt || fields.status === "done") return "destructive";
    return fields.milestoneId ? "important" : "routine";
  }
  if (form.module === "instalment" || form.module === "sales_plan") return "important";
  if (form.module === "opportunity" && action === "advance") return stageTerminal === false && fields.reopen !== true ? "important" : "destructive";
  if (form.module === "opportunity" && action === "commitment" || form.module === "contract" && action === "line") return "important";
  if (!form.targetId) return (form.module === "contract" && fields.totalAmount != null || form.module === "project" && fields.contractAmount != null) ? "important" : "routine";
  const changed = formChanges(form).filter(row => row.changed).map(row => row.path.split(".")[0]!);
  const important: Partial<Record<BusinessForm["module"], readonly string[]>> = {
    account: ["name", "creditCode", "tier", "parentId", "childLinks", "plan"],
    opportunity: ["amount", "currency", "probability", "expectedCloseAt", "ownerSub", "forecastCategory", "customerBudget", "buyingRoles"],
    campaign: ["budgetAmount", "currency", "ownerSub", "startsAt", "endsAt"],
    execution: ["assigneeSub", "dueAt", "status"],
    contract: ["totalAmount", "currency", "termStart", "termEnd", "status", "signedAt"],
    project: ["contractAmount", "currency", "managerSub", "endsAt", "engagementType"],
    lead: ["accountId", "contactId", "ownerSub", "nextFollowUpOn", "campaignId"],
    strategy: ["result", "ownerSub", "targetMarkets", "solutionIds", "productIds"],
    solution: ["items"], segment: ["priority", "status", "criteria", "solutionIds", "productIds"],
  };
  return changed.some(key => important[form.module]?.includes(key)) ? "important" : "routine";
}
export function needsExecutionConfirmation(mode: AutonomyMode, risk: OperationRisk): boolean {
  return mode === "ask_always" || risk === "destructive" || mode === "ask_high_risk" && risk !== "routine";
}
export function executionAllowed(input: {
  mode: AutonomyMode; risk: OperationRisk; confirmed: boolean; expiresAt: Date;
  revokedAt: Date | null; stepExpiresAt: Date; used: number; budget: number; now: Date;
}): void {
  if (input.revokedAt) throw Error("grant_revoked");
  if (input.expiresAt <= input.now || input.stepExpiresAt <= input.now) throw Error("authorization_expired");
  if (input.used >= input.budget) throw Error("execution_budget_exhausted");
  if (needsExecutionConfirmation(input.mode, input.risk) && !input.confirmed) throw Error("human_decision_required");
}
