import { resolveFreshAppSession, type AppSession } from "../../(app)/lib/session";
import { can } from "../../authz/decide";
import { getAuthzStore,type AuthzStore } from "../../authz/store";
import { getFieldStore, getVisitStore } from "../../domains/shared/registry";
import type { VisitContext } from "../../domains/account/visit-service";
import { readProductRoster } from "../../platform/product-roster";
import { isDeployedStage } from "../../lib/deploy-stage";

export interface VisitMemberDirectory {
  readRoster:typeof readProductRoster;
  isDeployed:typeof isDeployedStage;
  localStore:()=>Pick<AuthzStore,"listMembers">;
}
const MEMBER_DIRECTORY:VisitMemberDirectory={readRoster:readProductRoster,isDeployed:isDeployedStage,localStore:getAuthzStore};
export async function visitMembers(session: AppSession,directory:VisitMemberDirectory=MEMBER_DIRECTORY) {
  const roster = await directory.readRoster(session.workspaceId, session.user.activeOrg);
  if (roster !== null) return roster.map(m => ({sub:m.subject,name:m.displayName?.trim()||m.subject,status:"active"}));
  if (directory.isDeployed()) throw Error("visit_member_directory_unavailable");
  return (await directory.localStore().listMembers(session.workspaceId)).filter(m=>m.status==="active").map(m=>({sub:m.sub,name:m.displayName?.trim()||m.sub,status:m.status}));
}
export function visitContext(session: AppSession): VisitContext {
  return {workspaceId:session.workspaceId,sub:session.user.sub,holder:session.authz,entitlement:session.entitlement,
    store:getVisitStore(),fieldStore:getFieldStore(),accountStore:session.stores.account(),pipelineStore:session.stores.pipeline(),members:()=>visitMembers(session)};
}
export async function visitRequestContext() {
  const session=await resolveFreshAppSession();
  if (!session || !can(session.authz,session.entitlement,"account.view","data").allowed) return null;
  return {session,context:visitContext(session)};
}
