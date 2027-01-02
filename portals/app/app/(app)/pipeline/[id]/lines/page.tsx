import { ViewHeader } from "../../../components/business-controls";
import { DetailPageTemplate } from "../../../../framework/page-templates";
import { PageCrumbs } from "../../../components/page-crumbs";
import { redirect } from "next/navigation";
import { resolveAppSession } from "../../../lib/session";
import { getMessages } from "../../../lib/i18n/server";
import { can } from "../../../../authz/decide";
import { getCatalogStore } from "../../../../domains/shared/registry";
import { getOpportunityDetail } from "../../../../domains/pipeline/service";
import {
  listOpportunityLines,
  listProducts as listCatalogProducts,
  listProductStatuses as listCatalogStatuses,
  listProductUnits as listCatalogUnits,
} from "../../../../domains/catalog/service";
import { LineEditor } from "../../../components/line-editor";
import { approveDiscount, saveOpportunityLines } from "../../stage-action";

// 行项编辑 - a page since 2026-09-05 (owner ruling: the 418-line editor is the
// heaviest content operation left inline, and a page gives it the room the
// deal page could not). The deal page keeps the READ view of the same rows -
// display stays where the context is; editing happens here and returns.

export const dynamic = "force-dynamic";

export default async function DealLinesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { DOMAIN_LABEL, OPPORTUNITY_TEXT } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  // Unreachable: (app)/layout.tsx already renders the shared SignIn
  // screen and never mounts this page when there is no session. Kept
  // only because TypeScript needs it to narrow `session` below.

  const ctx = {
    workspaceId: session.workspaceId,
    sub: session.user.sub,
    holder: session.authz,
    entitlement: session.entitlement,
    store: session.stores.pipeline(),
  };
  const detail = await getOpportunityDetail(ctx, id);
  if (!detail.ok) redirect("/pipeline");
  const opportunity = detail.value;

  const canEdit = can(session.authz, session.entitlement, "pipeline.opportunity.update", "ui").allowed;
  if (!canEdit) redirect(`/pipeline/${id}`);

  const catalogCtx = { ...ctx, store: getCatalogStore() };
  const [lineRows, productRows, statusRows, unitRows] = await Promise.all([
    listOpportunityLines(catalogCtx),
    listCatalogProducts(catalogCtx),
    listCatalogStatuses(catalogCtx),
    listCatalogUnits(catalogCtx),
  ]);
  const unitName = new Map(
    (unitRows.ok ? unitRows.value : []).map((u) => [u.id, u.name]),
  );
  // Quotable = the canonical 在售 row. Products on a workspace-added status
  // are visible in the catalogue but not offered on a quote line.
  const onSaleId = statusRows.ok
    ? (statusRows.value.find((r) => r.statusCode === "active")?.id ?? null)
    : null;

  return (
    <DetailPageTemplate>
      <PageCrumbs
        trail={[
    { label: DOMAIN_LABEL.pipeline, href: "/pipeline" },
    { label: opportunity.name, href: `/pipeline/${id}` },
  ]}
        current={OPPORTUNITY_TEXT.linesTitle}
      />
      <ViewHeader
        title={OPPORTUNITY_TEXT.linesPageTitle(opportunity.name)}
        help={OPPORTUNITY_TEXT.linesWhy}
      />
      <LineEditor
        opportunityId={id}
        lines={(lineRows.ok ? lineRows.value : [])
          .filter((l) => l.opportunityId === id)
          .map((l) => ({
            productId: l.productId,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
            amount: l.amount,
            needsApproval: l.needsApproval,
            approved: l.approved,
            customNote: l.customNote,
          }))}
        products={(productRows.ok ? productRows.value : [])
          .filter((p) => p.statusId === onSaleId)
          /* THE UNIT'S NAME, not its uuid (0037). The editor prints it beside
             every quantity - "12 套" - so a raw id here would be a line item
             nobody can read. */
          .map((p) => ({
            id: p.id,
            name: p.name,
            unit: unitName.get(p.unitId) ?? "",
          }))}
        canEdit
        canApprove={can(session.authz, session.entitlement, "pipeline.discount.approve", "ui").allowed}
        closed={opportunity.closedAt !== null}
        onSave={saveOpportunityLines}
        onApprove={approveDiscount}
        doneHref={`/pipeline/${id}`}
      />
    </DetailPageTemplate>
  );
}
