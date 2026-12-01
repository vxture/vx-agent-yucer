import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_STAGE_DEFINITIONS } from "../../domains/pipeline/lib/stage";
import { selectStageTrack, type StageTrackMove } from "./deal-stage-track";

test("lost and abandoned pursuits with no journal never imply stage completion", () => {
  for (const stage of ["lost", "qualify"]) {
    const rows = selectStageTrack(stage, false, DEFAULT_STAGE_DEFINITIONS, []);
    assert.ok(rows.length > 1);
    assert.ok(rows.every(row => row.state === "unknown" && row.departure === null));
    assert.equal(rows.some(row => row.definition.isTerminal), false);
  }
});

test("a closed pursuit records actual jump endpoints without inventing skipped stages or exit snapshots", () => {
  const stages = DEFAULT_STAGE_DEFINITIONS.filter(stage => !stage.isTerminal).sort((a, b) => a.sortOrder - b.sortOrder);
  const first = stages[0].code, skipped = stages[1].code, later = stages[2].code;
  const moves: StageTrackMove[] = [
    { fromStage: later, toStage: "lost", occurredAt: new Date("2026-12-02T12:00:00Z"), reason: "Budget withdrawn", exitCheck: null },
    { fromStage: first, toStage: later, occurredAt: new Date("2026-12-01T12:00:00Z"), reason: "Direct evaluation", exitCheck: { met: ["scope"], unmet: ["budget"], unknown: [] } },
  ];
  const rows = selectStageTrack("lost", false, DEFAULT_STAGE_DEFINITIONS, moves);
  assert.equal(rows.find(row => row.definition.code === first)?.state, "recorded");
  assert.equal(rows.find(row => row.definition.code === later)?.state, "recorded");
  assert.equal(rows.find(row => row.definition.code === skipped)?.state, "unknown");
  assert.deepEqual(rows.find(row => row.definition.code === first)?.departure?.exitCheck?.unmet, ["budget"]);
  assert.equal(rows.find(row => row.definition.code === later)?.departure?.exitCheck, null);
  assert.equal(rows.some(row => row.state === "done" || row.state === "current"), false);
});
