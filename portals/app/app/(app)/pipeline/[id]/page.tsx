import { readDealSource } from "../read-detail-source";
import { VisitEntry } from "../../components/visit-workspace/visit-entry";
import { PageActionCrumbs } from "../../components/page-header-actions";
import { MemberName } from "../../lib/member-names";
import { DealContentCard, DealContentSection } from "../../components/deal-content-section";
import { SectionActionButton } from "../../components/section-actions";
import type { ReactNode } from "react";
import Link from "next/link";
import { Banner, Button, EmptyState } from "@vxture/design-ui";
import { DetailPageTemplate } from "../../../framework/page-templates";
import { DealWorkspace } from "../../components/deal-workspace";
import dossierStyles from "../../components/account-dossier.module.css";
import { DealWorkspaceActions } from "../../components/deal-workspace-actions";
import { DealHandoff } from "../../components/deal-handoff";
import { buildDealHandoff } from "../../lib/deal-handoff";
import { DEAL_WORKSPACE_COPY } from "../../lib/deal-workspace-copy";
import { dealActivity } from "../../lib/deal-activity";
import { resolveDealWorkspace } from "../../lib/deal-workspace";
import { DealMeetingButton } from "../../components/deal-meeting";
import { buildDealMeetingPackAction } from "../meeting-pack-action";
import { RecordFollowUp } from "../../components/record-follow-up";
import { PageCrumbs } from "../../components/page-crumbs";
import { resolveAppSession } from "../../lib/session";
import { getMessages } from "../../lib/i18n/server";
import { resolveLocale } from "../../lib/i18n/locale";
import { WorkspaceContent, WorkspaceSidebar } from "../../components/workspace-layout";
import {
  FORECAST_TONE,
  STAGE_TONE,
  compactParts,
  formatMoney,
  probabilityDisplay,
  stageLabelFor,
} from "../../lib/view-model";
import { can } from "../../../authz/decide";
import {
  getCatalogStore,
  getCopilotStore,
  getDeliveryStore,
  getFieldStore,
  getPlanningStore,
  getStrategyStore,
} from "../../../domains/shared/registry";
import {
  getOpportunityDetail,
  listBusinessForms,
  listContractTypes,
  listPipeline,
  listStageDefinitions,
  stageHistory,
  claimHistory,
  evidenceOf,
  listExitCriteria,
  dealExit,
  listWinLossReasons,
  stallRules,
  dealScoreWeights,
  winLossReviewOf,
  competitionOf,
} from "../../../domains/pipeline/service";
import { CompetitionPanel } from "../../components/competition-panel";
import { recordCompetitorAction, removeCriterionAction, saveCriterionAction } from "../competition-action";
import { toStageCatalog } from "../../../domains/pipeline/store";
import {
  getAccountDetail,
  decisionChainsByOpportunity,
  buyingRolesFor,
  recomputeHealth,
  importanceScheme,
} from "../../../domains/account/service";
import { accountLevelOf, medalOf, opportunityLevelOf, priorityOf } from "../../../domains/account/lib/importance";
import { listTerritories } from "../../../domains/planning/service";
import { listContracts, listProjects, projectView } from "../../../domains/delivery/service";
import { dealShare } from "../../../domains/pipeline/lib/wallet-share";
import { DealWalletLine } from "../../components/wallet-share";
import { listProposals } from "../../../domains/copilot/service";
import { cachedFeed } from "../../lib/board";
import { dropBuyingRole, saveBuyingRole } from "../buying-role-action";
import { getAuthzStore } from "../../../authz/store";
import { listCampaigns } from "../../../domains/strategy/service";
import { nameCitations } from "../../lib/name-citations";
import { dealBrief } from "../../../domains/pipeline/lib/brief";
import { WarRoom } from "../../components/war-room";
import { DealReview } from "../../components/deal-review";
import { recordReview } from "../winloss-action";
import { CategoryActionCard } from "../../components/category-action-card";
import { CommitmentActionCard } from "../../components/commitment-action-card";
import { LinkActionCard } from "../../components/link-action-card";
import { applySuggestedCategory } from "../../forecast/actions";
import { DealJudgements, RivalMentions } from "../../components/position-brief";
import type { ForecastCategory } from "../../../domains/pipeline/lib/forecast";
import { DEFAULT_STAGE_DEFINITIONS, type Stage } from "../../../domains/pipeline/lib/stage";
import { DealDetails } from "../../components/deal-details";
import { DealTerms } from "../../components/deal-terms";
import { LineEditor } from "../../components/line-editor";
import {
  abandonDeal,
  advanceOpportunityStage,
  approveDiscount,
  repriceOpportunity,
  saveOpportunityLines,
} from "../stage-action";
import {
  listOpportunityLines,
  listPrices,
  listSolutions,
  listProducts as listCatalogProducts,
  listProductUnits as listCatalogUnits,
} from "../../../domains/catalog/service";
import { ChangeHistory } from "../../components/change-history";
import { concessionSheet } from "../../../domains/catalog/lib/pricing";
import { reviewDraftFor } from "../review-draft-data";
import { draftReviewNarrative } from "../review-narrative-action";
import { REVIEW_CAPABILITY } from "../../../domains/copilot/lib/review-narrative";
import { adviseOnPrice } from "../price-advice-action";
import { PRICE_CAPABILITY } from "../../../domains/copilot/lib/price-advice";
import { ExitChecks } from "../../components/exit-checks";
import { checkStage, dealFactsFrom } from "../../../domains/pipeline/lib/exit-criteria";
import { EvidenceSlots, type EvidenceRow } from "../../components/evidence-slots";
import { AdvisorFinding } from "../../components/advisor-finding";
import { adjudicateProposals } from "../../copilot/actions";
import { COMMITMENT_ACTION_TYPE, EVIDENCE_ACTION_TYPE, PLAN_STEP_ACTION_TYPE, ROLE_ACTION_TYPE } from "../../../domains/copilot/lib/action";
import { PlanDraftButton } from "../../components/plan-draft-button";
import { NEXT_ACTION_CAPABILITY } from "../../../domains/copilot/lib/next-action";
import { generatePlanAction } from "../plan-action";
import { canDecideProposal, canRunAdvisor } from "../../../domains/copilot/lib/advisor-gate";
import { recordEvidenceAction } from "../evidence-action";
import { PROCESS_SLOTS, REASON_SLOTS, type EvidenceSlot } from "../../../domains/pipeline/lib/evidence";
import { enteredStageAt, stallLineFor, suggestCategory } from "../../../domains/pipeline/lib/forecast-rule";
import { InteractionTimeline } from "../../components/interaction-timeline";
import { CommitmentList } from "../../components/commitment-list";
import {
  chainRecency,
  listCommitments,
  listInteractions,
} from "../../../domains/account/field-service";
import { captureFollowUp, deleteCommitment, deleteFollowUp, settleCommitment } from "../../account/field-actions";
import { loadFailureText } from "../../lib/load-failure";
import { Tag } from "../../components/tag";
import { AmountCoin, DimensionStat, HealthCoin, ImportanceCoin } from "../../components/dimension-stat";
import {
  DEFAULT_DEAL_SCORE_WEIGHTS,
  competitionFactsFrom,
  dealScore,
  dealScoreBand,
  scoreFactsFrom,
} from "../../../domains/pipeline/lib/deal-score";
import { DealEditProvider } from "../../components/deal-edit-context";
import { DealRolesDrawer } from "../../components/deal-roles-drawer";
import { DealStageDrawer } from "../../components/deal-stage-drawer";
import { DealImportanceDrawer } from "../../components/deal-importance-drawer";
import { StageTrack } from "../../components/stage-track";
import { CitationList } from "../../components/citation-list";
import { ActionCard, LIGHT_BUTTON } from "../../components/action-card";
import { JudgementActions } from "../../components/judgement-actions";
import { adoptJudgement } from "../judgement-adopt-action";
import { dismissJudgement } from "../../judgement-actions";
import { setDealImportance } from "../importance-action";
import { FoldedList, DimensionChecks, ProcessTitles,
  DealCustomerPanel,
  DealDecisionPanel,
  DealDossierPanel,
  DealPanel,
  DealSolutionPanel,
  PanelSub,
} from "../../components/deal-panels";

// D6 opportunity detail: where the deal is, how it got there, and where it goes.
//
// The three panels are the stage machine's three load-bearing properties made
// visible - the current state with its win rate, the journal that every change
// writes, and the control that moves it. Splitting them across pages would let
// someone advance a deal without seeing that it has sat in one stage for two
// months, which is the fact the journal exists to surface.
//
// Attribution is shown as READ-ONLY with the reason. campaign_id and account_id
// have no UPDATE grant; presenting them as editable would produce a permission
// denied from the database, and the design intends the field to explain itself
// rather than to fail.

export const dynamic = "force-dynamic";

