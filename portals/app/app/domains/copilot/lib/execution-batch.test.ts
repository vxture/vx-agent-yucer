import assert from "node:assert/strict";
import { test } from "node:test";
import { isConfirmedSaveBatch } from "./execution-batch";

test("only the original fully confirmed distinct-existing-target save grant is atomic", () => {
  const grant = { stepIds: ["a", "b"], confirmedIds: ["a", "b"] };
  const steps = [
    { id: "a", operation: "save", form: { module: "segment", targetId: "one" } },
    { id: "b", operation: "save", form: { module: "solution", targetId: "two" } },
  ];
  assert.equal(isConfirmedSaveBatch(grant, steps), true);
  assert.equal(isConfirmedSaveBatch({ ...grant, confirmedIds: ["a"] }, steps), false);
  assert.equal(isConfirmedSaveBatch(grant, steps.slice(0, 1)), false);
  assert.equal(isConfirmedSaveBatch(grant, [steps[0]!, { ...steps[1]!, form: { module: "solution", targetId: null } }]), false);
  assert.equal(isConfirmedSaveBatch(grant, [steps[0]!, { ...steps[1]!, operation: "publish" }]), false);
  assert.equal(isConfirmedSaveBatch(grant, [steps[0]!, { ...steps[1]!, form: steps[0]!.form }]), false);
});
