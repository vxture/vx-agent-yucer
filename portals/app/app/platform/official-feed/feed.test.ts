import assert from "node:assert/strict";
import { test } from "node:test";
import { CcgpAdapter, GgzyAdapter, parseCcgpList, parseGgzyList } from "./adapters";
import { chinaDay, getOfficialFeedConfig, queryKey, startCursor } from "./config";
import { budgetCny, chinaTimestamp, classify, evidenceSignal, plain } from "./parse";
import { OfficialHttpClient, officialUrl, robotsAllows } from "./http";
import { getFeedStore, MemoryFeedStore } from "./store";
import { drainOfficialFeed, prepareOfficialFeed, readOfficialFeed } from "./service";
import { SourceError, type FeedAdapter, type FeedCursor, type NoticeStub } from "./types";
import { InMemorySignalStore } from "../../domains/signal/store";
import type { SignalContext } from "../../domains/signal/service";
import { officialPromotionBlock } from "../../domains/signal/lib/official-notice";

const NOW = new Date("2026-11-30T02:00:00Z");
const config = { enabled: true, keywords: ["software"], sources: ["ccgp", "ggzy"] as const };
function context(tier = "enterprise"): SignalContext {
  return { workspaceId: "ws-one", sub: "svc:official-feed", holder: { permissions: new Set(["signal.triage"]) },
    entitlement: { tier } as SignalContext["entitlement"], store: new InMemorySignalStore() };
}
const stub = (i = 1): NoticeStub => ({ ref: String(i), url: `https://www.ccgp.gov.cn/cggg/zygg/gkzb/202611/t20261130_${i}.htm`, title: `Project ${i}`, publishedAt: "2026-11-30T10:00:00+08:00", precision: "second", kind: "tender" });
test("HTML text extraction ignores executable content and comments without reconstructing tags", () => {
  assert.equal(plain('<p title="a > b">Budget <strong>100</strong>&nbsp;CNY</p><!-- hidden --><p>Buyer</p><script>bad("<p>not evidence</p>")</script><style>p { display: none }</style>'), "Budget 100 CNY Buyer");
  assert.equal(plain('<script>unclosed secret'), "");
  assert.equal(plain('<scr<script>text</script>ipt>'), "textipt>");
  assert.equal(plain('<table><tr><td>A</td><td>B</td></tr></table>&#x4e2d;&amp;&lt;literal&gt;'), "A B \u4e2d&<literal>");
});
class Adapter implements FeedAdapter {
  details = 0; lists = 0; failAt = -1;
  constructor(readonly source: "ccgp" | "ggzy", readonly count = 23) {}
  async list(_keyword: string, cursor: FeedCursor) {
    this.lists++;
    return { total: this.count, pages: Math.ceil(this.count / 20), records: Array.from({ length: Math.max(0, Math.min(20, this.count - (cursor.page - 1) * 20)) }, (_v, i) => stub((cursor.page - 1) * 20 + i + 1)) };
  }
  async detail(s: NoticeStub) {
    this.details++;
    if (Number(s.ref) === this.failAt) throw new SourceError("network");
    return { source: this.source, sourceRef: s.ref, subject: s.title, signalType: "tender" as const, detectedAt: new Date(s.publishedAt), payload: { notice_kind: s.kind } };
  }
}
test("configuration is opt in, bounded and nationwide; no default province or unbounded query", () => {
  assert.equal(getOfficialFeedConfig({}).enabled, false);
  for (const keywords of ["[]", '"software"', '[""]', '[1]', "bad", JSON.stringify(Array(6).fill("x"))]) assert.equal(getOfficialFeedConfig({ SIGNAL_OFFICIAL_FEED: "on", SIGNAL_OFFICIAL_KEYWORDS: keywords }).enabled, false);
  assert.deepEqual(getOfficialFeedConfig({ SIGNAL_OFFICIAL_FEED: "on", SIGNAL_OFFICIAL_KEYWORDS: '[" software ","software"]' }).keywords, ["software"]);
  assert.notEqual(queryKey("a"), queryKey("b"));
  assert.equal(chinaDay("2026-11-29T18:00:00Z"), "2026-11-30");
});
test("source URLs, robots groups and longest rule deny unsafe targets", () => {
  assert.equal(officialUrl("http://www.ccgp.gov.cn/a"), "https://www.ccgp.gov.cn/a");
  for (const url of ["https://www.ccgp.gov.cn.evil/a", "http://127.0.0.1/", "https://user@www.ggzy.gov.cn/a", "file:///etc/passwd", "https://www.ggzy.gov.cn:9002/"]) assert.throws(() => officialUrl(url));
  assert.equal(robotsAllows("User-agent: *\nDisallow: /", "/a"), false);
  assert.equal(robotsAllows("User-agent: *\nDisallow: /a\nAllow: /abc", "/abc"), true);
  assert.equal(robotsAllows("User-agent: yucer-officialfeed\nDisallow: /a\nUser-agent: *\nAllow: /", "/a"), false);
});
test("HTTP checks robots before content, stops redirects, CAPTCHA and rate limits", async () => {
  const calls: string[] = [];
  const client = new OfficialHttpClient(async (url) => { calls.push(String(url)); return new Response("User-agent: *\nDisallow: /"); }, async () => {});
  await assert.rejects(() => client.read("https://www.ggzy.gov.cn/a"), { code: "robots_denied" }); assert.equal(calls.length, 1);
  for (const [response, code] of [[new Response("", { status: 302, headers: { location: "http://127.0.0.1" } }), "http_error"], [new Response("", { status: 429, headers: { "retry-after": "600" } }), "rate_limited"], [new Response('<title>\u5b89\u5168\u9a8c\u8bc1</title>'), "captcha"]] as const) {
    let n = 0;
    const http = new OfficialHttpClient(async () => ++n === 1 ? new Response("not found", { status: 404 }) : response, async () => {});
    await assert.rejects(() => http.read("https://www.ggzy.gov.cn/a"), { code });
  }
  const badPolicy = new OfficialHttpClient(async () => new Response("<html>app</html>"), async () => {});
  await assert.rejects(() => badPolicy.read("https://www.ggzy.gov.cn/a"), { code: "policy_unavailable" });
});
test("amount and date semantics never substitute document prices or collection time", () => {
  assert.equal(budgetCny("\uffe5340.000000\u4e07\u5143\uff08\u4eba\u6c11\u5e01\uff09"), 3400000);
  assert.equal(budgetCny("300"), null); assert.equal(budgetCny("300\u7f8e\u5143"), null);
  assert.equal(chinaTimestamp("2026\u5e7412\u670821\u65e514\u70b900\u5206"), "2026-12-21T14:00:00+08:00");
  assert.equal(chinaTimestamp("invalid"), null);
  assert.equal(classify("\u8f6f\u4ef6\u91c7\u8d2d\u4e2d\u6807\u7ed3\u679c\u516c\u544a"), "award"); assert.equal(classify("\u8f6f\u4ef6\u91c7\u8d2d\u66f4\u6b63\u516c\u544a"), "correction");
  assert.equal(classify("\u91c7\u8d2d\u7ec8\u6b62\u516c\u544a"), "termination"); assert.equal(classify("\u91c7\u8d2d\u610f\u5411"), "intention");
  const html = '<table><tr><td>\u91c7\u8d2d\u5355\u4f4d</td><td>Buyer</td></tr><tr><td>\u4ee3\u7406\u673a\u6784\u540d\u79f0</td><td>Agent</td></tr><tr><td>\u9884\u7b97\u91d1\u989d</td><td>340\u4e07\u5143\uff08\u4eba\u6c11\u5e01\uff09</td></tr></table><p>\u9879\u76ee\u7f16\u53f7\uff1aP-001 \u91c7\u8d2d\u9700\u6c42\uff1aKnown scope and delivery requirements. \u5e76\u4e8e2026\u5e7412\u670821\u65e514\u70b900\u5206\uff08\u5317\u4eac\u65f6\u95f4\uff09\u524d\u9012\u4ea4\u6295\u6807\u6587\u4ef6\u3002</p>';
  const signal = evidenceSignal("ccgp", stub(), html, "software", NOW);
  assert.equal(signal.payload?.company_name, "Buyer"); assert.equal(signal.payload?.amount, 3400000);
  assert.equal(signal.payload?.deadline, "2026-12-21T14:00:00+08:00"); assert.equal(signal.detectedAt?.toISOString(), "2026-11-30T02:00:00.000Z");
  assert.equal(signal.payload?.project_number, "P-001"); assert.equal(signal.payload?.fetched_at, NOW.toISOString());
});
test("list parsers reject unknown shapes rather than invent empty success", () => {
  assert.throws(() => parseCcgpList("<html>changed</html>"), { code: "structure_changed" });
  assert.throws(() => parseGgzyList('{"code":829}'), { code: "captcha" });
  assert.throws(() => parseGgzyList('{"code":200,"data":{"records":[],"total":20,"pages":1}}'));
  assert.deepEqual(parseCcgpList('<p>\u5171\u627e\u5230 <span>0</span> \u6761\u5185\u5bb9</p><ul class="vT-srch-result-list-bid"></ul>'), { total: 0, pages: 0, records: [] });
});
test("adapters preserve keyword and time filters, with no province restriction or arbitrary iframe", async () => {
  const calls: { url: string; form?: URLSearchParams }[] = [];
  const http = { read: async (url: string, form?: URLSearchParams) => { calls.push({ url, form }); return url.includes("ccgp") ? '<p>\u5171\u627e\u5230 0 \u6761\u5185\u5bb9</p><ul class="vT-srch-result-list-bid"></ul>' : '{"code":200,"data":{"records":[],"total":0,"pages":0}}'; } };
  await new CcgpAdapter(http).list("software", startCursor(null, NOW)); await new GgzyAdapter(http).list("software", startCursor(null, NOW));
  assert.equal(new URL(calls[0].url).searchParams.get("kw"), "software"); assert.equal(new URL(calls[0].url).searchParams.get("zoneId"), "");
  assert.equal(calls[1].form?.get("FINDTXT"), "software"); assert.equal(calls[1].form?.has("DEAL_PROVINCE"), false);
});
test("below-tier reads and refresh are denied before persistence or external access", async () => {
  const ctx = context("starter"), state = new MemoryFeedStore(), a = new Adapter("ccgp");
  assert.equal((await prepareOfficialFeed(ctx, config, state, NOW)).ok, false);
  assert.equal((await drainOfficialFeed(ctx, [a], { config, store: state, now: () => NOW })).skipped, 1);
  assert.equal(a.lists, 0); assert.deepEqual(await readOfficialFeed(ctx, config, state), []);
});
test("bounded chunks resume all pages, empty sources succeed, replay never duplicates or re-downloads known details", async () => {
  const ctx = context(), store = new MemoryFeedStore(), a = new Adapter("ccgp"), b = new Adapter("ggzy", 0);
  let clock = NOW.getTime(); const now = () => new Date(clock);
  for (let i = 0; i < 10; i++, clock += 6000) await drainOfficialFeed(ctx, [a, b], { config, store, now });
  const rows = await ctx.store.listSignals(ctx.workspaceId); assert.equal(rows.length, 23); assert.equal(a.lists, 2); assert.equal(a.details, 23);
  const summaries = await readOfficialFeed(ctx, config, store); assert.equal(summaries[0].state, "updated"); assert.equal(summaries[1].state, "empty");
  clock += 8 * 3600_000 + 1000;
  for (let i = 0; i < 10; i++, clock += 6000) await drainOfficialFeed(ctx, [a, b], { config, store, now });
  assert.equal((await ctx.store.listSignals(ctx.workspaceId)).length, 23); assert.equal(a.details, 23);
  assert.equal((await readOfficialFeed(ctx, config, store))[0].duplicates, 23);
});
test("a failed chunk retains its cursor while the independent source succeeds; retry completes", async () => {
  const ctx = context(), store = new MemoryFeedStore(), a = new Adapter("ccgp", 4), b = new Adapter("ggzy", 1);
  a.failAt = 4; let clock = NOW.getTime(); const now = () => new Date(clock);
  await drainOfficialFeed(ctx, [a, b], { config, store, now }); clock += 6000;
  await drainOfficialFeed(ctx, [a, b], { config, store, now });
  const before = await store.read({ workspaceId: ctx.workspaceId, source: "ccgp", queryKey: queryKey("software") });
  assert.equal(before?.cursor?.offset, 3); assert.equal(before?.checkpointAt, null); assert.equal(before?.state, "failed");
  assert.equal((await readOfficialFeed(ctx, config, store))[1].state, "updated");
  a.failAt = -1; clock += 16 * 60_000;
  await drainOfficialFeed(ctx, [a, b], { config, store, now });
  assert.equal((await readOfficialFeed(ctx, config, store))[0].state, "updated");
  assert.equal((await ctx.store.listSignals(ctx.workspaceId)).length, 5);
});
test("leases isolate workspaces and reject a stale worker", async () => {
  const store = new MemoryFeedStore(), key = { workspaceId: "a", source: "ccgp" as const, queryKey: queryKey("x") };
  await store.ensure(key, NOW); const first = await store.claim(key, NOW); assert.ok(first);
  assert.equal(await store.claim(key, NOW), null); assert.equal(await store.read({ ...key, workspaceId: "b" }), null);
  const later = new Date(NOW.getTime() + 16 * 60_000), second = await store.claim(key, later); assert.ok(second);
  await assert.rejects(() => store.save(first, first.leaseToken!, later), { code: "lease_lost" });
});
test("notice stages and expiry govern human promotion; manual signals retain their original flow", () => {
  for (const kind of ["award", "termination", "correction", "other", "unknown"]) assert.equal(officialPromotionBlock({ source: "ccgp", payload: { notice_kind: kind } }, NOW), "official_notice_not_actionable");
  assert.equal(officialPromotionBlock({ source: "ggzy", payload: { notice_kind: "tender", deadline: "2026-11-29T00:00:00Z" } }, NOW), "official_notice_expired");
  assert.equal(officialPromotionBlock({ source: "ggzy", payload: { notice_kind: "intention" } }, NOW), null);
  assert.equal(officialPromotionBlock({ source: "manual", payload: { notice_kind: "award" } }, NOW), null);
});

