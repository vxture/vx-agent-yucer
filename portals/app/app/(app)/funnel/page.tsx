import { ViewLayout } from "@vxture/design-ui";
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
  return <ViewLayout><FunnelOverview data={data}/></ViewLayout>;
}
