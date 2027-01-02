import { Card, CardContent, EmptyState, StatusBadge } from "@vxture/design-ui";
import { ListPageTemplate } from "../../framework/page-templates";
import Link from "next/link";
import { resolveAppSession } from "../lib/session";
import { getMessages } from "../lib/i18n/server";
import { can } from "../../authz/decide";
import { getDeliveryStore } from "../../domains/shared/registry";
import { ageingCutoffs } from "../../domains/delivery/service";
import { CollectionRoster } from "../components/collection-roster";
import { ModuleHeadline } from "../components/module-headline";
import { CollectionOverview } from "../components/collection-overview";
import { collectionCurrencyGroups, readCollectionSchedule } from "../lib/collection-read";
import { deleteInstalment, moveInstalment } from "../delivery/actions";
import { loadFailureText } from "../lib/load-failure";
import { lockedPage } from "../components/locked-page";

export const dynamic = "force-dynamic";

export default async function CollectionPage({ searchParams }: {
  readonly searchParams: Promise<{ account?: string; project?: string }>;
}) {
  const scope = await searchParams;
  const { DELIVERY_TEXT, LOAD_ERROR, SHELL_TEXT } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  const locked = lockedPage(session, "collection");
  if (locked) return locked;
  const ctx = {
    workspaceId: session.workspaceId, sub: session.user.sub, holder: session.authz,
    entitlement: session.entitlement, store: getDeliveryStore(),
  };
  const now = new Date();
  const schedule = await readCollectionSchedule(ctx, {
    ...ctx, store: session.stores.account(),
  }, scope, now);
  const failure = (violations: readonly { code: string }[]) => <ListPageTemplate table={<div className="flex min-w-0 flex-col gap-xl">
    <ModuleHeadline moduleKey="collection" />
    <Card><CardContent><EmptyState title={SHELL_TEXT.loadFailed}
      description={loadFailureText(violations, LOAD_ERROR)} /></CardContent></Card>
  </div>} />;
  if (!schedule.ok) return failure(schedule.violations);
  // Unknown policy is not silently replaced with the default ageing buckets.
  let cutoffs;
  try { cutoffs = await ageingCutoffs(ctx); }
  catch { return failure([{ code: "read_failed" }]); }
  if (!cutoffs.ok) return failure(cutoffs.violations);
  const { rows, account: onlyAccount } = schedule.value;
  const open = rows.filter(row => row.status !== "settled" && row.status !== "written_off");
  const overdue = open.filter(row => row.status === "overdue").length;
  const short = rows.filter(row => row.status === "settled" &&
    row.actualAmount !== null && row.actualAmount < row.plannedAmount).length;
  const query = new URLSearchParams();
  if (onlyAccount) query.set("account", onlyAccount.id);
  if (scope.project) query.set("project", scope.project);
  const createHref = `/collection/instalment${query.size ? `?${query}` : ""}`;
  const canWrite = can(session.authz, session.entitlement, "delivery.revenue.upsert", "ui").allowed;

  return <ListPageTemplate table={<div className="flex min-w-0 flex-col gap-xl">
    <ModuleHeadline moduleKey="collection"
      create={canWrite ? { href: createHref, label: DELIVERY_TEXT.newInstalment } : undefined}
      tags={<>
        <StatusBadge tone="success">{DELIVERY_TEXT.tagCollectDue(open.length)}</StatusBadge>
        {overdue > 0 ? <StatusBadge tone="danger">{DELIVERY_TEXT.tagCollectOverdue(overdue)}</StatusBadge> : null}
        {short > 0 ? <StatusBadge tone="warning">{DELIVERY_TEXT.tagCollectShort(short)}</StatusBadge> : null}
      </>} />
    {onlyAccount ? <p className="text-muted-foreground text-body-small">
      {DELIVERY_TEXT.collectOnlyAccount(onlyAccount.name)}{" "}
      <Link href="/collection" className="text-primary hover:underline">{DELIVERY_TEXT.collectShowAll}</Link>
    </p> : null}
    <CollectionOverview groups={collectionCurrencyGroups(rows, now, cutoffs.value)} />
    <CollectionRoster rows={rows} canWrite={canWrite} onMove={moveInstalment} onDelete={deleteInstalment} />
  </div>} />;
}