test("unit-labelled budgets, header project numbers and correction deadlines stay unambiguous", () => {
  const html = '<h1>Example (\u9879\u76ee\u7f16\u53f7:ABC-01)\u4e2d\u6807\u516c\u544a</h1><p>\u4e00\u3001\u9879\u76ee\u7f16\u53f7\uff1aABC-01</p><p>\u9884\u7b97\u91d1\u989d\uff08\u5143\uff09\uff1a450000</p><p>\u91c7\u8d2d\u9700\u6c42\uff1aA bounded description of the procurement scope.</p><p>\u539f\u516c\u544a\u7684\u54cd\u5e94\u6587\u4ef6\u63d0\u4ea4\u622a\u6b62\u65f6\u95f4\uff1a2026-11-27 13:30:00\uff0c\u66f4\u6b63\u4e3a\uff1a2026-12-01 13:30:00\u3002</p>';
  const corrected = evidenceSignal("ggzy", { ...stub(), kind: "correction" }, html, "software", NOW);
  assert.equal(corrected.payload?.project_number, "ABC-01"); assert.equal(corrected.payload?.amount, 450000); assert.equal(corrected.payload?.deadline, null);
  assert.equal(chinaTimestamp("2026-02-31"), null);
});
test("deployed acquisition without a database fails closed instead of retaining a volatile cursor", async () => {
  const prior = process.env.DEPLOY_STAGE, url = process.env.DATABASE_URL;
  try {
    process.env.DEPLOY_STAGE = "production"; delete process.env.DATABASE_URL;
    const store = getFeedStore();
    await assert.rejects(() => store.ensure({ workspaceId: "a", source: "ccgp", queryKey: queryKey("a") }, NOW), { code: "internal_error" });
    assert.deepEqual(await readOfficialFeed(context("starter"), config, store), []);
  } finally {
    if (prior === undefined) delete process.env.DEPLOY_STAGE; else process.env.DEPLOY_STAGE = prior;
    if (url === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = url;
  }
});

test("manual checks report cooldown honestly and preserve the queued cursor", async () => {
  const ctx = context(), store = new MemoryFeedStore(), a = new Adapter("ccgp", 0), one = { ...config, sources: ["ccgp"] as const };
  assert.equal((await prepareOfficialFeed(ctx, one, store, NOW)).queued, true);
  await drainOfficialFeed(ctx, [a], { config: one, store, now: () => NOW });
  assert.equal((await prepareOfficialFeed(ctx, one, store, new Date(NOW.getTime() + 60_000))).queued, false);
  assert.equal((await prepareOfficialFeed(ctx, one, store, new Date(NOW.getTime() + 31 * 60_000))).queued, true);
  assert.equal((await store.read({ workspaceId: ctx.workspaceId, source: "ccgp", queryKey: queryKey("software") }))?.state, "queued");
});

// Variants observed in real national-source notices, not hypothetical formats.
test("national notice fields retain unpunctuated IDs, original procurement IDs and parenthesized units", () => {
  const body = '<p>\u4e00\u3001\u9879\u76ee\u7f16\u53f7 WH-2026-752</p><p>\u9884\u7b97\u91d1\u989d\uff1a79(\u4e07\u5143)</p><table><tr><td>\u91c7\u8d2d\u4eba\u540d\u79f0</td><td>Hospital</td></tr></table><p>A full procurement notice with enough readable evidence for extraction.</p>';
  const signal = evidenceSignal("ggzy", stub(), body, "software", NOW);
  assert.equal(signal.payload?.project_number, "WH-2026-752"); assert.equal(signal.payload?.amount, 790000); assert.equal(signal.payload?.company_name, "Hospital");
  const correction = evidenceSignal("ccgp", { ...stub(), kind: "correction" }, body.replace('\u4e00\u3001\u9879\u76ee\u7f16\u53f7 ', '\u539f\u516c\u544a\u7684\u91c7\u8d2d\u9879\u76ee\u7f16\u53f7\uff1a'), "software", NOW);
  assert.equal(correction.payload?.project_number, "WH-2026-752"); assert.equal(correction.payload?.deadline, null);
  assert.equal(plain('&ldquo;scope&rdquo; &amp; &#x4e2d;'), "\u201cscope\u201d & \u4e2d");
});
test("many public keywords are bounded per worker and fairly resume both sources", async () => {
  const ctx = context(), store = new MemoryFeedStore(), a = new Adapter("ccgp", 0), b = new Adapter("ggzy", 0);
  const many = { ...config, keywords: ["software", "encryption", "database"] };
  const first = await drainOfficialFeed(ctx, [a, b], { config: many, store, now: () => NOW });
  assert.equal(first.processed, 2); assert.equal(a.lists, 1); assert.equal(b.lists, 1);
  const second = await drainOfficialFeed(ctx, [a, b], { config: many, store, now: () => new Date(NOW.getTime() + 60_000) });
  assert.equal(second.processed, 2); assert.equal(a.lists, 2); assert.equal(b.lists, 2);
  assert.equal((await readOfficialFeed(ctx, many, store)).filter(s => s.state === "empty").length, 4);
});

test("default acquisition skips award details and expired tenders, explicit opt-in records awards", async () => {
  const run = async (noticeKinds?: readonly ("tender" | "award")[]) => {
    const ctx = context(), state = new MemoryFeedStore();
    const records = [{ ...stub(1), kind: "award" as const }, stub(2), stub(3)];
    const downloaded: string[] = [];
    const adapter: FeedAdapter = { source: "ccgp", async list() { return { total: 3, pages: 1, records }; },
      async detail(s) { downloaded.push(s.ref); return { source: "ccgp", sourceRef: s.ref, subject: s.title, signalType: "tender", detectedAt: NOW,
        payload: { notice_kind: s.kind, deadline: s.ref === "2" ? NOW.toISOString() : "2026-12-10T02:00:00Z" } }; } };
    await drainOfficialFeed(ctx, [adapter], { config: { ...config, sources: ["ccgp"], noticeKinds }, store: state, now: () => NOW });
    return { downloaded, rows: await ctx.store.listSignals(ctx.workspaceId) };
  };
  const defaults = await run();
  assert.deepEqual(defaults.downloaded, ["2", "3"]);
  assert.deepEqual(defaults.rows.map(r => r.sourceRef), ["3"]);
  const awards = await run(["award"]);
  assert.deepEqual(awards.downloaded, ["1"]);
  assert.equal(awards.rows[0].payload.notice_kind, "award");
  assert.equal(officialPromotionBlock(awards.rows[0], NOW), "official_notice_not_actionable");
  assert.deepEqual((await run([])).downloaded, []);
});
test("notice selection changes and permutations have correct independent progress keys", () => {
  assert.notEqual(queryKey("software"), queryKey("software", ["tender", "award"]));
  assert.equal(queryKey("software", ["award", "tender"]), queryKey("software", ["tender", "award"]));
});
test("tender public notice expiry is extracted without treating award publicity as a tender", () => {
  const html = '<p>\u516c\u793a\u622a\u6b62\u65f6\u95f4:2026-11-29 18:00:00</p><p>A sufficiently detailed procurement public notice with project scope and buyer evidence for reliable extraction.</p>';
  assert.equal(evidenceSignal("ccgp", stub(), html, "software", NOW).payload?.deadline, "2026-11-29T18:00:00+08:00");
  assert.equal(evidenceSignal("ccgp", { ...stub(), kind: "award" }, html, "software", NOW).payload?.deadline, null);
});
