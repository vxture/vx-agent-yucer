// Typed mirror of deploy/database/ddl/98_column_locks.sql.
//
// The database revokes table-level UPDATE and grants it back column by column.
// That is the backstop, and it works - but it fails at the driver, as
// `permission denied for column ...`, a long way from the code that built the
// patch, usually in production, and only on the code path that happens to write
// that column.
//
// This module moves the same rule to where the patch is built. column-locks.test.ts
// parses the DDL and asserts parity in both directions, so the mirror cannot
// drift: adding a writable column to the DDL without adding it here (or the
// reverse) fails CI.
//
// The three categories from the DDL are preserved exactly:
//   - mutable entities: INSERT plus a whitelist of UPDATE-able columns
//   - append-only: no UPDATE grant at all; a correction is a new row
//   - semi-immutable: the facts are frozen, only the conclusions are writable

import { fail, ok, violation, type RuleResult } from "./result";

/** schema.table -> columns the service role may UPDATE. */
export const WRITABLE_COLUMNS: Record<string, readonly string[]> = {
  "yucer_agent.agent_task_run": ["turn_id", "status", "cancel_request_id", "sequence", "events", "finished_at"],
  "yucer_field.visit": ["status", "revision", "current_plan_id", "confirmed_plan_id", "latest_feedback_id", "updated_at"],
  "yucer_pipeline.signal_discovery_profile": ["profile", "revision", "updated_at"],
  "yucer_pipeline.official_feed_state": ["state", "checkpoint_at", "cursor", "attempted_at", "succeeded_at", "next_attempt_at", "recorded", "duplicates", "failures", "error", "lease_token", "lease_until", "updated_at"],
  "yucer_agent.agent_member_delegation": ["mode", "revision", "updated_at"],
  "yucer_agent.agent_execution_grant": ["revoked_at"],
  "yucer_agent.agent_execution_step": ["last_error","attempted_at"],
  // --- contract schemas (inherited from the template) ---
  "vx_provision.app_instance": ["status", "env", "provisioned_at", "updated_at"],
  "vx_provision.provision_seq": ["last_seq", "updated_at"],
  // `scope` added by incr/0022: which rows this member may see, set by the
  // workspace administrator. Writable for the same reason `status` is - it is a
  // decision somebody makes about a colleague, not a fact about them.
  // phone / email / user_no / picture_url joined in incr/0103: the platform
  // display cache, refreshed from the member's own token like display_name.
  "local_authz.member": ["display_name", "avatar_hash", "phone", "email", "user_no", "picture_url", "status", "scope", "updated_at", "role_setup_complete"],
  // incr/0046 - the workspace's own roles. role_code is the anchor every
  // member link and every reset keys on, and is deliberately not here.
  "local_authz.workspace_role": [
    "name", "description",
    // incr/0047 - which line and rung, by id; the tenant's like the name.
    "line_id", "rank_id",
    "sort_order", "updated_at",
  ],
  // incr/0047 - the two grouping vocabularies; the code is the anchor.
  "local_authz.role_line": ["name", "sort_order", "updated_at"],
  "local_authz.role_rank": ["name", "sort_order", "updated_at"],
  "local_usage.raw": ["flushed", "platform_event_id"], // incr/0070
  "local_usage.checkpoint": ["flushed_at"],

  // --- yucer_core ---
  "yucer_core.account": [
    "is_focus",
    "name",
    // incr/0040 - the industry is a row in the workspace's own vocabulary now,
    // so what an account carries is the join, not the characters.
    "industry_id",
    // incr/0071 - 客户分类's other two joins, same shape.
    "customer_type_id",
    "customer_size_id",
    // incr/0072 - the fourth join.
    "customer_nature_id",
    "region",
    "region_id",
    // incr/0035 - the province, one granularity below region. Both writable.
    "province",
    "segment_code",
    "segment_id",
    "owner_sub",
    "health_score", "tier",
    // incr/0090 - the tier as a level row; written together with `tier`
    // until every read has moved to it.
    "tier_level_id",
    // incr/0024 - what identifies a legal entity, which name and industry do
    // not. incr/0025 - the group/subsidiary link.
    "credit_code", "website", "employee_count",
    "parent_id",
    "status",
    "updated_at",
    "deleted_at",
  ],
  // incr/0026 - WAS yucer_core.contact, renamed rather than replaced so every
  // evidence foreign key survived. title and department left for
  // person_affiliation; decision_role and influence are still here and belong
  // on the opportunity, which is batch D.
  // incr/0028 removed decision_role and influence. A buying role exists only
  // relative to a purchase, so it lives on yucer_pipeline.opportunity_contact
  // and nowhere else - a person has a name and a way to reach them.
  "yucer_core.person": [
    "name",
    // incr/0024. A decision chain nobody can reach is a chain nobody can work.
    "email", "mobile", "wechat",
    "status",
    "updated_at",
    "deleted_at",
  ],
  // person_id and account_id are ABSENT deliberately: the pair is the edge
  // itself. Moving somebody to another company is a new row plus an ended_at on
  // the old one, never an edit - the same append-shaped discipline the evidence
  // tables use, for the same reason.
  "yucer_core.person_affiliation": [
    "title",
    "department",
    "is_primary",
    "started_at",
    "ended_at",
    "updated_at",
    // incr/0073 - manual roster order, per account (see the file's own note).
    "sort_order",
  ],

  // incr/0027, stance added incr/0075. opportunity_id and person_id are
  // ABSENT: the pair is the edge, and re-pointing it at another deal or
  // another person is a different fact rather than an edit of this one.
  "yucer_pipeline.opportunity_contact": [
    "buying_role",
    "influence",
    "is_primary",
    "stance",
    "updated_at",
  ],

  // --- yucer_gtm ---
  // incr/0051 - 组织结构. The unit's code is the anchor; everything else the
  // tenant may change. The kind vocabulary locks its code like every other.
  "yucer_gtm.org_unit_kind": ["name", "sort_order", "updated_at"],
  "yucer_gtm.org_unit": ["name", "kind_id", "parent_id", "leader_sub", "sort_order", "updated_at"],
  // incr/0109 created_by_sub is insert-only; never add it to this whitelist.
  "yucer_gtm.strategy_type": ["name", "description", "theme", "enabled", "sort_order", "updated_at"],
  "yucer_gtm.strategy_option": ["name", "enabled", "sort_order", "updated_at"],
  "yucer_gtm.strategy_plan": [
    "result",
    "expectations",
    "strategy_type_code",
    "strategy_type_id",
    "change_reason",
    "name",
    "period",
    "objective",
    "owner_sub",
    "status",
    "approved_at",
    "updated_at",
  ],
  "yucer_gtm.market_segment": ["name", "criteria", "priority", "status", "updated_at"],
  "yucer_gtm.territory": ["name", "parent_id", "owner_sub", "regions", "status", "updated_at"],
  // The scope tuple is the row identity; only the number and the state move.
  "yucer_gtm.sales_plan": ["lock_version"],
  "yucer_gtm.sales_plan_revision": ["content", "edit_token", "state"],
  "yucer_gtm.sales_target": ["plan_id", "target_amount", "currency", "status", "updated_at"],
  "yucer_gtm.campaign": [
    "name",
    "plan_id",
    "segment_id",
    "channel",
    "budget_amount",
    "currency",
    "owner_sub",
    "starts_at",
    "ends_at",
    "status",
    "updated_at",
  ],
  "yucer_gtm.campaign_execution": [
    "title",
    "action_type",
    "assignee_sub",
    "due_at",
    "status",
    "updated_at",
  ],

  // --- yucer_pipeline ---
  // signal: evidence frozen, only the resolution is writable.
  // targeting joins the writable set (ADR-016): re-mining can reclassify WHY we
  // were looking, and a signal matched to an account after the fact moves from
  // product_domain to named_account. The evidence columns stay frozen.
  "yucer_pipeline.signal": ["account_id", "score", "status", "targeting", "updated_at"],
  // lead: signal_id / campaign_id are the attribution record.
  "yucer_pipeline.lead": [
    "subject", "summary", "contact_id", "next_follow_up_on",
    "company_name",
    "contact_name",
    "account_id",
    "score",
    "owner_sub",
    "status",
    "converted_opportunity_id",
    "updated_at",
  ],
  // commitment (incr/0004): the PROMISE is frozen - statement, direction,
  // due_at and its origin are what was agreed. Only the lifecycle moves, and
  // `met` additionally requires closure evidence at the database level.
  "yucer_field.commitment": [
    "status",
    "closure_evidence_kind",
    "closure_evidence_id",
    "met_at",
    "waived_by_sub",
    "waive_reason",
    "updated_at",
  ],
  // opportunity: account_id and campaign_id are anchors; planning keys move.
  "yucer_pipeline.opportunity": [
    "name",
    "plan_id",
    "territory_id",
    "owner_sub",
    "stage",
    "forecast_category",
    "amount",
    "currency",
    "probability",
    // incr/0034 - what the customer wants. Writable rather than frozen: it is
    // understood better as a deal progresses, and a first sentence written at
    // qualify time should be improved, not preserved as a monument.
    "requirement",
    // incr/0067 - the two axes the old 商机类型 column conflated. Both
    // nullable: an unclassified deal is honestly absent, not defaulted.
    "contract_type_id",
    "business_form_id",
    // incr/0080 - 钱包份额's denominator, with who said it and when.
    "customer_budget",
    "customer_budget_by_sub",
    "customer_budget_at",
    // incr/0090 - 重要度, who set it and when.
    "importance_level_id",
    "importance_by_sub",
    "importance_at",
    "expected_close_at",
    "closed_at",
    "status",
    "updated_at",
    "deleted_at",
  ],
  "yucer_pipeline.win_loss_review": [
    "outcome",
    // 0039: the free-text reason left; the vocabulary row's uuid took its place.
    "primary_reason_id",
    "competitor",
    // incr/0094 - the rival by row; the text column above is history now.
    "competitor_id",
    "lessons",
    "reviewer_sub",
    "reviewed_at",
    "updated_at",
  ],

  // --- yucer_delivery ---
  "yucer_delivery.project": [
    "name",
    "manager_sub",
    "contract_amount",
    "currency",
    "health",
    "starts_at",
    "ends_at", "engagement_type",
    // incr/0077 - which contract this delivery runs under. Writable, unlike
    // the frozen links on contract itself: attaching the two is clerical, not
    // a reallocation of who earned the revenue.
    "contract_id",
    "status",
    "updated_at",
  ],
  // incr/0076 - 合同. contract_no is the anchor; account_id, opportunity_id and
  // renewed_from_contract_id are all records of how this contract came to
  // exist and are frozen for the attribution-key reason.
  "yucer_delivery.contract": [
    "name",
    "total_amount",
    "currency",
    "term_start",
    "term_end",
    "notice_days",
    "status",
    "signed_at",
    "updated_at",
  ],
  // incr/0076 - contract_id and product_id are the line's identity, the same
  // rule opportunity_line carries.
  "yucer_delivery.contract_line": [
    "quantity", "unit_price", "amount", "currency", "term_end", "updated_at",
  ],
  // incr/0032 - a milestone became a commercial gate. The acceptance trio is
  // writable because it is RECORDED after the fact (the customer does not use
  // this system); baseline_due_at is absent on purpose - what was committed is
  // not editable, and that absence is the whole mechanism behind slippage
  // being subtraction rather than memory.
  "yucer_delivery.project_milestone": [
    "name",
    "due_at",
    "completed_at",
    "status",
    "accepted_at",
    "accepted_by",
    "acceptance_recorded_by_sub",
    "updated_at",
  ],
  "yucer_delivery.revenue_schedule": [
    "milestone_id",
    "planned_amount",
    "actual_amount",
    "currency",
    "due_at",
    "settled_at",
    "status",
    "updated_at",
  ],

  // --- yucer_agent ---
  "yucer_agent.agent_judgement_topic": ["basis_version", "access_version", "status", "task_id", "verified_at", "revision", "updated_at"],
  "yucer_agent.agent_business_knowledge": ["title", "text", "kind", "state", "audience", "member_subs", "revision", "updated_at"],
  "yucer_agent.agent_private_memory": ["text", "kind", "state", "revision", "updated_at"],
  "yucer_agent.agent_task": ["status", "rule_version", "revision", "page", "updated_at"],
  "yucer_agent.agent_task_turn": ["status", "assistant_message_id", "error_key", "finished_at", "artifacts"],
  "yucer_agent.agent_session": ["title", "status", "updated_at"],
  // agent_action: the proposal itself is frozen; only the human decision moves.
  "yucer_agent.agent_action": ["status", "decided_by_sub", "decided_at", "executed_at", "updated_at"],
  // 0020. `workspace_id` is the row's identity and is absent on purpose: a
  // different workspace is a different row, never an edit.
  "yucer_agent.agent_autonomy": ["mode", "decided_by_sub", "updated_at"],
  "yucer_agent.agent_playbook": ["name", "trigger", "content", "version", "status", "updated_at"],
  // judgement_snooze: which conclusion, whose queue and when it was first
  // deferred are the record. Only the deferral itself may move, so re-snoozing
  // cannot rewrite who deferred what.
  "yucer_agent.judgement_snooze": ["urgency_at_snooze", "snoozed_until"],
  // account_plan: account_id and period ARE the plan's identity. Re-planning the
  // same period edits this row; a different period is a new row.
  // Product identity is its UUID; the customer-facing product_code is editable.
  // 0028 added sort_order (manual catalogue order); 0029 replaced category
  // and status with the two uuid joins (internal keys are uuids - owner,
  // 2026-09-05).
  "yucer_catalog.product": ["novelty", "product_code", "name", "sort_order", "type_id", "status_id", "unit_id", "updated_at"],
  // 0028. type_code is the workspace's anchor vocabulary - the join key is
  // the uuid, but the code is still what imports and upserts match on.
  /* 0036. 大区 - the tenant may RENAME and REORDER a division. Not the code:
     that is the anchor the preset and every import upsert on, and a division
     whose code changed is a new division wearing an old one's history. */
  "yucer_core.market_division": ["name", "sort_order", "updated_at"],
  /* 0036. Moving a province between divisions is the whole point of it being
     editable. `province` is not here: it is half the primary key, and changing
     it in place is a delete and an insert wearing one statement. */
  "yucer_core.market_division_province": ["division_id", "updated_at"],
  /* 0045. The same rule for the frames whose members are admin_division
     rows: a city moves between divisions; (workspace_id, admin_division_id)
     is the key and is not rewritten. */
  "yucer_core.market_division_member": ["division_id", "updated_at"],
  // type_code, type_no and parent_id joined in incr/0100 (two levels; the code
  // is editable now that products reference the type by id).
  // customizable joined in incr/0102 (支持定制, a marker).
  "yucer_catalog.product_type": ["type_code", "type_no", "parent_id", "name", "sort_order", "status", "customizable", "updated_at"],
  // 0029. status_code is the anchor; the rest of the row - name, 状态描述,
  // order - is the workspace's to edit.
  "yucer_catalog.product_status": ["name", "description", "sort_order", "updated_at"],
  // 0037. unit_code is the anchor, like the two above it; name and order are
  // the workspace's.
  "yucer_catalog.product_unit": ["name", "sort_order", "updated_at"],
  // 0044. The one number the row is for.
  "yucer_catalog.pricing_policy": ["default_currency", "updated_at"],
  // 0039. reason_code is the anchor; the name, which outcome it explains, and
  // the order are the workspace's.
  "yucer_pipeline.win_loss_reason": ["name", "for_won", "for_lost", "sort_order", "updated_at"],
  // 0057. stage_code is the anchor; the name, order and default win rate are
  // the workspace's - is_won/is_terminal are writable too (a workspace can
  // designate which of ITS OWN codes is the won/lost one), but the CHECK
  // constraints in 0057 keep a won row's probability at 100 and a terminal
  // non-won row's at 0 regardless of what this grant would otherwise allow.
  "yucer_pipeline.stage_definition": ["name", "sort_order", "default_probability", "is_won", "is_terminal", "updated_at"],
  // 0067. The two axes 0060's deal_type conflated. Each carries its own anchor
  // code; the name and order are the workspace's. stall_days_override lives on
  // business_form alone (it moved off deal_type with the split) and is written
  // through its own verb - see setBusinessFormStallOverride.
  "yucer_pipeline.contract_type": ["name", "sort_order", "updated_at"],
  "yucer_pipeline.business_form": ["name", "sort_order", "stall_days_override", "updated_at"],
  // 0041. The three numbers are the whole point of the row; workspace_id is
  // its identity and is not writable.
  "yucer_pipeline.forecast_threshold": [
    "commit_probability", "best_case_probability", "stall_days", "updated_at",
  ],
  // 0091, reshaped by 0092: 商机评估's five dimension weights and the three
  // knobs; the workspace key is the anchor.
  "yucer_pipeline.deal_score_weight": [
    "w_value", "w_consensus", "w_competition", "w_engagement", "w_progress",
    "watch_score", "recent_days", "quiet_days", "updated_at",
  ],
  // 0042. Same shape, one column.
  "yucer_delivery.ageing_policy": ["late_cutoffs", "updated_at"],
  // 0066. Same shape, one column.
  "yucer_delivery.renewal_policy": ["window_days", "updated_at"],
  // 0065. Three numbers, one row - see contact-recency-policy.ts.
  "yucer_field.contact_recency_policy": [
    "quiet_days", "stale_days", "chain_warm_days", "updated_at",
  ],
  // 0040. industry_code is the anchor; the display name and the order are the
  // workspace's.
  "yucer_core.industry": ["name", "sort_order", "updated_at"],
  // 0071. 客户分类's other two - same shape, same anchor rule.
  "yucer_core.customer_type": ["name", "sort_order", "updated_at"],
  "yucer_core.customer_size": ["name", "sort_order", "updated_at"],
  // 0072. The fourth.
  "yucer_core.customer_nature": ["name", "sort_order", "updated_at"],
  // 0043. The frame a workspace carves inside - the kind and the province.
  "yucer_core.market_scope": ["scope_kind", "scope_province", "updated_at"],
  // 0031 added the customisation half: the scenario a solution is shaped for,
  // and the manual order the roster is presented in.
  "yucer_catalog.solution": ["novelty", "name", "summary", "status", "scenario", "sort_order", "updated_at"],
  // 0031. optional/note are the tailoring inside the combination.
  "yucer_catalog.solution_item": ["quantity", "optional", "note"],
  // incr/0010. 0007 revoked UPDATE here and granted nothing back, so the table
  // was insert-only: a price could be entered and never corrected. Prices are
  // meant to be editable; the anchors (product, currency, workspace) are not.
  // 0030's supersedes_id is deliberately absent: which price replaced which
  // is a fact about a moment that has passed, frozen like the attribution
  // keys ADR-003 names. A correction is a new entry.
  // min_price (保底价) joined in incr/0099, writable like the other two amounts.
  "yucer_catalog.price_book_entry": ["list_price", "floor_price", "min_price"],
  // opportunity_id and product_id are the line's identity - moving a line to
  // another deal or another product is a different line.
  // custom_note joined in incr/0082 (本单定制说明, deal batch 2b).
  "yucer_pipeline.opportunity_line": [
    "quantity", "unit_price", "amount", "currency", "needs_approval", "custom_note", "updated_at",
  ],
  // incr/0087. kind is locked: changing how a criterion is judged is a new row.
  "yucer_pipeline.stage_exit_criterion": ["name", "param", "sort_order", "updated_at"],
  // incr/0090 - code, subject and rank are anchors; the matrix edits its P.
  "yucer_core.importance_level": ["name", "description", "sort_order", "updated_at"],
  // incr/0094 - 竞争位置. The rival vocabulary is renamed like any other; a
  // criterion is edited in place (its text, who shaped it, how we fit).
  "yucer_pipeline.competitor": ["name", "aliases", "sort_order", "updated_at"],
  "yucer_pipeline.opportunity_criterion": [
    "statement", "shaped_by", "fit", "fit_note", "sort_order", "updated_by_sub", "updated_at",
  ],
  "yucer_core.priority_rule": ["priority"],
  "yucer_core.account_plan": [
    "target_amount", "currency",
    "contact_cadence_days", "exec_cadence_days",
    "owner_sub", "presales_sub", "delivery_sub",
    "chain_goal", "target_lines", "status", "close_reason", "updated_at",
  ],
};

