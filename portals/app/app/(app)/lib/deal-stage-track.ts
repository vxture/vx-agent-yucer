import type { StageDefinition } from "../../domains/pipeline/lib/stage";

export interface StageTrackMove {
  readonly fromStage: string | null;
  readonly toStage: string;
  readonly occurredAt: Date;
  readonly reason: string | null;
  readonly exitCheck?: { readonly met: readonly string[]; readonly unmet: readonly string[]; readonly unknown: readonly string[] } | null;
}

/** Closing says how a pursuit ended, never which intervening stages occurred. */
export function selectStageTrack(stage: string, open: boolean, catalog: readonly StageDefinition[], moves: readonly StageTrackMove[]) {
  const stages = [...catalog].filter(item => !item.isTerminal).sort((a, b) => a.sortOrder - b.sortOrder);
  const here = stages.findIndex(item => item.code === stage);
  const chronological = [...moves].filter(move => Number.isFinite(move.occurredAt.getTime())).sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
  return stages.map((definition, index) => {
    const departure = chronological.find(move => move.fromStage === definition.code) ?? null;
    const touched = chronological.some(move => move.fromStage === definition.code || move.toStage === definition.code);
    const state = !open ? touched ? "recorded" : "unknown"
      : index === here ? "current" : here >= 0 && index < here ? "done" : "upcoming";
    return { definition, state, departure } as const;
  });
}
