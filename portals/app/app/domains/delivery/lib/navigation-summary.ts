import { fromMinor, toMinor } from "../../shared/money";
import type { InstalmentRecord, MilestoneRecord, ProjectRecord } from "../store";
import { deriveProjectHealth, isOverdue } from "./revenue";

/** Live facts only; neither overdue state nor project health is written here. */
export function deliveryNavigationStats(projects: readonly ProjectRecord[], milestones: readonly MilestoneRecord[], instalments: readonly InstalmentRecord[], now: Date) {
  const valid = projects.filter(p => p.status !== "cancelled");
  const open = valid.filter(p => !["delivered", "closed"].includes(p.status));
  const byProject = <T extends {projectId: string}>(rows: readonly T[]) => {
    const groups = new Map<string, T[]>();
    for (const row of rows) { const held = groups.get(row.projectId) ?? []; held.push(row); groups.set(row.projectId, held); }
    return groups;
  };
  const gates = byProject(milestones), receipts = byProject(instalments);
  let delayed = 0, atRisk = 0;
  for (const project of open) {
    const steps = gates.get(project.id) ?? [];
    if (steps.some(m => m.status !== "done" && (m.status === "missed" || m.dueAt !== null && m.dueAt.getTime() < now.getTime()))) delayed++;
    const health = deriveProjectHealth({reported: project.health, milestones: steps, instalments: receipts.get(project.id) ?? [], now});
    if (health.ok && health.value.health !== "green") atRisk++;
  }
  return {total: valid.length, open: open.length, planning: open.filter(p => p.status === "planning").length,
    active: open.filter(p => p.status === "active").length, onHold: open.filter(p => p.status === "on_hold").length, delayed, atRisk};
}

/** The unit is an instalment, with monetary facts kept separate by currency. */
export function collectionNavigationStats(instalments: readonly InstalmentRecord[], now: Date) {
  const valid = instalments.filter(i => i.status !== "written_off");
  const open = valid.filter(i => i.status !== "settled");
  const overdue = open.filter(i => i.status === "overdue" || isOverdue(i, now));
  const late = new Set(overdue.map(i => i.id));
  const sums = new Map<string, {outstanding: number; overdue: number}>();
  for (const inst of open) {
    const currency = inst.plannedAmount.currency;
    const held = sums.get(currency) ?? {outstanding: 0, overdue: 0};
    const amount = toMinor(inst.plannedAmount.amount);
    held.outstanding += amount;
    if (late.has(inst.id)) held.overdue += amount;
    sums.set(currency, held);
  }
  return {total: valid.length, open: open.length, overdue: overdue.length, undated: open.filter(i => i.dueAt === null).length,
    amounts: [...sums].sort(([a], [b]) => a.localeCompare(b)).map(([currency, v]) => ({currency, outstanding: fromMinor(v.outstanding), overdue: fromMinor(v.overdue)}))};
}