/**
 * Tables with UPDATE revoked and never granted back. A correction here is a new
 * row, never an in-place edit.
 */
export const APPEND_ONLY_TABLES: readonly string[] = [
  "yucer_field.visit_plan_revision",
  "yucer_field.visit_opportunity_scope",
  "yucer_field.visit_feedback_revision",
  "yucer_field.visit_feedback_scope",
  "yucer_field.visit_command_receipt",
  "yucer_field.visit_action",
  "yucer_field.visit_action_result",
  "yucer_field.visit_advice_report",
  "yucer_field.visit_advice_publication",
  "yucer_core.account_cooperation_history",
  "yucer_gtm.plan_action_result",
  "yucer_agent.agent_execution_receipt",
  "yucer_agent.agent_business_knowledge_revision",
  "yucer_agent.agent_task_knowledge",
  "yucer_agent.agent_private_memory_revision",
  "yucer_agent.agent_task_memory",
  "yucer_agent.agent_task_reference",
  "yucer_agent.agent_task_session",
  "yucer_agent.agent_task_draft",
  "yucer_agent.agent_task_checkpoint",
  "vx_provision.webhook_delivery",
  // incr/0023 (TD-018 / L1 X-3). An audit trail that can be edited after the
  // fact is not an audit trail.
  "local_audit.event",
  "local_authz.role",
  "local_authz.permission",
  "local_authz.member_role",
  // incr/0022. An assignment is a PAIR - moving somebody from one territory to
  // another is a delete and an insert, not an edit, and there is no third
  // column that could change. Same reasoning as member_role beside it.
  "local_authz.member_territory",
  "local_authz.role_permission",
  // incr/0046. A workspace role's grant is a pair, like role_permission's.
  "local_authz.workspace_role_permission",
  // incr/0052. The two joints of a territory - which units work it, which 大区
  // it covers - are pairs: a change is a delete and an insert.
  "yucer_gtm.territory_unit",
  "yucer_gtm.market_segment_solution",
  "yucer_gtm.strategy_plan_product",
  "yucer_gtm.strategy_plan_market_product",
  "yucer_gtm.market_segment_product",
  "yucer_gtm.strategy_plan_solution",
  "yucer_gtm.strategy_plan_market",
  "yucer_gtm.strategy_plan_market_solution",
  "yucer_gtm.territory_division",
  // incr/0055. A department's direct 大区 link is the same kind of pair.
  "yucer_gtm.org_unit_division",
  // incr/0053. A placement is a pair too - one person in several units - so
  // the 0051 grant on unit_id is withdrawn: a move is a delete and an insert.
  "yucer_gtm.org_unit_member",
  // incr/0074. Being on an account's collaborator roster or not is a single
  // fact, same pair shape as territory_unit/org_unit_member above it.
  "yucer_core.account_collaborator",
  "yucer_core.account_relation",
  "yucer_pipeline.opportunity_stage_event",
  "yucer_pipeline.forecast_snapshot",
  "yucer_gtm.sales_plan_event",
  "yucer_gtm.strategic_result",
  "yucer_gtm.sales_plan_legacy_target",
  "yucer_pipeline.forecast_target_basis",
  "yucer_agent.agent_message",
  // incr/0012. A signature is a decision record: withdrawing an approval is a
  // superseded row, not a deleted one. Keyed by the price it authorised, so it
  // survives the replace-not-patch rewrite that editing any other line causes.
  "yucer_pipeline.line_discount_approval",
  // yucer_field, added by incr/0004. Evidence is frozen: a correction is a new
  // row carrying corrects_interaction_id, never an edit of the original.
  "yucer_field.interaction",
  "yucer_field.interaction_participant",
  // incr/0032. Why a milestone moved is a history, not a state. A change record
  // that can be edited is a note; this one has no UPDATE and no DELETE grant,
  // so a correction is a new row like everything else in this list.
  "yucer_delivery.milestone_change",
  // incr/0078. A renewal outcome is what somebody decided at the time; a
  // correction is a new row.
  "yucer_delivery.renewal_event",
  // incr/0079. A health snapshot is what the rules said at that moment - the
  // only honest record of a past score, since its inputs are overwritten.
  "yucer_core.account_health_snapshot",
  // incr/0033. Why something left the funnel is a record of somebody's
  // account at the time, not a field to be tidied later. DELETE is granted on
  // it for exactly one case - a hard-deleted lead takes its exit rows with it -
  // and that is a deletion, not an update.
  "yucer_pipeline.funnel_exit",
  // incr/0073. A coverage snapshot is a point-in-time aggregate, not a state.
  "yucer_gtm.segment_coverage_snapshot",
  // incr/0074. Same discipline for territory attainment.
  "yucer_gtm.territory_attainment_snapshot",
  // incr/0085. 购买证据槽 - versions, not overwrites: the review has to
  // answer when we learned how they decide.
  "yucer_pipeline.opportunity_evidence",
  // incr/0084. What a deal claimed and when it changed its mind - a
  // correction is a new row, never an edit (声明变更日志, YC-065 R2).
  "yucer_pipeline.opportunity_claim_event",
  // incr/0094. Who is competing on a deal - versions, like 0085 evidence: a
  // rival dropping out is a new row (present = false), never an edit.
  "yucer_pipeline.opportunity_competitor",
  // incr/0083. A generation is what the model said for one fingerprint; a
  // stale one is evicted (DELETE), never rewritten.
  "yucer_agent.agent_briefing",
];

