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

for (const [label,kind] of [["\u7ebf\u7d22","lead"],["\u4fe1\u53f7","signal"]] as const) test(`demand literal reads keep all requested clauses: ${kind}`,()=>{
  for(const [question,term] of [[`\u67e5\u770b${label}\u201cExact name\u201d\u7684\u57fa\u672c\u4fe1\u606f`,"Exact name"],[`\u67e5\u8be2${label}\u660e\u786e\u4e3b\u9898\u7684\u72b6\u6001`,"\u660e\u786e\u4e3b\u9898"],[`\u67e5\u8be2${label}\u201cExact name\u201d\u7684\u6765\u6e90`,"Exact name"],[`\u67e5\u770b${label}\u201cExact name\u201d\u7684\u6458\u8981`,"Exact name"]]) assert.deepEqual(basicLookupFromInput(question!),{kind,term});
  for(const question of [`\u67e5\u8be2\u5f53\u524d${label}\u57fa\u672c\u4fe1\u606f`,`\u67e5\u8be2${label}\u201cA\u201d\u548c\u201cB\u201d\u7684\u72b6\u6001`,`\u67e5\u8be2${label}\u660e\u786e\u4e3b\u9898\u5e76\u4fee\u6539\u7684\u57fa\u672c\u4fe1\u606f`,`\u4e0d\u8981\u67e5\u8be2${label}\u201cA\u201d\u7684\u72b6\u6001`,`\u67e5\u770b${label}\u201cA\u201d\u7684\u6765\u6e90\u5e76\u8054\u7f51`,`\u67e5\u8be2${label}\u201cA\u201d\u7684\u5386\u53f2`,`\u67e5\u8be2${label}\u660e\u786e\u4e3b\u9898\u5e76\u8bc4\u5206\u7684\u72b6\u6001`,`\u67e5\u8be2${label}\u660e\u786e\u4e3b\u9898\u5e76\u8f6c\u6210\u5546\u673a\u7684\u57fa\u672c\u4fe1\u606f`]) assert.equal(basicLookupFromInput(question),null,question);
});
test("lead numbers and known signal identifiers are literal selectors, never fabricated signal numbers",()=>{
 assert.deepEqual(basicLookupFromInput("\u67e5\u8be2\u7ebf\u7d22lead-00001"),{kind:"lead",term:"LEAD-00001"});
 const id="00000000-0000-4000-8000-000000000001";assert.deepEqual(basicLookupFromInput(`\u67e5\u8be2\u4fe1\u53f7${id}`),{kind:"signal",term:id});
 assert.equal(basicLookupFromInput("\u67e5\u8be2\u4fe1\u53f7SIG-00001"),null);
 assert.deepEqual(basicLookupFromInput(`\u67e5\u770b\u4fe1\u53f7\u201c${"x".repeat(255)}\u201d\u7684\u6458\u8981`),{kind:"signal",term:"x".repeat(255)});
});

