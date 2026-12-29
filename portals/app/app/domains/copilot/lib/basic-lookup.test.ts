import assert from "node:assert/strict";
import { test } from "node:test";
import { basicLookupFromInput, isLookupPage } from "./basic-lookup";
test("complete basic requests identify exactly one named or numbered record", () => {
  assert.deepEqual(basicLookupFromInput('\u67e5\u770b\u5ba2\u6237\u201cAcme\u201d\u7684\u5b98\u7f51\u548c\u884c\u4e1a'), { kind: "account", term: "Acme" });
  assert.deepEqual(basicLookupFromInput('\u67e5\u8be2\u5546\u673aOPP-2026-0001\u7684\u9636\u6bb5\u548c\u91d1\u989d'), { kind: "opportunity", term: "OPP-2026-0001" });
  assert.deepEqual(basicLookupFromInput('\u67e5\u8be2\u5ba2\u6237Acme\u7684\u57fa\u672c\u4fe1\u606f'), { kind: "account", term: "Acme" });
  assert.deepEqual(basicLookupFromInput('\u67e5\u8be2\u5546\u673aOPP-00034\u7684\u91d1\u989d'), { kind: "opportunity", term: "OPP-00034" });
  assert.deepEqual(basicLookupFromInput('\u67e5\u8be2acc-0037\u57fa\u672c\u4fe1\u606f'), { kind: "account", term: "ACC-0037" });
});
test("analysis, changes, context-dependent work, multiple subjects and unknown clauses are retained by the task", () => {
  for (const question of [
    '\u67e5\u770b\u5ba2\u6237\u201cAcme\u201d\u7684\u5b98\u7f51\u5e76\u8054\u7f51\u6838\u5b9e',
    '\u67e5\u8be2\u5546\u673aOPP-2026-0001\u7684\u91d1\u989d\u5e76\u4fee\u6539\u4e3a100',
    '\u67e5\u770b\u5ba2\u6237\u201cAcme\u201d\u548c\u201cOther\u201d\u7684\u884c\u4e1a',
    '\u67e5\u770b\u5f53\u524d\u5ba2\u6237\u57fa\u672c\u4fe1\u606f',
    '\u4e0d\u8981\u67e5\u8be2\u5ba2\u6237\u201cAcme\u201d\u7684\u884c\u4e1a',
    '\u67e5\u8be2\u5ba2\u6237Acme\u5e76\u65b0\u5efa\u5546\u673a\u7684\u57fa\u672c\u4fe1\u606f',
  ]) assert.equal(basicLookupFromInput(question), null, question);
});
test("lookup never consumes an explicit task/form/visit link", () => {
  assert.equal(isLookupPage("/copilot", new URLSearchParams("view=lookup")), true);
  for (const binding of ["task", "form", "xyTask", "xyForm", "visit"]) assert.equal(isLookupPage("/copilot", new URLSearchParams(`view=lookup&${binding}=`)), false);
});

for (const [label, kind, number] of [["\u4ea7\u54c1", "product", "PRD-20261228-001"], ["\u65b9\u6848", "solution", "SOL-20261228-001"], ["\u7ec6\u5206\u5e02\u573a", "segment", "SEG-20261228-001"]]) test(`catalog literal reads: ${kind}`, () => {
  for (const [question, term] of [[`\u67e5\u770b${label}\u201cExact name\u201d\u7684\u57fa\u672c\u4fe1\u606f`, "Exact name"], [`\u67e5\u8be2${label}${number}\u7684\u72b6\u6001`, number], [`\u67e5\u8be2${label}\u660e\u786e\u540d\u79f0\u7684\u57fa\u672c\u4fe1\u606f`, "\u660e\u786e\u540d\u79f0"]]) assert.deepEqual(basicLookupFromInput(question!), { kind, term });
  for (const question of [`\u67e5\u770b\u5f53\u524d${label}\u57fa\u672c\u4fe1\u606f`, `\u67e5\u8be2${label}\u201cExact name\u201d\u7684\u57fa\u672c\u4fe1\u606f\u5e76\u4fee\u6539`, `\u67e5\u8be2${label}\u201cA\u201d\u548c\u201cB\u201d\u7684\u72b6\u6001`, `\u67e5\u8be2${label}\u660e\u786e\u540d\u79f0\u5e76\u65b0\u5efa\u7684\u57fa\u672c\u4fe1\u606f`, `\u4e0d\u8981\u67e5\u8be2${label}\u201cA\u201d\u7684\u72b6\u6001`, `\u67e5\u8be2${label}\u201cA\u201d\u7684\u5386\u53f2`, `\u67e5\u8be2${label}\u201cA\u201d\u7684\u57fa\u672c\u4fe1\u606f\u5e76\u8054\u7f51\u6838\u5b9e`]) assert.equal(basicLookupFromInput(question), null, question);
});
