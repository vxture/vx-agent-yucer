import assert from "node:assert/strict";
import { test } from "node:test";
import { businessOperationInputPatch } from "./business-operation-input";

test("an untouched empty named field is submitted; unmentioned optional facts are retained", () => {
  assert.deepEqual(businessOperationInputPatch({ key:"visit.edit", originalTarget:"QA visit", field:"location" }, { targetRef:"QA visit", targetId:"private-id" }, ["location"], true), { targetRef:"QA visit", location:"" });
  assert.deepEqual(businessOperationInputPatch({ key:"account.profile", originalTarget:"QA", fields:["province","employeeCount"] }, { targetRef:"QA", employeeCount:"0" }, ["province","employeeCount","website"], true), { targetRef:"QA", province:"", employeeCount:"0" });
  assert.deepEqual(businessOperationInputPatch({ key:"visit.edit", originalTarget:"QA" }, { targetRef:"QA", durationMinutes:"30", targetId:"private-id" }, ["location","plannedAt","durationMinutes"], true), { targetRef:"QA", durationMinutes:"30" });
});
