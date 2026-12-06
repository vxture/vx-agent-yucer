import { Banner } from "@vxture/design-ui";
import { resolveAppSession } from "../../lib/session";
import { getMessages } from "../../lib/i18n/server";
import { getDeliveryStore } from "../../../domains/shared/registry";
import { analyseCollections } from "../../../domains/delivery/lib/collection-advice";
import { can } from "../../../authz/decide";
import { AgentCapture } from "../../components/agent-capture";
import { CollectionAdvicePanel } from "../../components/collection-advice-panel";
import { moveInstalment } from "../../delivery/actions";
import { readCollectionSchedule } from "../../lib/collection-read";
import { loadFailureText } from "../../lib/load-failure";
import { deckBundle, recordAction } from "../deck-data";

export const dynamic = "force-dynamic";

export default async function CollectionDeck({ searchParams }: {
  readonly searchParams: Promise<{ account?: string; project?: string }>;
}) {
  const [bundle, session, scope, messages] = await Promise.all([
    deckBundle(), resolveAppSession(), searchParams, getMessages(),
  ]);
  if (!bundle || !session) return null;
  const ctx = {
    workspaceId: session.workspaceId, sub: session.user.sub, holder: session.authz,
    entitlement: session.entitlement, store: getDeliveryStore(),
  };
  const now = new Date();
  const schedule = await readCollectionSchedule(ctx, {
    ...ctx, store: session.stores.account(),
  }, scope, now);
  return <div className="flex flex-col gap-sm">
    <AgentCapture data={bundle.agent} canRecord={bundle.canRecord} canAsk={bundle.canAsk}
      onRecord={recordAction("")} />
    {schedule.ok ? <CollectionAdvicePanel
      currencyByInstalment={Object.fromEntries(schedule.value.rows.map(row => [row.id, row.currency]))}
      advice={analyseCollections(schedule.value.rows.map(row => ({
        ...row,
        // Advice compares the persisted state with the calendar, not the display override.
        status: row.recordedStatus ?? row.status,
      })), now)}
      canWrite={can(session.authz, session.entitlement, "delivery.revenue.upsert", "ui").allowed}
      onFlag={moveInstalment} />
      : <Banner tone="danger" title={messages.SHELL_TEXT.loadFailed}
        description={loadFailureText(schedule.violations, messages.LOAD_ERROR)} />}
  </div>;
}
