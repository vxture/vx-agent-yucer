import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { businessPageHref } from "./business-route";

test("business destinations resolve through registered pages and supported selectors", () => {
  const id = "10000000-0000-4000-8000-000000000001";
  const routes = [
    ["account", `/account/${id}`, "account/[id]"],
    ["opportunity", `/pipeline/${id}`, "pipeline/[id]"],
    ["strategy", `/strategy/${id}`, "strategy/[id]"],
    ["segment", `/segment/${id}`, "segment/[id]"],
    ["solution", `/solution?solution=${id}`, "solution"],
    ["project", `/delivery?project=${id}`, "delivery"],
    ["product", "/catalog", "catalog"],
    ["campaign", `/campaign?focus=${id}`, "campaign"],
    ["execution", `/campaign/new?execution=${id}`, "campaign/new"],
    ["lead", `/lead?focus=${id}`, "lead"],
    ["signal", `/signal?focus=${id}`, "signal"],
    ["funnel", "/funnel", "funnel"],
    ["sales_plan", "/planning", "planning"],
  ];
  for (const [module, expected, page] of routes) {
    assert.equal(businessPageHref(module!, id), expected);
    assert.ok(existsSync(fileURLToPath(new URL(`../../../(app)/${page}/page.tsx`, import.meta.url))), `${module} destination exists`);
  }
  assert.equal(businessPageHref("sales_plan", id, { year: 2027 }), "/planning?year=2027");
  assert.equal(businessPageHref("sales_plan", id, { year: "2027&other=1" }), "/planning");
  assert.equal(businessPageHref("solution", "unsafe&selection"), "/solution?solution=unsafe%26selection");
  assert.equal(businessPageHref("unregistered", id), null);
});

test("business creation uses each module's actual creation route", () => {
  assert.equal(businessPageHref("campaign", undefined, { create: true }), "/campaign/create");
  assert.equal(businessPageHref("execution", undefined, { create: true }), "/campaign/new");
  assert.equal(businessPageHref("solution", undefined, { create: true }), "/solution/new");
  assert.equal(businessPageHref("product", undefined, { create: true }), "/catalog/new");
  assert.equal(businessPageHref("project", undefined, { create: true }), "/delivery/project");
});
