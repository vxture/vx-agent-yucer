import { test } from "node:test";
import assert from "node:assert/strict";
import { copilotRoute } from "./copilot-route";

test("a formal visit owns the workspace even when its account and opportunity context are present", () => {
  for (const visit of ["new", "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee"]) {
    for (const extra of ["", "&account=customer", "&account=customer&opportunity=deal", "&account=customer&mode=visit", "&view=proposals"]) {
      assert.equal(copilotRoute("/copilot", new URLSearchParams(`visit=${visit}${extra}`)), "visit");
    }
  }
});

test("standard tasks, legacy business entry and judgement routes retain their own shell composition", () => {
  assert.equal(copilotRoute("/copilot", new URLSearchParams("task=private-task")), "workspace");
  for (const query of ["account=customer", "opportunity=deal", "view=proposals", "ask=question", "thread=old", "mode=legacy"]) {
    assert.equal(copilotRoute("/copilot", new URLSearchParams(query)), "legacy");
  }
  assert.equal(copilotRoute("/copilot", new URLSearchParams("visit=new&view=judgements")), "today");
  assert.equal(copilotRoute("/copilot/today", new URLSearchParams()), "today");
  assert.equal(copilotRoute("/account/customer", new URLSearchParams("visit=new")), "other");
});
