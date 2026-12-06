type BatchStep = {
  id: string;
  operation: string;
  form?: { module: string; targetId: string | null };
};

/** Batch semantics follow the original immutable authorization and proposals,
 * including recovery through an individual-step API request. */
export function isConfirmedSaveBatch(
  grant: { stepIds: string[]; confirmedIds: string[] },
  steps: BatchStep[],
): boolean {
  if (grant.stepIds.length < 2 || grant.stepIds.length > 20 ||
    !grant.stepIds.every(id => grant.confirmedIds.includes(id))) return false;
  const targets = new Set<string>();
  for (const id of grant.stepIds) {
    const step = steps.find(row => row.id === id);
    if (!step || step.operation !== "save" || !step.form?.targetId) return false;
    targets.add(`${step.form.module}:${step.form.targetId}`);
  }
  return targets.size === grant.stepIds.length;
}
