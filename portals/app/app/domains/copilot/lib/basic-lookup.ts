import { opportunityCompareFromInput, type CompareSelection, type OpportunityComparison } from "./opportunity-compare";
import { deliveryLookupFromInput, type DeliveryLookupKind, type DeliveryLookupChoice } from "./delivery-lookup";
import { planningLookupFromInput, type PlanningLookupKind, type PlanningLookupDetails, type TargetLookupIdentity } from "./planning-lookup";
import { marketingLookupFromInput, type MarketingLookupKind } from "./marketing-lookup";
import { demandLookupFromInput, type DemandLookupKind } from "./demand-lookup";
import { catalogLookupFromInput, type CatalogLookupKind, type LookupComposition } from "./catalog-lookup";
import { relatedLookupFromInput, type RelatedLookupSection, type RelatedLookupPage } from "./related-lookup";
import { listLookupFromInput, type ListLookupFilters, type ListLookupPage } from "./list-lookup";
export type LookupKind = "account" | "opportunity" | CatalogLookupKind | DemandLookupKind | MarketingLookupKind | PlanningLookupKind | DeliveryLookupKind;
export interface LookupInput { kind: LookupKind; term: string; id?: string; parentTerm?: string; parentId?: string; section?: RelatedLookupSection; offset?: number; recordId?: string; textOffset?: number; version?: string; mode?: "list" | "compare"; selections?: CompareSelection[]; filters?: ListLookupFilters }
export interface LookupRecord { id: string; name: string; number: string; href: string; evidence?: { source: string; detectedAt: string }; target?: TargetLookupIdentity; strategyVersion?: number | null; delivery?: DeliveryLookupChoice; execution?: { actionType: string; status: string; dueAt: string | null } }
export type LookupField = "tier" | "industry" | "subindustry" | "employeeCount" | "website" | "province" | "region" | "stage" | "status" | "amount" | "expectedCloseAt" | "requirement" | "probability" | "productType" | "unit" | "catalogStatus" | "novelty" | "firstPublishedAt" | "summary" | "scenario" | "priority" | "industries" | "regions" | "sizes" | "needSummary" | "customerNeed" | "buyingScenario" | "expectedOutcome" | "entryBarrier" | "companyName" | "leadSubject" | "contactName" | "leadStatus" | "leadOrigin" | "leadSummary" | "storedScore" | "nextFollowUpOn" | "createdAt" | "signalStatus" | "signalType" | "signalSource" | "sourceRef" | "detectedAt" | "evidenceSummary" | "campaignStatus" | "channel" | "startsAt" | "endsAt" | "budgetAmount" | "campaignOwner" | "executionStatus" | "actionType" | "dueAt" | "assignee" | "strategyStatus" | "strategyTypeName" | "period" | "objective" | "versionNo" | "publication" | "approvedAt" | "planningState" | "planningClosed" | "effectiveAt" | "assumptions" | "customerPrerequisites" | "productPrerequisites" | "peoplePrerequisites" | "servicePrerequisites" | "targetMetric" | "targetStatus" | "targetScope" | "targetScopeName" | "targetMoney" | "targetCount" | "targetSource" | "visitStatus" | "visitRevision" | "visitPlanState" | "visitPlannedAt" | "visitLocation" | "durationMinutes" | "visitGoals" | "visitFeedback" | "visitSource" | "registeredAccount" | "linkedOpportunity" | "contractStatus" | "registeredContractAmount" | "signedAt" | "termStart" | "termEnd" | "noticeDays" | "contractOrigin" | "projectStatus" | "registeredProjectAmount" | "engagementType" | "projectManager" | "instalmentSequence" | "revenueStatus" | "plannedRevenue" | "actualRevenue" | "settledAt";
export type LookupResult =
  | { state: "comparison"; kind: "opportunity"; comparison: OpportunityComparison; readAt: string }
  | { state: "list"; kind: LookupKind; page: ListLookupPage; readAt: string }
  | { state: "need_parent"; kind: "execution" | "instalment" }
  | { state: "missing"; kind: LookupKind; missingParent?: boolean }
  | { state: "choose"; kind: LookupKind; candidates: LookupRecord[]; more: boolean; selection?: "parent" }
  | { state: "found"; kind: LookupKind; record: LookupRecord; fields: Array<{ key: LookupField; value: string | number | null; currency?: string; unavailable?: boolean; truncated?: boolean }>; readAt: string; related?: RelatedLookupPage; composition?: LookupComposition; parent?: LookupRecord; planning?: PlanningLookupDetails };
export const isLookupPage = (path: string, params: { get: (key: string) => string | null }) => path === "/copilot" && params.get("view") === "lookup" && !["task", "form", "xyTask", "xyForm", "visit", "ask", "thread", "mode", "account", "opportunity"].some(key => params.get(key) !== null);

/** A complete standalone request only. Names remain data; no history, inferred
 * pronouns, analysis, external lookup, write or unknown clause is discarded. */