test("marketing reads are literal and preserve parent versus action identity",()=>{
 for(const [question,input] of [["\u67e5\u8be2\u8425\u9500\u6d3b\u52a8\u201cExact campaign\u201d\u7684\u57fa\u672c\u4fe1\u606f",{kind:"campaign",term:"Exact campaign"}],["\u67e5\u770b\u6d3b\u52a8CAM-QA\u7684\u9884\u7b97",{kind:"campaign",term:"CAM-QA"}],["\u67e5\u8be2\u6d3b\u52a8\u201cExact campaign\u201d\u7684\u6267\u884c\u9879\u201cExact action\u201d\u7684\u72b6\u6001",{kind:"execution",term:"Exact action",parentTerm:"Exact campaign"}],["\u67e5\u770b\u8425\u9500\u6d3b\u52a8CAM-QA\u7684\u6267\u884c\u9879\u660e\u786e\u884c\u52a8\u7684\u57fa\u672c\u4fe1\u606f",{kind:"execution",term:"\u660e\u786e\u884c\u52a8",parentTerm:"CAM-QA"}],["\u67e5\u8be2\u6267\u884c\u9879\u201cExact action\u201d\u7684\u57fa\u672c\u4fe1\u606f",{kind:"execution",term:"Exact action"}] ] as const) assert.deepEqual(basicLookupFromInput(question),input);
 for(const question of ["\u67e5\u8be2\u5f53\u524d\u6d3b\u52a8\u57fa\u672c\u4fe1\u606f","\u67e5\u8be2\u6d3b\u52a8\u201cA\u201d\u548c\u201cB\u201d\u7684\u72b6\u6001","\u67e5\u770b\u6d3b\u52a8\u201cA\u201d\u7684\u9884\u7b97\u5e76\u4fee\u6539","\u67e5\u770b\u6d3b\u52a8\u201cA\u201d\u7684\u4ea7\u51fa\u5206\u6790","\u67e5\u8be2\u6d3b\u52a8\u201cA\u201d\u7684\u6267\u884c\u9879\u201cB\u201d\u5e76\u5b8c\u6210","\u67e5\u8be2\u6267\u884c\u9879\u201cB\u201d\u7684\u9884\u7b97","\u67e5\u8be2\u6d3b\u52a8\u660e\u786e\u540d\u79f0\u5e76\u65b0\u589e\u7684\u57fa\u672c\u4fe1\u606f","\u4e0d\u8981\u67e5\u8be2\u6d3b\u52a8\u201cA\u201d\u7684\u72b6\u6001","\u67e5\u8be2\u6d3b\u52a8\u201cA\u201d\u7684\u6267\u884c\u9879\u5f53\u524d\u884c\u52a8\u7684\u72b6\u6001"]) assert.equal(basicLookupFromInput(question),null,question);
});


test("planning literal reads preserve exact name, year, period and all requested clauses",()=>{
 for(const [q,input] of [["查询战略“Same strategy”的基本信息",{kind:"strategy",term:"Same strategy"}],["查看战略STR-QA的版本",{kind:"strategy",term:"STR-QA"}],["查询销售规划2027年的版本",{kind:"sales_plan",term:"2027"}],["查看销售规划2027",{kind:"sales_plan",term:"2027"}],["查询销售目标2027Q1的目标值",{kind:"sales_target",term:"2027Q1"}]] as const) assert.deepEqual(basicLookupFromInput(q),input);
 for(const q of ["查询当前战略的基本信息","查询战略“A”和“B”的版本","查询销售规划2027并发布","查询销售规划2027的达成分析","查询销售规划明年的版本","查询销售目标2027Q1并修改的基本信息","查询战略“A”的目标值","查询销售目标2027的版本","不要查询销售规划2027","查看销售规划1999"]) assert.equal(basicLookupFromInput(q),null,q);
});


test("delivery literal reads keep exact object, original identifiers and explicit instalment project",()=>{
 for(const [q,v] of [["查询拜访“Same visit”的基本信息",{kind:"visit",term:"Same visit"}],["查看合同CTR-ONE的金额",{kind:"contract",term:"CTR-ONE"}],["查看交付项目“Same project”的状态",{kind:"project",term:"Same project"}],["查询项目“Same project”的回款计划第1期的金额",{kind:"instalment",term:"1",parentTerm:"Same project"}],["查询回款计划第1期的状态",{kind:"instalment",term:"1"}],["查询回款计划1",{kind:"instalment",term:"1"}]] as const)assert.deepEqual(basicLookupFromInput(q),v);
 for(const q of ["查询当前合同的基本信息","查询合同“A”和“B”的状态","查看项目“A”的回款分析","查询项目“A”的回款计划第1期并收款","查询回款计划全部的状态","不要查询拜访“A”的基本信息","查询拜访“A”的金额","查询合同“A”的金额并修改","查询项目当前项目的回款计划第1期"])assert.equal(basicLookupFromInput(q),null,q);
});
