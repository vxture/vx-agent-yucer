import type { DataScope } from "./scope";
import { canSeeRow, visibleRows } from "./visibility";
import { canReadReportingScope } from "./forecast-scope";
import type { AccountStore } from "../domains/account/store";
import type { PipelineStore } from "../domains/pipeline/store";
import type { SignalStore } from "../domains/signal/store";

// Applying the scope, once, where the store is handed out.
//
// WHY A WRAPPER AND NOT A CHECK IN EVERY VERB. Scope is a second isolation key
// - the same kind of thing as workspace_id - and workspace_id is not something
// a service remembers to check: it is a parameter of every store call, so no
// verb can forget it. A per-verb scope check would mean every list, every read
// by id and every verb written next year remembering, and a forgotten one is a
// SILENT confidentiality hole. That is the worst failure this feature could
// have, because the setting is believed.
//
// THE COMPILER IS WHAT MAKES THE COVERAGE STRUCTURAL. These classes declare
// `implements PipelineStore` and friends, so a method added to a port later
// does not compile until it is written here - and writing it forces the author
// to decide, at that moment, whether the rows it returns are scoped. A
// decorator that spread the original with `...store` would have taken the new
// method silently and unscoped, which is the version of this idea that does not
// work.
//
// PASS-THROUGH IS DELIBERATE, NOT LAZINESS. Most methods either write (a write
// is already gated by permission, and writing a row you cannot see is refused
// by the read that precedes it) or return rows carrying no owner - stage
// events, snapshots, catalogue joins. Each pass-through below says which.
//
// WORKSPACE SCOPE COSTS NOTHING: the wrapper is not applied at all, so the
// default configuration has no runtime footprint whatsoever.

/** Wrap a store so every scoped read is narrowed. `workspace` returns as-is. */
export function scopePipelineStore(store: PipelineStore, scope: DataScope, sub = scope.kind === "own" ? scope.sub : ""): PipelineStore {
  return scope.kind === "workspace" ? store : new ScopedPipelineStore(store, scope, sub);
}

export function scopeAccountStore(store: AccountStore, scope: DataScope): AccountStore {
  return scope.kind === "workspace" ? store : new ScopedAccountStore(store, scope);
}

export function scopeSignalStore(store: SignalStore, scope: DataScope): SignalStore {
  return scope.kind === "workspace" ? store : new ScopedSignalStore(store, scope);
}

class ScopedPipelineStore implements PipelineStore {
  conversionTransaction<T>(work: () => Promise<T>): Promise<T> {
    if (!this.inner.conversionTransaction) throw new Error("conversion_transaction_unavailable");
    return this.inner.conversionTransaction(work);
  }

  constructor(
    private readonly inner: PipelineStore,
    private readonly scope: DataScope,
    private readonly sub: string,
  ) {}

  // --- scoped reads ---------------------------------------------------------
  async listOpportunities(
    ...args: Parameters<PipelineStore["listOpportunities"]>
  ): ReturnType<PipelineStore["listOpportunities"]> {
    return visibleRows(this.scope, await this.inner.listOpportunities(...args));
  }

  async getOpportunity(
    ...args: Parameters<PipelineStore["getOpportunity"]>
  ): ReturnType<PipelineStore["getOpportunity"]> {
    const row = await this.inner.getOpportunity(...args);
    // NULL, NOT A REFUSAL. Every caller already turns null into `not_found`,
    // and that is the right answer: distinguishing "does not exist" from "not
    // yours" turns the scope into an existence oracle - the same reasoning
    // advanceStage gives for answering not_found across workspaces.
    return row && canSeeRow(this.scope, row) ? row : null;
  }

  // --- pass-through ---------------------------------------------------------
  // Writes. A write to a row this member cannot see is already impossible: every
  // write path reads the row first, through the scoped read above.
  createOpportunity: PipelineStore["createOpportunity"] = (...a) => this.inner.createOpportunity(...a);
  applyStageChange: PipelineStore["applyStageChange"] = (...a) => this.inner.applyStageChange(...a);
  abandonOpportunity: PipelineStore["abandonOpportunity"] = (...a) => this.inner.abandonOpportunity(...a);
  latestDealExit: PipelineStore["latestDealExit"] = (...a) => this.inner.latestDealExit(...a);
  updateCommercialTerms: PipelineStore["updateCommercialTerms"] = (...a) =>
    this.inner.updateCommercialTerms(...a);
  appendForecastSnapshot: PipelineStore["appendForecastSnapshot"] = (...a) => {
    if (!canReadReportingScope(this.scope, a[1], this.sub)) return Promise.reject(new Error("reporting_scope_denied"));
    return this.inner.appendForecastSnapshot(...a);
  };
  saveWinLossReview: PipelineStore["saveWinLossReview"] = (...a) => this.inner.saveWinLossReview(...a);

