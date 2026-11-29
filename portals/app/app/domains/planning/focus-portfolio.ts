import { can } from "../../authz/decide";
import { readGlobalFocusAccounts } from "../account/focus-service";
import { demand } from "./plan-values";
import { planVersions } from "./plan-state";
import { readFocusWorkspace, type FocusContext } from "./focus-read";
import { readFocusContacts } from "./focus-contacts";
import { readFocusCoverage } from "./focus-coverage";
import type { FocusRow } from "./focus-model";

export type FocusPortfolioRow = FocusRow & { commitments: { year: number; revisionId: string; revenue: FocusRow["revenue"]; actions: FocusRow["actions"] }[] };
export async function readFocusPortfolio(ctx: FocusContext) {
  const accounts = await readGlobalFocusAccounts({ workspaceId:ctx.workspaceId,sub:ctx.sub,holder:ctx.holder,entitlement:ctx.entitlement,store:ctx.accounts });
  demand(accounts.ok, "plan_source_permission");
  const at = (ctx.now?.() ?? new Date()).toISOString();
  const plans = await ctx.store.list(ctx.workspaceId).catch(() => null);
  const results = plans && await Promise.allSettled(plans.filter(p=>planVersions(p,at).current)
    .map(p=>readFocusWorkspace(ctx, {year:p.year}, {includeContactDetails:false})));
  const commitmentsState = !results || results.some(r=>r.status === "rejected") ? "unavailable" as const : "ready" as const;
  const workspaces = results?.flatMap(r=>r.status === "fulfilled" ? [r.value] : []) ?? [];
  const canTeam = can(ctx.holder,ctx.entitlement,"admin.member.view","data").allowed;
  const rows: FocusPortfolioRow[] = accounts.value.map(a=>{
    const assignments = workspaces.flatMap(w=>{const r=w.rows.find(r=>r.id===a.id);return r && w.revision ? [{workspace:w,row:r}] : [];});
    return { id:a.id,name:a.name,accountNo:a.accountNo,tier:a.tier,ownerSub:canTeam || a.ownerSub === ctx.sub ? a.ownerSub : null,
      coverage:{state:"unavailable"},contacts:{state:"unavailable"},contributions:[],unallocated:[],revenue:[],
      regions:[...new Map(assignments.flatMap(x=>x.row.regions).map(r=>[r.id,r])).values()],
      actions:assignments.flatMap(x=>x.row.actions),
      commitments:assignments.map(({workspace:w,row:r})=>({year:w.year,revisionId:w.revision!.id,revenue:r.revenue,actions:r.actions})).sort((a,b)=>b.year-a.year),
    };
  });
  const contacts = await readFocusContacts(ctx, rows);
  await readFocusCoverage(ctx, rows, contacts);
  const canManage = ctx.scope.kind === "workspace" && can(ctx.holder,ctx.entitlement,"planning.target.update","ui").allowed;
  return { rows, canManage, commitmentsState };
}
