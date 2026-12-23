import assert from "node:assert/strict";
import { test } from "node:test";
import { blankContactDraft, contactDraftFromInput, contactSuggestionPatch, isContactCreation, mergeContactSuggestions } from "./contact-draft";

const accounts = [{ id: "a", name: "Acme" }];
test("supplied name and signature fields fill immediately without inferred identity or channels", () => {
  for (const text of ["\u65b0\u589e\u8054\u7cfb\u4eba\uff1b\u5ba2\u6237\uff1aAcme\uff1b\u59d3\u540d\uff1a\u674e\u660e\uff1b\u804c\u52a1\uff1a\u91c7\u8d2d\u7ecf\u7406\uff1b\u90e8\u95e8\uff1a\u91c7\u8d2d\u90e8\uff1b\u7535\u8bdd\uff1a13800000000\uff1b\u90ae\u7bb1\uff1aqa+lead@example.test\uff1b\u5fae\u4fe1\uff1aqa_contact", "Add a contact. Company: Acme; name: Alex; title: Manager; department: Sales; phone: 13800000000; email: qa+lead@example.test; wechat: qa_contact"]) {
    const parsed = contactDraftFromInput(text, accounts);
    assert.equal(parsed.complete, true); assert.equal(parsed.literalOnly, true);
    const next = mergeContactSuggestions(blankContactDraft, parsed.patch, new Set(), accounts);
    assert.equal(next.accountId, "a"); assert.ok(next.name); assert.ok(next.title); assert.ok(next.department);
    assert.equal(next.mobile, "13800000000"); assert.equal(next.email, "qa+lead@example.test"); assert.equal(next.wechat, "qa_contact");
  }
  const tight = contactDraftFromInput("Company: Acme name: Alex title: Manager");
  assert.deepEqual(tight.patch, { companyName: "Acme", name: "Alex", title: "Manager" }); assert.equal(tight.literalOnly, true);
});
test("a name-only request is editable with unknown optional fields empty; company-only asks for a name without a model", () => {
  const named = contactDraftFromInput("\u65b0\u589e\u8054\u7cfb\u4eba\u674e\u660e"); assert.equal(named.patch.name, "\u674e\u660e"); assert.equal(named.literalOnly, true);
  const next = mergeContactSuggestions(blankContactDraft, named.patch, new Set(), accounts);
  assert.equal(next.accountId, ""); assert.equal(next.mobile, ""); assert.equal(next.title, "");
  const company = contactDraftFromInput("\u5ba2\u6237\uff1aAcme"); assert.equal(company.literalOnly, true); assert.equal(company.complete, false);
  assert.equal(contactDraftFromInput("\u65b0\u589e\u8054\u7cfb\u4eba\u674e\u660e\uff0c\u4ed6\u662f\u91c7\u8d2d\u90e8\u8d1f\u8d23\u4eba", accounts).complete, false);
});
test("only one exact permitted customer is linked, and a supplied different company clears the previous selection", () => {
  const selected = { ...blankContactDraft, accountId: "old", companyName: "OldCo", name: "Alex" };
  assert.equal(mergeContactSuggestions(selected, { title: "Manager" }, new Set(), accounts).accountId, "old");
  assert.equal(mergeContactSuggestions(selected, { companyName: "Acme" }, new Set(), accounts).accountId, "a");
  assert.equal(mergeContactSuggestions(selected, { companyName: "Acme North" }, new Set(), accounts).accountId, "");
  assert.equal(mergeContactSuggestions(selected, { companyName: "Acme" }, new Set(), [...accounts, { id: "b", name: "Acme" }]).accountId, "");
});
test("manual changes and clearing values win over late suggestions, including customer choice", () => {
  const current = { ...blankContactDraft, name: "Human", mobile: "", accountId: "chosen", companyName: "ChosenCo" };
  const next = mergeContactSuggestions(current, { name: "Late", mobile: "13800000000", companyName: "Acme", title: "Useful" }, new Set(["name", "mobile", "accountId", "companyName"]), accounts);
  assert.deepEqual(next, { ...current, title: "Useful" });
});
test("model fields must be supplied facts, and malformed optional values do not discard useful fields", () => {
  const answer = JSON.stringify({ fields: { name: "Alex", title: "CEO", mobile: "999999", email: "qa@example.test", department: "D".repeat(129), accountId: "foreign", id: "old", status: "left", buyingRole: "economic" } });
  assert.deepEqual(contactSuggestionPatch(answer, "Alex qa@example.test", blankContactDraft), { name: "Alex", email: "qa@example.test" });
  assert.deepEqual(contactSuggestionPatch("invalid-json", "Alex", blankContactDraft), {});
  assert.deepEqual(contactSuggestionPatch('{"fields":[]}', "Alex", blankContactDraft), {});
  const current = { ...blankContactDraft, title: "Manual" };
  assert.equal(contactSuggestionPatch('{"fields":{"title":"Manager"}}', "Change title to Manager", current, ["title"]).title, "Manager");
});
test("explicit single contact creation routes directly, without stealing research, edits or multiple business actions", () => {
  for (const text of ["\u65b0\u589e\u8054\u7cfb\u4eba\u674e\u660e", "\u7ed9\u5f53\u524d\u5ba2\u6237\u6dfb\u52a0\u4e00\u4e2a\u8054\u7cfb\u4eba\uff0c\u59d3\u540d\uff1a\u674e\u660e", "\u65b0\u589e\u5ba2\u6237\u8054\u7cfb\u4eba\u674e\u660e", "Add a contact Alex for Acme"]) assert.equal(isContactCreation(text), true, text);
  for (const text of ["\u5982\u4f55\u65b0\u589e\u8054\u7cfb\u4eba", "\u4e0d\u8981\u65b0\u589e\u8054\u7cfb\u4eba", "\u6279\u91cf\u65b0\u589e\u8054\u7cfb\u4eba", "\u65b0\u589e\u5ba2\u6237Acme\u5e76\u65b0\u589e\u8054\u7cfb\u4eba\u674e\u660e", "\u65b0\u589e\u8054\u7cfb\u4eba\u5e76\u521b\u5efa\u5546\u673a", "Edit contact Alex", "Find contact Alex"]) assert.equal(isContactCreation(text), false, text);
});
