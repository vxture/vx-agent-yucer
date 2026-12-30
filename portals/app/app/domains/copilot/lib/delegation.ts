import { isAutonomyMode, type AutonomyMode } from "./autonomy";
const rank: Record<AutonomyMode, number> = { ask_always: 0, ask_high_risk: 1, autonomous: 2 };
export const narrowerMode = (...modes: AutonomyMode[]): AutonomyMode => modes.reduce((a, b) => rank[a] < rank[b] ? a : b, "autonomous");
export interface MemberDelegation { mode: AutonomyMode; revision: number; updatedAt: Date }
export interface DelegationView {
  selected: AutonomyMode;
  effective: AutonomyMode;
  ceiling: AutonomyMode;
  revision: number;
  canDelegate: boolean;
}
export function delegationView(member: MemberDelegation | null, ceiling: AutonomyMode, allowed: boolean): DelegationView {
  const selected = member?.mode ?? "ask_always";
  return { selected, effective: allowed ? narrowerMode(selected, ceiling) : "ask_always", ceiling, revision: member?.revision ?? 0, canDelegate: allowed && ceiling !== "ask_always" };
}
export function readDelegationMode(value: unknown): AutonomyMode {
  if (typeof value !== "string" || !isAutonomyMode(value)) throw Error("unknown_autonomy_mode");
  return value;
}
/** An upgrade never retroactively authorizes an old grant or a restored queue. */
export function effectiveGrantMode(input: { grantMode: AutonomyMode; createdAt: Date; member: MemberDelegation | null; ceiling: { mode: AutonomyMode; updatedAt: Date } | null; allowed: boolean }): AutonomyMode {
  if (!input.member || !input.ceiling || !input.allowed) return "ask_always";
  if (input.member.updatedAt > input.createdAt || input.ceiling.updatedAt > input.createdAt) throw Error("delegation_changed");
  return narrowerMode(input.grantMode, input.member.mode, input.ceiling.mode);
}
