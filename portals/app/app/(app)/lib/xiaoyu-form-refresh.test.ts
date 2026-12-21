import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeFormFields } from "../../domains/copilot/lib/business-form";
import { refreshTaskFormFields } from "./xiaoyu-form-refresh";

test("accepted researched draft replaces untouched old customer inputs without a refresh or a write", () => {
  const previous = { name: "Original shorthand", website: "" };
  const next = { name: "Confirmed Company", website: "https://confirmed.example/", creditCode: "91610131634021401M" };
  const result = refreshTaskFormFields(previous, previous, next);
  assert.deepEqual(mergeFormFields(previous, result.patch), next);
  assert.deepEqual(result.baseline, next); assert.equal(result.dirty, false);
});
test("unsaved human text and ordered relations survive another accepted server revision", () => {
  const previous = { name: "Old", website: "", childLinks: ["a"], plan: { objective: "Old", note: "Initial" } };
  const current = { ...previous, website: "https://human.example/", childLinks: ["b", "a"], plan: { ...previous.plan, note: "Human note" } };
  const incoming = { name: "Confirmed", website: "https://model.example/", childLinks: ["c"], plan: { objective: "New objective", note: "Model note" } };
  const result = refreshTaskFormFields(current, previous, incoming), values = mergeFormFields(current, result.patch);
  assert.deepEqual(values, { name: "Confirmed", website: "https://human.example/", childLinks: ["b", "a"], plan: { objective: "New objective", note: "Human note" } });
  assert.deepEqual(result.baseline, incoming); assert.equal(result.dirty, true);
  assert.deepEqual(previous.childLinks, ["a"]); assert.equal(current.plan.objective, "Old");
});
test("removed untouched values clear while an independently edited value remains dirty", () => {
  const previous = { name: "Company", website: "https://old.example/", employeeCount: 5 };
  const result = refreshTaskFormFields({ ...previous, employeeCount: 6 }, previous, { name: "Company" });
  assert.deepEqual(mergeFormFields(previous, result.patch), { ...previous, website: null });
  assert.deepEqual(result.baseline, { name: "Company", website: null, employeeCount: null });
  assert.equal(result.dirty, true);
});
