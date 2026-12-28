import { contractDraftFromInput, isContractCreation } from "../../delivery/lib/contract-creation";
import { projectDraftFromInput, isProjectCreation } from "../../delivery/lib/project-creation";
import { milestoneDraftFromInput, isMilestoneCreation } from "../../delivery/lib/milestone-creation";
import { instalmentDraftFromInput, isInstalmentCreation } from "../../delivery/lib/instalment-creation";
import { referenceCreationText } from "./reference-creation";

export type SettlementCreationModule = "contract" | "project" | "milestone" | "instalment";
export const SETTLEMENT_CREATION_FIELDS = {
  contract: ["accountId", "companyName", "contractNo", "name", "opportunityId", "opportunityName", "totalAmount", "currency", "termStart", "termEnd", "signedAt", "noticeDays"],
  project: ["accountId", "companyName", "projectNo", "name", "opportunityId", "opportunityName", "managerSub", "managerName", "contractAmount", "currency", "endsAt", "engagementType"],
  milestone: ["projectId", "projectRef", "name", "sequence", "dueAt"],
  instalment: ["accountId", "projectId", "projectRef", "milestoneId", "milestoneRef", "plannedAmount", "currency", "dueAt"],
} as const;
export const isSettlementCreation = (module: string): module is SettlementCreationModule => Object.hasOwn(SETTLEMENT_CREATION_FIELDS, module);
const parsers = { contract: contractDraftFromInput, project: projectDraftFromInput, milestone: milestoneDraftFromInput, instalment: instalmentDraftFromInput };
export function settlementCreationIntent(text: string): SettlementCreationModule | null {
  // Metadata/plan registration never includes a lifecycle transition or cash receipt.
  if (/(?:\u5e76|\u7136\u540e|\u540c\u65f6|\u518d|\u76f4\u63a5)(?:\u81ea\u52a8)?(?:\u7b7e\u7f72|\u7b7e\u7ea6|\u751f\u6548|\u7eed\u7ea6|\u7ec8\u6b62|\u9a8c\u6536|\u5b8c\u6210|\u6536\u6b3e|\u5b9e\u6536|\u5f00\u7968)|\u6807\u8bb0\u5b8c\u6210|\u72b6\u6001\s*[:\uff1a]|\b(?:and|then)\s+(?:sign|activate|renew|terminate|accept|complete|collect|invoice)\b|\bstatus\s*:/i.test(text)) return null;
  const matches = ([["contract", isContractCreation], ["project", isProjectCreation], ["milestone", isMilestoneCreation], ["instalment", isInstalmentCreation]] as const).filter(([, test]) => test(text));
  return matches.length === 1 ? matches[0]![0] : null;
}
export function settlementCreationLiteral(module: SettlementCreationModule, text: string) {
  return parsers[module](referenceCreationText(text));
}
export function settlementCreationFields(module: SettlementCreationModule, text: string): Record<string, string> {
  return Object.fromEntries(Object.entries(settlementCreationLiteral(module, text).patch).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
}

export function settlementCreationAnswer(module: SettlementCreationModule, field: string, answer: string) {
  const labels: Record<string, string> = { engagementType: "type", currency: "currency", plannedAmount: "amount", totalAmount: "amount", contractAmount: "amount", noticeDays: "notice", sequence: "sequence", dueAt: "due", termStart: "start", termEnd: "end", signedAt: "signed", endsAt: "end" };
  return labels[field] ? settlementCreationFields(module, `${labels[field]}: ${answer}`)[field] ?? answer : answer;
}

/** A changed parent cannot silently keep an old child or text alias. */
export function settlementCreationPatch(module: SettlementCreationModule, previous: Record<string, string>, supplied: Record<string, string>) {
  const patch = { ...supplied };
  const changed = (key: string) => Object.hasOwn(patch, key) && patch[key] !== previous[key];
  const reset = (id: string, alias: string) => {
    if (changed(id) && !changed(alias)) patch[alias] = "";
    if (changed(alias) && !changed(id)) patch[id] = "";
  };
  if (module === "contract" || module === "project") {
    const parentChanged = changed("accountId") || changed("companyName");
    reset("accountId", "companyName");
    if (parentChanged && !changed("opportunityId") && !changed("opportunityName")) { patch.opportunityId = ""; patch.opportunityName = ""; }
    reset("opportunityId", "opportunityName");
    if (module === "project") reset("managerSub", "managerName");
  } else {
    const parentChanged = changed("projectId") || changed("projectRef");
    reset("projectId", "projectRef");
    if (module === "instalment") {
      if (parentChanged && !changed("milestoneId") && !changed("milestoneRef")) { patch.milestoneId = ""; patch.milestoneRef = ""; }
      reset("milestoneId", "milestoneRef");
    }
  }
  return patch;
}
