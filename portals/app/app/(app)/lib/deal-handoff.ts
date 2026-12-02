import type { ContractRecord, ProjectRecord } from "../../domains/delivery/store";
import { contractPhase, type ContractPhase } from "../../domains/delivery/lib/contract";
import type { RuleResult } from "../../domains/shared/result";

export type HandoffRead<T> =
  | { readonly kind: "ready"; readonly items: readonly T[] }
  | { readonly kind: "refused" }
  | { readonly kind: "failed" };

export interface DealHandoffContract {
  readonly id: string;
  readonly number: string;
  readonly name: string;
  readonly phase: ContractPhase;
  readonly amount: number | null;
  readonly currency: string;
  readonly signedAt: string | null;
  readonly termStart: string | null;
  readonly termEnd: string | null;
}

export interface DealHandoffProject {
  readonly id: string;
  readonly number: string;
  readonly name: string;
  readonly status: string;
  readonly managerSub: string | null;
  readonly amount: number | null;
  readonly currency: string;
  readonly endsAt: string | null;
}

export interface DealHandoffData {
  readonly contracts: HandoffRead<DealHandoffContract>;
  readonly projects: HandoffRead<DealHandoffProject>;
}

type Source<T> = RuleResult<readonly T[]> | null | undefined;
const iso = (value: Date | null): string | null => value && Number.isFinite(value.getTime()) ? value.toISOString() : null;

function scopedRead<T extends { workspaceId: string; accountId: string; opportunityId: string | null }, R>(
  read: Source<T>, scope: { workspaceId: string; accountId: string; opportunityId: string }, map: (row: T) => R,
): HandoffRead<R> {
  if (!read) return { kind: "failed" };
  if (!read.ok) return { kind: read.violations.some(item => item.field === "authorization") ? "refused" : "failed" };
  return { kind: "ready", items: read.value.filter(row => row.workspaceId === scope.workspaceId
    && row.accountId === scope.accountId && row.opportunityId === scope.opportunityId).map(map) };
}

/** A projection of authorized domain reads, never a substitute for their gates.
 * Customer-wide lists cannot be presented as the current deal's handoff. */
export function buildDealHandoff(input: {
  readonly workspaceId: string;
  readonly accountId: string;
  readonly opportunityId: string;
  readonly contracts: Source<ContractRecord>;
  readonly projects: Source<ProjectRecord>;
  readonly now: Date;
}): DealHandoffData {
  return {
    contracts: scopedRead(input.contracts, input, row => ({
      id: row.id, number: row.contractNo, name: row.name, phase: contractPhase(row, input.now),
      amount: row.totalAmount, currency: row.currency, signedAt: iso(row.signedAt), termStart: iso(row.termStart), termEnd: iso(row.termEnd),
    })),
    projects: scopedRead(input.projects, input, row => ({
      id: row.id, number: row.projectNo, name: row.name, status: row.status, managerSub: row.managerSub,
      amount: row.contractAmount?.amount ?? null, currency: row.contractAmount?.currency ?? row.currency, endsAt: iso(row.endsAt),
    })),
  };
}