  // Rows carrying no owner of their own. A stage event belongs to the deal, a
  // snapshot to the workspace; both are reached through something already
  // scoped, or are workspace-level facts by design.
  listStageEvents: PipelineStore["listStageEvents"] = (...a) => this.inner.listStageEvents(...a);
  listClaimEvents: PipelineStore["listClaimEvents"] = (...a) => this.inner.listClaimEvents(...a);
  // Unfiltered like listClaimEvents: a claim only counts against a deal the
  // caller already read through the scoped listOpportunities.
  listClaimEventsSince: PipelineStore["listClaimEventsSince"] = (...a) => this.inner.listClaimEventsSince(...a);
  setImportance: PipelineStore["setImportance"] = (...a) => this.inner.setImportance(...a);
  getDealScoreWeights: PipelineStore["getDealScoreWeights"] = (...a) => this.inner.getDealScoreWeights(...a);
  setDealScoreWeights: PipelineStore["setDealScoreWeights"] = (...a) => this.inner.setDealScoreWeights(...a);
  listEvidence: PipelineStore["listEvidence"] = (...a) => this.inner.listEvidence(...a);
  // Batched by deal id (9d): the caller passes ids it already read through
  // the scoped listOpportunities, like the per-deal reads above.
  listEvidenceFor: PipelineStore["listEvidenceFor"] = (...a) => this.inner.listEvidenceFor(...a);
  listCompetitorEntriesFor: PipelineStore["listCompetitorEntriesFor"] = (...a) => this.inner.listCompetitorEntriesFor(...a);
  listCriteriaFor: PipelineStore["listCriteriaFor"] = (...a) => this.inner.listCriteriaFor(...a);
  listExitCriteria: PipelineStore["listExitCriteria"] = (...a) => this.inner.listExitCriteria(...a);
  createExitCriterion: PipelineStore["createExitCriterion"] = (...a) => this.inner.createExitCriterion(...a);
  updateExitCriterion: PipelineStore["updateExitCriterion"] = (...a) => this.inner.updateExitCriterion(...a);
  removeExitCriterion: PipelineStore["removeExitCriterion"] = (...a) => this.inner.removeExitCriterion(...a);
  appendEvidence: PipelineStore["appendEvidence"] = (...a) => this.inner.appendEvidence(...a);
  // 竞争位置 (incr/0094): per-deal rows go through the deal id the service has
  // already read through this scoped store; the rival list is workspace config.
  listCompetitors: PipelineStore["listCompetitors"] = (...a) => this.inner.listCompetitors(...a);
  createCompetitor: PipelineStore["createCompetitor"] = (...a) => this.inner.createCompetitor(...a);
  updateCompetitor: PipelineStore["updateCompetitor"] = (...a) => this.inner.updateCompetitor(...a);
  removeCompetitor: PipelineStore["removeCompetitor"] = (...a) => this.inner.removeCompetitor(...a);
  // UNFILTERED ON PURPOSE: whether a rival may be deleted depends on every deal
  // that names it, including the ones this member's scope cannot see.
  competitorUsage: PipelineStore["competitorUsage"] = (...a) => this.inner.competitorUsage(...a);
  listCompetitorEntries: PipelineStore["listCompetitorEntries"] = (...a) => this.inner.listCompetitorEntries(...a);
  appendCompetitorEntry: PipelineStore["appendCompetitorEntry"] = (...a) => this.inner.appendCompetitorEntry(...a);
  listCriteria: PipelineStore["listCriteria"] = (...a) => this.inner.listCriteria(...a);
  createCriterion: PipelineStore["createCriterion"] = (...a) => this.inner.createCriterion(...a);
  updateCriterion: PipelineStore["updateCriterion"] = (...a) => this.inner.updateCriterion(...a);
  removeCriterion: PipelineStore["removeCriterion"] = (...a) => this.inner.removeCriterion(...a);
  listCompetitorReviews: PipelineStore["listCompetitorReviews"] = (...a) => this.inner.listCompetitorReviews(...a);
  latestStageChangeAt: PipelineStore["latestStageChangeAt"] = (...a) =>
    this.inner.latestStageChangeAt(...a);
  listForecastSnapshots: PipelineStore["listForecastSnapshots"] = async (...a) =>
    (await this.inner.listForecastSnapshots(...a)).filter((row) => canReadReportingScope(this.scope, row, this.sub));
  getWinLossReview: PipelineStore["getWinLossReview"] = async (ws, id) =>
    (await this.getOpportunity(ws, id)) ? this.inner.getWinLossReview(ws, id) : null;
  listWinLossReviews: PipelineStore["listWinLossReviews"] = async (ws, ids) => {
    const visible = new Set((await this.listOpportunities(ws, { includeClosed: true })).map(o => o.id));
    return this.inner.listWinLossReviews(ws, ids.filter(id => visible.has(id)));
  };
  listRenewalSourceProjectIds: PipelineStore["listRenewalSourceProjectIds"] = (...a) =>
    this.inner.listRenewalSourceProjectIds(...a);

