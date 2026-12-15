/**
 * Manual, expiring QA entry. Uses the current member ticket, never service mode.
 * @package @yucer/app
 * @layer Presentation
 * @category acceptance
 * @author AI-Generated
 * @date 2026-12-15
 */
import { AtlasClient, getAtlasConfig, type AtlasContext, type AtlasConfig, type AtlasDeps } from "../../agent/atlas/client";
import { ACCEPTANCE_CASES, ACCEPTANCE_PLAN, ACCEPTANCE_SCOPE, acceptanceAllowed, acceptanceBudget, acceptanceCase, acceptanceIdentity } from "../../agent/atlas/acceptance-plan";
import { executeAcceptanceCase } from "../../agent/atlas/acceptance-execution";
import { loseCompletedAcceptanceResponse } from "../../agent/atlas/acceptance-transport";
import { taskRequestContext } from "../copilot/tasks/context";
import { privateRequest } from "../copilot/tasks/http";
import { requireCopilotMemberToken } from "../copilot/member-token";
import { tenantIdOf } from "../../(app)/lib/session";
import type { FetchLike } from "../../platform/s2s";
import { DIAGNOSTICS_TEXT } from "../../(app)/lib/messages";
import { errorResponse } from "../../platform/envelope";

export interface AcceptanceHttpDeps {
  resolveAccess?: typeof taskRequestContext;
  createClient?: (config: AtlasConfig, overrides: AtlasDeps) => Pick<AtlasClient, "chat" | "acceptancePlan">;
}
const createClient = (deps: AcceptanceHttpDeps, config: AtlasConfig, overrides: AtlasDeps = {}) => deps.createClient?.(config, overrides) ?? new AtlasClient(config, overrides);
const reply = (body: unknown, status = 200) => {
  const response = status < 400 ? Response.json(body, { status }) : errorResponse(status,
    `AI05_ACCEPTANCE_${String((body as { code?: string }).code ?? "unavailable").toUpperCase()}`,
    "Read the existing request; do not generate again.", { retryable: false });
  response.headers.set("Cache-Control", "private, no-store");
  return response;
};
const escaped = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

async function access(deps: AcceptanceHttpDeps) {
  const value = await (deps.resolveAccess ?? taskRequestContext)();
  if (!value || tenantIdOf(value.session) !== ACCEPTANCE_SCOPE.tenantId ||
    value.context.workspaceId !== ACCEPTANCE_SCOPE.workspaceId || value.context.sub !== ACCEPTANCE_SCOPE.actorSub) return null;
  const record = await value.context.store.record({ workspaceId: value.context.workspaceId, actorSub: value.context.sub }, ACCEPTANCE_SCOPE.taskId);
  if (!record || !record.goal.startsWith("AI05-D")) return null;
  return value;
}

async function currentAtlas(deps: AcceptanceHttpDeps) {
  const current = await access(deps);
  if (!current) return null;
  const ticket = await requireCopilotMemberToken(current.session);
  if (ticket instanceof Response) return null;
  const context: AtlasContext = { tenantId: ACCEPTANCE_SCOPE.tenantId, workspaceId: ACCEPTANCE_SCOPE.workspaceId,
    taskId: ACCEPTANCE_SCOPE.taskId, subjectToken: ticket.subjectToken };
  const client = createClient(deps, { ...getAtlasConfig(), maxRetries: 0 });
  const plan = await client.acceptancePlan({ ...context, deadlineAt: Date.now() + 8_000 });
  if (!plan || typeof plan !== "object" || (plan as { plan?: unknown }).plan !== ACCEPTANCE_PLAN) throw Error("acceptance_plan_unavailable");
  return { current, context, plan };
}

function reportsSettled(plan: unknown): boolean {
  const facts = (plan as { facts?: { case?: string; reports?: { attempts?: number; deliveredAt?: string | null }[] }[] }).facts;
  const receipt = facts?.find(value => value.case === "receipt-loss");
  return !!receipt?.reports?.length && receipt.reports.every(row => !!row.deliveredAt && (row.attempts ?? 0) >= 2);
}

