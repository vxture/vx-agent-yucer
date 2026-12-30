import { cookies } from "next/headers";
import { getOidcConfig } from "../../../auth/lib/config";
import { getPrismaClient, prismaEnabled } from "../../../lib/db";
import type { ContinuationReceipt } from "../../../domains/copilot/task-continuity";
import { dispatchDelegatedTaskForm,proposeExecution,readExecutions, type ExecutionContext } from "../../../domains/copilot/execution-service";
import { writeBusinessForm } from "../../../domains/copilot/execution-domain";
import { topicFeed } from "../../../domains/judgement/topic-feed";
import { scheduledJudgementFeed } from "../../../domains/judgement/scheduled-feed";
import { readJudgementRevision } from "../../../domains/judgement/feed-revision";
import { snoozeJudgement } from "../../../domains/judgement/service";
import {
  readTopicEvidence,
  type TopicContext,
} from "../../../domains/judgement/topic-service";
import { accessSource, businessBindings, businessRecords, digest } from "./business";
import { readBusinessDetailSource } from "./business-detail";
import { readVisitTaskSource,readVisitReportTaskSource } from "./visit-detail";
import { readSettlementSource } from "./settlement-detail";
import { readProductRoster } from "../../../platform/product-roster";
import { getAuthzStore } from "../../../authz/store";
import { createHash } from "node:crypto";
import { can } from "../../../authz/decide";
import {
  resolveFreshAppSession,
  type AppSession,
} from "../../../(app)/lib/session";
import { getAccountDetail } from "../../../domains/account/service";
import { listLeads } from "../../../domains/signal/service";
import { listProducts, listSolutionBasics, readSolutionComposition } from "../../../domains/catalog/service";
import { currentStrategyPlans } from "../../../domains/strategy/lib/current-plans";
import {
  listPlans,
  listSegments,
  listCampaigns,
} from "../../../domains/strategy/service";
import { listProjects } from "../../../domains/delivery/service";
import {
  getTopicStore,
  getCatalogStore,
  getCopilotStore,
  getDeliveryStore,
  getStrategyStore,
  getTaskStore,
  getMemoryStore,
  getKnowledgeStore,
} from "../../../domains/shared/registry";
import type {
  TaskObject,
  TaskSource,
} from "../../../domains/copilot/lib/task-contract";
import type { TaskContext } from "../../../domains/copilot/task-service";

export function topicBindings(session: AppSession) {
  const base = {
    workspaceId: session.workspaceId,
    sub: session.user.sub,
    holder: session.authz,
    entitlement: session.entitlement,
    stores: session.stores,
    allowWorkspaceMetrics: session.scope.kind === "workspace",
  };
  const accessVersion = createHash("sha256")
      .update(
        JSON.stringify({
          permissions: [...session.authz.permissions].sort((a, b) =>
            a.localeCompare(b),
          ),
          scope: session.scope,
          tier: session.entitlement.tier,
          bundled: session.entitlement.bundled,
        }),
      )
      .digest("hex");
  return {
    ...base,
    topics: getTopicStore(),
    accessVersion,
    dailyFeed: (scope?: "mine" | "all", mode?: "current" | "snapshot") => scheduledJudgementFeed({ ...base, accessVersion }, scope, new Date(), undefined, mode),
    judgementRevision: () => readJudgementRevision(base.workspaceId),
    judgements: (scope?: "mine" | "all", includeSnoozed = false) =>
      topicFeed(base, { scope, includeSnoozed }),
    snooze: (
      id: string,
      urgency: import("../../../domains/judgement/lib/judgement").Urgency,
    ) =>
      snoozeJudgement(
        { ...base, store: getCopilotStore() },
        { judgementId: id, urgency },
      ),
  };
}
export async function topicRequestContext(): Promise<TopicContext | null> {
  const access = await taskRequestContext();
  return access
    ? {
        ...access.context,
        ...topicBindings(access.session),
        refresh: topicRequestContext,
      }
    : null;
}