export function basicLookupFromInput(question: string): LookupInput | null {
  if (!question.trim() || question.length > 500) return null;
  const compare = opportunityCompareFromInput(question);
  if (compare) return compare;
  const delivery = deliveryLookupFromInput(question);
  if (delivery) return delivery;
  const planning = planningLookupFromInput(question);
  if (planning) return planning;
  const marketing = marketingLookupFromInput(question);
  if (marketing) return marketing;
  const demand = demandLookupFromInput(question);
  if (demand) return demand;
  const catalog = catalogLookupFromInput(question);
  if (catalog) return catalog;
  const list = listLookupFromInput(question);
  if (list) return list;
  const related = relatedLookupFromInput(question);
  if (related) return related;
  const bare = question.trim().match(/^(?:\u8bf7)?(?:\u67e5\u8be2|\u67e5\u770b|\u67e5\u4e00\u4e0b|\u67e5\u4e0b|\u67e5)\s*(\u5ba2\u6237|\u516c\u53f8|\u5546\u673a)\s*([^\s\u201c\u201d"\u3002\uff0c,;\uff1b\n]{1,200}?)(?:\u7684)?(?:\u57fa\u672c\u4fe1\u606f|\u57fa\u7840\u8d44\u6599|\u57fa\u672c\u8d44\u6599)[\u3002?\uff1f]?$/);
  if (bare && !/\u5f53\u524d|\u8fd9\u4e2a|\u521a\u624d|\u4ee5\u4e0a|\u548c|\u4ee5\u53ca|\u5e76|\u7136\u540e|\u518d/.test(bare[2]!)) return { kind: bare[1] === "\u5546\u673a" ? "opportunity" : "account", term: bare[2]! };
  let rest = question.trim();
  const names = [...rest.matchAll(/[\u201c\u300c"]([^\u201d\u300d"\n]{1,200})[\u201d\u300d"]/g)];
  if (names.length > 1) return null;
  if (names[0]) rest = rest.replace(names[0][0], "");
  const numbers = [...rest.matchAll(/\b(?:ACC-\d{4,12}|OPP-(?:\d{4}-)?\d{4,12})\b/gi)];
  // A name plus number is left to the existing task's conjunctive matcher.
  if (numbers.length > 1 || names.length && numbers.length || !names.length && !numbers.length) return null;
  const number = numbers[0]?.[0].toUpperCase();
  if (numbers[0]) rest = rest.replace(numbers[0][0], "");
  const opportunity = /\u5546\u673a/.test(rest) || number?.startsWith("OPP-");
  const kind: LookupKind = opportunity ? "opportunity" : "account";
  if (opportunity && /\u5ba2\u6237|\u516c\u53f8/.test(rest) || !opportunity && !/\u5ba2\u6237|\u516c\u53f8/.test(rest) && !number) return null;
  if (!/\u67e5\u8be2|\u67e5\u770b|\u67e5\u4e00\u4e0b|\u67e5\u4e0b/.test(rest)) return null;
  rest = rest.replace(/(?:\u4e0d\u8981|\u4e0d)(?:\u8054\u7f51|\u4fee\u6539|\u4fdd\u5b58)/g, "")
    .replace(/\u53ea\u8bfb\u53d6\u7cfb\u7edf\u73b0\u6709\u8d44\u6599|\u7cfb\u7edf\u73b0\u6709\u8d44\u6599|\u57fa\u672c\u4fe1\u606f|\u57fa\u7840\u8d44\u6599|\u57fa\u672c\u8d44\u6599/g, "")
    .replace(kind === "account" ? /\u5ba2\u6237\u7ea7\u522b|\u7ea7\u522b|\u4e3b\u884c\u4e1a|\u7ec6\u5206\u884c\u4e1a|\u884c\u4e1a|\u5458\u5de5\u4eba\u6570|\u5458\u5de5\u6570|\u5b98\u7f51|\u7f51\u5740|\u6240\u5728\u7701\u4efd|\u7701\u4efd|\u533a\u57df/g : /\u5f53\u524d\u9636\u6bb5|\u9636\u6bb5|\u72b6\u6001|\u5546\u673a\u91d1\u989d|\u91d1\u989d|\u5e01\u79cd|\u9884\u8ba1\u6210\u4ea4(?:\u65e5\u671f)?|\u9700\u6c42|\u6982\u7387/g, "")
    .replace(/\u8bf7\u67e5\u8be2|\u8bf7\u67e5\u770b|\u67e5\u8be2|\u67e5\u770b|\u67e5\u4e00\u4e0b|\u67e5\u4e0b|\u5ba2\u6237|\u516c\u53f8|\u5546\u673a|\u5f53\u524d|\u7684|\u548c|\u4e0e|\u53ca|\u4ee5\u53ca|\u8bf7/g, "")
    .replace(/[\s\uff0c,\u3002.!\uff01?\uff1f:\uff1a;\uff1b\u3001()\uff08\uff09/]+/g, "");
  return rest ? null : { kind, term: names[0]?.[1]?.trim() ?? number! };
}