/**
 * Tables the service role may only READ - no UPDATE and no INSERT either.
 *
 * A THIRD CATEGORY, added 2026-09-08 with the administrative divisions. The
 * guard used to sort every table into two: writable, or append-only. A table
 * granted nothing but SELECT fell into the second and read as "the application
 * may add rows but not edit them", which is the opposite of what its grant
 * says. Reference data is not appended to by a running application - which
 * provinces China has is not a decision this product makes at runtime, and a
 * row arrives only from the next increment.
 */
export const READ_ONLY_TABLES: readonly string[] = [
  // incr/0110 revokes INSERT as well as UPDATE/DELETE; events use controlled functions.
  "yucer_gtm.strategy_plan_event",
  // incr/0140. Migration-owned former strategy numbers; application reads only.
  "yucer_gtm.strategy_number_alias",
  // incr/0038. 3,611 rows of continent / country / province / city / county,
  // generated from pinned sources. The service role selects them; nothing in
  // the product writes them.
  "yucer_ref.admin_division",
  // incr/0045. 预置方案 - the carves a workspace adopts as a start, and the
  // by-unit ones derived from admin_division. The service reads; a carve
  // changes by increment (owner: 不容许代码写死 - data, not constants).
  "yucer_ref.market_carve",
  "yucer_ref.market_carve_division",
  "yucer_ref.market_carve_member",
  // incr/0051. 组织模版 - the three organisations a workspace starts from
  // (集团型大公司 / 中规模全国公司 / 小规模简单团队). The service reads; a
  // template changes by increment, like a carve.
  "yucer_ref.org_template",
  "yucer_ref.org_template_unit",
];

