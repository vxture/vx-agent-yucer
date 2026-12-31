import assert from "node:assert/strict";
import { test } from "node:test";
import { getDictionary } from "./i18n/dictionary";
import { lookupChoiceTitle, lookupChoiceMore, lookupStrategyVersionText } from "./lookup-choice-label";

for (const locale of ["zh-CN", "en-US"] as const) test(`${locale}: choice labels distinguish the record, parent and complete source`, () => {
  const m=getDictionary(locale), T=m.BASIC_LOOKUP_TEXT, D=m.DELIVERY_LOOKUP_TEXT, P=m.PLANNING_LOOKUP_TEXT;
  assert.equal(lookupChoiceTitle("account",undefined,m),T.choose);
  assert.equal(lookupChoiceTitle("execution","parent",m),T.chooseParent);
  assert.equal(lookupChoiceTitle("instalment","parent",m),D.chooseParent);
  for(const kind of ["visit","contract","project","instalment"] as const)assert.equal(lookupChoiceMore(kind,undefined,m),D.more);
  assert.equal(lookupChoiceMore("sales_target",undefined,m),P.moreTargets);
  assert.equal(lookupChoiceMore("signal",undefined,m),T.moreSignals);
  assert.equal(lookupChoiceMore("execution",undefined,m),T.moreExecutions);
  assert.equal(lookupChoiceMore("execution","parent",m),T.more);
  assert.equal(lookupChoiceMore("account",undefined,m),T.more);
  assert.equal(lookupStrategyVersionText(undefined,m),"");assert.equal(lookupStrategyVersionText(null,m),P.draft);
  assert.equal(lookupStrategyVersionText(3,m),P.version(3));
});
