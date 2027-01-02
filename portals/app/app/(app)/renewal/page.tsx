import { EmptyState, StatusBadge } from "@vxture/design-ui";
import { ListPageTemplate } from "../../framework/page-templates";
import { resolveAppSession } from "../lib/session";
import { getMessages } from "../lib/i18n/server";
import { can } from "../../authz/decide";
import {
  getDeliveryStore,
} from "../../domains/shared/registry";
import { listAccounts } from "../../domains/account/service";
import { listRenewals } from "../../domains/delivery/service";
import { listRenewedProjectIds } from "../../domains/pipeline/service";
import { RenewalRoster, type RenewalRow } from "../components/renewal-roster";
import { ModuleHeadline } from "../components/module-headline";
import { openRenewal } from "./actions";
import { loadFailureText } from "../lib/load-failure";
import { lockedPage } from "../components/locked-page";

// D7 -> D6: the subscriptions coming back round.
//
// The owner's ruling of 2026-08-30, and both halves are load-bearing: a renewal
// is derived FROM THE PROJECT (what was actually delivered, and when its term
// ends), and ONLY FOR SUBSCRIPTIONS (a one-off finished when it was handed
// over; proposing its renewal invents an obligation nobody took on).
//
// TWO DOMAINS COMPOSED HERE, not one reading the other. "Which projects already
// have a deal open off them" is D6's fact and D7 has no read of D6, so the page
// asks each domain its own question and passes the answer across - the same
// shape /routing uses to get an account's region into the router.
//
// THE PIPELINE READ FAILING IS NOT SURVIVABLE, and this is the one place the
// page is stricter than /routing. There, a missing territory read costs a
// suggestion. Here it costs the `already_renewed` check - so the page would
// propose opening a second live approach to a customer who already has one.
// A refusal is the better answer than a confident wrong one.

export const dynamic = "force-dynamic";

export default async function RenewalPage() {
  const { LOAD_ERROR, RENEWAL_TEXT, SHELL_TEXT } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  // Not bought: the upgrade template in place of the page (owner 2026-09-28).
  const locked = lockedPage(session, "renewal");
  if (locked) return locked;
  // Unreachable: (app)/layout.tsx already renders the shared SignIn
  // screen and never mounts this page when there is no session. Kept
  // only because TypeScript needs it to narrow `session` below.

  const base = {
    workspaceId: session.workspaceId,
    sub: session.user.sub,
    holder: session.authz,
    entitlement: session.entitlement,
  };

  const [renewed, accounts] = await Promise.all([
    listRenewedProjectIds({ ...base, store: session.stores.pipeline() }),
    listAccounts({ ...base, store: session.stores.account() }),
  ]);
  if (!renewed.ok) {
    return (
      <EmptyState
        title={SHELL_TEXT.loadFailed}
        description={loadFailureText(renewed.violations, LOAD_ERROR)}
      />
    );
  }

  const candidates = await listRenewals(
    { ...base, store: getDeliveryStore() },
    renewed.value,
  );
  if (!candidates.ok) {
    return (
      <EmptyState
        title={SHELL_TEXT.loadFailed}
        description={loadFailureText(candidates.violations, LOAD_ERROR)}
      />
    );
  }

  const accountNames = new Map(accounts.ok ? accounts.value.map(account => [account.id, account.name]) : []);
  const rows: RenewalRow[] = candidates.value.map((c) => ({
    projectId: c.project.id,
    projectNo: c.project.projectNo,
    projectName: c.project.name,
    accountId: c.project.accountId,
    accountName: accountNames.get(c.project.accountId) ?? null,
    deadlineAt: c.project.endsAt?.toISOString().slice(0, 10) ?? null,
    // From the project, not from the verdict. A renewal already open still has
    // a term running out, and reading the figure off the verdict made the
    // column say "no end date" for a project that has one.
    daysToEnd: c.daysToEnd,
    // The draft's amount, not the project's - they are the same number today,
    // and the draft is the one the rule layer stands behind.
    amount: c.draft?.amount ?? c.project.contractAmount?.amount ?? null,
    currency: c.project.currency,
    risk: c.verdict.kind === "due" ? c.verdict.risk : null,
    notDueReason: c.verdict.kind === "not_due" ? c.verdict.reason : null,
    anchorContractNo: c.anchor?.contractNo ?? null,
  }));

  const due = rows.filter((r) => r.notDueReason === null);
  // Past the date, split by what the date WAS (L4 batch two): a project's end
  // date passed means the term lapsed; a contract's notice deadline passed
  // means the term is still running but the window to tell them has closed.
  const lapsed = due.filter((r) => r.daysToEnd !== null && r.daysToEnd < 0 && !r.anchorContractNo);
  const noticeMissed = due.filter((r) => r.daysToEnd !== null && r.daysToEnd < 0 && r.anchorContractNo);
  const watch = due.filter((r) => r.risk === "watch");

  return (
    <ListPageTemplate table={<div className="flex min-w-0 flex-col gap-xl">
      <ModuleHeadline
        moduleKey="renewal"
        tags={
          <>
            <StatusBadge tone={due.length > 0 ? "warning" : "success"}>{RENEWAL_TEXT.tagRenewalDue(due.length)}</StatusBadge>
            {lapsed.length > 0 ? (
              <StatusBadge tone="danger">
                {RENEWAL_TEXT.tagRenewalLapsed(lapsed.length)}
              </StatusBadge>
            ) : null}
            {noticeMissed.length > 0 ? (
              <StatusBadge tone="danger">
                {RENEWAL_TEXT.tagNoticeMissed(noticeMissed.length)}
              </StatusBadge>
            ) : null}
            {watch.length > 0 ? (
              <StatusBadge tone="warning">
                {RENEWAL_TEXT.tagRenewalWatch(watch.length)}
              </StatusBadge>
            ) : null}
          </>
        }
      />
      <RenewalRoster
        rows={rows}
        canOpen={
          can(
            session.authz,
            session.entitlement,
            "pipeline.opportunity.create",
            "ui",
          ).allowed
        }
        onOpen={openRenewal}
      />
    </div>} />
  );
}