// Only identity and source-version metadata cross this boundary in 01A.
// Business field query/form adapters belong to 04A. Scoped stores are mandatory.
export async function readTaskSource(
  session: AppSession,
  object: TaskObject,
): Promise<TaskSource | null> {
  const base = {
    workspaceId: session.workspaceId,
    sub: session.user.sub,
    holder: session.authz,
    entitlement: session.entitlement,
  };
  let value: unknown = null;
  switch (object.kind) {
    case "visit":return readVisitTaskSource(session,object);
    case "visit_report":return readVisitReportTaskSource(session,object);
    case "contract":case "project":case "instalment":return readSettlementSource(session,object);
    case "judgement": {
      const evidence = await readTopicEvidence(
        topicBindings(session),
        object.id,
      );
      return evidence ? { ...object, version: evidence.version } : null;
    }
    case "sales_target": {
      const rows = await businessRecords(session, "sales_target").catch(
        () => [],
      );
      value = rows.find(r=>r.object.id===object.id)?.data ?? null;
      break;
    }
    case "access": {const access=accessSource(session);return access.id===object.id?access:null;}
    case "sales_plan": {const rows=await businessRecords(session,"sales_plan");const row=rows.find(r=>r.object.id===object.id);return row?{...object,version:digest(row.data)}:null;}

    case "account":
    case "opportunity": return readBusinessDetailSource(session, object);
    case "signal":
    case "execution": {
      const rows = await businessRecords(session,object.kind);
      value = rows.find(row => row.object.id === object.id)?.data ?? null;
      break;
    }
    case "lead": {
      const r = await listLeads({ ...base, store: session.stores.signal() });
      value = r.ok ? r.value.find((x) => x.id === object.id) : null;
      break;
    }
    case "strategy":
    case "plan": {
      const r = await listPlans({ ...base, store: getStrategyStore() });
      value = r.ok
        ? r.value
            .filter((x) => {
              const current = currentStrategyPlans(r.value).find(
                (p) => (p.lineageId ?? p.id) === (x.lineageId ?? x.id),
              );
              return current?.id === x.id || x.status === "draft";
            })
            .find((x) => x.id === object.id)
        : null;
      break;
    }
    case "segment": {
      const r = await listSegments({ ...base, store: getStrategyStore() }, { id: object.id });
      value = r.ok ? r.value.find((x) => x.id === object.id) : null;
      break;
    }
    case "campaign": {
      const r = await listCampaigns({ ...base, store: getStrategyStore() });
      value = r.ok ? r.value.find((x) => x.id === object.id) : null;
      break;
    }
    case "product": {
      const r = await listProducts({ ...base, store: getCatalogStore() }, { id: object.id });
      value = r.ok ? r.value.find((x) => x.id === object.id) : null;
      break;
    }
    case "solution": {
      const ctx = { ...base, store: getCatalogStore() };
      const r = await listSolutionBasics(ctx, { id: object.id });
      const solution = r.ok ? r.value.find(x => x.id === object.id) : null;
      const items = solution ? await readSolutionComposition(ctx, object.id) : null;
      value = solution && items?.ok ? { solution, items: items.value } : null;
      break;
    }
  }
  if (!value) return null;
  return {
    ...object,
    version: createHash("sha256")
      .update(
        JSON.stringify(value, (_k, v) =>
          typeof v === "bigint" ? v.toString() : v,
        ),
      )
      .digest("hex"),
  };
}