  // Review debt follows the same deal scope as its drilldown and writes.
  listUnreviewedClosed: PipelineStore["listUnreviewedClosed"] = async (ws, limit) =>
    visibleRows(this.scope, await this.inner.listUnreviewedClosed(ws)).slice(0, limit);

  /* 赢丢原因 is CONFIGURATION, not rows a member owns: the vocabulary is the
     workspace's and everybody who may read a review may read the list it was
     chosen from. Narrowing it by owner would give two reps different pickers
     for the same review. */
  listWinLossReasons: PipelineStore["listWinLossReasons"] = (...a) =>
    this.inner.listWinLossReasons(...a);
  upsertWinLossReason: PipelineStore["upsertWinLossReason"] = (...a) =>
    this.inner.upsertWinLossReason(...a);
  setWinLossReasonOrder: PipelineStore["setWinLossReasonOrder"] = (...a) =>
    this.inner.setWinLossReasonOrder(...a);
  removeWinLossReason: PipelineStore["removeWinLossReason"] = (...a) =>
    this.inner.removeWinLossReason(...a);
  countReviewsByReason: PipelineStore["countReviewsByReason"] = (...a) =>
    this.inner.countReviewsByReason(...a);
  /* incr/0057. 商机阶段 is CONFIGURATION too, the same reasoning as 赢丢原因
     above: the stage catalog is the workspace's, not a scoped member's - a
     rep whose scope is their own book still advances deals through the same
     stages, because they are the workspace's stages. */
  listStageDefinitions: PipelineStore["listStageDefinitions"] = (...a) =>
    this.inner.listStageDefinitions(...a);
  upsertStageDefinition: PipelineStore["upsertStageDefinition"] = (...a) =>
    this.inner.upsertStageDefinition(...a);
  setStageDefinitionOrder: PipelineStore["setStageDefinitionOrder"] = (...a) =>
    this.inner.setStageDefinitionOrder(...a);
  removeStageDefinition: PipelineStore["removeStageDefinition"] = (...a) =>
    this.inner.removeStageDefinition(...a);
  countOpportunitiesByStage: PipelineStore["countOpportunitiesByStage"] = (...a) =>
    this.inner.countOpportunitiesByStage(...a);
  /* incr/0067. 签约类型 and 业务形态 are CONFIGURATION too, the same reasoning
     as 商机阶段 above: both catalogs are the workspace's, not a scoped
     member's. */
  listContractTypes: PipelineStore["listContractTypes"] = (...a) =>
    this.inner.listContractTypes(...a);
  upsertContractType: PipelineStore["upsertContractType"] = (...a) =>
    this.inner.upsertContractType(...a);
  setContractTypeOrder: PipelineStore["setContractTypeOrder"] = (...a) =>
    this.inner.setContractTypeOrder(...a);
  removeContractType: PipelineStore["removeContractType"] = (...a) =>
    this.inner.removeContractType(...a);
  countOpportunitiesByContractType: PipelineStore["countOpportunitiesByContractType"] = (...a) =>
    this.inner.countOpportunitiesByContractType(...a);
  listBusinessForms: PipelineStore["listBusinessForms"] = (...a) =>
    this.inner.listBusinessForms(...a);
  upsertBusinessForm: PipelineStore["upsertBusinessForm"] = (...a) =>
    this.inner.upsertBusinessForm(...a);
  setBusinessFormOrder: PipelineStore["setBusinessFormOrder"] = (...a) =>
    this.inner.setBusinessFormOrder(...a);
  removeBusinessForm: PipelineStore["removeBusinessForm"] = (...a) =>
    this.inner.removeBusinessForm(...a);
  countOpportunitiesByBusinessForm: PipelineStore["countOpportunitiesByBusinessForm"] = (...a) =>
    this.inner.countOpportunitiesByBusinessForm(...a);
  setBusinessFormStallOverride: PipelineStore["setBusinessFormStallOverride"] = (...a) =>
    this.inner.setBusinessFormStallOverride(...a);
  /* UNSCOPED DELIBERATELY: the question is "has this ACCOUNT ever been won",
     which decides a new deal's default 签约类型 (incr/0067). Filtering it to
     the creator's own book would make the same account read as new business
     for one rep and expansion for another. */
  countWonOpportunitiesForAccount: PipelineStore["countWonOpportunitiesForAccount"] = (...a) =>
    this.inner.countWonOpportunitiesForAccount(...a);
  /* incr/0041. 预测阈值 is WORKSPACE-WIDE configuration, not a set of deals: a
     rep whose scope is their own book still forecasts against the same bands,
     because they are the workspace's bands. Gated by permission in the service,
     unfiltered here. */
  getForecastThresholds: PipelineStore["getForecastThresholds"] = (...a) =>
    this.inner.getForecastThresholds(...a);
  setForecastThresholds: PipelineStore["setForecastThresholds"] = (...a) =>
    this.inner.setForecastThresholds(...a);
}

