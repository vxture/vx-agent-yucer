import { test } from "node:test";
import assert from "node:assert/strict";
import { campaignDraftFromInput, campaignSuggestionPatch, emptyCampaignCreation, isCampaignCreation, mergeCampaignSuggestions, validCampaignDay } from "./creation";
const choices = { plans: [{ id: "p", name: "Spring plan", targetIds: ["s"] }], segments: [{ id: "s", name: "Retail" }, { id: "other", name: "Other" }], members: [{ sub: "alice", name: "Alex" }, { sub: "inactive", name: "Former", active: false }] };
test("explicit campaign facts fill immediately without inventing unknown arrangements", () => {
  const d = campaignDraftFromInput("新增活动；名称：Spring exchange；编号：CAMP-QA；渠道：线上研讨会；预算：1.5万；币种：人民币；开始日期：2027-03-10；负责人：Alex");
  assert.equal(d.literalOnly, true); assert.deepEqual(d.patch, { name: "Spring exchange", campaignNo: "CAMP-QA", channel: "webinar", budget: "15000", currency: "CNY", startsAt: "2027-03-10", ownerName: "Alex" });
  assert.equal(campaignDraftFromInput("新增活动 春季交流会").patch.name, "春季交流会");
  const bad = campaignDraftFromInput("名称：交流；开始日期：明天；结束日期：2027-02-29；预算：未定");
  assert.equal(bad.patch.startsAt, ""); assert.equal(bad.patch.endsAt, ""); assert.equal(bad.patch.budget, ""); assert.equal(bad.unresolved, true);
  assert.equal(validCampaignDay("2028-02-29"), true); assert.equal(validCampaignDay("2027-02-29"), false);
});
test("only exact unique available references become IDs; missing optional links remain empty", () => {
  const found = mergeCampaignSuggestions(emptyCampaignCreation, { planName: "Spring plan", segmentName: "Retail", ownerName: "Alex" }, new Set(), choices);
  assert.equal(found.planId, "p"); assert.equal(found.segmentId, "s"); assert.equal(found.ownerSub, "alice");
  const unavailable = mergeCampaignSuggestions(found, { segmentName: "Other", ownerName: "Former" }, new Set(), choices);
  assert.equal(unavailable.segmentId, ""); assert.equal(unavailable.ownerSub, "");
  const duplicate = mergeCampaignSuggestions(emptyCampaignCreation, { ownerName: "Alex", planId: "foreign" }, new Set(), { ...choices, members: [...choices.members, { sub: "bob", name: "Alex" }] });
  assert.equal(duplicate.ownerSub, ""); assert.equal(duplicate.planId, "");
});
test("in-flight corrections and clears beat replies; later extraction protects earlier manual choices", () => {
  const current = { ...emptyCampaignCreation, name: "Human name", channel: "", ownerSub: "alice" };
  const next = mergeCampaignSuggestions(current, { name: "Late", channel: "event", ownerName: "Former", budget: "1200" }, new Set(["name", "channel", "ownerSub"]), choices);
  assert.equal(next.name, current.name); assert.equal(next.channel, ""); assert.equal(next.ownerSub, "alice"); assert.equal(next.budget, "1200");
  const raw = '{"fields":{"name":"Exchange","channel":"线上研讨会","ownerName":"Alex","startsAt":"2027-03-10","planId":"p","budget":"9000","status":"running"}}';
  assert.deepEqual(campaignSuggestionPatch(raw, "Exchange 线上研讨会 Alex", ["name", "ownerSub"]), { channel: "webinar" });
});
test("only explicit simple campaign creation takes the fast route", () => {
  for (const text of ["新增活动；名称：Spring", "创建营销活动 春季交流", "Add a campaign for retailers"]) assert.equal(isCampaignCreation(text), true, text);
  for (const text of ["不要新增活动", "如何创建活动", "批量创建活动", "新增活动执行项", "新增客户并创建活动", "设计活动策略", "Create a campaign execution plan"]) assert.equal(isCampaignCreation(text), false, text);
});
