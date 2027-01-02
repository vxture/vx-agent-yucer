import { ViewHeader } from "../../components/business-controls";
import { EmptyState } from "@vxture/design-ui";
import { DetailPageTemplate } from "../../../framework/page-templates";
import { PageCrumbs } from "../../components/page-crumbs";
import { can } from "../../../authz/decide";
import { resolveAppSession } from "../../lib/session";
import {
  getPlanningStore,
  getStrategyStore,
} from "../../../domains/shared/registry";
import { workspaceCompleteness } from "../../../domains/account/service";
import { getMessages } from "../../lib/i18n/server";
import { loadFailureText } from "../../lib/load-failure";
import { BatchCompleteness } from "../../components/batch-completeness";
import { applyBatchFill } from "./actions";

// D4: the batch version of the one-click fill on /account/[id] - run the
// derivable half of completeness across every customer this member can see,
// not one at a time.
//
// ONLY THE DATA HALF, THE SAME LINE completeness.ts DRAWS ON A SINGLE RECORD.
// A batch that also asked the model per account would spend a turn per
// customer in the workspace on one click - the exact defect the module exists
// to name, at roster scale. The model half stays the per-account "ask the
// assistant" button; nothing here spends Atlas.

export const dynamic = "force-dynamic";

export default async function AccountBatchCompletePage() {
  const { BATCH_COMPLETE_TEXT, COMPLETENESS_TEXT, DOMAIN_LABEL, LOAD_ERROR, SHELL_TEXT } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  // Unreachable: (app)/layout.tsx already renders the shared SignIn
  // screen and never mounts this page when there is no session. Kept
  // only because TypeScript needs it to narrow `session` below.

  const rows = await workspaceCompleteness({
    workspaceId: session.workspaceId,
    sub: session.user.sub,
    holder: session.authz,
    entitlement: session.entitlement,
    store: session.stores.account(),
    pipeline: session.stores.pipeline(),
    planning: getPlanningStore(),
    strategy: getStrategyStore(),
  });

  if (!rows.ok) {
    return (
      <EmptyState
        title={SHELL_TEXT.loadFailed}
        description={loadFailureText(rows.violations, LOAD_ERROR)}
      />
    );
  }

  return (
    <DetailPageTemplate>
      <PageCrumbs
        trail={[{ label: DOMAIN_LABEL.account, href: "/account" }]}
        current={BATCH_COMPLETE_TEXT.title}
      />
      <ViewHeader
        title={BATCH_COMPLETE_TEXT.title}
        help={BATCH_COMPLETE_TEXT.description}
      />
      <BatchCompleteness
        rows={rows.value.map((r) => ({
          key: `${r.accountId}:${r.gap.field}`,
          accountId: r.accountId,
          accountName: r.accountName,
          field: r.gap.field,
          suggestion: r.gap.suggestion as string,
          suggestionLabel: r.gap.basis?.code === "industry_segment" ? r.gap.basis.segment : undefined,
          // The sentence, in the reader's language, from the rule's code.
          basis: r.gap.basis ? COMPLETENESS_TEXT.basis(r.gap.basis) : null,
        }))}
        canApply={
          can(session.authz, session.entitlement, "account.upsert", "ui")
            .allowed
        }
        onApply={applyBatchFill}
      />
    </DetailPageTemplate>
  );
}