class ScopedAccountStore implements AccountStore {
  async listFocusAccountIds(ws: string) {
    const visible = new Set((await this.listAccounts(ws)).map(a=>a.id));
    return (await this.inner.listFocusAccountIds(ws)).filter(id=>visible.has(id));
  }
  async setFocusAccounts(ws: string, ids: readonly string[], active: boolean) {
    const visible = new Set((await this.listAccounts(ws)).map(a=>a.id));
    if (ids.some(id=>!visible.has(id))) throw new Error("account_unknown");
    return this.inner.setFocusAccounts(ws, ids, active);
  }
  async listCooperationHistory(ws: string) {
    const ids = new Set((await this.listAccounts(ws)).map((a) => a.id));
    return (await this.inner.listCooperationHistory(ws)).filter((r) =>
      ids.has(r.accountId),
    );
  }
  async appendCooperationHistory(
    ws: string,
    row: Parameters<AccountStore["appendCooperationHistory"]>[1],
  ) {
    if (!(await this.getAccount(ws, row.accountId)))
      throw new Error("not_found");
    return this.inner.appendCooperationHistory(ws, row);
  }

  constructor(
    private readonly inner: AccountStore,
    private readonly scope: DataScope,
  ) {}

  /* PASSED STRAIGHT THROUGH, deliberately. A 大区 is how the WORKSPACE divides
     its market - it is configuration, not somebody's book of business, and it
     carries no owner to narrow by. Filtering it to a member's scope would give
     two colleagues different maps of the same country. What they may SEE
     inside each division is scoped by the account read below; the division
     list itself is the same for everyone. */
  listMarketDivisions: AccountStore["listMarketDivisions"] = (...a) =>
    this.inner.listMarketDivisions(...a);
  /* incr/0043. The frame is workspace-wide configuration, like the divisions. */
  getMarketScope: AccountStore["getMarketScope"] = (...a) => this.inner.getMarketScope(...a);
  listImportanceLevels: AccountStore["listImportanceLevels"] = (...a) => this.inner.listImportanceLevels(...a);
  createImportanceLevel: AccountStore["createImportanceLevel"] = (...a) => this.inner.createImportanceLevel(...a);
  listPriorityRules: AccountStore["listPriorityRules"] = (...a) => this.inner.listPriorityRules(...a);
  createPriorityRule: AccountStore["createPriorityRule"] = (...a) => this.inner.createPriorityRule(...a);
  setMarketScope: AccountStore["setMarketScope"] = (...a) => this.inner.setMarketScope(...a);