const APPEND_ONLY = new Set(APPEND_ONLY_TABLES);
const READ_ONLY = new Set(READ_ONLY_TABLES);

/** camelCase (Prisma field) -> snake_case (DDL column). */
export function toSnakeCase(field: string): string {
  return field.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
}

export function isAppendOnly(table: string): boolean {
  return APPEND_ONLY.has(table);
}

/** Reference data: readable, never written by the application. */
export function isReadOnly(table: string): boolean {
  return READ_ONLY.has(table);
}

export function writableColumns(table: string): readonly string[] {
  return WRITABLE_COLUMNS[table] ?? [];
}

/**
 * WHY a particular column is frozen, in the rule layer's own words.
 *
 * These sentences arrived here on 2026-08-31 from six separate guards -
 * assertNoFrozenOpportunityKeys, assertNoFrozenLeadKeys, assertEvidenceUnchanged,
 * assertProposalUnchanged, assertSequenceUnchanged, assertScopeUnchanged - each
 * of which refused a patch touching one of these columns. Every one of those
 * columns is already absent from WRITABLE_COLUMNS, so assertWritable already
 * refused all of them; the guards were a second answer to a question this
 * module answers (ADR-023's shape), and the wired guard found them because
 * nothing but their own tests ever called them.
 *
 * They were kept for one batch rather than deleted, because they had something
 * the generic refusal does not: the REASON. "Rewriting evidence is fabricating
 * it" says more than "this column has no UPDATE grant". Deleting them outright
 * would have removed the duplication by throwing away the knowledge. This map
 * is the knowledge, moved to the one place that already does the checking.
 *
 * THE CODE DOES NOT CHANGE - it stays `column_not_writable`. A violation's
 * message is written for the rule layer's own reader and is ASCII English by
 * construction; the sentence a member sees comes from the code, through the
 * message dictionary (TD-010). Emitting six new codes would mean six new
 * dictionary entries per locale for refusals no interface is meant to render
 * differently. The reason belongs in the message, which is exactly where those
 * six guards had it.
 *
 * Keyed `schema.table.column`, snake_case, and asserted against both the mirror
 * and the DDL: a reason naming a column that is writable would never fire, and
 * one naming a column that does not exist would be a comment pretending to be
 * a rule.
 */
