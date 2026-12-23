import assert from "node:assert/strict";
import { test } from "node:test";
import { isLeadCreation, leadDraftFromInput, leadSuggestionPatch, mergeLeadSuggestions, type LeadDraftValues } from "./lead-draft";

const blank: LeadDraftValues = { companyName: "", subject: "", summary: "", contactName: null, accountId: null, contactId: null, ownerSub: null, nextFollowUpOn: null };
const accounts = [{ id: "acme", name: "Acme" }];
test("literal company and real demand yield an immediately saveable draft with unknown optional fields empty", () => {
  for (const text of ["\u65b0\u589e\u7ebf\u7d22\uff0c\u516c\u53f8\uff1aAcme\uff1b\u9700\u6c42\uff1a\u95e8\u5e97\u7cfb\u7edf\u5347\u7ea7\uff1b\u8054\u7cfb\u4eba\uff1a\u738b\u78ca", "Add a lead. Company: Acme; demand: Store upgrade; contact: Alex", "Company: Acme demand: Store upgrade contact: Alex"]) {
    const parsed = leadDraftFromInput(text, accounts);
    assert.equal(parsed.complete, true);
    const values = mergeLeadSuggestions(blank, parsed.patch, new Set(), accounts);
    assert.equal(values.companyName, "Acme"); assert.equal(values.accountId, "acme");
    assert.ok(values.subject); assert.ok(values.contactName);
    assert.equal(values.ownerSub, null); assert.equal(values.contactId, null); assert.equal(values.nextFollowUpOn, null);
  }
  const noAccount = mergeLeadSuggestions(blank, leadDraftFromInput("\u516c\u53f8\uff1aNewCo\uff1b\u9700\u6c42\uff1a\u95e8\u5e97\u7cfb\u7edf\u5347\u7ea7").patch, new Set(), accounts);
  assert.equal(noAccount.accountId, null); assert.equal(noAccount.subject, "\u95e8\u5e97\u7cfb\u7edf\u5347\u7ea7");
  assert.deepEqual(leadDraftFromInput("\u516c\u53f8\uff1aAcme").patch, { companyName: "Acme" });
});
test("a single exact internal company can supply its name; duplicate names and substrings are never linked", () => {
  const parsed = leadDraftFromInput("\u65b0\u589e\u7ebf\u7d22\uff1aAcme\u9700\u8981\u95e8\u5e97\u7cfb\u7edf\u5347\u7ea7", accounts);
  assert.equal(parsed.patch.companyName, "Acme"); assert.equal(parsed.patch.subject, "\u95e8\u5e97\u7cfb\u7edf\u5347\u7ea7");
  assert.equal(mergeLeadSuggestions(blank, parsed.patch, new Set(), [...accounts, { id: "other", name: "Acme" }]).accountId, null);
  assert.equal(mergeLeadSuggestions(blank, { companyName: "Acme North" }, new Set(), accounts).accountId, null);
});
test("manual edits, clears and selected links survive late extraction", () => {
  const manual = { ...blank, companyName: "My company", subject: "My demand", contactName: null, accountId: "chosen", contactId: "buyer" };
  const result = mergeLeadSuggestions(manual, { companyName: "Acme", subject: "Wrong", contactName: "Wrong", summary: "Useful" }, new Set(["companyName", "subject", "contactName", "accountId", "contactId"]), accounts);
  assert.deepEqual(result, { ...manual, summary: "Useful" });
  assert.equal(mergeLeadSuggestions({ ...blank, subject: "" }, { subject: "Late" }, new Set(["subject"]), accounts).subject, "");
});
test("bad optional dates and unrequested identity fields do not discard a useful demand", () => {
  const answer = JSON.stringify({ fields: { companyName: "Invented", subject: "Upgrade", contactName: "Invented", nextFollowUpOn: "2027-02-30", accountId: "foreign", ownerSub: "other", campaignId: "false-origin" } });
  assert.deepEqual(leadSuggestionPatch(answer, "Acme needs an upgrade", { ...blank, companyName: "Acme" }), { subject: "Upgrade" });
  assert.deepEqual(leadSuggestionPatch("invalid-json", "Acme", blank), {});
  assert.deepEqual(leadSuggestionPatch('{"fields":[]}', "Acme", blank), {});
  assert.equal(leadDraftFromInput("\u516c\u53f8\uff1aAcme\uff1b\u9700\u6c42\uff1a\u5347\u7ea7\uff1b\u4e0b\u6b21\u8ddf\u8fdb\uff1a2027-01-06").patch.nextFollowUpOn, "2027-01-06");
  assert.equal(leadDraftFromInput("\u516c\u53f8\uff1aAcme\uff1b\u9700\u6c42\uff1a\u5347\u7ea7\uff1b\u4e0b\u6b21\u8ddf\u8fdb\uff1a2027-02-30").patch.nextFollowUpOn, undefined);
  assert.deepEqual(leadSuggestionPatch('{"fields":{"subject":"Invented demand"}}', "Acme", { ...blank, companyName: "Acme" }), {});
});
test("only single creation intent uses the shortcut; other business commands stay intact", () => {
  for (const text of ["\u767b\u8bb0\u4e00\u6761\u7ebf\u7d22\uff0c\u516c\u53f8\uff1aAcme\uff0c\u9700\u6c42\uff1a\u5347\u7ea7", "Add a lead for Acme"]) assert.equal(isLeadCreation(text), true, text);
  for (const text of ["\u5982\u4f55\u65b0\u589e\u7ebf\u7d22", "\u4e0d\u8981\u65b0\u589e\u7ebf\u7d22", "\u6279\u91cf\u65b0\u5efa\u7ebf\u7d22", "\u65b0\u589e\u5ba2\u6237\uff0c\u5e76\u65b0\u589e\u7ebf\u7d22", "\u65b0\u589e\u7ebf\u7d22\u5e76\u521b\u5efa\u5546\u673a", "List leads", "Edit lead Acme"]) assert.equal(isLeadCreation(text), false, text);
});


test("a later explicit instruction may change a prior manual value, but unrelated suggestions preserve it", () => {
  const current = { ...blank, companyName: "Acme", subject: "Manual subject" };
  const manual = ["companyName", "subject"] as const;
  assert.deepEqual(leadSuggestionPatch('{"fields":{"subject":"Wrong subject"}}', "Organize the summary", current, manual), {});
  assert.equal(leadSuggestionPatch('{"fields":{"subject":"New demand"}}', "Change the subject to New demand", current, manual).subject, "New demand");
  assert.equal(mergeLeadSuggestions(current, { summary: "Detail" }, new Set(), accounts).accountId, null);
  const renamed = mergeLeadSuggestions({ ...current, contactName: "Old buyer", accountId: "old", contactId: "old-person" }, { companyName: "NewCo" }, new Set(), [{ id: "new", name: "NewCo" }]);
  assert.equal(renamed.accountId, "new"); assert.equal(renamed.contactId, null); assert.equal(renamed.contactName, null);
});
