import Link from "next/link";
import { citationsForAnswer } from "../../domains/copilot/lib/citations";
import { listInteractions } from "../../domains/account/field-service";
import { Button, EmptyState, StatusBadge, ViewLayout } from "@vxture/design-ui";
import { listLeads } from "../../domains/signal/service";
import { ModuleHeadline } from "../components/module-headline";
import { resolveAppSession } from "../lib/session";
import {
  getCopilotStore,
  getFieldStore,
} from "../../domains/shared/registry";
import { getAccountDetail, listAccounts } from "../../domains/account/service";
import { getOpportunityDetail, listPipeline } from "../../domains/pipeline/service";
import { getAuthzStore } from "../../authz/store";
import {
  expireStaleProposals,
  getAutonomy,
  listPlaybooks,
  listProposals,
} from "../../domains/copilot/service";
import { MAX_PLAYBOOKS } from "../../domains/copilot/turn-service";
import { can } from "../../authz/decide";
import { CopilotChat, type ChatMessageView } from "../components/copilot-chat";
import { isMemberConversation } from "../../domains/copilot/lib/rehearsal";
import { PlaybookCatalog } from "../components/playbook-catalog";
import { ProposalQueue, type ProposalSubjectView } from "../components/proposal-queue";
import { AutonomyPanel } from "../components/autonomy-panel";
import { adjudicateProposals, changeAutonomy } from "./actions";
import { canDecideProposal } from "../../domains/copilot/lib/advisor-gate";
import { askCopilot } from "./ask-action";

import { getMessages } from "../lib/i18n/server";
import { loadFailureText } from "../lib/load-failure";
// D8 copilot: the conversation and the proposal queue on one page.
//
// They belong together and stay VISUALLY SEPARATE. The conversation is where
// the agent talks; the queue is where a human signs. Merging them - letting a
// proposal be accepted from inside a chat bubble - is the frictionless path that
// turns the human-in-the-loop rule into a rubber stamp, which is precisely the
// failure ADR-003 exists to prevent.

export const dynamic = "force-dynamic";

