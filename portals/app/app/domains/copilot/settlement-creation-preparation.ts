import { emptyContractCreation, type ContractCreationInput, type ContractCreationResult } from "../delivery/lib/contract-creation";
import { emptyProjectCreation, type ProjectCreationInput, type ProjectCreationResult } from "../delivery/lib/project-creation";
import { emptyMilestoneCreation, type MilestoneCreationInput, type MilestoneCreationResult } from "../delivery/lib/milestone-creation";
import { emptyInstalmentCreation, type InstalmentCreationInput, type InstalmentCreationResult } from "../delivery/lib/instalment-creation";
import { CREATION_FIELDS, type DirectCreation } from "./lib/direct-creation";
import { isSettlementCreation, settlementCreationLiteral } from "./lib/settlement-creation";
export interface SettlementCreationPreparationDeps {
  contract?: (input: ContractCreationInput) => Promise<ContractCreationResult>;
  project?: (input: ProjectCreationInput) => Promise<ProjectCreationResult>;
  milestone?: (input: MilestoneCreationInput) => Promise<MilestoneCreationResult>;
  instalment?: (input: InstalmentCreationInput) => Promise<InstalmentCreationResult>;
}
/** Reuse at most one short supplied-fact extractor; literal input costs no model call. */
export async function prepareSettlementCreation(state: DirectCreation, deps: SettlementCreationPreparationDeps) {
  const empty = { fields: {} as Record<string, string>, sources: [] as string[] };
  if (!isSettlementCreation(state.module) || settlementCreationLiteral(state.module, state.command).literalOnly) return empty;
  const text = state.command, values = state.fields;
  const reply = state.module === "contract" ? await deps.contract?.({ text, values: { ...emptyContractCreation, ...values } })
    : state.module === "project" ? await deps.project?.({ text, values: { ...emptyProjectCreation, ...values } })
    : state.module === "milestone" ? await deps.milestone?.({ text, values: { ...emptyMilestoneCreation, ...values } })
    : await deps.instalment?.({ text, values: { ...emptyInstalmentCreation, ...values } });
  return { ...empty, fields: reply?.ok ? Object.fromEntries(Object.entries(reply.patch).filter(([key, value]) =>
    (CREATION_FIELDS[state.module] as readonly string[]).includes(key) && typeof value === "string")) as Record<string, string> : {} };
}