export default async function OpportunityDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ view?: string | string[]; step?: string | string[] }>;
}) {
  const {
    FORECAST_LABEL,
    OPPORTUNITY_TEXT,
    PIPELINE_TEXT,
    SHELL_TEXT,
    STAGE_LABEL,
    POSITION_TEXT,
    COMPETITION_TEXT,
    CHAIN_TEXT,
    WAR_ROOM_TEXT,
    JUDGEMENT_ACTION_TEXT,
    DEAL_SCORE_TEXT,
    EXIT_REASON_LABEL,
    CHANNEL_LABEL,
    DIRECTION_LABEL,
    LOAD_ERROR,
    DOMAIN_LABEL,
    DEAL_PAGE_TEXT,
    COLLAPSE_TEXT,
    WALLET_TEXT,
    ACCOUNT_TEXT,
    DECISION_ROLE_LABEL,
    STANCE_LABEL,
    PANEL_MENU_TEXT,
    FIELD_TEXT,
    ASK_ABOUT_TEXT,
  } = await getMessages();
  const { id } = await params;
  const workspace = resolveDealWorkspace(await searchParams);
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

  // Through the service, not the store. A page holding a store handle is how a
  // URL becomes a way around the gate the hidden nav entry only appeared to
  // enforce - the same mistake getAccountDetail() was added to correct.
  const detail = await readDealSource("record", () => getOpportunityDetail(ctx, id));
  if (!detail.ok) {
    // Both panes even here: the shell leaves them to this route.
    return (
      <>
        <WorkspaceContent>
          <EmptyState title={SHELL_TEXT.loadFailed} description={detail.violations.some(v => v.code === "detail_source_unavailable") ? LOAD_ERROR.unknown : OPPORTUNITY_TEXT.notFound} />
        </WorkspaceContent>
      </>
    );
  }
  const opportunity = detail.value;

  const [history, stall, exit, claims, scoreWeights] = await Promise.all([
    readDealSource("stage_history", () => stageHistory(ctx, id)),
    readDealSource("stall_rules", () => stallRules(ctx)),
    // Why it ended, for a lost or abandoned deal (YC-065 R6).
    opportunity.status === "lost" || opportunity.status === "abandoned" ? readDealSource("exit", () => dealExit(ctx, id)) : Promise.resolve(null),
    // 声明变更日志 and slippage (incr/0084, YC-065 R2).
    readDealSource("claims", () => claimHistory(ctx, id)),
    // 商机评估分's weights (incr/0091).
    readDealSource("score_weights", () => dealScoreWeights(ctx)),
  ]);
  // 购买证据槽 (incr/0085) and the exit criteria (incr/0087).
  const [evidence, exitCriteria] = await Promise.all([readDealSource("evidence", () => evidenceOf(ctx, id)), readDealSource("exit_criteria", () => listExitCriteria(ctx))]);
  // 竞争位置 (incr/0094): rivals, the buyer's decision criteria, win rates.
  const competition = await readDealSource("competition", () => competitionOf(ctx, id));

  // NAMES, NOT IDS (polish, 2026-09-24): the owner card printed usr_demo_m010,
  // the plan triangle three raw subs and 来源战役 camp_demo_1. The member
  // directory and campaign list use the existing authorised reads. Unknown
  // campaign names stay unavailable rather than exposing an opaque id as a name.
  const memberNameOf = new Map(
    (await getAuthzStore().listMembers(session.workspaceId).catch(() => [])).map((m) => [m.sub, m.displayName]),
  );
  const nameOf = (sub: string | null) => (sub ? (memberNameOf.get(sub) ?? sub) : null);
  const campaignsRead = opportunity.campaignId
    ? await listCampaigns({ ...ctx, store: getStrategyStore() }).catch(() => null)
    : null;
  const campaignName = opportunity.campaignId
    ? (campaignsRead?.ok ? campaignsRead.value.find((c) => c.id === opportunity.campaignId)?.name ?? null : null)
    : null;

  // 钱包份额 (§9.6): a won deal counts its signed contracts, so they are read
  // for it - through the delivery service's own gate; a refused or failed read
  // falls back to the deal amount, which is what dealOurs does with none.
  // The customer's contracts: 客户信息 counts them on every deal, and a won
  // deal's wallet share reads the same list.
  const accountContracts = opportunity.accountId
    ? await listContracts({ ...ctx, store: getDeliveryStore() }, { accountId: opportunity.accountId }).catch(() => null)
    : null;
  const walletContracts = opportunity.status === "won" ? accountContracts : null;
  const walletShareOfDeal = dealShare(
    {
      id: opportunity.id,
      status: opportunity.status,
      currency: opportunity.currency,
      amount: opportunity.amount?.amount ?? null,
      budget: opportunity.customerBudget ?? null,
    },
    walletContracts?.ok ? walletContracts.value : [],
  );

  // Built here rather than inline in DealTerms' props: reachable-codes.test
  // binds an action to the nearest JSX tag above it, and an inline element
  // there would claim DealTerms' onSave.
  const walletLine = (
    <DealWalletLine
      share={walletShareOfDeal}
      currency={opportunity.currency}
      byName={nameOf(opportunity.customerBudgetBySub ?? null)}
      at={opportunity.customerBudgetAt ? opportunity.customerBudgetAt.toISOString().slice(0, 10) : null}
    />
  );

  // Everything the position brief needs. Each read goes through its domain's
  // own service, so this page cannot show what another page would refuse.
  const accountCtx = { ...ctx, store: session.stores.account() };
  // The catalogue reads go through the SERVICE, like every other cross-domain
  // read on this page - a store handle here would skip both gates.
  const catalogCtx = { ...ctx, store: getCatalogStore() };
  const [account, chain, roles, projects, feed, proposals, lineRows, productRows, unitRows, stageRows, contractTypeRows, businessFormRows] =
    await Promise.all([
      readDealSource("account", () => getAccountDetail(accountCtx, opportunity.accountId)),
      // incr/0027. THIS PAGE IS A DEAL, so it asks the deal's question. It used
      // to call the account-level chain, which is the defect ADR-024 opens
      // with: every open deal at one customer rendered the same committee and
      // the same 决策人未触达 badge. Falls back to the customer default when
      // this deal has stated nothing, so a customer with one deal looks exactly
      // as it did.
      // The plural verb even for one deal, because it returns the PEOPLE with
      // this deal's roles resolved onto them - which the full DecisionChain
      // rendering needs and the coverage-only verb does not carry.
      readDealSource("decision_chain", () => decisionChainsByOpportunity(accountCtx, opportunity.accountId, [
        { id: opportunity.id, name: opportunity.name },
      ])),
      readDealSource("buying_roles", () => buyingRolesFor(accountCtx, opportunity.id)),
      listProjects(
        { ...ctx, store: getDeliveryStore() },
        { accountId: opportunity.accountId },
      ).catch(() => null),
      readDealSource("judgements", () => cachedFeed({
        workspaceId: session.workspaceId,
        sub: session.user.sub,
        holder: session.authz,
        entitlement: session.entitlement,
      })),
      readDealSource("proposals", () => listProposals(
        { ...ctx, store: getCopilotStore() },
        { status: "proposed" },
      )),
      readDealSource("lines", () => listOpportunityLines(catalogCtx)),
      readDealSource("products", () => listCatalogProducts(catalogCtx)),
      readDealSource("units", () => listCatalogUnits(catalogCtx)),
      readDealSource("stages", () => listStageDefinitions(ctx)),
      readDealSource("contract_types", () => listContractTypes(ctx)),
      readDealSource("business_forms", () => listBusinessForms(ctx)),
    ]);
  const unitName = new Map(
    (unitRows.ok ? unitRows.value : []).map((u) => [u.id, u.name]),
  );
  // The workspace's own stage catalog (incr/0057) - falls back to the shipped
  // seven only if the gate somehow refuses here, which it should not: anyone
  // who can view this deal already holds pipeline.read, and pipeline.stage.view
  // resolves to the same permission.
  const stageDefinitions = stageRows.ok ? toStageCatalog(stageRows.value) : DEFAULT_STAGE_DEFINITIONS;
  // incr/0067 - the workspace's own two catalogs, for the pickers. Empty
  // rather than defaulted on a gate refusal: unlike the stage catalog, an
  // opportunity has no fallback on either axis that needs a matching row.
  const contractTypes = contractTypeRows.ok ? contractTypeRows.value : [];
  const businessForms = businessFormRows.ok ? businessFormRows.value : [];
  const plan =
    account.ok && account.value.account.tier === "strategic"
      ? await session.stores.account().getAccountPlan(
          session.workspaceId,
          opportunity.accountId,
        )
      : null;

  const accountName = account.ok
    ? account.value.account.name
    : opportunity.accountId;
  const tier = account.ok ? account.value.account.tier : "standard";
  // 重要度 × 客户级别 = 优先级 (incr/0090, YC-065 R11). Levels and the matrix
  // are the account domain's rows; this page only looks the cell up.
  const scheme = await readDealSource("importance", () => importanceScheme(accountCtx));
  const accountLevel =
    scheme.ok && account.ok ? accountLevelOf(account.value.account, scheme.value.account) : null;
  const dealLevel = scheme.ok ? opportunityLevelOf(opportunity, scheme.value.opportunity) : null;
  const dealPriority = scheme.ok ? priorityOf(accountLevel, dealLevel, scheme.value.rules) : null;
  // 客户上下文 (YC-070 S1): the customer's health and whether it hangs on one
  // person, read-only, linking to the customer page - nothing about the
  // customer is edited from a deal.
  // Derived exactly as the customer page derives it (persist: false - a read
  // must not write), so the two pages cannot show different numbers; the
  // stored column is not kept current.
  const healthRead = opportunity.accountId
    ? await recomputeHealth(accountCtx, opportunity.accountId, { persist: false }).catch(() => null)
    : null;
  const accountHealth = healthRead?.ok ? healthRead.value.score : null;
  const accountSingleThread = (feed.ok ? feed.value.judgements : []).some(
    (j) => j.id === `singlethread:${opportunity.accountId}`,
  );
  // 结局与复盘, in place on a closed deal (YC-065 R7).
  const closedDeal = opportunity.status !== "open";
  const [review, reviewReasons] = closedDeal
    ? await Promise.all([readDealSource("review", () => winLossReviewOf(ctx, id)), readDealSource("review_reasons", () => listWinLossReasons(ctx))])
    : [null, null];

  // THE ONE CHAIN (2026-09-05 convergence). This page used to render it twice
  // in two vocabularies - a verdict cell and four bare counts - which read as
  // contradiction whenever reachability (a path question) disagreed with the
  // counts. Now: the war-room cell is the SUMMARY, and the full DecisionChain
  // below is the one detail rendering, per-deal people included.
  const dealChain = chain.ok ? (chain.value[0] ?? null) : null;
  const cov = dealChain?.coverage ?? null;

  // The problems are the JUDGEMENTS that landed on this account - rules over
  // recorded evidence, not a hand-kept risk list that goes stale.
  const problems = (feed.ok ? feed.value.judgements : [])
    .filter((j) => j.subjectId === opportunity.accountId || j.subjectId === id)
    .map((j) => ({
      id: j.id,
      urgency: j.urgency,
      claim: j.claim,
      rule: j.rule ?? null,
      // 证据新鲜度 + 判断到证据跳转 (YC-021 底座): the same judgement reads the
      // same here as on the home and customer pages - dropping these two made
      // an old claim look current and an evidenced one look asserted.
      freshness: j.freshness ?? null,
      source: j.source,
      citations: nameCitations(j.citations, (s) => memberNameOf.get(s)),
    }));

  // THE DERIVED HEALTH, as on the customer page (#378): an overdue instalment
  // or a missed milestone pulls a reported green down, and the stored column
  // does not know that. An unreadable view falls back to what was reported.
  const projectHealth = await Promise.all(
    (projects?.ok ? projects.value : []).map(async (pr) => {
      const pv = await projectView({ ...ctx, store: getDeliveryStore() }, pr.id).catch(() => null);
      return pv?.ok ? pv.value.derivedHealth : pr.health;
    }),
  );

  // THIS DEAL'S OWN, not the customer's (YC-021 L6 客户级与商机级分层). The
  // customer's relationship proposals used to be mixed in here as if they
  // were moves on this deal; they belong on the customer page, and this page
  // says how many are waiting there and links to them.
  const accountLevelCount = opportunity.accountId
    ? (proposals.ok ? proposals.value : []).filter((a) => a.subjectId === opportunity.accountId).length
    : 0;
  // The evidence plane, scoped to THIS deal.
  //
  // Capture lives here and not only on the account page for one reason: the
  // kill criterion (ADR-012) counts confirmed interactions per
  // OPPORTUNITY per week, and a rep working a deal is on this page, not on the
  // customer record. A metric that measures a behaviour the interface does not
  // afford measures the interface, not the idea.
  const fieldCtx = {
    workspaceId: session.workspaceId,
    sub: session.user.sub,
    holder: session.authz,
    entitlement: session.entitlement,
    store: getFieldStore(),
    pipelineStore: session.stores.pipeline(),
  };
  const [interactions, commitments] = await Promise.all([
    readDealSource("interactions", () => listInteractions(fieldCtx, { opportunityId: id })),
    readDealSource("commitments", () => listCommitments(fieldCtx, { opportunityId: id })),
  ]);

  // THE BRIEF - the war room's single verdict (owner ruling 2026-09-05).
  // Every input below is a row this page already loaded; the convergence is
  // the only new thing, and it is a tested pure function.
  const lastStageChangeAt = enteredStageAt(
    history.ok ? (history.value.map((e) => e.occurredAt).sort((a, b) => b.getTime() - a.getTime())[0] ?? null) : null,
    opportunity.createdAt,
  );
  const briefNow = new Date();
  const interactionList = interactions.ok ? interactions.value : [];
  const activity = dealActivity(interactionList, briefNow);
  // For 卡在谁身上: names for the people a commitment or the chain points at,
  // and when anyone last spoke with this deal's buyers.
  const contactName = new Map((account.ok ? account.value.contacts : []).map((c) => [c.id, c.name]));
  const buyerRecency =
    opportunity.accountId && dealChain
      ? await readDealSource("chain_recency", () => chainRecency(fieldCtx, opportunity.accountId, dealChain.people, [], { now: briefNow }))
      : ({ ok: false } as const);
  const brief = dealBrief({
    deal: {
      id,
      stage: opportunity.stage,
      forecastCategory: opportunity.forecastCategory,
      probability: opportunity.probability,
      expectedCloseAt: opportunity.expectedCloseAt,
      lastStageChangeAt,
      status: opportunity.status,
      // The workspace's own stall line for this deal's business form (R3) -
      // the same resolution the forecast review uses, so the two screens
      // cannot disagree about whether this deal is stalled.
      stallDaysOverride: stall.ok ? stall.value.overrideFor(opportunity.businessFormId) : null,
    },
    thresholds: stall.ok ? stall.value.thresholds : undefined,
    stageCatalog: stall.ok ? stall.value.stageCatalog : undefined,
    chain: cov,
    rolesStated: roles.ok && roles.value.length > 0,
    commitments: (commitments.ok ? commitments.value : []).map((c) => ({
      id: c.id,
      direction: c.direction,
      status: c.status,
      dueAt: c.dueAt,
      statement: c.statement,
      counterpartName: c.counterpartContactId ? (contactName.get(c.counterpartContactId) ?? null) : null,
    })),
    economicBuyers: (dealChain?.people ?? [])
      .filter((p) => p.decisionRole === "economic" && p.status === "active")
      .map((p) => ({
        name: contactName.get(p.id) ?? CHAIN_TEXT.unnamedPerson,
        lastContactAt: buyerRecency.ok ? (buyerRecency.value.lastContactAt.get(p.id) ?? null) : null,
      })),
    lines: (lineRows.ok ? lineRows.value : [])
      .filter((l) => l.opportunityId === id)
      .map((l) => ({ needsApproval: l.needsApproval, approved: l.approved })),
    // ONLY proposals whose subject is THIS DEAL. Account-level ones stay in
    // the PositionBrief below - adjudicating them from a deal page would sign
    // a customer-wide move under a deal-sized heading.
    proposals: (proposals.ok ? proposals.value : [])
      .filter((a) => a.subjectId === id)
      .map((a) => ({ id: a.id, title: POSITION_TEXT.actionLabels[a.actionType] ?? a.actionType })),
    text: {
      stageMoving: WAR_ROOM_TEXT.stageMoving,
      stageStalled: WAR_ROOM_TEXT.stageStalled,
      stageTerminal: WAR_ROOM_TEXT.stageTerminal,
      stallOnUs: WAR_ROOM_TEXT.stallOnUs,
      stallOnThem: WAR_ROOM_TEXT.stallOnThem,
      stallOnBuyer: WAR_ROOM_TEXT.stallOnBuyer,
      stallUnknown: WAR_ROOM_TEXT.stallUnknown,
      forecastAgrees: WAR_ROOM_TEXT.forecastAgrees,
      forecastDisagrees: WAR_ROOM_TEXT.forecastDisagrees,
      forecastSettled: WAR_ROOM_TEXT.forecastSettled,
      forecastWhy: WAR_ROOM_TEXT.forecastWhy,
      chainHealthy: WAR_ROOM_TEXT.chainHealthy,
      chainMissing: WAR_ROOM_TEXT.chainMissing,
      chainUnreachable: WAR_ROOM_TEXT.chainUnreachable,
      chainUnstated: WAR_ROOM_TEXT.chainUnstated,
      commitmentClear: WAR_ROOM_TEXT.commitmentClear,
      commitmentOverdue: WAR_ROOM_TEXT.commitmentOverdue,
      priceClean: WAR_ROOM_TEXT.priceClean,
      pricePending: WAR_ROOM_TEXT.pricePending,
      settleReason: WAR_ROOM_TEXT.settleReason,
      applyCategoryReason: WAR_ROOM_TEXT.applyCategoryReason,
      approveReason: WAR_ROOM_TEXT.approveReason,
      stateRolesReason: WAR_ROOM_TEXT.stateRolesReason,
      adjudicateReason: WAR_ROOM_TEXT.adjudicateReason,
    },
    now: briefNow,
  });

  // Rival mentions, found in the notes rather than inferred. The words are the
  // evidence; naming an opponent nobody wrote down would be fabrication.
  const rivalMentionsAll = activity.effective.filter((n: { rawNote: string }) =>
    POSITION_TEXT.rivalWords.some((w) => n.rawNote.includes(w)),
  );
  const rivalMentions = rivalMentionsAll
    .slice(0, 3)
    .map((n) => ({
      id: n.id,
      when: n.occurredAt.toISOString().slice(0, 10),
      text: n.rawNote,
    }));

  const canRecordInteraction = can(session.authz, session.entitlement, "account.interaction.record", "ui").allowed;
  const canCreateCommitment = canRecordInteraction && can(session.authz, session.entitlement, "account.commitment.upsert", "ui").allowed;
  const canSettleCommitment = can(session.authz, session.entitlement, "account.commitment.settle", "ui").allowed;
  const canRemoveCommitment = can(session.authz, session.entitlement, "account.commitment.upsert", "ui").allowed;
  const canAsk = can(session.authz, session.entitlement, "copilot.ask", "ui").allowed;

  // ---- 栏1 ----------------------------------------------------------------
  // THE DEAL PAGE IS THE CUSTOMER PAGE'S SIBLING (deal batch 2; owner,
  // 2026-09-25: 参考客户详情页样式, 这两个是同一级别的). Same two panes rendered
  // by the page itself (lib/sidebar-slot.ts), same panel grammar: 栏1 holds
  // what stays still while the deal is worked (交易档案 / 决策流程 / 客户引用;
  // 产品方案 joins in 2b), 栏2 what changes (YC-069). Every fact in one place:
  // the old metric strip (amount, win rate, close date, owner) and the header
  // tags are gone - each figure now sits in the one panel that owns it.
  const locale = await resolveLocale();
  const DT = DEAL_WORKSPACE_COPY[locale];
  const probability = probabilityDisplay(opportunity, stageDefinitions);
  const canEditTerms = can(session.authz, session.entitlement, "pipeline.opportunity.update", "ui").allowed;
  const linesHref = canEditTerms && opportunity.closedAt === null ? `/pipeline/${id}/lines` : null;
  const amountValue = opportunity.amount?.amount ?? null;
  const amountParts = amountValue !== null ? compactParts(amountValue, opportunity.currency, locale) : null;
  const territoryRead = opportunity.territoryId
    ? await listTerritories({ ...ctx, store: getPlanningStore() }).catch(() => null)
    : null;
  const territoryName = opportunity.territoryId
    ? ((territoryRead?.ok ? territoryRead.value.find((t) => t.id === opportunity.territoryId)?.name : null) ?? null)
    : null;
  const tierLabel =
    tier === "strategic" ? POSITION_TEXT.tierStrategic : tier === "key" ? POSITION_TEXT.tierKey : POSITION_TEXT.tierStandard;
  const nameOfType = (list: readonly { id: string; name: string }[], typeId: string | null | undefined) =>
    typeId ? (list.find((t) => t.id === typeId)?.name ?? null) : null;
  const contractTypeName = nameOfType(contractTypes, opportunity.contractTypeId);
  const businessFormName = nameOfType(businessForms, opportunity.businessFormId);
  const notSet = <span className="text-muted-foreground">{DEAL_PAGE_TEXT.notSet}</span>;

  const solutionLines = (lineRows.ok ? lineRows.value : []).filter((l) => l.opportunityId === id);
  const sourceId = solutionLines.find((l) => l.solutionId)?.solutionId ?? null;
  const solutionsRead = sourceId ? await listSolutions(catalogCtx).catch(() => null) : null;
  const sourceView = sourceId && solutionsRead?.ok ? (solutionsRead.value.find((v) => v.solution.id === sourceId) ?? null) : null;
  const productName = new Map((productRows.ok ? productRows.value : []).map((p) => [p.id, p]));
  const solutionRows = solutionLines.map((l) => {
    const product = productName.get(l.productId);
    const item = sourceView && l.solutionId === sourceId ? sourceView.items.find((i) => i.productId === l.productId) : undefined;
    return {
      id: l.id,
      product: product?.name ?? l.productId,
      quantity: `${l.quantity} ${product ? (unitName.get(product.unitId) ?? "") : ""}`.trim(),
      optional: item ? item.optional : null,
      customNote: l.customNote,
    };
  });
  const solutionSummary =
    solutionRows.length === 0
      ? DEAL_PAGE_TEXT.solutionNone
      : [
          sourceView ? sourceView.solution.name : DEAL_PAGE_TEXT.solutionCustom,
          DEAL_PAGE_TEXT.solutionItems(solutionRows.length),
          ...(solutionRows.some((r) => r.optional) ? [DEAL_PAGE_TEXT.solutionOptionalCount(solutionRows.filter((r) => r.optional).length)] : []),
          ...(solutionRows.some((r) => r.customNote) ? [DEAL_PAGE_TEXT.solutionCustomCount(solutionRows.filter((r) => r.customNote).length)] : []),
        ].join(COLLAPSE_TEXT.separator);

  // 决策流程: the people on THIS deal, as the customer page's contact cards.
  const contactOf = new Map((account.ok ? account.value.contacts : []).map((c) => [c.id, c]));
  const warmIds = new Set(buyerRecency.ok ? buyerRecency.value.warm.map((c) => c.id) : []);
  const chainPeople = (dealChain?.people ?? []).filter((p) => p.status === "active");
  const decisionPeople = chainPeople.map((p) => {
    const c = contactOf.get(p.id);
    const name = c?.name ?? CHAIN_TEXT.unnamedPerson;
    const last = buyerRecency.ok ? (buyerRecency.value.lastContactAt.get(p.id) ?? null) : null;
    const days = last ? Math.max(0, Math.floor((briefNow.getTime() - last.getTime()) / 86_400_000)) : null;
    return {
      id: p.id,
      name,
      role: DEAL_PAGE_TEXT.decisionRole(c?.title ?? null, DECISION_ROLE_LABEL[p.decisionRole] ?? p.decisionRole),
      stance: p.stance
        ? {
            label: STANCE_LABEL[p.stance] ?? p.stance,
            tone: (p.stance === "champion" || p.stance === "supporter"
              ? "success"
              : p.stance === "antagonist"
                ? "danger"
                : "neutral") as "success" | "danger" | "neutral",
          }
        : null,
      recency: buyerRecency.ok
        ? days !== null
          ? {
              text: ACCOUNT_TEXT.contactRecencyDays(days),
              warm: warmIds.has(p.id),
              tooltip: ACCOUNT_TEXT.contactRecencyTooltip(name, days),
              date: last!.toISOString().slice(0, 10),
            }
          : { text: ACCOUNT_TEXT.contactRecencyUnrecorded, warm: false, tooltip: ACCOUNT_TEXT.contactRecencyTooltipUnrecorded(name) }
        : undefined,
    };
  });
  // The customer's other contacts, after the people with a role on this deal
  // (owner 2026-09-25: 本单没设角色时列客户联系人). Role reads 未设 - they are
  // the pool a role is stated from, not members of the buying group, so the
  // coverage warning above still counts only the roled ones.
  const chainIds = new Set(chainPeople.map((p) => p.id));
  const unroledPeople = (account.ok ? account.value.contacts : [])
    .filter((c) => c.status === "active" && !chainIds.has(c.id))
    .map((c) => {
      const last = buyerRecency.ok ? (buyerRecency.value.lastContactAt.get(c.id) ?? null) : null;
      const days = last ? Math.max(0, Math.floor((briefNow.getTime() - last.getTime()) / 86_400_000)) : null;
      return {
        id: c.id,
        name: c.name,
        role: DEAL_PAGE_TEXT.decisionRole(c.title ?? null, DEAL_PAGE_TEXT.roleUnset),
        stance: null,
        recency: buyerRecency.ok
          ? days !== null
            ? {
                text: ACCOUNT_TEXT.contactRecencyDays(days),
                warm: warmIds.has(c.id),
                tooltip: ACCOUNT_TEXT.contactRecencyTooltip(c.name, days),
                date: last!.toISOString().slice(0, 10),
              }
            : { text: ACCOUNT_TEXT.contactRecencyUnrecorded, warm: false, tooltip: ACCOUNT_TEXT.contactRecencyTooltipUnrecorded(c.name) }
          : undefined,
      };
    });
  const hasEconomic = chainPeople.some((p) => p.decisionRole === "economic");
  const decisionWarning = !cov || chainPeople.length === 0
    ? null
    : !hasEconomic
      ? DEAL_PAGE_TEXT.decisionNoEconomic(chainPeople.length)
      : cov.economicBuyerUnreachable
        ? DEAL_PAGE_TEXT.decisionUnreachable(chainPeople.length)
        : null;
  const decisionSummary =
    chainPeople.length === 0
      ? DEAL_PAGE_TEXT.decisionNone
      : [
          decisionWarning ?? DEAL_PAGE_TEXT.decisionReachable(chainPeople.length),
          ...(cov && cov.blockers.length > 0 ? [DEAL_PAGE_TEXT.decisionBlockers(cov.blockers.length)] : []),
        ].join(COLLAPSE_TEXT.separator);

  // 客户引用: read-only, linking out.
  const accountDeals = opportunity.accountId
    ? await listPipeline(ctx, { accountId: opportunity.accountId }).catch(() => null)
    : null;
  const otherOpenDeals = accountDeals?.ok
    ? accountDeals.value.filter((o) => o.status === "open" && o.id !== id).length
    : null;
  // 客户信息 - the customer in brief (owner 2026-09-25); the panel's title is
  // the way to the full page, so the name leads the rows.
  const acct = account.ok ? account.value.account : null;
  const industryRegion = [acct?.industry, acct?.region].filter((v): v is string => !!v).join(" · ");
  // 客户信息 - the customer in brief, COUNTS not names (owner 2026-09-25).
  // Name and level are 交易档案's 客户 row; the title is the way to the rest.
  const contractList = accountContracts?.ok ? accountContracts.value : null;
  const projectTones = (projects?.ok ? projects.value : []).map((pr, i) => projectHealth[i] ?? pr.health);
  const customerRows = [
    { label: DEAL_PAGE_TEXT.customerIndustryRegion, value: industryRegion || notSet },
    {
      label: DEAL_PAGE_TEXT.customerHealth,
      value:
        accountHealth === null ? (
          notSet
        ) : (
          <span className="inline-flex items-center gap-xs">
            {accountSingleThread ? (
              <span className="text-(color:--warning-text)">{WAR_ROOM_TEXT.accountSingleThread} ·</span>
            ) : null}
            <span
              className={
                accountHealth < 40 ? "text-destructive-text" : accountHealth < 70 ? "text-(color:--warning-text)" : "text-(color:--success-text)"
              }
            >
              {DEAL_PAGE_TEXT.healthValue(accountHealth, DEAL_SCORE_TEXT.band[dealScoreBand(accountHealth)] ?? "")}
            </span>
          </span>
        ),
    },
    ...(otherOpenDeals !== null ? [{ label: DEAL_PAGE_TEXT.customerOtherDeals, value: DEAL_PAGE_TEXT.dealsCount(otherOpenDeals) }] : []),
    ...(contractList
      ? [
          {
            label: DEAL_PAGE_TEXT.customerContracts,
            value: DEAL_PAGE_TEXT.contractsCount(contractList.length, contractList.filter((c) => c.status === "active").length),
          },
        ]
      : []),
    {
      label: DEAL_PAGE_TEXT.customerProjects,
      value: !projects?.ok ? DT.unavailable : DEAL_PAGE_TEXT.projectsCount(
        projectTones.length,
        projectTones.filter((h) => h === "red").length,
        projectTones.filter((h) => h === "amber").length,
      ),
    },
  ];
  const customerSummary = [
    tierLabel,
    ...(accountHealth !== null ? [WAR_ROOM_TEXT.accountHealth(accountHealth)] : []),
    ...(accountSingleThread ? [WAR_ROOM_TEXT.accountSingleThread] : []),
  ].join(COLLAPSE_TEXT.separator);

  // ---- 栏2 ----------------------------------------------------------------
  const findings = brief.cells.filter((c) => c.tone !== "good").length;
  const stageText = stageLabelFor(opportunity.stage, stageDefinitions, STAGE_LABEL);
  const daysInStage =
    opportunity.status === "open" && history.ok
      ? Math.max(0, Math.floor((briefNow.getTime() - (lastStageChangeAt ?? opportunity.createdAt).getTime()) / 86_400_000))
      : null;
  const closeDate = (opportunity.closedAt ?? opportunity.expectedCloseAt)?.toISOString().slice(0, 10) ?? null;
  const dealLines = (lineRows.ok ? lineRows.value : []).filter((l) => l.opportunityId === id);
  // 让价对照 (deal batch 10a): only when a line waits for a signature - the
  // sheet lives in the signing dialog. The price book through its own gate;
  // a refusal leaves the dialog as it was rather than showing a wrong sheet.
  // 价格参谋 (deal batch 10b): on the deal's feature, like every advisor.
  const canAdvisePrice = canRunAdvisor(session.authz, session.entitlement, PRICE_CAPABILITY).allowed;
  const priceRows = dealLines.some((l) => l.needsApproval && !l.approved) ? await listPrices(catalogCtx) : null;
  const concession = priceRows?.ok
    ? {
        ...concessionSheet(dealLines, priceRows.value),
        amountHistory: (claims.ok ? claims.value.events : [])
          .filter((e) => e.field === "amount")
          .map((e) => ({
            at: e.occurredAt.toISOString().slice(0, 10),
            from: e.fromValue === null ? null : Number(e.fromValue),
            to: e.toValue === null ? null : Number(e.toValue),
          })),
      }
    : undefined;
  const pendingLines = dealLines.filter((l) => l.needsApproval && !l.approved).length;
  // 复盘底稿 (deal batch 12): the rule's four sections, only for a closed deal
  // whose workspace has 复盘 (pipeline.winloss) - the one assembly the 参谋's
  // narrative is written over too (review-draft-data.ts).
  const draft =
    opportunity.status !== "open" && can(session.authz, session.entitlement, "pipeline.winloss.view", "ui").allowed
      ? await reviewDraftFor(session, id, {
          stageName: (code, catalog) => stageLabelFor(code, catalog, STAGE_LABEL),
          unnamedPerson: CHAIN_TEXT.unnamedPerson,
        })
      : null;
  const slip = claims.ok ? claims.value.slippage : null;
  // 本阶段退出核验 (incr/0087, R1): the current stage's criteria against what
  // this page already read. A refused read is 无法判断, never met.
  const filledSlots = evidence.ok
    ? new Set(Object.values(evidence.value).filter((s) => s.filled).map((s) => s.slot))
    : null;
  const exitCheck =
    exitCriteria.ok && opportunity.status === "open"
      ? checkStage(
          opportunity.stage,
          exitCriteria.value,
          // The same builder the stage action snapshots with (exit-snapshot.ts).
          dealFactsFrom({
            people: dealChain
              ? chainPeople.map((p) => ({
                  decisionRole: p.decisionRole,
                  lastContactAt: buyerRecency.ok ? (buyerRecency.value.lastContactAt.get(p.id) ?? null) : null,
                }))
              : null,
            recencyKnown: buyerRecency.ok,
            filledSlots,
            lines: lineRows.ok ? dealLines : null,
            commitments: commitments.ok ? commitments.value : null,
            expectedCloseAt: opportunity.expectedCloseAt,
            now: briefNow,
          }),
        )
      : null;
  const progressSummary = [
    DEAL_PAGE_TEXT.progressSummary(stageText, daysInStage),
    ...(exitCheck && exitCheck.total > 0 ? [DEAL_PAGE_TEXT.exitShort(exitCheck.met, exitCheck.total)] : []),
    ...(probability.value !== null ? [DEAL_PAGE_TEXT.probability(probability.value)] : []),
    ...(closeDate ? [DEAL_PAGE_TEXT.closeOn(closeDate)] : []),
    ...(slip && slip.pushes > 0 ? [DEAL_PAGE_TEXT.slipped(slip.pushes, slip.pushedDays)] : []),
  ].join(COLLAPSE_TEXT.separator);
  const lastTouch = activity.latest;
  const recentTouches = activity.recentCount;
  const requirement = opportunity.requirement?.trim() || null;
  // 商机评估 (incr/0091-0092): five dimensions, one set on the cards, in the
  // dossier's score and in /admin's weights (owner 2026-09-25/26). The facts
  // are what this page already read.
  const dayOf = (d: Date) => Math.max(0, Math.floor((briefNow.getTime() - d.getTime()) / 86_400_000));
  const openCommitments = (commitments.ok ? commitments.value : []).filter((c) => c.status === "open");
  const overdueCommitments = openCommitments.filter(commitment => commitment.dueAt < briefNow);
  const nextCommitment = [...openCommitments].sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime())[0];
  const theirLate = openCommitments.filter((c) => c.direction === "they_owe" && c.dueAt < briefNow);
  // One assembly with 预测检视台 (deal batch 9d): lib/deal-score.ts.
  const competitionFacts = competition.ok ? competitionFactsFrom(competition.value) : undefined;
  const assessmentAvailable = [history, stall, claims, scoreWeights, evidence, exitCriteria, competition, account, chain, roles, feed, lineRows, interactions, commitments].every(source => source.ok) && (!dealChain || buyerRecency.ok);
  const partialDetail = !assessmentAvailable || [proposals, productRows, unitRows, stageRows, contractTypeRows, businessFormRows, scheme].some(source => !source.ok);
  const scoreParams = scoreWeights.ok ? scoreWeights.value : DEFAULT_DEAL_SCORE_WEIGHTS;
  const score = dealScore(
    scoreFactsFrom({
      open: opportunity.status === "open",
      customerBudgetKnown: opportunity.customerBudget != null,
      expectedCloseAt: opportunity.expectedCloseAt,
      filledSlots,
      people: chain.ok
        ? chainPeople.map((p) => ({
            role: p.decisionRole,
            stance: p.stance ?? null,
            lastContactAt: buyerRecency.ok ? (buyerRecency.value.lastContactAt.get(p.id) ?? null) : null,
          }))
        : null,
      interactions: activity.effective,
      rivalWords: POSITION_TEXT.rivalWords,
      competition: competitionFacts,
      commitments: commitments.ok ? commitments.value : [],
      exit: exitCheck,
      daysInStage,
      stallLine: stallLineFor(
        { stallDaysOverride: stall.ok ? stall.value.overrideFor(opportunity.businessFormId) : null },
        stall.ok ? stall.value.thresholds : undefined,
      ),
      slips: slip?.pushes ?? 0,
      pendingApprovals: pendingLines,
      now: briefNow,
    }),
    scoreParams,
  );
  const gapText = (g: { code: string; n?: number } | null, known: boolean) =>
    g ? (DEAL_SCORE_TEXT.gap[g.code]?.(g.n ?? 0) ?? g.code) : known ? DEAL_SCORE_TEXT.allGood : DEAL_SCORE_TEXT.unknownDim;
  // Folded, 态势判决 says the same five: the score, then each dimension that
  // is short with its work.
  const verdictSummary = [
    `${DEAL_SCORE_TEXT.coinLabel} ${score.score}`,
    ...score.dimensions
      .filter((d) => d.score !== null && d.score < 100 && d.gap)
      .map((d) => `${DEAL_SCORE_TEXT.factor[d.dimension]} ${gapText(d.gap, true)}`),
  ].join(COLLAPSE_TEXT.separator);
  // Each dimension's panel below 态势判决 opens with its indicators and wears
  // its score (owner 2026-09-26: 名称、顺序与上面一致).
  const dimOf = (d: string) => score.dimensions.find((x) => x.dimension === d)!;
  const verdictOf = (i: { key: string; tone: string }) =>
    i.key === "statusQuo" && i.tone === "good" ? DEAL_SCORE_TEXT.verdictNone : (DEAL_SCORE_TEXT.verdict[i.tone] ?? i.tone);
  const workOf = (i: { tone: string; gap?: { code: string; n?: number } }) =>
    i.tone === "good" || !i.gap ? null : gapText(i.gap, true);
  // The indicators a panel shows on its own rows are left out of its
  // checklist (owner 2026-09-26: 指标与明细去重 - 同一件事只说一次).
  const dimChecks = (d: string, onRows: readonly string[] = []) => !assessmentAvailable ? <p className="text-body-small text-muted-foreground">{DT.unavailable}</p> : (
    <DimensionChecks
      rows={dimOf(d)
        .indicators.filter((i) => !onRows.includes(i.key))
        .map((i) => ({
          key: i.key,
          label: DEAL_SCORE_TEXT.indicator[i.key] ?? i.key,
          tone: i.tone,
          verdict: verdictOf(i),
          work: workOf(i),
        }))}
    />
  );
  const markOf = (d: string, key: string) => {
    if (!assessmentAvailable) return undefined;
    const i = dimOf(d).indicators.find((x) => x.key === key);
    return i ? { tone: i.tone, verdict: verdictOf(i), work: workOf(i) } : undefined;
  };
  const dimTag = (d: string) => {
    const x = dimOf(d);
    if (!assessmentAvailable || x.score === null) return <Tag tone="neutral">{DEAL_SCORE_TEXT.verdict.unknown}</Tag>;
    const band = dealScoreBand(x.score);
    return <Tag tone={band === "good" ? "success" : band === "warn" ? "warning" : "danger"}>{x.score}</Tag>;
  };
  // 待动手的事 - one per indicator that is not 稳: 风险 before 关注 before
  // 未知, the heavier dimension first. A promise with its own 处理 card and a
  // closed deal's nothing-to-do are left out.
  const hasSettleCards = brief.actions.some((a) => a.kind === "settle_commitment");
  const TODO_HREF: Record<string, string> = {
    budget: "#deal-dossier",
    economic: "#buying-roles-panel",
    coach: "#buying-roles-panel",
    opposition: "#buying-roles-panel",
    coverage: "#buying-roles-panel",
    approval: "#deal-roster",
  };
  const DIM_HREF: Record<string, string> = {
    value: "#reasons",
    consensus: "#process",
    progress: "#progress",
    competition: "#competition",
    engagement: "#comms",
  };
  const toneRank = { bad: 0, warn: 1, unknown: 2, good: 3 } as const;
  const todos = score.dimensions
    .flatMap((d) =>
      d.indicators
        .filter((i) => i.tone !== "good" && i.gap && !(i.key === "theirPromises" && hasSettleCards))
        .map((i) => ({ d, i })),
    )
    .sort((a, b) => toneRank[a.i.tone] - toneRank[b.i.tone] || b.d.weight - a.d.weight)
    .map(({ d, i }) => ({
      key: `${d.dimension}-${i.key}`,
      severity: (i.tone === "bad" ? "bad" : "warn") as "bad" | "warn",
      title: gapText(i.gap!, true),
      reason: DEAL_SCORE_TEXT.todoReason(
        DEAL_SCORE_TEXT.factor[d.dimension] ?? d.dimension,
        DEAL_SCORE_TEXT.indicator[i.key] ?? i.key,
      ),
      href: TODO_HREF[i.key] ?? DIM_HREF[d.dimension] ?? "#verdict",
    }));
  // 研判与行动 (owner 2026-09-26: 待动手的事 + 分析与判断 合并 - 有结论，有分析，
  // 有操作引导). One list: each dimension's gap is the CONCLUSION; the
  // judgement that explains it, when there is one, is its ANALYSIS (with its
  // evidence) - otherwise the deal's own fact is. Judgements that explain no
  // gap stand as items of their own; the forecast and per-promise cards stay.
  const JUDGEMENT_FOR: Record<string, string> = {
    unreached: "economic",
    singlethread: "coverage",
    quiet: "contact",
    cadence: "contact",
    stalled: "stall",
  };
  const W = JUDGEMENT_ACTION_TEXT.why;
  const economicPerson = chainPeople.find((p) => p.decisionRole === "economic");
  const economicDays = (() => {
    const last = economicPerson && buyerRecency.ok ? (buyerRecency.value.lastContactAt.get(economicPerson.id) ?? null) : null;
    return last ? dayOf(last) : null;
  })();
  const nameOfPerson = (pid: string) => contactOf.get(pid)?.name ?? CHAIN_TEXT.unnamedPerson;
  const whyOf = (code: string, n = 0): string => {
    switch (code) {
      case "statusQuo":
        return W.statusQuo(reasonRows.find((r) => r.slot === "status_quo")?.statement ?? "");
      case "reachEconomic":
        return W.reachEconomic(economicPerson ? nameOfPerson(economicPerson.id) : "", economicDays);
      case "opposition":
        return W.opposition(chainPeople.filter((p) => p.stance === "antagonist").map((p) => nameOfPerson(p.id)).join(JUDGEMENT_ACTION_TEXT.listSep));
      case "coverage":
        return W.coverage(n);
      case "rivalMentioned":
        return W.rivalMentioned((rivalMentionsAll[0]?.rawNote ?? "").slice(0, 48));
      case "quiet":
        return W.quiet(n, lastTouch ? lastTouch.toISOString().slice(0, 10) : "");
      case "theirOverdue":
        return W.theirOverdue(theirLate.length, theirLate.reduce((m, c) => Math.max(m, dayOf(c.dueAt)), 0));
      case "exitGap":
        return W.exitGap((exitCheck?.checks ?? []).filter((c) => c.status === "unmet").map((c) => c.criterion.name).join(JUDGEMENT_ACTION_TEXT.listSep));
      case "stalled":
        return W.stalled(stageText, daysInStage ?? 0);
      case "closePassed":
        return W.closePassed(opportunity.expectedCloseAt?.toISOString().slice(0, 10) ?? "");
      case "slipped":
        return W.slipped(n);
      case "approval":
        return W.approval(pendingLines);
      case "criteriaUnmet":
        return W.criteriaUnmet(n);
      case "criteriaPartial":
        return W.criteriaPartial(n);
      case "winRateLow":
        return W.winRateLow(n);
      default:
        return (W as Record<string, (...a: never[]) => string>)[code]?.() ?? "";
    }
  };
  const askAbout = (what: string) =>
    `/copilot?opportunity=${encodeURIComponent(id)}&account=${encodeURIComponent(opportunity.accountId)}&ask=${encodeURIComponent(JUDGEMENT_ACTION_TEXT.reanalyseQuestion(opportunity.name, what))}`;
  const judgementEvidence = (j: (typeof problems)[number]) => (
    <div className="flex flex-col gap-xs">
      {j.rule ? <p className="text-muted-foreground text-body-small">{j.rule}</p> : null}
      {(j.citations?.length ?? 0) > 0 ? <CitationList citations={j.citations!} /> : null}
    </div>
  );
  const usedJudgements = new Set<string>();
  const actionItems: { rank: number; weight: number; node: ReactNode }[] = [];
  for (const d of score.dimensions) {
    for (const i of d.indicators) {
      if (i.tone === "good" || !i.gap) continue;
      if (i.key === "theirPromises" && hasSettleCards) continue;
      const j = problems.find((p) => !usedJudgements.has(p.id) && JUDGEMENT_FOR[p.id.split(":")[0] ?? ""] === i.key);
      if (j) usedJudgements.add(j.id);
      const title = gapText(i.gap, true);
      actionItems.push({
        rank: toneRank[i.tone],
        weight: d.weight,
        node: (
          <ActionCard
            key={`dim-${d.dimension}-${i.key}`}
            severity={i.tone === "bad" ? "bad" : "warn"}
            source={j?.source ?? "rule"}
            title={title}
            meta={DEAL_SCORE_TEXT.todoReason(DEAL_SCORE_TEXT.factor[d.dimension] ?? d.dimension, DEAL_SCORE_TEXT.indicator[i.key] ?? i.key)}
            reason={j ? j.claim : whyOf(i.gap.code, i.gap.n ?? 0)}
            evidence={j ? judgementEvidence(j) : undefined}
          >
            <JudgementActions
              judgementId={j?.id ?? null}
              urgency={j?.urgency ?? null}
              draft={title}
              opportunityId={id}
              accountId={opportunity.accountId}
              primaryHref={TODO_HREF[i.key] ?? DIM_HREF[d.dimension] ?? "#verdict"}
              askHref={askAbout(j ? j.claim : title)}
              onAdopt={adoptJudgement}
              onDismiss={dismissJudgement}
            />
          </ActionCard>
        ),
      });
    }
  }
  for (const j of problems) {
    if (usedJudgements.has(j.id)) continue;
    actionItems.push({
      rank: j.urgency === "today" ? 0 : 1,
      weight: 0,
      node: (
        <ActionCard
          key={`judgement-${j.id}`}
          severity={j.urgency === "today" ? "bad" : "warn"}
          source={j.source}
          title={j.claim}
          reason={j.rule ?? ""}
          evidence={(j.citations?.length ?? 0) > 0 ? judgementEvidence({ ...j, rule: null }) : undefined}
        >
          <JudgementActions
            judgementId={j.id}
            urgency={j.urgency}
            draft={JUDGEMENT_ACTION_TEXT.adoptDraft(j.claim)}
            opportunityId={id}
            accountId={opportunity.accountId}
            askHref={askAbout(j.claim)}
            onAdopt={adoptJudgement}
            onDismiss={dismissJudgement}
          />
        </ActionCard>
      ),
    });
  }
  for (const a of brief.actions) {
    const rank = a.severity === "bad" ? 0 : 1;
    if (a.kind === "apply_category") {
      actionItems.push({
        rank,
        weight: 50,
        node: (
          <CategoryActionCard
            key="apply-category"
            opportunityId={id}
            to={a.to}
            severity={a.severity}
            reason={a.reason}
            onApply={applySuggestedCategory}
          />
        ),
      });
    } else if (a.kind === "settle_commitment") {
      actionItems.push({
        rank,
        weight: 50,
        node: (
          <CommitmentActionCard
            key={`settle-${a.commitmentId}`}
            statement={a.statement}
            severity={a.severity}
            reason={a.reason}
          />
        ),
      });
    }
    // state_roles / approve_discount are dimension items; adjudicate is 栏3's.
  }
  actionItems.sort((x, y) => x.rank - y.rank || y.weight - x.weight);
  const assessmentCards = score.dimensions.map((d) => ({
    id: d.dimension,
    label: DEAL_SCORE_TEXT.factor[d.dimension] ?? d.dimension,
    note: gapText(d.gap, d.score !== null),
    value: d.score === null ? "—" : String(d.score),
    tone: (d.score === null ? "none" : { good: "good", warn: "mild", bad: "severe" }[dealScoreBand(d.score)]) as
      | "good"
      | "mild"
      | "severe"
      | "none",
  }));
  const dossierBadges = (
    <div className="flex items-center justify-center gap-md">
      {dealLevel ? (
        <DimensionStat
          figure={
            <ImportanceCoin
              medal={medalOf(dealLevel.rank)}
              label={`${DEAL_PAGE_TEXT.importanceLabel} ${dealLevel.name}`}
            />
          }
          label={DEAL_PAGE_TEXT.importanceLabel}
          value={
            <>
              <div>
                {dealLevel.name} · {DEAL_PAGE_TEXT.importancePriority(dealPriority)}
              </div>
              {accountLevel ? (
                <div className="opacity-80">{DEAL_PAGE_TEXT.importanceCross(accountLevel.name, dealLevel.name)}</div>
              ) : null}
              <div className="opacity-80">
                {opportunity.importanceBySub && opportunity.importanceAt
                  ? DEAL_PAGE_TEXT.importanceSetBy(
                      nameOf(opportunity.importanceBySub) ?? opportunity.importanceBySub,
                      opportunity.importanceAt.toISOString().slice(0, 10),
                    )
                  : DEAL_PAGE_TEXT.importanceDefault}
              </div>
            </>
          }
        />
      ) : null}
      <DimensionStat
        figure={
          <AmountCoin
            figure={amountParts ? amountParts.figure : null}
            label={`${DEAL_PAGE_TEXT.amountLabel} ${formatMoney(amountValue, opportunity.currency)}`}
          />
        }
        label={DEAL_PAGE_TEXT.amountLabel}
        value={
          amountValue === null
            ? DEAL_PAGE_TEXT.amountNone
            : `${formatMoney(amountValue, opportunity.currency)}${amountParts ? ` · ${POSITION_TEXT.amountUnit(amountParts.unit, amountParts.currency)}` : ""}`
        }
      />
      {/* 商机评估分 (incr/0091): the weighted 0-100 on the customer
          health's disc; the hover says the band and the one biggest loss -
          not the dimensions again, they are 态势判决's. */}
      <DimensionStat
        figure={assessmentAvailable ? <HealthCoin score={score.score} label={`${DEAL_SCORE_TEXT.coinLabel} ${score.score}`} /> : <Tag tone="neutral">{DT.unavailable}</Tag>}
        label={DEAL_SCORE_TEXT.coinLabel}
        value={assessmentAvailable ?
          <>
            <div>
              {score.score} · {DEAL_SCORE_TEXT.band[dealScoreBand(score.score)]}
            </div>
            <div className="opacity-80">
              {score.primaryConcern
                ? DEAL_SCORE_TEXT.concern(
                    DEAL_SCORE_TEXT.factor[score.primaryConcern.dimension] ?? score.primaryConcern.dimension,
                    score.primaryConcern.score ?? 0,
                  )
                : DEAL_SCORE_TEXT.noConcern}
            </div>
            <div className="opacity-60">{DEAL_SCORE_TEXT.howTo}</div>
          </> : DT.unavailable
        }
      />
    </div>
  );
  const renewalSource = opportunity.sourceProjectId && projects?.ok
    ? projects.value.find(project => project.id === opportunity.sourceProjectId)
    : null;
  const sourceText = opportunity.sourceProjectId
    ? renewalSource ? DEAL_PAGE_TEXT.sourceRenewal(renewalSource.name) : DEAL_PAGE_TEXT.sourceRenewalUnavailable
    : opportunity.campaignId
      ? campaignName ? DEAL_PAGE_TEXT.sourceCampaign(campaignName) : DEAL_PAGE_TEXT.sourceCampaignUnavailable
      : DEAL_PAGE_TEXT.sourceDirect;
  const dossierFacts = [
    {
      label: DEAL_PAGE_TEXT.factCustomer,
      value: opportunity.accountId ? (
        // The level FIRST (owner 2026-09-25): it is the short, fixed-width
        // part, so a long customer name truncates after it instead of pushing
        // it out of the row.
        <span className="inline-flex max-w-full min-w-0 items-center justify-end gap-xs" title={OPPORTUNITY_TEXT.attributionFrozen}>
          <span className="flex-none">
            <Tag tone={tier === "strategic" ? "brand" : tier === "key" ? "warning" : "neutral"}>{tierLabel}</Tag>
          </span>
          <Link href={`/account/${opportunity.accountId}`} className="min-w-0 truncate hover:underline">
            {accountName}
          </Link>
        </span>
      ) : (
        notSet
      ),
    },
    { label: DEAL_PAGE_TEXT.factOwner, value: opportunity.ownerSub ? <MemberName sub={opportunity.ownerSub}/> : notSet },
    { label: DEAL_PAGE_TEXT.factContractType, value: contractTypeName ?? notSet },
    { label: DEAL_PAGE_TEXT.factBusinessForm, value: businessFormName ?? notSet },
    {
      label: DEAL_PAGE_TEXT.factSource,
      // Attribution is frozen (no UPDATE grant); the tooltip says so rather
      // than an edit that would fail at the database.
      value: (
        <span title={OPPORTUNITY_TEXT.attributionFrozen}>
          {sourceText}
        </span>
      ),
    },
  ];
  const dossierMore = [
    ...(territoryName ? [{ label: DEAL_PAGE_TEXT.factTerritory, value: territoryName }] : []),
    { label: DEAL_PAGE_TEXT.factCreated, value: opportunity.createdAt.toISOString().slice(0, 10) },
    {
      label: DEAL_PAGE_TEXT.factBudget,
      value:
        opportunity.customerBudget != null ? formatMoney(opportunity.customerBudget, opportunity.currency) : notSet,
    },
    { label: WALLET_TEXT.title, value: walletLine },
    ...(plan
      ? [
          {
            label: DEAL_PAGE_TEXT.factTeam,
            value: <span className="inline-flex flex-wrap items-center gap-xs"><MemberName sub={plan.presalesSub} fallback={POSITION_TEXT.roleUnset}/>{" / "}<MemberName sub={plan.deliverySub} fallback={POSITION_TEXT.roleUnset}/></span>,
          },
        ]
      : []),
  ];
  const dossierSummary = [
    opportunity.opportunityNo,
    accountName,
    amountValue === null ? DEAL_PAGE_TEXT.amountNone : formatMoney(amountValue, opportunity.currency),
    `${DEAL_SCORE_TEXT.coinLabel} ${assessmentAvailable ? score.score : DT.unavailable}`,
  ].join(COLLAPSE_TEXT.separator);

  // 产品方案 (YC-069 §04b): the combination and this deal's customisation,
  // no prices. The source is the solution the lines were expanded from
  // (opportunity_line.solution_id, provenance only); a refused catalogue read
  // shows the combination without naming its source rather than guessing.

  // 购买证据槽 rows (incr/0085): the latest version per slot, its history, and
  // what it may cite - this deal's follow-ups.
  const noteLabel = new Map(
    interactionList.map((i) => [i.id, `${i.occurredAt.toISOString().slice(0, 10)} ${CHANNEL_LABEL[i.channel] ?? i.channel}`]),
  );
  const shortDate = (d: Date) => d.toISOString().slice(5, 10);
  // 证据抽取's pending proposals, per slot, decided in place (batch 4b).
  const evidenceProposals = (proposals.ok ? proposals.value : []).filter(
    (a) => a.actionType === EVIDENCE_ACTION_TYPE && a.subjectId === id,
  );
  const findingsFor = (slot: EvidenceSlot) => {
    const items = evidenceProposals
      .filter((a) => a.payload.slot === slot)
      .map((a) => ({
        id: a.id,
        text: typeof a.payload.statement === "string" ? a.payload.statement : "",
        quote: typeof a.payload.quote === "string" ? a.payload.quote : null,
        source: typeof a.payload.interactionId === "string" ? (noteLabel.get(a.payload.interactionId) ?? null) : null,
        decidable: canDecideProposal(session.authz, session.entitlement, a.capability, "ui").allowed,
      }));
    return items.length === 0 ? undefined : <AdvisorFinding items={items} onAdjudicate={adjudicateProposals} />;
  };
  // 4c: role / stance and promise proposals, each where its fact lives.
  const findingItems = (type: string, text: (p: Record<string, unknown>) => string) =>
    (proposals.ok ? proposals.value : [])
      // 下一步最佳动作 is a plan step decided in 本单参谋, not here (batch 8c).
      .filter((a) => a.actionType === type && a.subjectId === id && a.capability !== NEXT_ACTION_CAPABILITY)
      .map((a) => ({
        id: a.id,
        text: text(a.payload),
        quote: typeof a.payload.quote === "string" ? a.payload.quote : null,
        source: typeof a.payload.interactionId === "string" ? (noteLabel.get(a.payload.interactionId) ?? null) : null,
        decidable: canDecideProposal(session.authz, session.entitlement, a.capability, "ui").allowed,
      }));
  const roleItems = findingItems(ROLE_ACTION_TYPE, (p) =>
    DEAL_PAGE_TEXT.findingRole(
      contactOf.get(String(p.personId))?.name ?? CHAIN_TEXT.unnamedPerson,
      DECISION_ROLE_LABEL[String(p.buyingRole)] ?? String(p.buyingRole),
      typeof p.stance === "string" ? (STANCE_LABEL[p.stance] ?? p.stance) : null,
    ),
  );
  const commitmentItems = findingItems(COMMITMENT_ACTION_TYPE, (p) =>
    DEAL_PAGE_TEXT.findingCommitment(DIRECTION_LABEL[String(p.direction)] ?? String(p.direction), String(p.dueAt), String(p.statement)),
  );
  const planItems = findingItems(PLAN_STEP_ACTION_TYPE, (p) =>
    DEAL_PAGE_TEXT.findingPlanStep(
      DIRECTION_LABEL[String(p.direction)] ?? String(p.direction),
      String(p.dueAt),
      String(p.statement),
      String(p.forCriterion),
    ),
  );
  const canDraftPlan = opportunity.status === "open" && canRunAdvisor(session.authz, session.entitlement, "deal.plan", "ui").allowed;
  const roleFindings = roleItems.length > 0 ? <AdvisorFinding items={roleItems} onAdjudicate={adjudicateProposals} /> : null;
  const evidenceRows = (slots: readonly EvidenceSlot[]): EvidenceRow[] =>
    slots.map((slot) => {
      const state = evidence.ok ? evidence.value[slot] : null;
      const cur = state?.current ?? null;
      return {
        slot,
        statement: state?.filled ? cur!.statement : null,
        grounded: state?.grounded ?? false,
        meta: cur && state?.filled ? <span className="inline-flex items-center gap-xs"><MemberName sub={cur.authorSub}/><time>{shortDate(cur.recordedAt)}</time></span> : null,
        cite: cur?.interactionId ? (noteLabel.get(cur.interactionId) ?? null) : null,
        citeId: cur?.interactionId ?? null,
        accepted: cur?.source === "model_accepted",
        pending: findingsFor(slot),
        history: (state?.history ?? []).slice(1).map((h) => ({
          id: h.id,
          statement: h.statement,
          meta: <span className="inline-flex items-center gap-xs"><MemberName sub={h.authorSub}/><time>{shortDate(h.recordedAt)}</time></span>,
        })),
      };
    });
  const citable = interactionList.map((i) => ({
    id: i.id,
    label: `${noteLabel.get(i.id)} · ${i.rawNote.slice(0, 24)}`,
  }));
  const competitionView = competition.ok ? competition.value : null;
  const competitorName = (cid: string) => competitionView?.competitors.find((c) => c.id === cid)?.name ?? cid;
  // Folded, the section says what is on record; the mention count only when
  // nothing is (panel fold norm: the folded line is mandatory).
  const competitionSummary =
    competitionView && !competitionView.field.unknown
      ? [
          competitionView.field.onlyUs
            ? COMPETITION_TEXT.onlyUsState
            : COMPETITION_TEXT.summaryRivals(
                competitionView.field.rivals
                  .map((r) => (r.isIncumbent ? COMPETITION_TEXT.incumbentMark(competitorName(r.competitorId)) : competitorName(r.competitorId)))
                  .join(COMPETITION_TEXT.sep),
              ),
          ...(competitionView.criteria.length > 0 ? [COMPETITION_TEXT.summaryCriteria(competitionView.criteria.length)] : []),
        ].join(COLLAPSE_TEXT.separator)
      : rivalMentions.length > 0
        ? DEAL_PAGE_TEXT.competitionMentions(rivalMentions.length)
        : POSITION_TEXT.competitionNoMention;
  const canRecordCompetition = can(session.authz, session.entitlement, "pipeline.competition.record", "ui").allowed;
  const canRecordEvidence = can(session.authz, session.entitlement, "pipeline.evidence.record", "ui").allowed;
  const reasonRows = evidenceRows(REASON_SLOTS);
  const processRows = evidenceRows(PROCESS_SLOTS);
  const reasonsSummary = [
    DEAL_PAGE_TEXT.reasonsFilled(reasonRows.filter((r) => r.statement).length, reasonRows.length),
    ...(reasonRows.find((r) => r.slot === "status_quo")?.statement ? [DEAL_PAGE_TEXT.statusQuoSignal] : []),
  ].join(COLLAPSE_TEXT.separator);
  // Built here, not inline in DealDecisionPanel's props: reachable-codes.test
  // binds an action to the nearest tag opened before it.
  // 决策流程 / 签约流程 as titles only for now (owner 2026-09-25: 应该做链接，
  // 后续补充具体展示方式，本次先把标题列出). The model's pending proposals for
  // either slot stay under its title, so nothing already proposed is lost.
  // 决策流程 / 签约流程: one row each, 展开详情 on the right (owner
  // 2026-09-25). The detail is the slot as recorded - what it says, 填写,
  // and its pending proposals - until the owner specifies more.
  const processSlots = (
    <ProcessTitles
      rows={processRows.map((r) => ({
        slot: r.slot,
        label: DEAL_PAGE_TEXT.evidenceSlot[r.slot] ?? r.slot,
        mark: r.slot === "decision_process" ? markOf("consensus", "process") : undefined,
        detail: (
          <EvidenceSlots
            opportunityId={id}
            rows={[r]}
            citable={citable}
            canRecord={canRecordEvidence}
            compact
            hideLabel
            onRecord={recordEvidenceAction}
          />
        ),
      }))}
    />
  );
  // The rule's category, for the terms dialog's reason field (YC-065 R9) -
  // the same resolution the brief above used.
  const ruleVerdict = suggestCategory(
    {
      id,
      stage: opportunity.stage,
      forecastCategory: opportunity.forecastCategory,
      probability: opportunity.probability,
      expectedCloseAt: opportunity.expectedCloseAt,
      lastStageChangeAt,
      stallDaysOverride: stall.ok ? stall.value.overrideFor(opportunity.businessFormId) : null,
    },
    briefNow,
    stall.ok ? stall.value.thresholds : undefined,
    stall.ok ? stall.value.stageCatalog : undefined,
  );
  const ruleCategory = ruleVerdict.kind === "suggested" ? ruleVerdict.category : null;

  const WX = DEAL_PAGE_TEXT.workspace;
  const contactChoices = (account.ok ? account.value.contacts : [])
    .filter((c) => c.status === "active")
    .map((c) => ({ id: c.id, name: c.name, title: c.title ?? null }));
  const meetingChoices = contactChoices.filter((c) => chainIds.has(c.id));
  const workspaceTimeline = () => interactions.ok ? (
    <InteractionTimeline
      items={interactions.value.map((i) => ({ ...i, actorName: memberNameOf.get(i.actorSub) ?? null }))}
      rows fullNotes
      currentSub={session.user.sub}
      onDelete={deleteFollowUp.bind(null, opportunity.accountId, id)}
    />
  ) : <EmptyState title={SHELL_TEXT.loadFailed} description={loadFailureText(interactions.violations, LOAD_ERROR)} />;
  const workspacePreparation = (
    <>
      <div id="deal-visits"><VisitEntry mode="opportunity" accountId={opportunity.accountId} opportunityId={id} allowNew={opportunity.status === "open" && canRecordInteraction && canAsk}/></div>
      <details>
        <summary className="cursor-pointer text-body text-muted-foreground">{DT.prepSupport}</summary>
      <div className="mt-md flex min-w-0 flex-col gap-md">
        <p className="text-body-small text-muted-foreground">{WX.preparationHint}</p>
        <DealContentCard>{!account.ok ? <EmptyState title={SHELL_TEXT.loadFailed} description={loadFailureText(account.violations, LOAD_ERROR)} /> : !chain.ok ? <EmptyState title={SHELL_TEXT.loadFailed} description={loadFailureText(chain.violations, LOAD_ERROR)} /> : opportunity.status === "open" ? <>
          {meetingChoices.length > 0 ? <div className="flex flex-wrap items-center gap-sm">{meetingChoices.map((p) => <Tag key={p.id} tone="neutral">{p.name}{p.title ? ` / ${p.title}` : ""}</Tag>)}</div> : <p className="text-body-small text-muted-foreground">{WX.noPeople}</p>}
          <div className="flex flex-wrap items-center gap-sm">
            <DealMeetingButton opportunityId={id} people={meetingChoices} onBuild={buildDealMeetingPackAction} />
            <Button size="default" variant="outline" render={<Link href={`/copilot?opportunity=${encodeURIComponent(id)}&mode=rehearsal`} />} nativeButton={false}>{ASK_ABOUT_TEXT.linkRehearsal}</Button>
          </div>
        </> : <p className="text-body-small text-muted-foreground">{WX.closed}</p>}</DealContentCard>
      </div>
      </details>
    </>
  );
  const workspaceFeedback = (
    <>
      <p className="text-body-small text-muted-foreground">{WX.feedbackHint}</p>
      {!account.ok ? <EmptyState title={SHELL_TEXT.loadFailed} description={loadFailureText(account.violations, LOAD_ERROR)} /> : can(session.authz, session.entitlement, "account.interaction.record", "ui").allowed ? <RecordFollowUp hideHeading accountId={opportunity.accountId} opportunityId={id} canRecord onRecord={captureFollowUp} contacts={contactChoices} /> : <p className="text-body-small text-muted-foreground">{WX.cannotRecord}</p>}
      <Button size="default" variant="outline" render={<Link href={`/copilot?opportunity=${encodeURIComponent(id)}`} />} nativeButton={false}>{WX.feedbackAsk}</Button>
    </>
  );


  const overviewPanel = <>
    <DealContentSection collapsible icon="lightbulb" title={<span className="flex min-w-0 flex-wrap items-baseline gap-x-lg gap-y-xs">
        <span>{DT.needBrief}</span>
        <span className="min-w-0 whitespace-pre-wrap break-words text-body font-normal">{requirement ?? DEAL_PAGE_TEXT.requirementNone}</span>
        <span className="inline-flex min-w-0 flex-wrap gap-x-lg gap-y-xs text-body-small font-normal">
          <span className="inline-flex flex-wrap gap-xs"><span className="text-muted-foreground">{DT.amount}</span><span>{formatMoney(amountValue, opportunity.currency)}</span></span>
          <span className="inline-flex flex-wrap gap-xs"><span className="text-muted-foreground">{closedDeal ? DT.closed : DT.close}</span><span>{closeDate ?? DT.none}</span></span>
        </span>
      </span>}>
      <dl className="grid min-w-0 grid-cols-1 gap-x-lg gap-y-md text-body @3xl:grid-cols-2">
        {([
          { slot: "pain", label: DT.customerProblem, missing: DT.problemMissing },
          { slot: "metrics", label: DT.expectedOutcome, missing: DT.outcomeMissing },
        ] as const).map(item => {
          const row = reasonRows.find(row => row.slot === item.slot);
          return <div key={item.slot} className="flex min-w-0 flex-col gap-xs border-b border-dashed border-border pb-md">
            <dt className="text-body-small text-muted-foreground">{item.label}</dt>
            <dd className={`min-w-0 whitespace-pre-wrap break-words ${!evidence.ok || !row?.statement ? "text-muted-foreground" : ""}`}>{!evidence.ok ? DT.unavailable : row?.statement ?? item.missing}</dd>
            {evidence.ok && row?.statement ? <dd className="flex min-w-0 flex-wrap items-center gap-x-sm gap-y-xs text-body-small text-muted-foreground"><span>{row.grounded ? DT.grounded : DT.ungrounded}</span>{row.meta}</dd> : null}
          </div>;
        })}
        <div className="flex min-w-0 flex-col gap-xs">
          <dt className="text-body-small text-muted-foreground">{DT.configuredScope}</dt>
          <dd className={`min-w-0 whitespace-pre-wrap break-words ${!lineRows.ok || !solutionLines.length ? "text-muted-foreground" : ""}`}>
            {!lineRows.ok ? DT.unavailable : solutionLines.length ? solutionLines.map(line => `${productName.get(line.productId)?.name ?? DT.productUnknown} ${line.quantity}${productName.has(line.productId) ? ` ${unitName.get(productName.get(line.productId)!.unitId) ?? ""}` : ""}`).join(" / ") : DT.scopeMissing}
          </dd>
          {lineRows.ok && solutionLines.length ? <dd className="text-body-small text-muted-foreground">{DT.scopeBasis}</dd> : null}
        </div>
        <div className="flex min-w-0 flex-col gap-xs">
          <dt className="text-body-small text-muted-foreground">{DT.nearestCommitment}</dt>
          <dd className={`min-w-0 whitespace-pre-wrap break-words ${closedDeal || !commitments.ok || !nextCommitment ? "text-muted-foreground" : ""}`}>{closedDeal ? DT.commitmentClosed : !commitments.ok ? DT.unavailable : nextCommitment?.statement ?? DT.commitmentMissing}</dd>
          {!closedDeal && commitments.ok && nextCommitment ? <dd className="flex flex-wrap items-center gap-x-sm gap-y-xs text-body-small text-muted-foreground">
            <span>{DIRECTION_LABEL[nextCommitment.direction]} / {nextCommitment.dueAt.toISOString().slice(0, 10)}</span>
            {nextCommitment.ownerSub ? <MemberName sub={nextCommitment.ownerSub}/> : null}
            {nextCommitment.dueAt < briefNow ? <Tag tone="danger">{DT.overdue}</Tag> : null}
          </dd> : null}
        </div>
      </dl>
    </DealContentSection>
    {closedDeal ? (
              <DealReview
                draft={draft}
                onNarrate={draftReviewNarrative}
                canNarrate={canRunAdvisor(session.authz, session.entitlement, REVIEW_CAPABILITY).allowed}
                opportunityId={id}
                status={opportunity.status}
                entitled={can(session.authz, session.entitlement, "pipeline.winloss.view", "ui").allowed}
                canRecord={can(session.authz, session.entitlement, "pipeline.winloss.record", "ui").allowed}
                exitReason={exit?.ok && exit.value ? (EXIT_REASON_LABEL[exit.value.reasonCode] ?? exit.value.reasonCode) : null}
                review={
                  review?.ok && review.value
                    ? {
                        ...review.value,
                        // The rival by row (0094); older reviews keep their typed text.
                        competitor: review.value.competitorId ? competitorName(review.value.competitorId) : review.value.competitor,
                      }
                    : null
                }
                knownRivals={competitionView?.competitors.map((c) => c.name) ?? []}
                reasons={(reviewReasons?.ok ? reviewReasons.value : []).map((r) => ({
                  id: r.id,
                  name: r.name,
                  forWon: r.forWon,
                  forLost: r.forLost,
                }))}
                onRecord={recordReview}
              />
            ) : null}
    <DealPanel
              id="verdict"
              icon="target"
              title={WAR_ROOM_TEXT.title}
              // 商机评估分 on the title (owner 2026-09-26: 对照客户评估) - the
              // card that owns the five dimensions was the only panel in 栏2
              // without a number, while all six below wear theirs. The disc in
              // 栏1 keeps the band and the biggest loss; this is the figure.
              tags={!assessmentAvailable ? <Tag tone="neutral">{DT.unavailable}</Tag> :
                <Tag tone={
                  dealScoreBand(score.score) === "good" ? "success" : dealScoreBand(score.score) === "warn" ? "warning" : "danger"
                }>
                  {score.score}
                </Tag>
              }
              summary={assessmentAvailable ? verdictSummary : DT.unavailable}
              viewHref={opportunity.accountId ? `/copilot?opportunity=${encodeURIComponent(id)}&account=${encodeURIComponent(opportunity.accountId)}` : undefined}
              editHint={PANEL_MENU_TEXT.derived}
            >
              {!assessmentAvailable ? <p className="text-body text-muted-foreground">{DT.partialDetail}</p> : <WarRoom
                cards={assessmentCards}
                actionsLabel={
                  <PanelSub
                    action={
                      <Button size="md" variant="ghost" className={LIGHT_BUTTON} render={<Link
                          href={`/copilot?opportunity=${encodeURIComponent(id)}&account=${encodeURIComponent(opportunity.accountId)}&ask=${encodeURIComponent(
                            WAR_ROOM_TEXT.analyseQuestion(opportunity.name, findings),
                          )}`} />} nativeButton={false}>

                          {JUDGEMENT_ACTION_TEXT.analyse}

                      </Button>
                    }
                  >
                    {JUDGEMENT_ACTION_TEXT.listTitle}
                  </PanelSub>
                }
              >
                {closedDeal || actionItems.length === 0 ? (
                  <p className="text-muted-foreground text-body">{closedDeal ? DT.closedNote : JUDGEMENT_ACTION_TEXT.empty}</p>
                ) : (
                  <FoldedList items={actionItems.map((x) => x.node)} />
                )}
              </WarRoom>}
            </DealPanel>

  </>;
  const discoveryPanels = <>
    <DealPanel
              id="reasons"
              icon="lightbulb"
              title={DEAL_SCORE_TEXT.factor.value}
              tags={<>{dimTag("value")}<Tag tone="neutral">{DT.evidence} {evidence.ok ? `${reasonRows.filter(row => row.statement).length} / ${reasonRows.length}` : DT.unavailable}</Tag></>}
              summary={evidence.ok ? reasonsSummary : DT.unavailable}
              editHint={canRecordEvidence ? PANEL_MENU_TEXT.noEntryHere : PANEL_MENU_TEXT.noEditRight}
            >
              {dimChecks("value", ["pain", "metrics", "statusQuo"])}
              {/* The requirement is what was STATED when the deal was opened;
                  the slots below are the EVIDENCE for it. Two kinds of thing,
                  so the slots get their own heading rather than reading as
                  three more rows of the sentence above. */}
              <p className={`text-body whitespace-pre-wrap ${requirement ? "text-foreground" : "text-muted-foreground"}`}>
                <span className="text-muted-foreground">{DEAL_PAGE_TEXT.requirement}：</span>
                {requirement ?? DEAL_PAGE_TEXT.requirementNone}
              </p>
              <dl className="flex flex-wrap items-baseline gap-x-sm gap-y-xs text-body">
                <dt className="text-muted-foreground">{DT.budget}</dt>
                <dd>{opportunity.customerBudget == null ? DT.none : formatMoney(opportunity.customerBudget, opportunity.currency)}</dd>
                {opportunity.customerBudget != null && opportunity.customerBudgetAt ? <dd className="text-body-small text-muted-foreground">{opportunity.customerBudgetAt.toISOString().slice(0, 10)}</dd> : null}
              </dl>
              <PanelSub>{DEAL_PAGE_TEXT.reasonsTitle}</PanelSub>
              {evidence.ok ? (<EvidenceSlots
                opportunityId={id}
                rows={reasonRows}
                marks={Object.fromEntries(
                  (
                    [
                      ["pain", "pain"],
                      ["metrics", "metrics"],
                      ["status_quo", "statusQuo"],
                    ] as const
                  ).flatMap(([slot, key]) => {
                    const m = markOf("value", key);
                    return m ? [[slot, m]] : [];
                  }),
                )}
                citable={citable}
                canRecord={canRecordEvidence}
                onRecord={recordEvidenceAction}
              />) : <EmptyState title={SHELL_TEXT.loadFailed} description={loadFailureText(evidence.violations, LOAD_ERROR)} />}
            </DealPanel>
  </>;
  const decisionPanels = <>
    {account.ok && chain.ok && roles.ok ? (<DealDecisionPanel
            summary={decisionSummary}
            people={[...decisionPeople, ...unroledPeople]}
            warning={decisionWarning}
            findings={roleFindings}
            // 决策流程 / 签约流程 are 栏2 买方共识's, not repeated here (owner
            // 2026-09-26, reversing the 09-25 两处都要: 栏2 留、栏1 撤). 栏1
            // keeps who the people are; how they decide is the dimension's.
          />) : <EmptyState title={SHELL_TEXT.loadFailed} description={loadFailureText(!account.ok ? account.violations : !chain.ok ? chain.violations : !roles.ok ? roles.violations : [], LOAD_ERROR)} />}
    <DealPanel
              id="process"
              icon="workflow"
              title={DEAL_SCORE_TEXT.factor.consensus}
              tags={dimTag("consensus")}
              summary={
                !evidence.ok ? DT.unavailable : processRows.every((r) => !r.statement)
                  ? DEAL_PAGE_TEXT.processUnwritten
                  : DEAL_PAGE_TEXT.reasonsFilled(processRows.filter((r) => r.statement).length, processRows.length)
              }
              editHint={canRecordEvidence ? PANEL_MENU_TEXT.noEntryHere : PANEL_MENU_TEXT.noEditRight}
            >
              {dimChecks("consensus", ["process"])}
              {evidence.ok ? processSlots : <EmptyState title={SHELL_TEXT.loadFailed} description={loadFailureText(evidence.violations, LOAD_ERROR)} />}
            </DealPanel>
  </>;
  const workspacePlan = <>
    <DealPanel
              id="progress"
              recordFollowUp
              icon="flag"
              title={DEAL_SCORE_TEXT.factor.progress}
              summary={progressSummary}
              tags={<>{dimTag("progress")}<Tag tone="neutral">{DEAL_PAGE_TEXT.progressSummary(stageText, daysInStage)}</Tag></>}
              editor="stage"
              primary={opportunity.status === "open" ? { label: OPPORTUNITY_TEXT.advanceTitle, editor: "stage" } : undefined}
            >
              {dimChecks("progress", ["exit"])}
              <StageTrack
                stage={opportunity.stage}
                open={opportunity.status === "open"}
                stageDefinitions={stageDefinitions}
                moves={history.ok ? history.value : []}
                current={exitCheck}
              />
              <div className="text-muted-foreground flex flex-wrap items-center gap-x-md gap-y-2xs text-body-small">
                <Tag tone={FORECAST_TONE[opportunity.forecastCategory as ForecastCategory]}>
                  {FORECAST_LABEL[opportunity.forecastCategory as ForecastCategory]}
                </Tag>
                <span title={probability.overridden ? PIPELINE_TEXT.probabilityHintOverridden(probability.stageDefault) : PIPELINE_TEXT.probabilityHintDefault}>
                  {probability.value === null ? "-" : DEAL_PAGE_TEXT.probability(probability.value)}
                </span>
                {closeDate ? (
                  <span>{opportunity.closedAt ? `${OPPORTUNITY_TEXT.closedAt} ${closeDate}` : DEAL_PAGE_TEXT.closeOn(closeDate)}</span>
                ) : null}
                {/* 滑动史 (YC-065 R2): pushes beside the date they moved;
                    each push is a row in 变更史 below. */}
                {slip && slip.pushes > 0 ? (
                  <a href="#deal-roster">
                    <Tag tone={slip.pushes >= 2 || slip.crossedQuarter ? "danger" : "warning"}>
                      {DEAL_PAGE_TEXT.slipped(slip.pushes, slip.pushedDays)}
                    </Tag>
                  </a>
                ) : null}
              </div>
              {exitCheck ? (
                <>
                  {/* The 退出条件 indicator lives on this heading, not in the
                      checklist above - the criteria below are its detail. */}
                  <PanelSub>
                    {exitCheck.total > 0 ? DEAL_PAGE_TEXT.exitTitlePlain : DEAL_PAGE_TEXT.exitNone}
                    {exitCheck.total > 0 && markOf("progress", "exit")?.work ? (
                      <span
                        className={`ml-sm ${markOf("progress", "exit")!.tone === "bad" ? "text-destructive-text" : "text-(color:--warning-text)"}`}
                      >
                        {markOf("progress", "exit")!.work}
                      </span>
                    ) : null}
                  </PanelSub>
                  {exitCheck.total > 0 ? <ExitChecks check={exitCheck} filledSlots={filledSlots ?? new Set()} /> : null}
                </>
              ) : null}
              <PanelSub
                action={canDraftPlan ? <PlanDraftButton opportunityId={id} onGenerate={generatePlanAction} /> : undefined}
              >
                {DEAL_PAGE_TEXT.plan}
              </PanelSub>
              {/* The plan's own proposals only. A promise 证据抽取 proposed is
                  decided in 交易清单 · 承诺, beside the promises it joins
                  (owner 2026-09-26: 承诺/变更史另起一张清单卡). */}
              {planItems.length > 0 && opportunity.status === "open" ? (
                <AdvisorFinding items={planItems} onAdjudicate={adjudicateProposals} />
              ) : null}
            </DealPanel>
    <DealContentSection collapsible id="deal-commitments" icon="calendar" title={DT.commitments}
      actions={{ primary: canCreateCommitment ? <SectionActionButton intent="primary" render={<Link href={`/capture?account=${opportunity.accountId}&opportunity=${id}&back=/pipeline/${id}`} />} nativeButton={false}>{FIELD_TEXT.commitCreate}</SectionActionButton> : undefined }}
      action={<span className="inline-flex flex-wrap items-center gap-sm text-body-small text-muted-foreground">
      <span>{DT.promises} {commitments.ok ? openCommitments.length : DT.unavailable}</span>
      {commitments.ok && overdueCommitments.length ? <Tag tone="danger">{overdueCommitments.length} {DT.overdue}</Tag> : null}
    </span>}>
      {commitments.ok ? (<div className="flex flex-col gap-sm">
                      {commitmentItems.length > 0 ? (
                        <AdvisorFinding items={commitmentItems} onAdjudicate={adjudicateProposals} />
                      ) : null}
                      <CommitmentList
                        accountId={opportunity.accountId}
                        opportunityId={id}
                        items={commitments.value}
                        evidence={interactionList.map((i) => ({
                          id: i.id,
                          label: `${i.occurredAt.toISOString().slice(0, 10)} ${CHANNEL_LABEL[i.channel] ?? i.channel}`,
                        }))}
                        canWrite={canSettleCommitment}
                        canCreate={canCreateCommitment}
                        hideCreateLink
                        canSettle={canSettleCommitment}
                        canRemove={canRemoveCommitment}
                        captureHref={`/capture?account=${opportunity.accountId}&opportunity=${id}&back=/pipeline/${id}`}
                        onSettle={settleCommitment}
                        currentSub={session.user.sub}
                        onDelete={deleteCommitment}
                        rows
                      />
                    </div>) : <EmptyState title={SHELL_TEXT.loadFailed} description={loadFailureText(commitments.violations, LOAD_ERROR)} />}
    </DealContentSection>
  </>;
  const competitionPanel = (<DealPanel
              id="competition"
              icon="shield"
              title={DEAL_SCORE_TEXT.factor.competition}
              tags={dimTag("competition")}
              summary={competition.ok ? competitionSummary : DT.unavailable}
            >
              {dimChecks("competition")}
              {competitionView ? (
                <CompetitionPanel
                  opportunityId={id}
                  rivals={competitionView.field.rivals.map((r) => ({
                    competitorId: r.competitorId,
                    name: competitorName(r.competitorId),
                    isIncumbent: r.isIncumbent,
                    winRate: competitionView.winRates.get(r.competitorId) ?? null,
                  }))}
                  outNames={competitionView.field.out.map(competitorName)}
                  onlyUs={competitionView.field.onlyUs}
                  criteria={competitionView.criteria.map((c) => ({
                    id: c.id,
                    statement: c.statement,
                    shapedBy: c.shapedBy,
                    fit: c.fit,
                    fitNote: c.fitNote,
                  }))}
                  knownNames={competitionView.competitors.map((c) => c.name)}
                  canRecord={canRecordCompetition}
                  onRecord={recordCompetitorAction}
                  onSaveCriterion={saveCriterionAction}
                  onRemoveCriterion={removeCriterionAction}
                />
              ) : <EmptyState title={SHELL_TEXT.loadFailed} description={loadFailureText(!competition.ok ? competition.violations : [], LOAD_ERROR)} />}
              {rivalMentions.length > 0 || !competitionFacts?.known ? <RivalMentions mentions={rivalMentions} /> : null}
            </DealPanel>);
  const workspaceHistory = (<DealPanel
              id="comms"
              icon="chat-dots"
              title={DT.timeline}
              tags={<>{dimTag("engagement")}<Tag tone="neutral">{DT.last} {!interactions.ok ? DT.unavailable : lastTouch ? new Intl.DateTimeFormat(locale, { timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit" }).format(lastTouch) : DT.never}</Tag></>}
              summary={
                !interactions.ok ? DT.unavailable : lastTouch
                  ? DEAL_PAGE_TEXT.commsSummary(
                      Math.max(0, Math.floor((briefNow.getTime() - lastTouch.getTime()) / 86_400_000)),
                      recentTouches,
                    )
                  : DEAL_PAGE_TEXT.commsNone
              }
              editHint={PANEL_MENU_TEXT.noEntryHere}
            >
              {dimChecks("engagement")}
              {workspaceTimeline()}
            </DealPanel>);
  const solutionPanel = lineRows.ok ? (<DealSolutionPanel
            source={sourceView ? sourceView.solution.name : null}
            scenario={sourceView ? sourceView.solution.scenario : null}
            rows={solutionRows}
            summary={solutionSummary}
            editHref={linesHref}
            editHint={opportunity.closedAt !== null ? OPPORTUNITY_TEXT.lineClosedHint : PANEL_MENU_TEXT.noEditRight}
          />) : <EmptyState title={SHELL_TEXT.loadFailed} description={loadFailureText(lineRows.violations, LOAD_ERROR)} />;
  const businessPanels = <>
    <DealPanel id="deal-terms" icon="receipt" title={DT.terms} summary={`${formatMoney(amountValue, opportunity.currency)} / ${closeDate ?? DT.none}`}
      editor="terms" primary={{ label: DT.editTerms, editor: "terms" }}>
      <dl className="grid grid-cols-1 gap-md text-body sm:grid-cols-2">
        {[
          { label: DT.amount, value: formatMoney(amountValue, opportunity.currency) },
          { label: closedDeal ? DT.closed : DT.close, value: closeDate ?? DT.none },
          { label: DT.forecast, value: <Tag tone={FORECAST_TONE[opportunity.forecastCategory as ForecastCategory]}>{FORECAST_LABEL[opportunity.forecastCategory as ForecastCategory]}</Tag> },
          { label: DT.probability, value: probability.value === null ? DT.none : DEAL_PAGE_TEXT.probability(probability.value) },
          { label: DT.contractType, value: contractTypeName ?? DT.none },
          { label: DT.businessForm, value: businessFormName ?? DT.none },
        ].map(row => <div key={row.label} className="flex min-w-0 flex-col gap-xs"><dt className="text-body-small text-muted-foreground">{row.label}</dt><dd>{row.value}</dd></div>)}
      </dl>
    </DealPanel>
    <DealContentSection collapsible id="deal-roster" icon="table" title={DEAL_PAGE_TEXT.quoteTitle}
      actions={{ primary: linesHref ? <SectionActionButton intent="primary" render={<Link href={linesHref} />} nativeButton={false}>{OPPORTUNITY_TEXT.linesEdit}</SectionActionButton> : undefined }}>
      {lineRows.ok ? (<LineEditor
                      hideTitle
                      currency={opportunity.currency}
                      opportunityId={id}
                      lines={dealLines.map((l) => ({
                        productId: l.productId,
                        quantity: l.quantity,
                        unitPrice: l.unitPrice,
                        amount: l.amount,
                        needsApproval: l.needsApproval,
                        approved: l.approved,
                      }))}
                      products={(productRows.ok ? productRows.value : []).map((p) => ({
                        id: p.id,
                        name: p.name,
                        unit: unitName.get(p.unitId) ?? "",
                      }))}
                      canEdit={false}
                      canApprove={can(session.authz, session.entitlement, "pipeline.discount.approve", "ui").allowed}
                      concession={concession}
                      onAdvisePrice={canAdvisePrice ? adviseOnPrice : undefined}
                      closed={opportunity.closedAt !== null}
                      onSave={saveOpportunityLines}
                      onApprove={approveDiscount}
                    />) : <EmptyState title={SHELL_TEXT.loadFailed} description={loadFailureText(lineRows.violations, LOAD_ERROR)} />}
    </DealContentSection>
    <DealContentSection collapsible id="deal-history" icon="clock-counter-clockwise" title={DT.history}>
      {history.ok && claims.ok ? (
                    <ChangeHistory
                      claims={claims.ok ? claims.value.events : []}
                      stages={history.value}
                      stageDefinitions={stageDefinitions}
                      actorNames={Object.fromEntries([...memberNameOf].filter((e): e is [string, string] => e[1] != null))}
                      categoryLabel={FORECAST_LABEL}
                    />
                  ) : (
                    <EmptyState title={SHELL_TEXT.loadFailed} description={loadFailureText(!history.ok ? history.violations : !claims.ok ? claims.violations : [], LOAD_ERROR)} />
                  )}
    </DealContentSection>
    <DealHandoff data={buildDealHandoff({ workspaceId: session.workspaceId, accountId: opportunity.accountId, opportunityId: id, contracts: accountContracts, projects, now: briefNow })}
      accountHref={account.ok ? `/account/${encodeURIComponent(opportunity.accountId)}#account-business` : undefined}/>
  </>;


  return (
    // TWO PANES, BOTH SERVER-RENDERED - lib/sidebar-slot.ts. DealEditProvider
    // renders no DOM, so the aside and the centre stay direct children of the
    // shell's body row while sharing the editors' state.
    <DealEditProvider key={id}
      can={{
        details: canEditTerms,
        terms: canEditTerms,
        roles:
          can(session.authz, session.entitlement, "account.contact.upsert", "ui").allowed &&
          (account.ok ? account.value.contacts.length : 0) > 0,
        stage: can(session.authz, session.entitlement, "pipeline.opportunity.advance", "ui").allowed,
        importance:
          scheme.ok && can(session.authz, session.entitlement, "pipeline.opportunity.importance", "ui").allowed,
      }}
    >
      <WorkspaceSidebar size="detail">
        <div className={dossierStyles.dossier}>
          <DealDossierPanel
            title={opportunity.name}
            opportunityNo={opportunity.opportunityNo}
            badges={dossierBadges}
            summary={dossierSummary}
            facts={dossierFacts}
            more={dossierMore}
            open={opportunity.status === "open"}
          />
          {opportunity.accountId ? (
            <DealCustomerPanel
              name={accountName}
              href={`/account/${opportunity.accountId}`}
              summary={customerSummary}
              rows={customerRows}
              accountLevel={
                accountLevelCount > 0
                  ? { label: POSITION_TEXT.planAccountLevel(accountLevelCount), href: `/account/${opportunity.accountId}` }
                  : null
              }
            />
          ) : null}
        </div>
      </WorkspaceSidebar>

      <WorkspaceContent>
        <DetailPageTemplate>
          <div className="flex min-w-0 flex-col gap-lg">
            {/* Crumbs INSIDE 栏2 (owner, 2026-09-24: 只有 header 可以跨栏), the
                page's editors on the right - the customer page's crumbs row. */}
            <div>
              <PageActionCrumbs>
                <PageCrumbs trail={[{ label: DOMAIN_LABEL.pipeline, href: "/pipeline" }]} current={opportunity.name} />
              </PageActionCrumbs>
              {/* The editors, shared by the crumbs "⋮" and the panels' own -
                  rendered here so they add no child to the shell's row. */}
              <DealDetails opportunityId={id} name={opportunity.name} requirement={opportunity.requirement} canEdit={canEditTerms} onSave={repriceOpportunity} />
              <DealTerms
                opportunityId={id}
                stage={opportunity.stage}
                stageDefinitions={stageDefinitions}
                amount={amountValue}
                currency={opportunity.currency}
                probability={opportunity.probability}
                expectedCloseAt={opportunity.expectedCloseAt}
                forecastCategory={opportunity.forecastCategory}
                canEdit={canEditTerms}
                // The bucket is a pro capability the catalog withholds from the
                // rep who owns the deal, so it has its own gate.
                canCategorize={can(session.authz, session.entitlement, "pipeline.forecast.categorize", "ui").allowed}
                contractTypeId={opportunity.contractTypeId}
                businessFormId={opportunity.businessFormId}
                contractTypes={contractTypes.map((t) => ({ id: t.id, name: t.name }))}
                businessForms={businessForms.map((f) => ({ id: f.id, name: f.name }))}
                // updateCommercialTerms gates these two on the editing gate,
                // not on the vocabulary's own permission (incr/0063).
                canSetDealType={canEditTerms}
                customerBudget={opportunity.customerBudget ?? null}
                suggestedCategory={ruleCategory}
                onSave={repriceOpportunity}
              />
              <DealRolesDrawer
                opportunityId={opportunity.id}
                accountId={opportunity.accountId}
                people={(account.ok ? account.value.contacts : []).map((c) => {
                  const stated = (roles.ok ? roles.value : []).find((r) => r.personId === c.id);
                  return {
                    id: c.id,
                    name: c.name,
                    buyingRole: stated?.buyingRole ?? "unknown",
                    influence: stated?.influence ?? null,
                    stance: stated?.stance ?? null,
                    stated: stated !== undefined,
                  };
                })}
                canEdit={can(session.authz, session.entitlement, "account.contact.upsert", "ui").allowed}
                onSave={saveBuyingRole}
                onRemove={dropBuyingRole}
              />
              <DealStageDrawer
                opportunityId={id}
                stage={opportunity.stage}
                status={opportunity.status}
                probability={opportunity.probability}
                stageDefinitions={stageDefinitions}
                canAbandon={can(session.authz, session.entitlement, "pipeline.opportunity.abandon", "ui").allowed}
                canAdvance={can(session.authz, session.entitlement, "pipeline.opportunity.advance", "ui").allowed}
                exitUnmet={exitCheck ? exitCheck.checks.filter((c) => c.status === "unmet").map((c) => c.criterion.name) : []}
                onAdvance={advanceOpportunityStage}
                onAbandon={abandonDeal}
              />
              <DealImportanceDrawer
                opportunityId={id}
                current={dealLevel?.id ?? null}
                options={(scheme.ok ? scheme.value.opportunity : []).map((l) => ({
                  id: l.id,
                  name: l.name,
                  description: l.description,
                  priority: scheme.ok ? priorityOf(accountLevel, l, scheme.value.rules) : null,
                }))}
                onSave={setDealImportance}
              />
            </div>

            {partialDetail ? <Banner tone="warning" title={DT.partialDetail}/> : null}
            <DealWorkspace key={id} opportunityId={id} initialView={workspace.view} initialStep={workspace.step} canRecord={canRecordInteraction && account.ok}
              summary={{
                name: opportunity.name, number: opportunity.opportunityNo,
                customer: account.ok ? { name: accountName, href: `/account/${encodeURIComponent(opportunity.accountId)}` } : undefined,
                owner: <span className="inline-flex items-center gap-xs" aria-label={DT.owner}>{opportunity.ownerSub ? <MemberName sub={opportunity.ownerSub}/> : DT.none}</span>,
                status: <Tag tone={opportunity.status === "won" ? "success" : opportunity.status === "lost" ? "danger" : opportunity.status === "abandoned" ? "neutral" : "info"}>{DT[opportunity.status]}</Tag>,
                stage: <span className="inline-flex items-center" aria-label={DT.stage}><Tag tone={STAGE_TONE[opportunity.stage] ?? "neutral"}>{stageText}</Tag></span>,
                actions: <DealWorkspaceActions opportunityId={id} accountId={opportunity.accountId} open={opportunity.status === "open"}
                  linesHref={linesHref} canRecord={canRecordInteraction && account.ok} canAsk={canAsk} canVisit={canRecordInteraction && canAsk && account.ok} canViewAccount={account.ok}/>,
              }}
              discovery={<>{discoveryPanels}{solutionPanel}</>} strategy={<>{decisionPanels}{competitionPanel}</>} business={businessPanels}
              progress={<>{workspacePlan}{workspacePreparation}{workspaceHistory}</>} feedback={workspaceFeedback}>
              {overviewPanel}
            </DealWorkspace>

          </div>
        </DetailPageTemplate>
      </WorkspaceContent>
    </DealEditProvider>
  );
}