  /* Also workspace configuration, not somebody's book of business - the gate on
     the service decides who may change it, and there is no owner to narrow by. */
  listFrameMembers: AccountStore["listFrameMembers"] = (...a) =>
    this.inner.listFrameMembers(...a);
  listCarves: AccountStore["listCarves"] = (...a) => this.inner.listCarves(...a);
  placeMember: AccountStore["placeMember"] = (...a) => this.inner.placeMember(...a);

  upsertMarketDivision: AccountStore["upsertMarketDivision"] = (...a) =>
    this.inner.upsertMarketDivision(...a);

  removeMarketDivision: AccountStore["removeMarketDivision"] = (...a) =>
    this.inner.removeMarketDivision(...a);

  async listAccounts(
    ...args: Parameters<AccountStore["listAccounts"]>
  ): ReturnType<AccountStore["listAccounts"]> {
    // An account is its own parent, so it carries no accountId to inherit
    // through - `id` is what the own-scope reachability set names.
    const rows = await this.inner.listAccounts(...args);
    return rows.filter((a) => canSeeRow(this.scope, { ownerSub: a.ownerSub, accountId: a.id }));
  }

  async getAccount(
    ...args: Parameters<AccountStore["getAccount"]>
  ): ReturnType<AccountStore["getAccount"]> {
    const row = await this.inner.getAccount(...args);
    if (!row) return null;
    return canSeeRow(this.scope, { ownerSub: row.ownerSub, accountId: row.id }) ? row : null;
  }

  async listContactSummaries(
    workspaceId: string,
    accountIds: readonly string[],
  ): ReturnType<AccountStore["listContactSummaries"]> {
    if (accountIds.length === 0) return new Map();
    const wanted = new Set(accountIds);
    const visible = (await this.listAccounts(workspaceId)).filter(row => wanted.has(row.id));
    if (visible.length === 0) return new Map();
    return this.inner.listContactSummaries(workspaceId, visible.map(row => row.id));
  }

