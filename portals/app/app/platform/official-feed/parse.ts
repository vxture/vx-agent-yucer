import { SourceError, type NoticeKind, type NoticeStub } from "./types";
import { digest, officialUrl } from "./http";
import type { NewSignal } from "../../domains/signal/store";
import { Parser } from "htmlparser2";

const TEXT_BLOCKS = new Set(["p", "div", "br", "tr", "td", "th", "h1", "h2", "h3", "h4", "h5", "h6", "li", "blockquote", "table"]);
/** Extract display text with HTML parsing; the result is never trusted HTML. */
export function plain(html: string): string {
  const parts: string[] = [];
  let hidden = false;
  const parser = new Parser({
    onopentag(name) {
      if (name === "script" || name === "style") hidden = true;
      if (TEXT_BLOCKS.has(name)) parts.push(" ");
    },
    ontext(text) { if (!hidden) parts.push(text); },
    onclosetag(name) {
      if (name === "script" || name === "style") hidden = false;
      if (TEXT_BLOCKS.has(name)) parts.push(" ");
    },
  }, { decodeEntities: true });
  parser.end(html);
  return parts.join("").replace(/\s+/g, " ").trim();
}
export function classify(title: string): NoticeKind {
  if (/\u7ec8\u6b62|\u5e9f\u6807|\u6d41\u6807|\u53d6\u6d88|\u4e2d\u6b62/.test(title)) return "termination";
  if (/\u66f4\u6b63|\u53d8\u66f4|\u6f84\u6e05|\u8865\u5145\u516c\u544a/.test(title)) return "correction";
  if (/\u4e2d\u6807|\u6210\u4ea4|\u7ed3\u679c\u516c\u544a|\u5408\u540c\u516c\u544a|\u5408\u540c\u516c\u793a/.test(title)) return "award";
  if (/\u91c7\u8d2d\u610f\u5411|\u91c7\u8d2d\u9700\u6c42|\u5f81\u6c42\u610f\u89c1/.test(title)) return "intention";
  if (/\u62db\u6807\u516c\u544a|\u91c7\u8d2d\u516c\u544a|\u78cb\u5546\u516c\u544a|\u8c08\u5224\u516c\u544a|\u8be2\u4ef7\u516c\u544a|\u8d44\u683c\u9884\u5ba1\u516c\u544a|\u5f81\u96c6\u516c\u544a|\u8d44\u5ba1\u516c\u544a|\u62db\u6807|\u91c7\u8d2d\/\u8d44\u5ba1/.test(title)) return "tender";
  return "other";
}
export function chinaTimestamp(value: string): string | null {
  const m = /(20\d{2})[\u5e74.\/-](\d{1,2})[\u6708.\/-](\d{1,2})\u65e5?(?:\s*(\d{1,2})[:\u70b9\u65f6](\d{1,2})\u5206?(?::(\d{1,2}))?)?/.exec(value);
  if (!m) return null;
  const [, y, mo, d, h = "0", mi = "0", s = "0"] = m;
  const result = `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}T${h.padStart(2, "0")}:${mi.padStart(2, "0")}:${s.padStart(2, "0")}+08:00`;
  const date = new Date(result);
  return Number.isFinite(date.getTime()) && date.getUTCFullYear() >= 2000 && Number(mo) <= 12 && Number(d) <= 31 && Number(h) <= 23 && Number(mi) <= 59 && Number(s) <= 59 && new Date(date.getTime() + 8 * 3600_000).toISOString().slice(0, 10) === `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}` ? result : null;
}
export function budgetCny(value: string): number | null {
  if (/\u7f8e\u5143|\u6b27\u5143|\u6e2f\u5e01|USD|EUR|HKD|%/.test(value)) return null;
  const m = /(?:[\uffe5\u00a5]\s*)?([\d,]+(?:\.\d+)?)\s*(\u4ebf\u5143|\u4e07\u5143|\u5143)/.exec(value);
  if (!m) return null;
  const number = Number(m[1].replaceAll(",", "")) * (m[2] === "\u4ebf\u5143" ? 100000000 : m[2] === "\u4e07\u5143" ? 10000 : 1);
  return Number.isFinite(number) && number >= 0 && number < 1e14 ? Math.round(number * 100) / 100 : null;
}
export function cells(html: string): Map<string, string> {
  const result = new Map<string, string>();
  for (const row of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const values = [...row[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(v => plain(v[1]));
    for (let i = 0; i + 1 < values.length; i += 2) if (values[i] && values[i + 1] && !result.has(values[i])) result.set(values[i], values[i + 1]);
  }
  return result;
}
export function evidenceSignal(source: "ccgp" | "ggzy", stub: NoticeStub, html: string, keyword: string, now = new Date()): NewSignal {
  const text = plain(html), table = cells(html);
  if (text.length < 80) throw new SourceError("structure_changed");
  const buyer = table.get("\u91c7\u8d2d\u5355\u4f4d") ?? table.get("\u91c7\u8d2d\u4eba") ?? table.get("\u91c7\u8d2d\u4eba\u540d\u79f0")
    ?? /(?:\u91c7\u8d2d\u4eba\u4fe1\u606f|\u62db\u6807\u4eba\u4fe1\u606f).{0,60}?\u540d\s*\u79f0\s*[\uff1a:]\s*([^\s]{2,100})/.exec(text)?.[1]
    ?? /(?:\u91c7\u8d2d\u4eba\u540d\u79f0|\u91c7\u8d2d\u4eba|\u62db\u6807\u4eba)\s*[\uff1a:]\s*([^\s]{2,100})/.exec(text)?.[1]
    ?? /\u53d7\s*([^\s]{2,100})\s*\u59d4\u6258/.exec(text)?.[1] ?? stub.buyer ?? null;
  const project = table.get("\u9879\u76ee\u7f16\u53f7") ?? /(?:^|\s)(?:[\u4e00\u4e8c\u4e09\u56db\u4e94\u516d\u4e03\u516b\u4e5d\u5341\d]+[\u3001.\uff0e]\s*)?(?:\u539f\u516c\u544a\u7684)?(?:\u91c7\u8d2d)?(?:\u9879\u76ee\u7f16\u53f7|\u62db\u6807\u7f16\u53f7)(?:\s*[\uff1a:]\s*|\s+)([^\s\uff0c,\u3002\uff1b;]{2,120})/.exec(text)?.[1] ?? null;
  const budgetMatch = /\u9884\u7b97\u91d1\u989d\s*(?:[\uff08(]\s*(\u4ebf\u5143|\u4e07\u5143|\u5143)\s*[\uff09)])?\s*[\uff1a:]\s*([\uffe5\u00a5]?\s*[\d,.]+)\s*[\uff08(]?\s*(\u4ebf\u5143|\u4e07\u5143|\u5143)?/.exec(text);
  const unitBudget = budgetMatch && (budgetMatch[1] || budgetMatch[3]) ? budgetMatch[2] + (budgetMatch[3] ?? budgetMatch[1]) : "";
  const budgetText = table.get("\u9884\u7b97\u91d1\u989d") ?? unitBudget;
  // Match the submission clause, never the document acquisition or sale dates.
  const submission = /(?:\u63d0\u4ea4\u6295\u6807\u6587\u4ef6\u622a\u6b62\u65f6\u95f4|\u54cd\u5e94\u6587\u4ef6\u63d0\u4ea4\u622a\u6b62\u65f6\u95f4|\u6295\u6807\u622a\u6b62\u65f6\u95f4|\u54cd\u5e94\u6587\u4ef6\u622a\u6b62\u65f6\u95f4)\s*[\uff1a:]?\s*(20\d{2}[^\u3002\uff1b]{5,55})/.exec(text)?.[1]
    ?? /\u5e76\u4e8e\s*(20\d{2}[^\u3002\uff1b]{5,55}?)(?:\u524d|\uff08\u5317\u4eac\u65f6\u95f4\uff09)/.exec(text)?.[1] ?? "";
  const tenderEnd = table.get("\u6295\u6807\u622a\u6b62\u65f6\u95f4") ?? table.get("\u63d0\u4ea4\u6295\u6807\u6587\u4ef6\u622a\u6b62\u65f6\u95f4")
    ?? /(?:\u516c\u793a\u622a\u6b62\u65f6\u95f4|\u516c\u544a\u622a\u6b62\u65f6\u95f4)\s*[\uff1a:]?\s*(20\d{2}[^\u3002\uff1b]{5,55})/.exec(text)?.[1] ?? submission;
  const deadline = stub.kind === "tender" ? chinaTimestamp(tenderEnd) : null;
  const summary = /(?:\u91c7\u8d2d\u9700\u6c42)\s*[\uff1a:]?\s*(.{10,500})/.exec(text)?.[1] ?? stub.summary ?? null;
  const amount = budgetCny(budgetText);
  const published = stub.publishedAt;
  if (!published) throw new SourceError("structure_changed");
  const kind = stub.kind;
  return { source, sourceRef: stub.ref, subject: stub.title, detectedAt: new Date(published), signalType: kind === "tender" ? "tender" : kind === "intention" ? "intent" : "other",
    payload: { url: officialUrl(stub.url), publisher: stub.publisher ?? source, notice_kind: kind,
      company_name: buyer, project_number: project, region: table.get("\u884c\u653f\u533a\u57df") ?? stub.region ?? null,
      amount, currency: amount === null ? null : "CNY", amount_kind: amount === null ? null : "budget", deadline,
      published_at: published, published_precision: stub.precision, fetched_at: now.toISOString(), raw_sha256: digest(html),
      summary: summary?.slice(0, 300) ?? null, keyword, extract_version: 2 } };
}