export async function taskRequestContext(): Promise<{
  context: TaskContext;
  session: AppSession;
} | null> {
  const session = await resolveFreshAppSession();
  if (
    !session ||
    !can(session.authz, session.entitlement, "copilot.ask", "data").allowed
  )
    return null;
  const cookie=prismaEnabled()?(await cookies()).get(getOidcConfig().cookieName)?.value:null;
  async function execution():Promise<ExecutionContext> {
    const access=await taskRequestContext();
    if(!access||!cookie||access.session.workspaceId!==session!.workspaceId||access.session.user.sub!==session!.user.sub)throw Error("access_changed");
    return {task:access.context,sessionHash:createHash("sha256").update(cookie).digest("hex"),write:async(...args)=>{
      const fresh=await taskRequestContext();
      if(!fresh||fresh.session.workspaceId!==session!.workspaceId||fresh.session.user.sub!==session!.user.sub)throw Error("access_changed");
      return writeBusinessForm(fresh.session,...args);
    }};
  }
  return {
    session,
    context: {
      describe: async objects => {
        const labels: Record<string, string> = {};
        for (const kind of new Set(objects.map(object => object.kind))) {
          if(kind==="visit_report"){
            const {readVisitAdviceReport}=await import("../../../domains/copilot/visit-advice-service");
            const {visitTaskAdviceContext}=await import("../../../domains/copilot/visit-task-context");
            const {readVisit}=await import("../../../domains/account/visit-service");
            const context=visitTaskAdviceContext(session);
            for(const object of objects.filter(object=>object.kind===kind)){
              const report=await readVisitAdviceReport(context,object.id);
              if(!report.ok)continue;
              const visit=await readVisit(context,report.value.visitId);
              if(visit.ok)labels[`${kind}:${object.id.toLowerCase()}`]=visit.value.visit.subject;
            }
            continue;
          }
          if (kind === "access" || kind === "judgement" || kind === "sales_target" || kind === "plan") continue;
          const rows = await businessRecords(session, kind);
          for (const object of objects.filter(object => object.kind === kind)) {
            const row = rows.find(row => row.object.id === object.id)?.data;
            if (!row || typeof row !== "object") continue;
            const value = row as Record<string, unknown>;
            const nested = value.solution && typeof value.solution === "object" ? value.solution as Record<string, unknown> : value;
            const label = [nested.name, nested.title, nested.subject].find(value => typeof value === "string" && value.trim());
            if (typeof label === "string") labels[`${kind}:${object.id.toLowerCase()}`] = label.slice(0, 300);
          }
        }
        return labels;
      },
      continuity: prismaEnabled() ? { readReceipts: async ids => {
        const db = await getPrismaClient();
        const rows = await db.agentExecutionReceipt.findMany({
          where: { workspaceId: session.workspaceId, actorSub: session.user.sub, id: { in: [...ids] } },
        });
        const grants = await db.agentExecutionGrant.findMany({ where: { workspaceId: session.workspaceId, actorSub: session.user.sub,
          id: { in: rows.map(row => row.grantId) } }, select: { id: true, confirmedIds: true } });
        return rows.map(row => ({ id: row.id, workspaceId: row.workspaceId, actorSub: row.actorSub, taskId: row.taskId,
          stepId: row.stepId, ruleVersion: row.ruleVersion, createdAt: row.createdAt,
          result: row.result as unknown as ContinuationReceipt["result"], confirmedByUser: grants.find(grant => grant.id === row.grantId)?.confirmedIds.includes(row.stepId) ?? false }));
      } } : undefined,
      execution:cookie?{
        propose:async(taskId,key,operation)=>{const ctx=await execution(),b=await ctx.task.store.load({workspaceId:ctx.task.workspaceId,actorSub:ctx.task.sub},taskId,true),draft=b?.drafts.find(d=>d.key===key&&d.contractVersion==="business-form/1");if(!draft)throw Error("form_changed");return proposeExecution(ctx,taskId,{key,draftId:draft.id,operation});},
        receipts:async taskId=>(await readExecutions(await execution(),taskId)).receipts,
        dispatch:async(taskId,key,operation,requestId)=>{const ctx=await execution(),b=await ctx.task.store.load({workspaceId:ctx.task.workspaceId,actorSub:ctx.task.sub},taskId,true),draft=b?.drafts.find(d=>d.key===key&&d.contractVersion==="business-form/1");if(!draft)throw Error("form_changed");return dispatchDelegatedTaskForm(ctx,taskId,{key,draftId:draft.id,operation,requestId});},
      }:undefined,
      workspaceId: session.workspaceId,
      sub: session.user.sub,
      holder: session.authz,
      entitlement: session.entitlement,
      store: getTaskStore(),
      memory: getMemoryStore(),
      knowledge: getKnowledgeStore(),
      knowledgeMembers: async () => {
        const roster = await readProductRoster(
          session.workspaceId,
          session.user.activeOrg,
        );
        if (roster !== null)
          return roster.map((m) => ({
            sub: m.subject,
            displayName: m.displayName,
          }));
        if (
          process.env.DEPLOY_STAGE === "production" ||
          process.env.DEPLOY_STAGE === "beta"
        )
          throw new Error("knowledge_roster_unavailable");
        return (await getAuthzStore().listMembers(session.workspaceId))
          .filter((m) => m.status === "active")
          .map((m) => ({ sub: m.sub, displayName: m.displayName }));
      },
      sessions: getCopilotStore(),
      business: businessBindings(session, object=>readTaskSource(session,object)),
      source: (object) => readTaskSource(session, object),
      judgementEvidence: async (objects) => {
        const rows = [];
        for (const o of objects.filter((o) => o.kind === "judgement")) {
          const r = await readTopicEvidence(topicBindings(session), o.id);
          if (!r || r.version !== o.version) throw new Error("source_changed");
          rows.push(r.finding);
        }
        return rows;
      },
      refresh: async () => (await taskRequestContext())?.context ?? null,
    },
  };
}