  // --- pass-through ---------------------------------------------------------
  // Everything below is reached THROUGH an account: a plan, a contact, a
  // relation and a health input all name an accountId, and the caller reached
  // that id through the two scoped reads above.
  getAccountPlan: AccountStore["getAccountPlan"] = (...a) => this.inner.getAccountPlan(...a);
  listAccountPlans: AccountStore["listAccountPlans"] = (...a) => this.inner.listAccountPlans(...a);
  getAccountPlanForPeriod: AccountStore["getAccountPlanForPeriod"] = (...a) => this.inner.getAccountPlanForPeriod(...a);
  replaceAccountPlan: AccountStore["replaceAccountPlan"] = (...a) => this.inner.replaceAccountPlan(...a);
  latestAccountPlan: AccountStore["latestAccountPlan"] = (...a) => this.inner.latestAccountPlan(...a);
  upsertAccountPlan: AccountStore["upsertAccountPlan"] = (...a) => this.inner.upsertAccountPlan(...a);
  listContacts: AccountStore["listContacts"] = (...a) => this.inner.listContacts(...a);
  upsertContact: AccountStore["upsertContact"] = (...a) => this.inner.upsertContact(...a);
  setContactOrder: AccountStore["setContactOrder"] = (...a) => this.inner.setContactOrder(...a);
  searchPersons: AccountStore["searchPersons"] = (...a) => this.inner.searchPersons(...a);
  linkExistingPerson: AccountStore["linkExistingPerson"] = (...a) => this.inner.linkExistingPerson(...a);
  endContactAffiliation: AccountStore["endContactAffiliation"] = (...a) => this.inner.endContactAffiliation(...a);
  listCollaborators: AccountStore["listCollaborators"] = (...a) => this.inner.listCollaborators(...a);
  // Visibility is enforced one step earlier: deleteEmptyAccount reads the
  // customer through THIS store's getAccount and refuses not_found when the
  // member cannot see it, so the write itself passes straight through.
  softDeleteAccount: AccountStore["softDeleteAccount"] = (...a) => this.inner.softDeleteAccount(...a);
  // A new customer is its creator's (ownerSub = the session), so it is inside
  // every scope that could have created it; nothing to filter on the way in.
  // The designation service first reads the customer through getAccount.
  saveAccountDesignation: AccountStore["saveAccountDesignation"] = (...a) => this.inner.saveAccountDesignation(...a);
  createAccount: AccountStore["createAccount"] = (...a) => this.inner.createAccount(...a);
  listCollaboratedAccountIds: AccountStore["listCollaboratedAccountIds"] = (...a) =>
    this.inner.listCollaboratedAccountIds(...a);
  addCollaborator: AccountStore["addCollaborator"] = (...a) => this.inner.addCollaborator(...a);
  removeCollaborator: AccountStore["removeCollaborator"] = (...a) => this.inner.removeCollaborator(...a);
  listRelations: AccountStore["listRelations"] = (...a) => this.inner.listRelations(...a);
  addRelation: AccountStore["addRelation"] = (...a) => this.inner.addRelation(...a);
  removeRelation: AccountStore["removeRelation"] = (...a) => this.inner.removeRelation(...a);
  healthInputs: AccountStore["healthInputs"] = (...a) => this.inner.healthInputs(...a);
  // incr/0079. Keyed by an account the caller already resolved through this
  // store's getAccount, the same reasoning as healthInputs.
  appendHealthSnapshot: AccountStore["appendHealthSnapshot"] = (...a) => this.inner.appendHealthSnapshot(...a);
  listHealthSnapshots: AccountStore["listHealthSnapshots"] = (...a) => this.inner.listHealthSnapshots(...a);
  updateAccount: AccountStore["updateAccount"] = (...a) => this.inner.updateAccount(...a);
  // incr/0027. Reached through an OPPORTUNITY rather than an account, and that
  // is still the same argument: a caller holds an opportunity id because a
  // scoped pipeline read gave it to them. Filtering again here would need this
  // store to resolve a deal to its owner - a D6 question asked from D4's
  // wrapper - and would answer it from data D4 has no scoped read for.
  listOpportunityContacts: AccountStore["listOpportunityContacts"] = (...a) =>
    this.inner.listOpportunityContacts(...a);
  listOpportunityContactsFor: AccountStore["listOpportunityContactsFor"] = (...a) =>
    this.inner.listOpportunityContactsFor(...a);
  setOpportunityContact: AccountStore["setOpportunityContact"] = (...a) =>
    this.inner.setOpportunityContact(...a);
  // Same reasoning as setOpportunityContact: keyed by a deal the caller got
  // from a scoped read, so it passes straight through.
  removeOpportunityContact: AccountStore["removeOpportunityContact"] = (...a) =>
    this.inner.removeOpportunityContact(...a);
  /* incr/0040. The industry vocabulary is WORKSPACE-WIDE configuration, not a
     set of customer records: a seller whose data scope is their own accounts
     still reads the same list, because it is the list the whole workspace
     files customers under. Gated by permission in the service, unfiltered
     here - the same call the market divisions above already make. */
  listIndustries: AccountStore["listIndustries"] = (...a) => this.inner.listIndustries(...a);
  upsertIndustry: AccountStore["upsertIndustry"] = (...a) => this.inner.upsertIndustry(...a);
  setIndustryOrder: AccountStore["setIndustryOrder"] = (...a) => this.inner.setIndustryOrder(...a);
  removeIndustry: AccountStore["removeIndustry"] = (...a) => this.inner.removeIndustry(...a);
  countAccountsByIndustry: AccountStore["countAccountsByIndustry"] = (...a) =>
    this.inner.countAccountsByIndustry(...a);

  /* incr/0071. 客户分类's other two vocabularies - same reasoning as 行业
     above: workspace-wide configuration, unfiltered by data scope. */
  listCustomerTypes: AccountStore["listCustomerTypes"] = (...a) => this.inner.listCustomerTypes(...a);
  upsertCustomerType: AccountStore["upsertCustomerType"] = (...a) => this.inner.upsertCustomerType(...a);
  setCustomerTypeOrder: AccountStore["setCustomerTypeOrder"] = (...a) => this.inner.setCustomerTypeOrder(...a);
  removeCustomerType: AccountStore["removeCustomerType"] = (...a) => this.inner.removeCustomerType(...a);
  countAccountsByCustomerType: AccountStore["countAccountsByCustomerType"] = (...a) =>
    this.inner.countAccountsByCustomerType(...a);