export async function acceptanceGet(deps: AcceptanceHttpDeps = {}): Promise<Response> {
  try {
    const value = await currentAtlas(deps);
    if (!value) return reply({ code: "not_found" }, 404);
    const scope = { workspaceId: ACCEPTANCE_SCOPE.workspaceId, actorSub: ACCEPTANCE_SCOPE.actorSub };
    const rows = await Promise.all(ACCEPTANCE_CASES.map(async name => ({ case: name,
      run: await value.current.context.store.runs.read(scope, ACCEPTANCE_SCOPE.taskId, acceptanceIdentity(name).requestId) })));
    const active = acceptanceAllowed(ACCEPTANCE_SCOPE, Date.now()) && (value.plan as { active?: unknown }).active === true &&
      (value.plan as { ready?: unknown }).ready === true;
    const actions = rows.map((row, index) => {
      const previous = index === 0 || !!rows[index - 1].run && rows[index - 1].run!.status !== "running" && rows[index - 1].run!.status !== "stop_requested";
      const settled = !row.case.startsWith("carry-") || reportsSettled(value.plan);
      return `<form method="post" action="/api/platform-check?probe=ai05-acceptance"><input type="hidden" name="case" value="${row.case}"><button ${!active || row.run || !previous || !settled ? "disabled" : ""}>${row.case}</button> <span>${row.run?.status ?? "not-started"}</span></form>`;
    }).join("\n");
    const copy = DIAGNOSTICS_TEXT.acceptance;
    return new Response(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>AI05 production acceptance</title><main><h1>${escaped(copy.title)}</h1><p>${escaped(copy.note)}</p><p>${escaped(copy.sequence)}</p><pre>${escaped(JSON.stringify(acceptanceBudget(), null, 2))}</pre>${actions}<p><a href="?probe=ai05-acceptance">${escaped(copy.refresh)}</a></p><pre>${escaped(JSON.stringify({ runs: rows, atlas: value.plan }, null, 2))}</pre></main></html>`,
      { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", "Content-Security-Policy": "default-src 'none'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" } });
  } catch { return reply({ code: "acceptance_read_unavailable" }, 503); }
}

export async function acceptancePost(request: Request, deps: AcceptanceHttpDeps = {}): Promise<Response> {
  const rejected = privateRequest(request);
  if (rejected) return rejected;
  try {
    const name = await readAcceptanceCase(request);
    if (!name) return reply({ code: "invalid_request" }, 400);
    const value = await currentAtlas(deps);
    if (!value || !acceptanceAllowed(ACCEPTANCE_SCOPE, Date.now()) || (value.plan as { active?: unknown }).active !== true ||
      (value.plan as { ready?: unknown }).ready !== true) return reply({ code: "not_found" }, 404);
    if (name.startsWith("carry-") && !reportsSettled(value.plan)) return reply({ code: "acceptance_report_recovery_pending" }, 409);
    const cfg = { ...getAtlasConfig(), maxRetries: name === "transport-unknown" ? 2 : 0 };
    if (!cfg.enabled) return reply({ code: "acceptance_unavailable" }, 503);
    const client = createClient(deps, cfg, name === "transport-unknown" ? { fetchImpl: loseCompletedAcceptanceResponse(cfg.baseUrl, globalThis.fetch as FetchLike) } : {});
    const result = await executeAcceptanceCase(name, { runs: value.current.context.store.runs, client, context: { ...value.context, signal: request.signal },
      checkCurrent: async () => { if (!acceptanceAllowed(ACCEPTANCE_SCOPE, Date.now()) || !await access(deps)) throw Error("acceptance_access_changed"); } });
    return reply({ plan: ACCEPTANCE_PLAN, case: name, ...result, note: "Model outcome only; reconcile lifecycle and accounting before accepting the case." });
  } catch { return reply({ code: "acceptance_unavailable", instruction: "Read the existing request; do not generate again." }, 503); }
}

async function readAcceptanceCase(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  let body = "";
  let byteLength = 0;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  try {
    for (;;) {
      const next = await reader.read();
      if (next.done) break;
      byteLength += next.value.byteLength;
      if (byteLength > 128) { await reader.cancel(); return null; }
      body += decoder.decode(next.value, { stream: true });
    }
    body += decoder.decode();
  } finally { reader.releaseLock(); }
  const input = new URLSearchParams(body);
  return [...input.keys()].length === 1 ? acceptanceCase(input.get("case")) : null;
}
