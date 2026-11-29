import { test } from "node:test";
import assert from "node:assert/strict";
import { campaignBacklog, campaignWonOutcome, filterCampaigns, type CampaignWorkspaceRow } from "./campaign-workspace";
import { relateSignalFocus } from "./signal-inbox";
import type { SignalRecord } from "../../domains/signal/store";

const row = (id: string, status: string, total: number | null = 3): CampaignWorkspaceRow => ({ id, status, name: id, campaignNo: id, channel: null,
  ownerSub: null, startsAt: null, endsAt: null, planId: null, planName: null, segmentId: null, segmentName: null,
  budget: null, currency: "CNY", done: total === null ? null : 1, skipped: total === null ? null : 1, total,
  executions: [], leads: null, opportunities: null, wonAmounts: [], returnOnBudget: null });

test("campaign backlog excludes resolved tasks and ended campaigns without treating unavailable as zero", () => {
  const running = row("active", "running"), unknown = row("unknown", "running", null), done = row("ended", "completed"), skipped = row("resolved", "paused", 2);
  assert.equal(campaignBacklog(running), 1);
  assert.equal(campaignBacklog(unknown), null);
  assert.deepEqual(filterCampaigns([running, unknown, done, skipped], "attention", "").map(r => r.id), ["active"]);
});
test("campaign status and readable search compose, and the all scope restores the collection", () => {
  const rows = [row("a", "draft"), row("b", "scheduled"), { ...row("c", "running"), planName: "Retail expansion" }, row("d", "cancelled")];
  assert.equal(filterCampaigns(rows, "upcoming", "").length, 2);
  assert.equal(filterCampaigns(rows, "running", "RETAIL").length, 1);
  assert.equal(filterCampaigns(rows, "all", "").length, 4);
  assert.equal(filterCampaigns(rows, "closed", "").length, 1);
});
test("campaign revenue follows visible attributed deals and keeps unknown or mixed amounts out of its ratio", () => {
  const budget = { amount: 100, currency: "CNY" };
  const deal = (campaignId: string, amount: number | null, currency = "CNY", status = "won") => ({campaignId,status,amount:amount === null ? null : {amount,currency}});
  const visible = [deal("a", 40), deal("a", 10), deal("a", 1000, "CNY", "open"), deal("b", 900)];
  assert.deepEqual(campaignWonOutcome("a",budget,"CNY",visible), {wonAmounts:[{amount:50,currency:"CNY"}],missingWonAmounts:0,returnOnBudget:.5});
  assert.equal(campaignWonOutcome("a",budget,"CNY",null).returnOnBudget,null);
  assert.equal(campaignWonOutcome("a",budget,"CNY",[]).returnOnBudget,0);
  assert.equal(campaignWonOutcome("a",budget,"CNY",[...visible,deal("a",1,"USD")]).returnOnBudget,null);
  const incomplete = campaignWonOutcome("a",budget,"CNY",[...visible,deal("a",null)]);
  assert.equal(incomplete.missingWonAmounts,1);
  assert.equal(incomplete.returnOnBudget,null);
  assert.equal(incomplete.wonAmounts[0]!.amount,50);
});
test("focus uses visible customer identities and current roster, never name guesses or historical targeting", () => {
  const signal = { id: "signal", accountId: "account", targeting: "product_domain", payload: {}, score: 70 } as SignalRecord;
  const accounts = [{ id: "account", name: "Customer", segmentId: "market" }], markets = new Map([["market", "Retail"]]);
  assert.deepEqual(relateSignalFocus([signal], accounts, new Set(["account"]), markets).signal, { kind: "named", name: "Customer" });
  assert.deepEqual(relateSignalFocus([signal], accounts, new Set(), markets).signal, { kind: "domain", name: "Retail" });
  assert.deepEqual(relateSignalFocus([signal], [], new Set(["account"]), markets).signal, { kind: "none", name: null });
  assert.equal(signal.targeting, "product_domain");
  assert.equal(signal.score, 70);
});