export default async function CopilotPage({
  searchParams,
}: {
  readonly searchParams: Promise<{ account?: string; ask?: string; opportunity?: string; mode?: string; thread?: string; view?: string }>;
}) {
  const { COPILOT_TEXT, PROPOSAL_TEXT, SHELL_TEXT, LOAD_ERROR, XIAOYU_TEXT: X } = await getMessages();
  const { account: accountId, ask, opportunity: opportunityId, mode, thread, view } = await searchParams;
  const proposalsOnly = view === "proposals";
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
    store: getCopilotStore(),
  };

  // Resolved server-side through the account service, so an id in the URL that
  // the member may not read disables the composer. The client
  // never supplies the name.
  const anchored = accountId
    ? await getAccountDetail(
        { ...ctx, store: session.stores.account() },
        accountId,
      )
    : null;
  const account =
    anchored?.ok === true
      ? { id: anchored.value.account.id, name: anchored.value.account.name }
      : undefined;
  // \u5bf9\u8bdd\u951a\u5b9a\u672c\u5355 / \u9884\u6f14 (deal batch 11b/11c): the deal is re-read through its
  // own gate, like the account above. An unreadable requested anchor blocks asking.
  const dealRead = opportunityId
    ? await getOpportunityDetail({ ...ctx, store: session.stores.pipeline() }, opportunityId).catch(() => null)
    : null;
  const deal = dealRead?.ok ? { id: dealRead.value.id, name: dealRead.value.name } : undefined;
  const rehearsal = deal !== undefined && mode === "rehearsal";

  // BEFORE THE LIST, NOT ALONGSIDE IT. The sweep is what makes the queue below
  // true, so it has to have finished before the read - run in the same
  // Promise.all and the list would be a coin flip on which resolved first.
  //
  // Its result is deliberately not checked. A member came here to work the
  // queue; failing the whole page because a maintenance write did not land
  // would trade the thing they asked for against a tidy-up. When it fails the
  // aged proposals simply stay pending, which is the state the product has
  // been in since batch 1 anyway, and the next visit tries again.
  await expireStaleProposals(ctx);

  const [proposals, playbooks, sessions, autonomy] = await Promise.all([
    listProposals(ctx, { limit: 100 }),
    listPlaybooks(ctx, { activeOnly: true }),
    // The member's own latest conversation - never a \u53c2\u8c0b run or a rehearsal
    // opened on their behalf (both are marked in the title).
    ctx.store.listSessions(session.workspaceId, session.user.sub, 50),
    getAutonomy(ctx),
  ]);

  const proposalActions = proposals.ok ? proposals.value : [];

  // WHAT EACH PROPOSAL IS ABOUT, BY NAME, AND WHERE ITS CONTEXT LIVES (YC-021
  // L6 \u8fdb\u88c1\u51b3\u961f\u5217: decide in full context, not on a summary row). The queue
  // printed a type badge and a raw uuid - nothing a reader could decide on and
  // no way to reach the customer or deal the proposal would act on. Resolved
  // here through the member's SCOPED stores, so a subject they may not see
  // stays an id: the queue must not become a way to read names past the scope.
  // Only accounts and deals have a page to open; other kinds keep their id.
  const needs = (t: string) => proposalActions.some((a) => a.subjectType === t);
  const [subjectAccounts, subjectDeals, members, subjectLeads] = await Promise.all([
    needs("account") || needs("opportunity")
      ? listAccounts({ ...ctx, store: session.stores.account() })
      : null,
    needs("opportunity")
      ? listPipeline({ ...ctx, store: session.stores.pipeline() }, { includeClosed: true })
      : null,
    getAuthzStore().listMembers(session.workspaceId),
    // A lead subject by its company name (polish, 2026-09-24: the queue read
    // "\u7ebf\u7d22 lead_demo_2"), through the member's own scoped read.
    needs("lead") ? listLeads({ ...ctx, store: session.stores.signal() }).catch(() => null) : null,
  ]);
  const accountName = new Map((subjectAccounts?.ok ? subjectAccounts.value : []).map((a) => [a.id, a.name]));
  const subjects: Record<string, ProposalSubjectView> = {};
  for (const [id, name] of accountName) subjects[`account:${id}`] = { name, href: `/account/${id}` };
  for (const d of subjectDeals?.ok ? subjectDeals.value : []) {
    subjects[`opportunity:${d.id}`] = {
      name: d.name,
      href: `/pipeline/${d.id}`,
      context: d.accountId ? (accountName.get(d.accountId) ?? null) : null,
    };
  }
  for (const l of subjectLeads?.ok ? subjectLeads.value : []) {
    subjects[`lead:${l.id}`] = { name: l.companyName, href: "/lead" };
  }
  const deciderNames: Record<string, string> = {};
  for (const m of members) if (m.displayName) deciderNames[m.sub] = m.displayName;

  // Resume the most recent session rather than opening a new one on every page
  // load: a copilot that forgets the last exchange every time you navigate is
  // not a copilot.
  const conversations = sessions.filter((s) =>
    isMemberConversation(s.title) &&
    s.subjectType === (deal ? "opportunity" : account ? "account" : null) &&
    s.subjectId === (deal?.id ?? account?.id ?? null)
  );
  const latest = (thread ? conversations.find((s) => s.id === thread) : conversations[0]) ?? null;
  const history = latest
    ? await ctx.store.listMessages(session.workspaceId, latest.id)
    : [];
  const sourceAccountId = dealRead?.ok ? dealRead.value.accountId : account?.id;
  const evidenceRead = sourceAccountId && history.some((m) => m.role === "assistant")
    ? await listInteractions({ ...ctx, store: getFieldStore(), pipelineStore: session.stores.pipeline() }, { accountId: sourceAccountId, ...(deal ? { opportunityId: deal.id } : {}) })
    : null;
  const initialMessages: ChatMessageView[] = history
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({ role: m.role as "user" | "assistant", content: m.content, id: m.id, citations: m.role === "assistant" && sourceAccountId && evidenceRead?.ok ? citationsForAnswer(m.content, sourceAccountId, evidenceRead.value) : [] }));

  // Counted here so the headline can say it. ADR-003 is this page's whole
  // shape and it was stated only in a section subtitle BELOW a chat box - a
  // reader scrolling onto a queue of confident-looking percentages should
  // already know that none of them has happened yet.
  const awaiting = proposalActions.filter((a) => a.status === "proposed");
  const lowConfidence = awaiting.filter(
    (a) => a.confidence != null && a.confidence < 60,
  ).length;

  return (
    <ViewLayout>
      {/* THE MODULE HEADER (design_yucer_100). The title was a COUNT of what
          was waiting, so it changed with every proposal and never matched the
          menu entry.

          NO FOLD: proposals partition by KIND, and the queue below already
          groups them that way - ADR-015's split, which is the reason the
          grouping exists at all. Low confidence is a badge because it cuts
          ACROSS the kinds: a reader skimming a column of green misses the two
          that needed reading. */}
      <div className="flex items-center justify-between gap-md"><p className="text-body text-muted-foreground">{X.legacyNotice}</p><Button render={<Link href="/copilot" />} nativeButton={false} size="md" variant="secondary">{X.full}</Button></div>
      <ModuleHeadline
        moduleKey="copilot"
        tags={
          <>
            <StatusBadge tone={awaiting.length > 0 ? "warning" : "success"}>
              {PROPOSAL_TEXT.tagAwaiting(awaiting.length)}
            </StatusBadge>
            {lowConfidence > 0 ? (
              <StatusBadge tone="warning">
                {PROPOSAL_TEXT.tagLowConfidence(lowConfidence)}
              </StatusBadge>
            ) : null}
          </>
        }
      />

      {conversations.length > 0 && !rehearsal ? (
        <nav className="flex flex-wrap gap-xs" aria-label={COPILOT_TEXT.history}>
          {conversations.slice(0, 8).map((conversation) => {
            const params = new URLSearchParams();
            if (deal) params.set("opportunity", deal.id);
            else if (account) params.set("account", account.id);
            params.set("thread", conversation.id);
            return <Button key={conversation.id} render={<Link href={`/copilot?${params}`} aria-current={latest?.id === conversation.id ? "page" : undefined} />} nativeButton={false} variant={latest?.id === conversation.id ? "secondary" : "ghost"} size="md">
              {conversation.title}
            </Button>;
          })}
        </nav>
      ) : null}
      {(opportunityId && !deal) || (accountId && !account) ? <StatusBadge tone="warning">{COPILOT_TEXT.contextUnavailable}</StatusBadge> : null}
      {!proposalsOnly ? <CopilotChat
        key={`${deal?.id ?? account?.id ?? "general"}:${rehearsal}:${thread ?? "latest"}:${ask ?? ""}`}
        // A rehearsal starts its own conversation: it must not continue, or
        // be continued by, a real one.
        initialMessages={rehearsal ? [] : initialMessages}
        sessionId={rehearsal ? null : (latest?.id ?? null)}
        deal={deal}
        rehearsal={rehearsal}
        canAsk={
          !(opportunityId && !deal) && !(accountId && !account) && can(session.authz, session.entitlement, "copilot.ask", "ui").allowed
        }
        account={account}
        // Composed by the page that sent the person here (the war room's
        // \u5206\u6790\u8fd9\u4e00\u5355). Length-capped: a URL is an untrusted input, and a
        // pathological one must not become a 100KB textarea.
        initialDraft={typeof ask === "string" ? ask.slice(0, 500) : undefined}
        onAsk={askCopilot}
      /> : null}
      {!proposals.ok ? <EmptyState title={SHELL_TEXT.loadFailed} description={loadFailureText(proposals.violations, LOAD_ERROR)} /> : null}
      <div id="copilot-proposals" />
      <ProposalQueue
        actions={proposalActions}
        canDecide={
          can(session.authz, session.entitlement, "copilot.action.decide", "ui")
            .allowed
        }
        undecidable={proposalActions
          .filter((a) => !canDecideProposal(session.authz, session.entitlement, a.capability, "ui").allowed)
          .map((a) => a.id)}
        onDecide={adjudicateProposals}
        subjects={subjects}
        deciderNames={deciderNames}
      />
      {/* BELOW THE QUEUE, ABOVE THE PLAYS. A reader arrives to work the queue,
          so the queue comes first; but "how much did it do without asking me"
          is the frame for everything in that queue, and burying it under the
          playbooks would put the setting further from the work it governs than
          the reference material is. A failed read is silence - the setting is
          the workspace's, and a member who cannot see it still has a queue. */}
      {autonomy.ok ? (
        <AutonomyPanel
          mode={autonomy.value.mode}
          isSet={autonomy.value.set}
          decidedBySub={autonomy.value.decidedBySub}
          canChange={
            can(
              session.authz,
              session.entitlement,
              "copilot.autopilot.enable",
              "ui",
            ).allowed
          }
          onChange={changeAutonomy}
        />
      ) : null}

      {/* Below the queue, not above it: the plays explain the agent's answers,
          they are not something to act on. A failed read is silence rather than
          an error - grounding is an enhancement, and the same is true of being
          able to inspect it. */}
      {playbooks.ok ? (
        <PlaybookCatalog
          playbooks={playbooks.value}
          maxPerTurn={MAX_PLAYBOOKS}
        />
      ) : null}
    </ViewLayout>
  );
}
