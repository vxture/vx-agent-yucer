import { chinaDay } from "./config";
import { officialUrl, type OfficialHttp } from "./http";
import { chinaTimestamp, classify, evidenceSignal, plain } from "./parse";
import { SourceError, type FeedAdapter, type FeedCursor, type NoticePage, type NoticeStub } from "./types";

export function parseCcgpList(html: string): NoticePage {
  const totalText = /\u5171\u627e\u5230\s*(\d+)\s*\u6761\u5185\u5bb9/.exec(plain(html));
  const container = /<ul\b[^>]*class=["']vT-srch-result-list-bid["'][^>]*>([\s\S]*?)<\/ul>/i.exec(html);
  if (!totalText || !container) throw new SourceError("structure_changed");
  const total = Number(totalText[1]);
  const records = [...container[1].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map(item => {
    const anchor = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i.exec(item[1]);
    const meta = plain(/<span\b[^>]*>([\s\S]*?)<\/span>/i.exec(item[1])?.[1] ?? "");
    const title = plain(anchor?.[2] ?? ""), publishedAt = chinaTimestamp(meta);
    if (!anchor || !title || title.length > 255 || !publishedAt) throw new SourceError("structure_changed");
    const url = officialUrl(anchor[1]), ref = /\/t\d{8}_(\d+)\.htm$/.exec(new URL(url).pathname)?.[1];
    if (new URL(url).hostname !== "www.ccgp.gov.cn" || !ref) throw new SourceError("structure_changed");
    return { ref, url, title, publishedAt, precision: "second" as const, kind: classify(title), publisher: "ccgp",
      buyer: /\u91c7\u8d2d\u4eba[\uff1a:]\s*([^|]+)/.exec(meta)?.[1].trim(), region: meta.split("|").at(-2)?.trim(), summary: plain(/<p\b[^>]*>([\s\S]*?)<\/p>/i.exec(item[1])?.[1] ?? "") };
  });
  const pages = Math.ceil(total / 20);
  if (records.length > 20 || (total > 0 && records.length === 0) || records.length > total) throw new SourceError("structure_changed");
  return { records, total, pages };
}
export function parseGgzyList(text: string): NoticePage {
  let raw: { code?: number; data?: { records?: Record<string, unknown>[]; total?: number; pages?: number; size?: number; current?: number } };
  try { raw = JSON.parse(text); } catch { throw new SourceError("structure_changed"); }
  if (raw.code === 829) throw new SourceError("captcha");
  if (raw.code !== 200 || !raw.data || !Array.isArray(raw.data.records) || !Number.isInteger(raw.data.total) || !Number.isInteger(raw.data.pages) || Number(raw.data.total) < 0) throw new SourceError("structure_changed");
  const records = raw.data.records.map(r => {
    const title = typeof r.title === "string" ? plain(r.title) : "", ref = typeof r.id === "string" ? r.id : "";
    const publishedAt = typeof r.publishTime === "string" ? chinaTimestamp(r.publishTime) : null;
    if (!title || title.length > 255 || !/^[a-z\d]{1,128}$/i.test(ref) || !publishedAt || typeof r.url !== "string") throw new SourceError("structure_changed");
    const url = officialUrl(r.url, "https://www.ggzy.gov.cn");
    if (new URL(url).hostname !== "www.ggzy.gov.cn" || !/^\/information\/deal\/html\/a\/\d+\/\d+\/\d{8}\/[a-z\d]+\.html$/i.test(new URL(url).pathname)) throw new SourceError("structure_changed");
    const kind = classify(title + " " + String(r.informationTypeText ?? ""));
    return { ref, url, title, publishedAt, precision: "date" as const, kind, region: String(r.provinceText ?? ""), publisher: String(r.transactionSourcesPlatformText ?? "ggzy") };
  });
  if (records.length > 20 || (raw.data.total! > 0 && records.length === 0) || raw.data.pages! !== Math.ceil(raw.data.total! / 20)) throw new SourceError("structure_changed");
  return { records, total: raw.data.total!, pages: raw.data.pages! };
}
export class CcgpAdapter implements FeedAdapter {
  readonly source = "ccgp" as const;
  constructor(private readonly http: OfficialHttp) {}
  async list(keyword: string, c: FeedCursor) {
    const query = new URLSearchParams({ searchtype: "1", page_index: String(c.page), bidSort: "0", pinMu: "0", bidType: "0", dbselect: "bidx", kw: keyword,
      start_time: chinaDay(c.since).replaceAll("-", ":"), end_time: chinaDay(c.until).replaceAll("-", ":"), timeType: "2", zoneId: "", displayZone: "", buyerName: "", projectId: "", agentName: "" });
    return parseCcgpList(await this.http.read("https://search.ccgp.gov.cn/bxsearch?" + query));
  }
  async detail(stub: NoticeStub, keyword: string) {
    const html = await this.http.read(stub.url);
    if (!/class=["'][^"']*vF_detail_content/.test(html)) throw new SourceError("structure_changed");
    return evidenceSignal(this.source, stub, html, keyword);
  }
}
export class GgzyAdapter implements FeedAdapter {
  readonly source = "ggzy" as const;
  constructor(private readonly http: OfficialHttp) {}
  async list(keyword: string, c: FeedCursor) {
    const form = new URLSearchParams({ DEAL_CLASSIFY: "02", DEAL_TIME: "06", SOURCE_TYPE: "1", PAGENUMBER: String(c.page), FINDTXT: keyword, TIMEBEGIN: chinaDay(c.since), TIMEEND: chinaDay(c.until) });
    return parseGgzyList(await this.http.read("https://www.ggzy.gov.cn/information/pubTradingInfo/getTradList", form));
  }
  async detail(stub: NoticeStub, keyword: string) {
    // The national HTML/a shell frames HTML/b. Derive only this allowlisted path;
    // arbitrary iframe URLs and original third-party URLs are never fetched.
    const bodyUrl = stub.url.replace("/html/a/", "/html/b/");
    const html = await this.http.read(bodyUrl);
    if (!/id=["']mycontent["']|class=["'][^"']*detail_content/.test(html)) throw new SourceError("structure_changed");
    return evidenceSignal(this.source, stub, html, keyword);
  }
}
