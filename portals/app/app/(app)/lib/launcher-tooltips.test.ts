import { test } from "node:test";
import assert from "node:assert/strict";
import { opportunityAmountMetrics, withLauncherTooltips } from "./launcher-tooltips";
import { LAUNCHER_TOOLTIP_TEXT as text } from "./messages";
import type { BoardModuleCard } from "./board";

test("execution tooltip separates pending and total with a real zero and keeps supplied facts", () => {
  const modules: Record<string, BoardModuleCard> = {
    winLossReview: {metrics:[{label:"pending / closed",value:"0",total:10,tone:"good"}]},
    strategy: {metrics:[{label:"current",value:"2"}]},
  };
  const result = withLauncherTooltips(modules, text, {strategy:[{label:text.pendingStrategies,value:"1",tone:"warn"}]});
  assert.deepEqual(result.winLossReview.tooltip?.rows, [
    {label:text.labels.winLossReview,value:"0",tone:"good",emphasis:true},
    {label:text.totals.winLossReview,value:"10"},
  ]);
  assert.equal(result.strategy.tooltip?.rows[1].tone,"warn");
  assert.equal(modules.strategy.tooltip,undefined,"composition must not mutate cached module facts");
});

test("unavailable and denied data cannot acquire a fabricated tooltip from extra facts", () => {
  const modules: Record<string, BoardModuleCard> = {signal:{metrics:[],unavailable:true},account:{metrics:[]}};
  const result=withLauncherTooltips(modules,text,{signal:[{label:"private",value:"12"}],account:[{label:"private",value:"9"}]});
  assert.equal(result.signal.tooltip,undefined);
  assert.equal(result.account.tooltip,undefined);
});

test("existing rich tooltips, period/currency context and honest empty-state hints survive", () => {
  const rich={rows:[{label:"overdue",value:"1",tone:"bad" as const}],note:"Currencies stay separate"};
  const result=withLauncherTooltips({delivery:{metrics:[],tooltip:rich},
    planning:{metrics:[{label:"Y2027 CNY",value:"9600"},{label:"Y2027 USD",value:"20"}]},
    funnel:{metrics:[],hint:"No sample"}},text);
  assert.equal(result.delivery.tooltip,rich);
  assert.deepEqual(result.planning.tooltip?.rows.map(r=>r.label),["Y2027 CNY","Y2027 USD"]);
  assert.equal(result.funnel.tooltip?.description,"No sample");
  assert.deepEqual(result.funnel.tooltip?.rows,[]);
});

test("opportunity money stays separate by currency, uses cents and does not invent unknown values", () => {
  assert.deepEqual(opportunityAmountMetrics([{amount:{amount:.1,currency:"CNY"}},{amount:{amount:.2,currency:"CNY"}},
    {amount:{amount:20,currency:"USD"}},{amount:null}],"Value","en-US"),[
    {label:"Value (CNY)",value:"0.30"},{label:"Value (USD)",value:"20.00"},
  ]);
  assert.deepEqual(opportunityAmountMetrics([{amount:null}],"Value","en-US"),[]);
});
