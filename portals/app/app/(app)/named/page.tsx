import { EmptyState } from "@vxture/design-ui";
import { ListPageTemplate } from "../../framework/page-templates";
import { resolveAppSession } from "../lib/session";
import { getMessages } from "../lib/i18n/server";
import { focusContext } from "./context";
import { lockedPage } from "../components/locked-page";
import { readFocusPortfolio } from "../../domains/planning/focus-portfolio";
import { listAccounts } from "../../domains/account/service";
import { FocusPortfolioView } from "./portfolio";
export const dynamic = "force-dynamic";
export default async function NamedAccountPage() {
  const session=await resolveAppSession();
  if(!session)return null;
  const locked=lockedPage(session,"namedAccount");if(locked)return locked;
  const {FOCUS_TEXT:T}=await getMessages();
  try {
    const data=await readFocusPortfolio(focusContext(session));
    const candidates=data.canManage?await listAccounts({workspaceId:session.workspaceId,sub:session.user.sub,holder:session.authz,entitlement:session.entitlement,store:session.stores.account()}):null;
    return <ListPageTemplate table={<div className="flex min-w-0 flex-col gap-xl"><FocusPortfolioView data={data} candidates={candidates?.ok?candidates.value.map(({id,name,accountNo,tier,ownerSub})=>({id,name,accountNo,tier,ownerSub})):[]}/></div>} />;
  } catch {return <EmptyState title={T.sourceUnavailable}/>;}
}
