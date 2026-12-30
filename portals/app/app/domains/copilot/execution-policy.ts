import { formChanges, type BusinessForm } from "./lib/business-form";
import type { AutonomyMode, OperationRisk } from "./lib/autonomy";
import { settlementFormRequiresConfirmation } from "./lib/settlement-form";
export const EXECUTION_RULE_VERSION = "xiaoyu-execution/1";
const IMPORTANT_FIELDS: Partial<Record<BusinessForm["module"], readonly string[]>> = {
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
function milestoneRisk(fields: BusinessForm["fields"]): OperationRisk {
  if (fields.acceptanceAt || fields.completedAt || fields.status === "done") return "destructive";
  return fields.milestoneId ? "important" : "routine";
}
function opportunityRisk(fields: BusinessForm["fields"], stageTerminal?: boolean): OperationRisk | undefined {
  if (fields.action === "advance") return stageTerminal === false && fields.reopen !== true ? "important" : "destructive";
  if (fields.action === "commitment") return "important";
}
function actionRisk(form: BusinessForm, operation: "save" | "publish", stageTerminal?: boolean): OperationRisk | undefined {
  if (operation === "publish" || settlementFormRequiresConfirmation(form)) return "destructive";
  const fields = form.fields, action = String(fields.action ?? "");
  switch (form.module) {
    case "visit":
      if (["confirm_plan", "feedback", "correct_feedback", "action_result", "publish_report"].includes(action)) return "destructive";
      return action === "schedule_action" ? "important" : "routine";
    case "project": if (action === "milestone") return milestoneRisk(fields); break;
    case "instalment": case "sales_plan": return "important";
    case "opportunity": return opportunityRisk(fields, stageTerminal);
    case "contract": if (action === "line") return "important"; break;
  }
}
function creationRisk(form: BusinessForm): OperationRisk {
  const hasAmount = form.module === "contract" && form.fields.totalAmount != null || form.module === "project" && form.fields.contractAmount != null;
  return hasAmount ? "important" : "routine";
}
/** Classify the actual business effect, not whether a form has an existing ID. */
export function executionRisk(form: BusinessForm, operation: "save" | "publish", stageTerminal?: boolean): OperationRisk {
  const action = actionRisk(form, operation, stageTerminal);
  if (action) return action;
  if (!form.targetId) return creationRisk(form);
  const changed = formChanges(form).filter(row => row.changed).map(row => row.path.split(".")[0]!);
  return changed.some(key => IMPORTANT_FIELDS[form.module]?.includes(key)) ? "important" : "routine";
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
