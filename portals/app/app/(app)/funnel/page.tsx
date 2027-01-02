import { ListPageTemplate } from "../../framework/page-templates";
import { resolveAppSession } from "../lib/session";
import { lockedPage } from "../components/locked-page";
import { readFunnelWorkspace } from "../lib/funnel-data";
import { FunnelOverview } from "../components/funnel-overview";

export const dynamic = "force-dynamic";
export default async function FunnelPage() {
  const session = await resolveAppSession();
  if (!session) return null;
  const locked = lockedPage(session, "funnel");
  if (locked) return locked;
  const data = await readFunnelWorkspace(session);
  return <ListPageTemplate table={<div className="flex min-w-0 flex-col gap-xl"><FunnelOverview data={data}/></div>} />;
}