export const FROZEN_COLUMN_REASON: Record<string, string> = {
  // Attribution: the record of where demand came from, computed once at
  // creation from facts. Editable attribution is credit for revenue
  // reassignable after everyone can see which allocation pays better.
  "yucer_pipeline.opportunity.account_id":
    "whose deal this is was settled at creation; a different customer is a different deal",
  "yucer_pipeline.opportunity.campaign_id":
    "where this deal came from is the attribution record; correcting it is a db-init data correction, where it leaves a trace",
  "yucer_pipeline.opportunity.source_project_id":
    "which project this renews is the same kind of fact as which campaign produced it",
  "yucer_pipeline.lead.signal_id":
    "the evidence this lead came from is its lineage, not a field",
  "yucer_pipeline.lead.campaign_id":
    "the campaign this lead was inherited from is the attribution record",

  // Evidence: what was observed. Editing it is not correcting a record, it is
  // changing what the record says happened.
  "yucer_pipeline.signal.source": "evidence is frozen after creation; rewriting evidence is fabricating it",
  "yucer_pipeline.signal.source_ref": "evidence is frozen after creation; rewriting evidence is fabricating it",
  "yucer_pipeline.signal.signal_type": "evidence is frozen after creation; rewriting evidence is fabricating it",
  "yucer_pipeline.signal.subject": "evidence is frozen after creation; rewriting evidence is fabricating it",
  "yucer_pipeline.signal.payload": "evidence is frozen after creation; rewriting evidence is fabricating it",
  "yucer_pipeline.signal.detected_at": "evidence is frozen after creation; rewriting evidence is fabricating it",

  // The model's own record. ADR-003: the copilot proposes, a human decides -
  // and what it proposed has to still be readable after the decision.
  "yucer_agent.agent_action.payload":
    "this records what the model recommended at the time; a revised recommendation is a new proposal",
  "yucer_agent.agent_action.rationale":
    "this records why the model recommended it; a revised rationale is a new proposal",
  "yucer_agent.agent_action.confidence":
    "this records how sure the model was at the time; editing it rewrites the basis a person decided on",

  // Identity tuples: the row IS its key, so changing the key means a different
  // row rather than an edited one.
  "yucer_delivery.revenue_schedule.sequence":
    "sequence is part of the row identity; reordering instalments means writing new rows",
  "yucer_gtm.sales_target.period":
    "a target's scope is its identity; a different scope is a different target",
  "yucer_gtm.sales_target.scope_type":
    "a target's scope is its identity; a different scope is a different target",
  "yucer_gtm.sales_target.territory_id":
    "a target's scope is its identity; a different scope is a different target",
  "yucer_gtm.sales_target.owner_sub":
    "a target's scope is its identity; a different scope is a different target",
  "yucer_gtm.sales_target.metric":
    "a target's scope is its identity; a different scope is a different target",
};

