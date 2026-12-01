import { canDecideProposal,canRunAdvisor } from "../../domains/copilot/lib/advisor-gate";
import { can } from "../../authz/decide";
import { listVisits, type VisitContext } from "../../domains/account/visit-service";
import { visitId } from "../../domains/account/lib/visit";
import { fail,ok,violation } from "../../domains/shared/result";
import type { AppSession } from "../../(app)/lib/session";
import { visitMembers } from "./context";
export async function visitOptions(ctx: VisitContext,session: AppSession,accountId:string,opportunityId?:string) {
  try { accountId=visitId(accountId,"accountId"); } catch {return fail(violation("invalid_visit_input","invalid account"));}
  const result=await listVisits(ctx,{accountId,opportunityId});if(!result.ok)return result;
  const account=await ctx.accountStore.getAccount(ctx.workspaceId,accountId);
  if(!account)return fail(violation("not_found","account unavailable"));
  const contacts=(await ctx.accountStore.listContacts(ctx.workspaceId,accountId)).filter(c=>c.status==="active");
  const deals=can(ctx.holder,ctx.entitlement,"pipeline.view","data").allowed?(await ctx.pipelineStore.listOpportunities(ctx.workspaceId,{accountId,includeClosed:true})):[];
  let members:Awaited<ReturnType<typeof visitMembers>>=[];let membersAvailable=true;
  try{members=await visitMembers(session);}catch{membersAvailable=false;}
  if(!members.some(m=>m.sub===session.user.sub))members.unshift({sub:session.user.sub,name:session.user.displayName??session.user.sub,status:"active"});
  return ok({account:{id:account.id,name:account.name,accountNo:account.accountNo,industry:account.industry,region:account.region,status:account.status},
    contacts:contacts.map(c=>({id:c.id,name:c.name,title:c.title,department:c.department})),
    opportunities:deals.map(d=>({id:d.id,name:d.name,opportunityNo:d.opportunityNo,requirement:d.requirement,stage:d.stage,status:d.status})),
    members,membersAvailable,visits:result.value,sub:session.user.sub,
    canAdvise:canRunAdvisor(ctx.holder,ctx.entitlement,"account.visit.prepare").allowed,
    canPublish:can(ctx.holder,ctx.entitlement,"account.interaction.record","data").allowed&&canDecideProposal(ctx.holder,ctx.entitlement,"account.visit.review").allowed,
    canAssign:can(ctx.holder,ctx.entitlement,"account.upsert","data").allowed,
    canWrite:can(ctx.holder,ctx.entitlement,"account.interaction.record","data").allowed});
}