  listCustomerSizes: AccountStore["listCustomerSizes"] = (...a) => this.inner.listCustomerSizes(...a);
  upsertCustomerSize: AccountStore["upsertCustomerSize"] = (...a) => this.inner.upsertCustomerSize(...a);
  setCustomerSizeOrder: AccountStore["setCustomerSizeOrder"] = (...a) => this.inner.setCustomerSizeOrder(...a);
  removeCustomerSize: AccountStore["removeCustomerSize"] = (...a) => this.inner.removeCustomerSize(...a);
  countAccountsByCustomerSize: AccountStore["countAccountsByCustomerSize"] = (...a) =>
    this.inner.countAccountsByCustomerSize(...a);

  /* incr/0072. The fourth vocabulary, same reasoning again. */
  listCustomerNatures: AccountStore["listCustomerNatures"] = (...a) => this.inner.listCustomerNatures(...a);
  upsertCustomerNature: AccountStore["upsertCustomerNature"] = (...a) => this.inner.upsertCustomerNature(...a);
  setCustomerNatureOrder: AccountStore["setCustomerNatureOrder"] = (...a) => this.inner.setCustomerNatureOrder(...a);
  removeCustomerNature: AccountStore["removeCustomerNature"] = (...a) => this.inner.removeCustomerNature(...a);
  countAccountsByCustomerNature: AccountStore["countAccountsByCustomerNature"] = (...a) =>
    this.inner.countAccountsByCustomerNature(...a);
}

class ScopedSignalStore implements SignalStore {
  conversionTransaction<T>(workspaceId: string, leadId: string, work: () => Promise<T>): Promise<T> {
    if (!this.inner.conversionTransaction) throw new Error("conversion_transaction_unavailable");
    return this.inner.conversionTransaction(workspaceId, leadId, work);
  }

  constructor(
    private readonly inner: SignalStore,
    private readonly scope: DataScope,
  ) {}

  async listLeads(
    ...args: Parameters<SignalStore["listLeads"]>
  ): ReturnType<SignalStore["listLeads"]> {
    const [workspaceId, filter] = args;
    const rows = visibleRows(this.scope, await this.inner.listLeads(workspaceId, filter?.limit ? { ...filter, limit: undefined } : filter));
    return filter?.limit ? rows.slice(0, filter.limit) : rows;
  }

  async getLead(...args: Parameters<SignalStore["getLead"]>): ReturnType<SignalStore["getLead"]> {
    const row = await this.inner.getLead(...args);
    return row && canSeeRow(this.scope, row) ? row : null;
  }

  // --- pass-through ---------------------------------------------------------
  // A SIGNAL IS NOT SOMEBODY'S BOOK. It is inbound evidence with no owner until
  // it is promoted into a lead, and the lead is where ownership starts. Hiding
  // signals would hide the queue that feeds everyone.
  listSignals: SignalStore["listSignals"] = (...a) => this.inner.listSignals(...a);
  recordSignal: SignalStore["recordSignal"] = (...a) => this.inner.recordSignal(...a);
  resolveSignal: SignalStore["resolveSignal"] = (...a) => this.inner.resolveSignal(...a);
  getSignal: SignalStore["getSignal"] = (...a) => this.inner.getSignal(...a);
  createLead: SignalStore["createLead"] = (...a) => this.inner.createLead(...a);
  promoteToLead: SignalStore["promoteToLead"] = (...a) => this.inner.promoteToLead(...a);
  updateLead: SignalStore["updateLead"] = (...a) => this.inner.updateLead(...a);
  // Pass-through like the rest: WHO may delete is the permission gate's
  // question and WHETHER this lead may be is the rule's, and neither of them
  // lives in a data-scope wrapper.
  deleteLead: SignalStore["deleteLead"] = (...a) => this.inner.deleteLead(...a);
  recordFunnelExit: SignalStore["recordFunnelExit"] = (...a) => this.inner.recordFunnelExit(...a);
  closeSignal: SignalStore["closeSignal"] = (...a) => this.inner.closeSignal(...a);
  listFunnelExits: SignalStore["listFunnelExits"] = (...a) => this.inner.listFunnelExits(...a);
  listAllFunnelExits: SignalStore["listAllFunnelExits"] = (...a) =>
    this.inner.listAllFunnelExits(...a);
}
