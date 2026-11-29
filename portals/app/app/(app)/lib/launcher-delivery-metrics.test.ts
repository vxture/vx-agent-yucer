import {test} from "node:test";
import assert from "node:assert/strict";
import {collectionLauncherCard, deliveryLauncherCard} from "./launcher-delivery-metrics";
import {LAUNCHER_DELIVERY_TEXT as text} from "./messages";

test("delivery entry uses valid projects and explains units, stages and overlapping risks", () => {
  const card=deliveryLauncherCard({total:5,open:3,planning:1,active:1,onHold:1,delayed:1,atRisk:2},text,"zh-CN");
  assert.deepEqual(card.metrics,[{value:"3",total:5,label:text.deliveryRatio,tone:"info"}]);
  assert.ok(card.tooltip?.description?.includes(text.deliveryRule));
  assert.equal(card.tooltip?.rows.find(r=>r.label===text.atRisk)?.value,"2");
  assert.equal(card.tooltip?.rows.find(r=>r.label===text.delayed)?.tone,"warn");
});

test("collection entry keeps currency amounts and count meaning in the tooltip, with overdue priority", () => {
  const card=collectionLauncherCard({total:5,open:3,overdue:1,undated:1,amounts:[{currency:"CNY",outstanding:10.3,overdue:.1},{currency:"USD",outstanding:20,overdue:0}]},text,"zh-CN");
  assert.deepEqual(card.metrics,[{value:"3",total:5,label:text.collectionRatio,tone:"bad"}]);
  assert.deepEqual(card.tooltip?.rows.filter(r=>r.label===text.outstandingAmount).map(r=>r.value),["10.30 CNY","20.00 USD"]);
  assert.equal(card.tooltip?.rows.find(r=>r.label===text.undated)?.value,"1");
  const empty=collectionLauncherCard({total:0,open:0,overdue:0,undated:0,amounts:[]},text,"en-US");
  assert.deepEqual(empty.metrics,[{value:"0",total:0,label:text.collectionRatio,tone:"good"}]);
  assert.equal(empty.tooltip?.rows.some(r=>r.label===text.outstandingAmount),false,"no invented currency when no receivable exists");
});
