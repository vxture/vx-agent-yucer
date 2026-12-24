import { test } from "node:test";
import assert from "node:assert/strict";
import { contractDraftFromInput, contractSuggestionPatch, emptyContractCreation, isContractCreation, mergeContractSuggestions, sameContractCreation } from "./contract-creation";
const choices = { accounts: [{ id: "a", name: "\u7532\u516c\u53f8" }, { id: "b", name: "\u4e59\u516c\u53f8" }], opportunities: [{ id: "o", name: "\u95e8\u5e97\u6539\u9020", accountId: "a" }] };
test("literal contract metadata maps supplied dates and amount with no inferred transaction facts", () => {
  const local = contractDraftFromInput("\u65b0\u589e\u5408\u540c\uff1b\u5ba2\u6237\uff1a\u7532\u516c\u53f8\uff1b\u7f16\u53f7\uff1aHT-01\uff1b\u540d\u79f0\uff1a\u5de1\u68c0\u670d\u52a1\uff1b\u91d1\u989d\uff1a2.5\u4e07\uff1b\u5e01\u79cd\uff1a\u4eba\u6c11\u5e01\uff1b\u5f00\u59cb\u65e5\u671f\uff1a2027-01-01\uff1b\u7ed3\u675f\u65e5\u671f\uff1a2027-12-31\uff1b\u901a\u77e5\u671f\uff1a60\u5929");
  assert.equal(local.literalOnly, true); assert.equal(local.patch.totalAmount, "25000"); assert.equal(local.patch.currency, "CNY"); assert.equal(local.patch.noticeDays, "60");
  const merged = mergeContractSuggestions(emptyContractCreation, local.patch, new Set(), choices);
  assert.equal(merged.accountId, "a"); assert.equal(merged.name, "\u5de1\u68c0\u670d\u52a1"); assert.equal(merged.termEnd, "2027-12-31"); assert.equal(merged.signedAt, "");
});
test("name-only or bare contract entry leaves required choices manual and optional values empty", () => {
  assert.equal(contractDraftFromInput("\u65b0\u589e\u5408\u540c").literalOnly, true);
  const local = contractDraftFromInput("\u65b0\u589e\u5408\u540c\u5de1\u68c0\u670d\u52a1"); assert.equal(local.literalOnly, true); assert.equal(local.patch.name, "\u5de1\u68c0\u670d\u52a1");
  const invalidOptional = contractDraftFromInput("\u540d\u79f0\uff1a\u8d44\u6599\u8349\u7a3f\uff1b\u91d1\u989d\uff1a\u5f85\u534f\u5546\uff1b\u5f00\u59cb\u65e5\u671f\uff1a\u660e\u5e74\uff1b\u7b7e\u8ba2\u65e5\u671f\uff1a2027-02-30");
  assert.equal(invalidOptional.literalOnly, true); assert.deepEqual(invalidOptional.patch, { name: "\u8d44\u6599\u8349\u7a3f" });
});
test("only unique exact customer and belonging opportunity names resolve, no foreign IDs accepted", () => {
  const merged = mergeContractSuggestions(emptyContractCreation, { companyName: "\u7532\u516c\u53f8", opportunityName: "\u95e8\u5e97\u6539\u9020", accountId: "foreign", opportunityId: "foreign" }, new Set(), choices);
  assert.equal(merged.accountId, "a"); assert.equal(merged.opportunityId, "o");
  const mismatch = mergeContractSuggestions(merged, { companyName: "\u4e59\u516c\u53f8", opportunityName: "\u95e8\u5e97\u6539\u9020" }, new Set(), choices);
  assert.equal(mismatch.accountId, "b"); assert.equal(mismatch.opportunityId, "");
  const duplicate = mergeContractSuggestions(emptyContractCreation, { companyName: "\u7532\u516c\u53f8" }, new Set(), { ...choices, accounts: [...choices.accounts, { id: "c", name: "\u7532\u516c\u53f8" }] }); assert.equal(duplicate.accountId, "");
});
test("manual reference, name, amount clear and dates beat a late metadata result", () => {
  const current = { ...emptyContractCreation, accountId: "b", companyName: "\u4e59\u516c\u53f8", name: "\u4eba\u5de5\u540d\u79f0", totalAmount: "", signedAt: "" };
  const merged = mergeContractSuggestions(current, { companyName: "\u7532\u516c\u53f8", name: "\u65e7\u540d\u79f0", totalAmount: "10000", signedAt: "2027-01-01" }, new Set(["accountId", "name", "totalAmount", "signedAt"]), choices);
  assert.deepEqual(merged, current);
});
test("one extraction accepts only literal supplied strings and omits status, IDs and invented dates", () => {
  const text = "\u5408\u540c\u53eb\u5de1\u68c0\u670d\u52a1\uff0c\u91d1\u989d2.5\u4e07\uff0c\u5ba2\u6237\u7532\u516c\u53f8\uff0c\u7b7e\u8ba2\u65e5\u671f2027-01-02";
  const patch = contractSuggestionPatch(JSON.stringify({ fields: { name: "\u5de1\u68c0\u670d\u52a1", companyName: "\u7532\u516c\u53f8", totalAmount: "2.5\u4e07", signedAt: "2027-01-02", termEnd: "2028-01-02", status: "active", accountId: "foreign", contractNo: "\u7f16\u9020\u53f7\u7801" } }), text);
  assert.deepEqual(patch, { name: "\u5de1\u68c0\u670d\u52a1", companyName: "\u7532\u516c\u53f8", totalAmount: "25000", signedAt: "2027-01-02" });
  assert.deepEqual(contractSuggestionPatch('{"fields":{"companyName":"\u7532\u516c\u53f8","totalAmount":25000}}', text, ["accountId"]), {});
});
test("only creation intent routes to metadata form, not signing/renewal/review or negation", () => {
  for (const text of ["\u65b0\u589e\u5408\u540c", "\u767b\u8bb0\u4e00\u4efd\u5408\u540c", "create a contract", "\u5f55\u5165\u5408\u540c\u8d44\u6599"]) assert.equal(isContractCreation(text), true, text);
  for (const text of ["\u4e0d\u8981\u65b0\u589e\u5408\u540c", "\u5982\u4f55\u5f55\u5165\u5408\u540c", "\u6279\u91cf\u521b\u5efa\u5408\u540c", "\u7b7e\u7f72\u5408\u540c", "\u5ba1\u67e5\u5408\u540c", "\u7eed\u7ea6\u5408\u540c", "\u65b0\u589e\u65b9\u6848"]) assert.equal(isContractCreation(text), false, text);
});
test("retry compares exact metadata including nulls and immutable attribution", () => {
  const input = { contractNo: "HT-1", name: "\u767b\u8bb0", accountId: "a", opportunityId: null, totalAmount: null, currency: "CNY", termStart: null, termEnd: null, noticeDays: 30, status: "draft" as const, signedAt: null };
  assert.equal(sameContractCreation(input, { ...input, name: " \u767b\u8bb0 " }), true);
  for (const patch of [{ totalAmount: 0 }, { accountId: "b" }, { status: "active" as const }, { termEnd: new Date("2027-01-01") }]) assert.equal(sameContractCreation(input, { ...input, ...patch }), false);
});

test("polite literal entry normalizes fully supplied Chinese dates and spaced notice without inference", () => {
  const local = contractDraftFromInput("\u8bf7 \u5e2e\u6211\u65b0\u589e\u4e00\u4efd\u5408\u540c\uff1a\u5de1\u68c0\u670d\u52a1\uff1b\u7b7e\u8ba2\u65e5\u671f\uff1a2027\u5e741\u67082\u65e5\uff1b\u901a\u77e5\u671f\uff1a60 \u5929");
  assert.equal(local.literalOnly, true); assert.equal(local.patch.name, "\u5de1\u68c0\u670d\u52a1");
  assert.equal(local.patch.signedAt, "2027-01-02"); assert.equal(local.patch.noticeDays, "60");
});