/**
 * Assert a patch only touches columns the service role may write.
 *
 * Field names are accepted in either style: adapters build patches in Prisma's
 * camelCase, and the DDL speaks snake_case. Checking both here means a caller
 * never has to convert, and never has a reason to skip the check.
 *
 * An unknown table is an ERROR rather than a pass. A typo in a table name that
 * silently allowed every column would defeat the whole point of this module.
 */
export function assertWritable(table: string, patch: Record<string, unknown>): RuleResult<true> {
  if (isAppendOnly(table)) {
    const keys = Object.keys(patch);
    if (keys.length === 0) return ok(true);
    return fail(
      violation(
        "append_only_table",
        `${table} is append-only and has no UPDATE grant; record a correction as a new row`,
        keys[0],
      ),
    );
  }

  const allowed = WRITABLE_COLUMNS[table];
  if (!allowed) {
    return fail(
      violation("unknown_table", `${table} is not in the column-lock mirror; check the table name`, "table"),
    );
  }

  const allowedSet = new Set(allowed);
  const offending = Object.keys(patch).filter((k) => !allowedSet.has(k) && !allowedSet.has(toSnakeCase(k)));
  if (offending.length === 0) return ok(true);

  return {
    ok: false,
    violations: offending.map((k) => {
      const column = toSnakeCase(k);
      const why = FROZEN_COLUMN_REASON[`${table}.${column}`];
      return violation(
        "column_not_writable",
        why
          ? `${table}.${column} has no UPDATE grant: ${why}`
          : `${table}.${column} has no UPDATE grant; writing it fails with permission denied at the database`,
        k,
      );
    }),
  };
}

/**
 * Strip a patch down to what is actually writable, reporting what was dropped.
 *
 * For paths that legitimately receive a wide object (a form post, a copilot
 * proposal payload) and should apply the safe subset rather than fail whole.
 */
export function pickWritable(
  table: string,
  patch: Record<string, unknown>,
): { patch: Record<string, unknown>; dropped: string[] } {
  if (isAppendOnly(table)) return { patch: {}, dropped: Object.keys(patch) };
  const allowed = new Set(WRITABLE_COLUMNS[table] ?? []);
  const out: Record<string, unknown> = {};
  const dropped: string[] = [];
  for (const [k, v] of Object.entries(patch)) {
    if (allowed.has(k) || allowed.has(toSnakeCase(k))) out[k] = v;
    else dropped.push(k);
  }
  return { patch: out, dropped };
}
