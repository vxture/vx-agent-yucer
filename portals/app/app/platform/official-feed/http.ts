import { createHash } from "node:crypto";
import Redis from "ioredis";
import { isDeployedStage } from "../../lib/deploy-stage";
import { SourceError } from "./types";

const HOSTS = new Set(["www.ccgp.gov.cn", "search.ccgp.gov.cn", "www.ggzy.gov.cn"]);
const USER_AGENT = "Yucer-OfficialFeed/1.0 (+https://yucer.vxture.com; low-volume-public-procurement)";
const GAP_MS = 5000;
export function officialUrl(value: string, base?: string): string {
  let url: URL;
  try { url = new URL(value, base); } catch { throw new SourceError("structure_changed"); }
  if (!HOSTS.has(url.hostname) || url.username || url.password || url.port || !["https:", "http:"].includes(url.protocol)) throw new SourceError("structure_changed");
  url.protocol = "https:";
  url.hash = "";
  return url.toString();
}
interface Rule { allow: boolean; path: string }
/** Longest matching path wins; an explicit agent group supersedes wildcard. */
export function robotsAllows(text: string, path: string): boolean {
  const groups: { agents: string[]; rules: Rule[] }[] = [];
  let group: typeof groups[number] | undefined;
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*([a-z-]+)\s*:\s*([^#]*)/i.exec(line);
    if (!match) continue;
    const name = match[1].toLowerCase(), value = match[2].trim();
    if (name === "user-agent") {
      if (!group || group.rules.length) { group = { agents: [], rules: [] }; groups.push(group); }
      group.agents.push(value.toLowerCase());
    } else if (group && ["allow", "disallow"].includes(name) && value) group.rules.push({ allow: name === "allow", path: value });
  }
  const specific = groups.filter(g => g.agents.some(a => a !== "*" && USER_AGENT.toLowerCase().includes(a)));
  const selected = specific.length ? specific : groups.filter(g => g.agents.includes("*"));
  const matches = selected.flatMap(g => g.rules).filter(r => {
    const pattern = r.path.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$");
    return new RegExp("^" + pattern).test(path);
  }).sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow));
  return matches[0]?.allow ?? true;
}
let redis: Redis | null = null;
const localSlots = new Map<string, number>();
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
async function reserve(host: string) {
  // Shared reservations across all workspaces and replicas, never a per-user QPS.
  let slot: number;
  if (process.env.REDIS_URL) {
    redis ??= new Redis(process.env.REDIS_URL, { protocol: 2, maxRetriesPerRequest: 1, connectTimeout: 2000 });
    slot = Number(await redis.eval("local t=redis.call('TIME'); local now=t[1]*1000+math.floor(t[2]/1000); local s=math.max(now,tonumber(redis.call('GET',KEYS[1]) or '0')); redis.call('SET',KEYS[1],s+5000,'PX',3600000); return s-now", 1, "yucer:official:pace:" + host));
  } else {
    if (isDeployedStage()) throw new SourceError("policy_unavailable");
    const now = Date.now(), at = Math.max(now, localSlots.get(host) ?? 0);
    localSlots.set(host, at + GAP_MS); slot = at - now;
  }
  if (slot > 60_000) throw new SourceError("rate_limited", slot);
  if (slot > 0) await sleep(slot);
}
export interface OfficialHttp { read(url: string, form?: URLSearchParams): Promise<string> }
export class OfficialHttpClient implements OfficialHttp {
  private policies = new Map<string, { text: string; expires: number }>();
  constructor(private readonly transport: typeof fetch = fetch, private readonly pace: (host: string) => Promise<void> = reserve) {}
  private async request(url: string, form?: URLSearchParams): Promise<{ text: string; status: number }> {
    const target = new URL(officialUrl(url));
    await this.pace(target.hostname);
    let response: Response;
    try {
      response = await this.transport(target, { method: form ? "POST" : "GET", body: form?.toString(),
        headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/json,text/plain", ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}) },
        redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(20_000) });
    } catch { throw new SourceError("network"); }
    if (response.status === 429) {
      await response.body?.cancel();
      const retry = response.headers.get("retry-after"), seconds = Number(retry);
      const delay = retry && Number.isFinite(seconds) ? seconds * 1000 : Math.max(0, Date.parse(retry ?? "") - Date.now());
      throw new SourceError("rate_limited", Number.isFinite(delay) ? Math.min(delay, 86400_000) : 0);
    }
    if (response.status === 403) { await response.body?.cancel(); throw new SourceError("forbidden"); }
    // No cookies, authentication, redirect chasing, challenge solving or TLS overrides.
    if (response.status >= 300 && response.status < 400) { await response.body?.cancel(); throw new SourceError("http_error"); }
    if (!response.ok && response.status !== 404) { await response.body?.cancel(); throw new SourceError("http_error"); }
    if (Number(response.headers.get("content-length")) > 4_000_000) { await response.body?.cancel(); throw new SourceError("structure_changed"); }
    const reader = response.body?.getReader();
    if (!reader) throw new SourceError("structure_changed");
    const chunks: Uint8Array[] = []; let size = 0;
    try {
      while (true) { const part = await reader.read(); if (part.done) break; size += part.value.byteLength;
        if (size > 4_000_000) { await reader.cancel(); throw new SourceError("structure_changed"); } chunks.push(part.value); }
    } catch (e) { throw e instanceof SourceError ? e : new SourceError("network"); }
    const encoding = /charset\s*=\s*([a-z0-9-]+)/i.exec(response.headers.get("content-type") ?? "")?.[1] ?? "utf-8";
    let text: string;
    try { text = new TextDecoder(encoding).decode(Buffer.concat(chunks)); } catch { throw new SourceError("structure_changed"); }
    return { text, status: response.status };
  }
  async read(value: string, form?: URLSearchParams): Promise<string> {
    const url = new URL(officialUrl(value));
    let policy = this.policies.get(url.origin);
    if (!policy || policy.expires <= Date.now()) {
      const response = await this.request(url.origin + "/robots.txt");
      if (response.status !== 404 && (!/user-agent\s*:/i.test(response.text) || /<html/i.test(response.text))) throw new SourceError("policy_unavailable");
      policy = { text: response.status === 404 ? "" : response.text, expires: Date.now() + 3600_000 };
      this.policies.set(url.origin, policy);
    }
    // Pause if a site asks for a slower cadence until an operator configures it.
    if ([...policy.text.matchAll(/crawl-delay\s*:\s*([\d.]+)/gi)].some(m => Number(m[1]) > GAP_MS / 1000)) throw new SourceError("policy_unavailable");
    if (!robotsAllows(policy.text, url.pathname + url.search)) throw new SourceError("robots_denied");
    const response = await this.request(url.toString(), form);
    if (response.status === 404) throw new SourceError("http_error");
    if (/verify\.ccgp\.gov\.cn|<title>[^<]*(?:captcha|\u9a8c\u8bc1\u7801|\u5b89\u5168\u9a8c\u8bc1)|name=["']verifyCode["']/i.test(response.text)) throw new SourceError("captcha");
    return response.text;
  }
}
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
