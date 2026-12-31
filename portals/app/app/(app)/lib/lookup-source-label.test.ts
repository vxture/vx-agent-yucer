import assert from "node:assert/strict";
import { test } from "node:test";
import { getDictionary } from "./i18n/dictionary";
import { lookupSignalSourceText, lookupSourceReferenceText } from "./lookup-source-label";

for (const locale of ["zh-CN", "en-US"] as const) test(`${locale}: official publisher names and readable references replace opaque source keys`, () => {
  const messages = getDictionary(locale);
  assert.equal(lookupSignalSourceText("ggzy", messages), messages.OFFICIAL_FEED_TEXT.ggzy);
  assert.equal(lookupSignalSourceText("ccgp", messages), messages.OFFICIAL_FEED_TEXT.ccgp);
  assert.equal(lookupSignalSourceText("manual", messages), messages.SIGNAL_PANEL_TEXT.sourceLabel.manual);
  assert.equal(lookupSignalSourceText("Example public publisher", messages), "Example public publisher");
  for (const raw of ["00227963835b80ca4f6ebf05ba1e3231d83e", "a".repeat(64), "96564ad2-a860-49d3-9146-484abd7fd353"]) {
    assert.equal(lookupSourceReferenceText(raw, messages), messages.BASIC_LOOKUP_TEXT.sourceRetained);
    assert.ok(!lookupSourceReferenceText(raw, messages).includes(raw));
  }
  for (const raw of ["SCIT-FC-2026120007", "2026120007", "https://public.example.test/notice/7"]) {
    assert.equal(lookupSourceReferenceText(raw, messages), raw);
  }
});
