import { test } from "node:test";
import assert from "node:assert/strict";
import { routePageContext } from "../../domains/copilot/lib/page-context";
import { conversationRoute } from "./xiaoyu-conversation-route";
import {
  dealWorkspaceFromLocation, dealWorkspaceHashTarget, dealWorkspaceHref, normalizedDealWorkspaceAnchor, resolveDealWorkspace,
  WORKSPACE_STEPS, WORKSPACE_VIEWS, dealWorkspaceAnchorFromLocation,
} from "./deal-workspace";

test("existing details and malformed routes retain a safe overview default", () => {
  for (const query of [{}, { view: "unknown" }, { view: ["progress", "analysis"] }]) {
    assert.deepEqual(resolveDealWorkspace(query), { view: "analysis", step: null });
  }
  assert.deepEqual(resolveDealWorkspace({ view: "progress", step: ["feedback", "history"] }), { view: "progress", step: null });
});

test("five main areas round trip without inheriting workflow editing actions", () => {
  assert.deepEqual(WORKSPACE_VIEWS, ["analysis", "discovery", "strategy", "progress", "business"]);
  for (const view of WORKSPACE_VIEWS) {
    const url = new URL(dealWorkspaceHref("opp_1", view), "http://localhost");
    assert.deepEqual(dealWorkspaceFromLocation(url.search, url.hash), { view, step: null });
    assert.equal(url.searchParams.has("step"), false);
    assert.equal(url.hash, "");
  }
});

test("legacy progress-plan and visit links retain a target inside progression", () => {
  assert.deepEqual(resolveDealWorkspace({ view: "progress", step: "plan" }), { view: "progress", step: "plan" });
  assert.equal(dealWorkspaceHref("opp_1", "progress", "plan"), "/pipeline/opp_1?view=progress#progress");
  assert.equal(dealWorkspaceHref("opp_1", "progress"), "/pipeline/opp_1?view=progress");
  for (const step of WORKSPACE_STEPS) {
    assert.deepEqual(dealWorkspaceFromLocation(`?view=progress&step=${step}`), { view: "progress", step });
  }
});

test("old panel anchors reveal the main area owning each content block", () => {
  const expected = {
    reasons: "discovery", process: "strategy", "buying-roles-panel": "strategy", progress: "progress", "deal-commitments": "progress",
    competition: "strategy", comms: "progress", "deal-roster": "business", "deal-history": "business", "deal-terms": "business", "deal-visits": "progress", "deal-solution": "discovery", verdict: "analysis", "deal-review": "analysis",
  } as const;
  for (const [hash, view] of Object.entries(expected)) {
    const actual = dealWorkspaceFromLocation("?view=business&step=feedback", `#${hash}`);
    assert.deepEqual(actual, { view, step: null });
  }
  assert.deepEqual(dealWorkspaceHashTarget("#buying%2Droles-panel"), { view: "strategy", step: null });
});

test("unknown, malformed and inherited-property hashes cannot override an explicit section", () => {
  for (const hash of ["#unrelated", "#deal-dossier", "#%zz", "#constructor", "#toString", "#__proto__"]) {
    assert.equal(dealWorkspaceHashTarget(hash), null);
    assert.equal(normalizedDealWorkspaceAnchor(hash), null);
    assert.deepEqual(dealWorkspaceFromLocation("?view=competition", hash), { view: "strategy", step: null });
  }
});

test("legacy quote and promise links select their new section and scroll to a real canonical anchor", () => {
  for (const [hash, anchor, view] of [["#quote", "deal-roster", "business"], ["#change-history", "deal-commitments", "progress"]] as const) {
    assert.equal(normalizedDealWorkspaceAnchor(hash), anchor);
    assert.deepEqual(dealWorkspaceFromLocation("?view=progress&step=prepare", hash), { view, step: null });
    assert.deepEqual(dealWorkspaceHashTarget(hash), dealWorkspaceHashTarget(`#${anchor}`));
  }
  assert.equal(normalizedDealWorkspaceAnchor("#change%2Dhistory"), "deal-commitments");
  assert.equal(normalizedDealWorkspaceAnchor("#comms"), "comms");
  assert.deepEqual(dealWorkspaceFromLocation("?view=progress&step=prepare", "#comms"), { view: "progress", step: null });
});

test("switching sections preserves unrelated and repeated filters while removing stale routing values", () => {
  const search = "period=2026Q4&focus=buyer&focus=budget&view=analysis&step=plan&step=history";
  const href = dealWorkspaceHref("opp_1", "progress", "feedback", search);
  assert.equal(href, "/pipeline/opp_1?period=2026Q4&focus=buyer&focus=budget&view=progress&step=feedback");
  assert.equal(dealWorkspaceHref("opp_1", "analysis", "history", href.split("?")[1]), "/pipeline/opp_1?period=2026Q4&focus=buyer&focus=budget");
  assert.equal(dealWorkspaceHref("opp_1", "discovery", "history", href.split("?")[1]), "/pipeline/opp_1?period=2026Q4&focus=buyer&focus=budget&view=discovery");
});

test("browser routing treats duplicate view and step keys like server searchParams", () => {
  assert.deepEqual(dealWorkspaceFromLocation("?view=business&view=competition"), { view: "analysis", step: null });
  assert.deepEqual(dealWorkspaceFromLocation("?view=progress&step=history&step=prepare"), { view: "progress", step: null });
});

test("opportunity identity cannot inject another path, query or fragment", () => {
  assert.equal(dealWorkspaceHref("id/?view=other#evidence", "analysis"), "/pipeline/id%2F%3Fview%3Dother%23evidence");
});

test("section changes preserve the assistant conversation scope and current opportunity identity", () => {
  const id = "d0000000-0000-4000-a000-000000000004";
  for (const view of WORKSPACE_VIEWS) {
    const url = new URL(dealWorkspaceHref(id, view, "history", "period=2026Q4"), "http://localhost");
    assert.deepEqual(conversationRoute(url.pathname, url.search), { scope: "pipeline", taskId: null, explicit: false });
    assert.deepEqual(routePageContext(url.pathname, url.search)?.object, { kind: "opportunity", id });
  }
});

test("legacy steps locate concrete sections and feedback alone opens editing", () => {
  for (const [step, anchor] of [["plan", "progress"], ["prepare", "deal-visits"], ["history", "comms"]] as const) {
    assert.equal(dealWorkspaceAnchorFromLocation(`?view=progress&step=${step}`), anchor);
    assert.equal(dealWorkspaceHref("opp_1", "progress", step), `/pipeline/opp_1?view=progress#${anchor}`);
  }
  assert.equal(dealWorkspaceAnchorFromLocation("?view=plan"), "progress");
  assert.equal(dealWorkspaceAnchorFromLocation("?view=competition"), "competition");
  assert.equal(dealWorkspaceHref("opp_1", "competition"), "/pipeline/opp_1?view=strategy#competition");
  assert.deepEqual(dealWorkspaceHashTarget("#deal-feedback"), { view: "progress", step: "feedback" });
  assert.deepEqual(dealWorkspaceFromLocation("?view=progress&step=feedback", "#comms"), { view: "progress", step: null });
  assert.deepEqual(dealWorkspaceFromLocation("?view=progress&step=history&step=feedback"), { view: "progress", step: null });
  assert.equal(dealWorkspaceAnchorFromLocation("?view=progress&step=history&step=feedback"), null);
  assert.equal(dealWorkspaceHref("opp_1", "progress", undefined, "view=progress&step=feedback"), "/pipeline/opp_1?view=progress");
});
