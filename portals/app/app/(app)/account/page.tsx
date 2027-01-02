import { EmptyState, Section, StatusBadge } from "@vxture/design-ui";
import { ListPageTemplate } from "../../framework/page-templates";
import { ModuleHeadline } from "../components/module-headline";
import { can } from "../../authz/decide";
import { resolveAppSession } from "../lib/session";
import {
  getDeliveryStore,
  getFieldStore,
  getPlanningStore,
  getStrategyStore,
} from "../../domains/shared/registry";
import {
  accountStatuses,
  importanceScheme,
  listAccounts,
  workspaceCompleteness,
} from "../../domains/account/service";
import { accountLevelBadges } from "../../domains/account/lib/importance";
import { readAccountOverviewCommitments } from "../../domains/account/overview-commitments";
import { readAccountOverview } from "../../domains/account/overview-read";
import { readAccountOverviewRecency } from "../../domains/account/overview-recency";
import { AccountTable } from "../components/account-table";
import { accountFootprintAction, deleteAccountAction } from "./actions";
import { OverdueCommitments } from "../components/overdue-commitments";

import { getMessages } from "../lib/i18n/server";
import { cachedFeed } from "../lib/board";
import { loadFailureText } from "../lib/load-failure";
// D4 account list.
//
// Ordered sickest-first by the store, which is a product decision rather than a
// default: a customer list sorted by name is a directory, and a directory is
// not what a salesperson opens on a Monday. The unscored rows sort last -
// "never assessed" is not the same as "in trouble".

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const { ACCOUNT_TEXT, ACCOUNT_OVERVIEW_TEXT, ACCOUNT_BASICS_TEXT, SHELL_TEXT, LOAD_ERROR } = await getMessages();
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
  };

  const now = new Date();
  const [result, overdue, feed, completeness, scheme] = await Promise.all([
    listAccounts({ ...ctx, store: session.stores.account() }),
    readAccountOverviewCommitments({ ...ctx, store: session.stores.account(), pipeline: session.stores.pipeline(), field: getFieldStore() }, now),
    // The SAME memoised feed the shell and the home screen read: which
    // accounts have no reachable economic buyer. It was a count on a board
    // card, which said the workspace had a problem without saying which
    // customer had it.
    cachedFeed(ctx),
    // Just the count, to decide whether the banner is worth a line. The
    // /account/complete page runs this same call to render the table - a
    // second pass over the same three domains, not a shared cache, matching
    // how every other page-level fact here is computed fresh per render.
    workspaceCompleteness({
      ...ctx,
      store: session.stores.account(),
      pipeline: session.stores.pipeline(),
      planning: getPlanningStore(),
      strategy: getStrategyStore(),
    }),
    // 客户级别 badges and the 级别 filter - the same scheme the customer page reads.
    importanceScheme({ ...ctx, store: session.stores.account() }),
  ]);

  if (!result.ok) {
    return (
      <EmptyState
        title={SHELL_TEXT.loadFailed}
        description={loadFailureText(result.violations, LOAD_ERROR)}
      />
    );
  }

  // 状态标签, derived from the facts (YC-021 L5): three workspace reads for
  // the whole roster. A failed read leaves the tags off, never the stale column.
  const ids = result.value.map(account => account.id);
  const [statusRead, overview, recentContactOf] = await Promise.all([
    accountStatuses(
      { ...ctx, store: session.stores.account(), pipeline: session.stores.pipeline(), delivery: getDeliveryStore() },
      ids, now,
    ).catch(() => null),
    readAccountOverview({ ...ctx, store: session.stores.account(), pipeline: session.stores.pipeline() }, ids),
    readAccountOverviewRecency({ ...ctx, store: session.stores.account(), pipeline: session.stores.pipeline(), field: getFieldStore() }, ids, now),
  ]);

  // Names live on the account row, not on the commitment - an overdue promise
  // that shows a UUID is one nobody chases.
  const names = new Map(result.value.map((a) => [a.id, a.name]));
  // The source has rechecked customer, deal and whole interaction visibility.
  const visibleOverdue = overdue.ok ? overdue.value.filter(row => names.has(row.accountId)) : [];

  // Said in the headline rather than per row: the list is ordered sickest-first,
  // and a reader who does not know that reads the top of it as "most important
  // customers". The ordering is a claim, so the page makes it out loud.
  const atRisk = result.value.filter(
    (a) => a.healthScore !== null && a.healthScore < 60,
  ).length;
  const overdueCount = visibleOverdue.length;
  const completableCount = completeness.ok
    ? new Set(completeness.value.map((r) => r.accountId)).size
    : 0;

  return (
    <ListPageTemplate table={<div className="flex min-w-0 flex-col gap-xl">
      {/* Opens with what is true of the whole page, the same way /signal does.
          It used to start cold on a section heading, so a reader arrived with
          no idea how many customers there were or why they were in this order. */}
      {/* THE MODULE HEADER (design_yucer_100). The title was a COUNT - it
          changed every time a customer was added and never matched the menu
          entry that got you here. The counts are badges now, which is what a
          count is.

          NO FOLD: customers partition by segment or by health, and the roster
          below already carries both as columns you can sort on - the fold
          criterion's third condition. What it cannot show is what is already
          going wrong, and that is what the badges and the panel beneath say. */}
      <ModuleHeadline
        moduleKey="account"
        create={can(session.authz, session.entitlement, "account.upsert", "ui").allowed
          ? { href: "/account/new", label: ACCOUNT_BASICS_TEXT.createButton } : undefined}
        tags={
          <>
            <StatusBadge tone="success">
              {ACCOUNT_TEXT.tagTotal(result.value.length)}
            </StatusBadge>
            {atRisk > 0 ? (
              <StatusBadge tone="warning">{ACCOUNT_TEXT.tagAtRisk(atRisk)}</StatusBadge>
            ) : null}
            {overdueCount > 0 ? (
              <StatusBadge tone="danger">{ACCOUNT_OVERVIEW_TEXT.overdueCommitments(overdueCount)}</StatusBadge>
            ) : null}
            {completableCount > 0 ? (
              <StatusBadge tone="info">
                {ACCOUNT_TEXT.tagCompletable(completableCount)}
              </StatusBadge>
            ) : null}
          </>
        }
      />

      {/* Above the list on purpose. The list answers "who are my customers";
          this answers "what is already going wrong", and only one of those is
          worth the top of a Monday screen. */}
      {overdue.ok ? (
        <OverdueCommitments
          now={now}
          rows={visibleOverdue.map((c) => ({
            id: c.id,
            accountId: c.accountId,
            accountName: names.get(c.accountId) ?? c.accountId,
            direction: c.direction,
            statement: c.statement,
            dueAt: c.dueAt,
            ownerSub: c.ownerSub,
          }))}
        />
      ) : null}

      <Section>
        {/* Decides which menu item renders ENABLED, nothing more. The server
            action re-runs the same gate on `account.upsert` before it writes,
            so a stale flag costs a refused request rather than an unguarded
            one - and the item stays visible either way, disabled with the
            reason. */}
        <AccountTable
          rows={result.value}
          overview={overview}
          recentContactOf={recentContactOf}
          asOf={now.toISOString()}
          levelOf={scheme.ok ? accountLevelBadges(result.value, scheme.value.account) : undefined}
          statusOf={statusRead?.ok ? statusRead.value : null}
          buyerUnreachable={
            new Set(feed.ok ? feed.value.unreachableAccountIds.filter(id => names.has(id)) : [])
          }
          canRecompute={
            can(session.authz, session.entitlement, "account.upsert", "ui")
              .allowed
          }
          canDelete={
            can(session.authz, session.entitlement, "account.upsert", "ui")
              .allowed
          }
          actionAccess={{
            edit: can(session.authz, session.entitlement, "account.upsert", "ui").allowed,
            contact: can(session.authz, session.entitlement, "account.contact.upsert", "ui").allowed,
            deal: can(session.authz, session.entitlement, "pipeline.opportunity.create", "ui").allowed,
            record: can(session.authz, session.entitlement, "account.interaction.record", "ui").allowed,
            visit: can(session.authz, session.entitlement, "account.interaction.record", "ui").allowed
              && can(session.authz, session.entitlement, "copilot.ask", "ui").allowed,
          }}
          remove={{ onFootprint: accountFootprintAction, onDelete: deleteAccountAction }}
        />
      </Section>
    </div>} />
  );
}
