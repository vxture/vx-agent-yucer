import { resolveAppSession } from "../../lib/session";
import { can } from "../../../authz/decide";
import { RoutingAssignPanel } from "../../components/routing-assign-panel";
import { analyseAssignments, applyAssignment } from "../../lead/assign-actions";

export const dynamic = "force-dynamic";

export default async function LeadDeck() {
  const session = await resolveAppSession();
  if (!session) return null;
  return <RoutingAssignPanel canAssign={can(session.authz, session.entitlement, "signal.lead.upsert", "ui").allowed}
    onAnalyse={analyseAssignments} onAccept={applyAssignment} />;
}
