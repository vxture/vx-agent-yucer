-- Column-level UPDATE whitelist (governance section 7). REVOKE table UPDATE, then
-- GRANT only the writable columns. Anchor columns (id, *_id reference keys,
-- created_at) are never writable. Append-only / link tables get no UPDATE at all.
-- Adding a writable column requires updating this whitelist, or the service write
-- fails with permission denied.

-- --- vx_provision ---
REVOKE UPDATE ON vx_provision.app_instance FROM yucer_svc;
GRANT UPDATE (status, env, provisioned_at, updated_at)
  ON vx_provision.app_instance TO yucer_svc;

-- webhook_delivery: append-only idempotency ledger -> no UPDATE.
REVOKE UPDATE ON vx_provision.webhook_delivery FROM yucer_svc;

REVOKE UPDATE ON vx_provision.provision_seq FROM yucer_svc;
GRANT UPDATE (last_seq, updated_at)
  ON vx_provision.provision_seq TO yucer_svc;

-- --- local_authz ---
REVOKE UPDATE ON local_authz.member FROM yucer_svc;
GRANT UPDATE (display_name, avatar_hash, status, updated_at)
  ON local_authz.member TO yucer_svc;

-- role / permission catalogs are seeded via db-init, not mutated at runtime.
REVOKE UPDATE ON local_authz.role FROM yucer_svc;
REVOKE UPDATE ON local_authz.permission FROM yucer_svc;

-- link tables: insert/delete only.
REVOKE UPDATE ON local_authz.member_role FROM yucer_svc;
REVOKE UPDATE ON local_authz.role_permission FROM yucer_svc;
-- local_authz.workspace_role and workspace_role_permission are created by
-- incr/0046 and carry their own locks there: workspace_role allows UPDATE on
-- (name, sort_order, updated_at) - never role_code - and the link table none.
-- Since 0046, role / role_permission above are the PRESETS a workspace is
-- materialised from; member_role.role_id names a workspace_role row.

-- --- local_usage ---
-- raw: the flush job flips `flushed`; nothing else is mutable.
REVOKE UPDATE ON local_usage.raw FROM yucer_svc;
GRANT UPDATE (flushed) ON local_usage.raw TO yucer_svc;

REVOKE UPDATE ON local_usage.checkpoint FROM yucer_svc;
GRANT UPDATE (flushed_at) ON local_usage.checkpoint TO yucer_svc;

-- ###########################################################################
-- PRODUCT DOMAIN COLUMN LOCKS (yucer)
--
-- Three rules decide whether a domain column appears below:
--   1. Anchors are never writable: id, workspace_id, *_no / *_code business
--      numbers, created_at.
--   2. ATTRIBUTION keys captured at creation are never writable - they are the
--      record of where demand came from: lead.signal_id, lead.campaign_id,
--      opportunity.campaign_id, opportunity.account_id, and every evidence
--      column on signal (source, source_ref, signal_type, subject, payload,
--      detected_at). PLANNING keys that reflect current ownership
--      (opportunity.plan_id / territory_id / owner_sub) stay writable.
--   3. Append-only tables get no UPDATE at all: account_relation,
--      opportunity_stage_event, forecast_snapshot, agent_message. A correction
--      is a new row, never an in-place edit.
--
-- Adding a writable domain column requires adding it here, or the service write
-- fails with permission denied.
-- ###########################################################################

-- --- yucer_core ---
-- `province` is NOT listed here and must not be: incr/0035 adds that column,
-- and this file runs BEFORE incr/*, so naming it would grant on a column that
-- does not exist yet and kill db-init on a fresh database. Its grant ships
-- inside the increment. check-incr-grants.mjs enforces exactly this.
--
-- BASELINE SHAPE ONLY. The mirror case bit on 2026-09-10: db-init re-applies
-- 00 / 97 / 98 before the increments on EVERY run, and incr/0040 has dropped
-- `industry` - so on a database already past 0040 this grant named a column
-- that no longer exists and the second production db-init ever run died
-- here (run 34517329962). 0040 restates the whole account grant right after
-- dropping the column, so on such a database this statement has nothing to
-- say; it runs only while the column is still there. Same guard on the two
-- statements below that an increment later reshapes.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'yucer_core' AND table_name = 'account' AND column_name = 'industry') THEN
    REVOKE UPDATE ON yucer_core.account FROM yucer_svc;
    GRANT UPDATE (name, industry, region, segment_code, owner_sub, health_score, status, updated_at, deleted_at)
      ON yucer_core.account TO yucer_svc;
  END IF;
END $$;

-- incr/0026 renames contact to person and restates its grant; this runs only
-- while the table still carries the baseline name.
DO $$
BEGIN
  IF to_regclass('yucer_core.contact') IS NOT NULL THEN
    REVOKE UPDATE ON yucer_core.contact FROM yucer_svc;
    GRANT UPDATE (name, title, department, decision_role, influence, status, updated_at, deleted_at)
      ON yucer_core.contact TO yucer_svc;
  END IF;
END $$;

-- account_relation: append-only graph edge -> no UPDATE.
REVOKE UPDATE ON yucer_core.account_relation FROM yucer_svc;

-- --- yucer_gtm ---
-- Strategy selection tables are created and locked by incr/0107 and 0108 (no UPDATE).
REVOKE UPDATE ON yucer_gtm.strategy_plan FROM yucer_svc;
GRANT UPDATE (name, period, objective, owner_sub, status, approved_at, updated_at)
  ON yucer_gtm.strategy_plan TO yucer_svc;

REVOKE UPDATE ON yucer_gtm.market_segment FROM yucer_svc;
GRANT UPDATE (name, criteria, priority, status, updated_at)
  ON yucer_gtm.market_segment TO yucer_svc;

REVOKE UPDATE ON yucer_gtm.territory FROM yucer_svc;
GRANT UPDATE (name, parent_id, owner_sub, status, updated_at)
  ON yucer_gtm.territory TO yucer_svc;
-- `regions` is NOT here, and belongs to increment 0017 for the same reason
-- engagement_type belongs to 0018: this file runs BEFORE incr/, so granting a
-- column an increment has yet to add fails with "column does not exist" and
-- takes the whole apply down. The increment carries the full GRANT for its
-- table; this stays the pre-increment baseline.
-- yucer_gtm.org_unit_kind / org_unit / org_unit_member are created by
-- incr/0051 and carry their own locks there: a kind allows UPDATE on
-- (name, sort_order, updated_at), a unit on (name, kind_id, parent_id,
-- leader_sub, sort_order, updated_at) - never a code. A placement
-- (org_unit_member) became a PAIR in incr/0053: UPDATE revoked, one person in
-- several units. yucer_ref.org_template / org_template_unit are SELECT only.
-- yucer_gtm.territory_unit / territory_division are created by incr/0052 as
-- pairs: insert and delete, no UPDATE at all. `regions` above stays granted
-- and is no longer written since 0052 - the names are derived from the link.
-- yucer_gtm.org_unit_division is created by incr/0055 as the same kind of
-- pair: insert and delete, no UPDATE - a department's direct 大区 link.

-- sales_target: the scope tuple (period, scope_type, territory_id, owner_sub,
-- metric) is the row identity -> immutable; only the number and state move.
REVOKE UPDATE ON yucer_gtm.sales_target FROM yucer_svc;
GRANT UPDATE (plan_id, target_amount, currency, status, updated_at)
  ON yucer_gtm.sales_target TO yucer_svc;

REVOKE UPDATE ON yucer_gtm.campaign FROM yucer_svc;
GRANT UPDATE (name, plan_id, segment_id, channel, budget_amount, currency, owner_sub,
              starts_at, ends_at, status, updated_at)
  ON yucer_gtm.campaign TO yucer_svc;

REVOKE UPDATE ON yucer_gtm.campaign_execution FROM yucer_svc;
GRANT UPDATE (title, action_type, assignee_sub, due_at, status, updated_at)
  ON yucer_gtm.campaign_execution TO yucer_svc;

-- --- yucer_pipeline ---
-- signal: evidence is immutable. Only the resolution (matched account, score,
-- lifecycle status) is writable.
REVOKE UPDATE ON yucer_pipeline.signal FROM yucer_svc;
GRANT UPDATE (account_id, score, status, updated_at)
  ON yucer_pipeline.signal TO yucer_svc;

-- lead: signal_id / campaign_id are the attribution record -> immutable.
-- incr/0144 adds subject, summary, contact_id, next_follow_up_on and restates
-- this grant in full. Keep the baseline grant valid before that increment.
REVOKE UPDATE ON yucer_pipeline.lead FROM yucer_svc;
GRANT UPDATE (company_name, contact_name, account_id, score, owner_sub, status,
              converted_opportunity_id, updated_at)
  ON yucer_pipeline.lead TO yucer_svc;

-- opportunity: account_id and campaign_id are anchors (whose deal, where it came
-- from); planning keys and the whole commercial state are writable.
-- WIDENED by incr/0034, which adds `requirement` and restates this grant in
-- full; the version here is the pre-0034 shape and is superseded on any
-- database that has applied it. Later restatements: incr/0067 (the two deal
-- type axes) and incr/0080 (customer_budget + who/when, 钱包份额).
REVOKE UPDATE ON yucer_pipeline.opportunity FROM yucer_svc;
GRANT UPDATE (name, plan_id, territory_id, owner_sub, stage, forecast_category,
              amount, currency, probability, expected_close_at, closed_at, status,
              updated_at, deleted_at)
  ON yucer_pipeline.opportunity TO yucer_svc;

-- opportunity_stage_event / forecast_snapshot: append-only journals -> no UPDATE.
REVOKE UPDATE ON yucer_pipeline.opportunity_stage_event FROM yucer_svc;
REVOKE UPDATE ON yucer_pipeline.forecast_snapshot FROM yucer_svc;

-- yucer_pipeline.stage_definition is created by incr/0057 and carries its own
-- locks there: stage_code is the anchor, name/sort_order/default_probability/
-- is_won/is_terminal are writable. opportunity.stage itself keeps the exact
-- grant it already has above (it was always writable) - 0058 only replaces
-- its CHECK constraint with a composite FK into this new table.

-- yucer_pipeline.deal_type is created by incr/0060 and carries its own locks
-- there: deal_type_code is the anchor, name/sort_order are writable. That same
-- increment adds opportunity.deal_type_id and restates opportunity's own
-- UPDATE grant again to include it - the version above is superseded a second
-- time on any database that has applied 0060.

-- incr/0039 drops `primary_reason` and restates this grant; baseline shape only.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns
              WHERE table_schema = 'yucer_pipeline' AND table_name = 'win_loss_review' AND column_name = 'primary_reason') THEN
    REVOKE UPDATE ON yucer_pipeline.win_loss_review FROM yucer_svc;
    GRANT UPDATE (outcome, primary_reason, competitor, lessons, reviewer_sub, reviewed_at, updated_at)
      ON yucer_pipeline.win_loss_review TO yucer_svc;
  END IF;
END $$;

-- --- yucer_delivery ---
REVOKE UPDATE ON yucer_delivery.project FROM yucer_svc;
GRANT UPDATE (name, manager_sub, contract_amount, currency, health, starts_at, ends_at,
              status, updated_at)
  ON yucer_delivery.project TO yucer_svc;
-- engagement_type is NOT here: 98 runs BEFORE incr/, so a column an increment
-- adds cannot be granted from this file - the grant fails with "column does
-- not exist" and takes the whole apply down with it. Increment 0018 carries
-- its own grant, which is the rule incr/README states and the reason every
-- column-adding increment re-states the full GRANT for its table.
-- contract_id is absent for the same reason: incr/0077 adds it and restates
-- this whole list, so on any database that has applied it the version above is
-- superseded.

-- yucer_delivery.contract and yucer_delivery.contract_line are created by
-- incr/0076 and carry their own grants there - 97 cannot grant on a table that
-- did not exist when it ran, and this file's REVOKE would kill db-init against
-- one. Frozen on contract: contract_no, account_id, opportunity_id,
-- renewed_from_contract_id. Frozen on contract_line: contract_id, product_id.

-- project_milestone.sequence is part of uidx_project_milestone_seq -> immutable.
-- WIDENED AND NARROWED AGAIN by incr/0032: the acceptance trio became writable,
-- and baseline_due_at deliberately did NOT - what was committed is not
-- editable, which is the whole point of having it. That increment restates
-- this GRANT in full; the version here is the pre-0032 shape and is superseded
-- on any database that has applied it.
REVOKE UPDATE ON yucer_delivery.project_milestone FROM yucer_svc;
GRANT UPDATE (name, due_at, completed_at, status, updated_at)
  ON yucer_delivery.project_milestone TO yucer_svc;

-- yucer_delivery.milestone_change is created by incr/0032 and carries its own
-- grants there, because 97 cannot grant on a table that did not exist when it
-- ran and this file's REVOKE would kill db-init against one. It is APPEND-ONLY:
-- SELECT and INSERT only, no UPDATE and no DELETE.

-- revenue_schedule.sequence is part of uidx_revenue_schedule_seq -> immutable.
REVOKE UPDATE ON yucer_delivery.revenue_schedule FROM yucer_svc;
GRANT UPDATE (milestone_id, planned_amount, actual_amount, currency, due_at, settled_at,
              status, updated_at)
  ON yucer_delivery.revenue_schedule TO yucer_svc;

-- --- yucer_agent ---
REVOKE UPDATE ON yucer_agent.agent_session FROM yucer_svc;
GRANT UPDATE (title, status, updated_at)
  ON yucer_agent.agent_session TO yucer_svc;

-- agent_message: append-only transcript -> no UPDATE.
REVOKE UPDATE ON yucer_agent.agent_message FROM yucer_svc;

-- agent_action: the proposal itself (payload, rationale, confidence) is the
-- model's record and is immutable; only the human decision and execution move.
REVOKE UPDATE ON yucer_agent.agent_action FROM yucer_svc;
GRANT UPDATE (status, decided_by_sub, decided_at, executed_at, updated_at)
  ON yucer_agent.agent_action TO yucer_svc;

REVOKE UPDATE ON yucer_agent.agent_playbook FROM yucer_svc;
GRANT UPDATE (name, trigger, content, version, status, updated_at)
  ON yucer_agent.agent_playbook TO yucer_svc;

-- yucer_field (interaction, interaction_participant, commitment) is NOT locked
-- here. Its locks live in incr/0004_field_evidence.sql alongside the CREATE
-- TABLE, because db-init applies 97 and 98 BEFORE incr/*, so a lock written in
-- this file would run against tables that do not exist yet.
--
-- The rule for any future increment that creates a table: carry its own grants
-- and its own locks. check-incr-grants.mjs enforces the grants half.

-- incr/0106 creates the planning aggregate tables after the baseline locks.
-- sales_plan: lock_version only; sales_plan_revision: content/edit_token/state
-- while draft. The controlled event function alone seals a version.
-- sales_plan_event, sales_plan_legacy_target and forecast_target_basis have no
-- UPDATE grant. Their DDL increment declares the grants and row guards.

-- incr/0114 creates product relationship tables after these baseline locks.
-- strategy_plan_product / strategy_plan_market_product / market_segment_product
-- carry their INSERT/DELETE-only grants and UPDATE revocations in that increment.

-- incr/0115 creates strategy_type after these baseline locks and grants
-- UPDATE only on name, description, theme, enabled, sort_order, updated_at.
-- It adds strategy_plan.strategy_type_code and grants its draft-only UPDATE;
-- configuration code and published strategy identity remain locked there.

-- 0116 grants product_code updates for UUID-based edits. Its versioned grant
-- also applies to existing workspaces when upgrading.

-- incr/0117 adds the writable account.segment_id UUID. The earlier
-- segment_code grant supports the previous app until a later cleanup.

-- incr/0118 adds the writable strategy_plan.strategy_type_id UUID for drafts.
-- The earlier strategy_type_code grant is used only by the compatibility path.

-- incr/0119 binds opportunity, stage history and exit criteria to stage
-- UUIDs inside triggers. The UUID columns have no independent UPDATE grant.
-- incr/0120 binds sales planning cancellation events to release UUIDs;
-- events remain append-only through the controlled recording function.
-- incr/0121 adds writable account.region_id. The old region label is retained
-- for compatibility and for historical names with no unambiguous match.

-- incr/0125 grants strategy_plan.result and strategy_option draft dictionaries.
-- incr/0122 grants strategy_plan.expectations for guarded draft updates.

-- incr/0123 strategic_result is append-only (SELECT/INSERT, no UPDATE or DELETE).

-- incr/0126 grants catalog-owned product and solution novelty.

-- incr/0141 first_published_at and publication_history_known are trigger-owned
-- publication facts on product/solution. Never grant their UPDATE to the app.

-- incr/0127 adds member.role_setup_complete and grants its UPDATE after creation.

-- Private memory tables do not exist on the baseline's first pass.
DO $$ BEGIN
  IF to_regclass('yucer_agent.agent_judgement_topic') IS NOT NULL THEN
    REVOKE UPDATE, DELETE ON yucer_agent.agent_judgement_topic FROM yucer_svc;
    GRANT UPDATE(basis_version,access_version,status,task_id,verified_at,revision,updated_at) ON yucer_agent.agent_judgement_topic TO yucer_svc;
  END IF;
  IF to_regclass('yucer_agent.agent_business_knowledge') IS NOT NULL THEN
    REVOKE UPDATE, DELETE ON yucer_agent.agent_business_knowledge FROM yucer_svc;
    GRANT UPDATE(title,text,kind,state,audience,member_subs,revision,updated_at) ON yucer_agent.agent_business_knowledge TO yucer_svc;
    REVOKE UPDATE, DELETE ON yucer_agent.agent_business_knowledge_revision FROM yucer_svc;
    REVOKE UPDATE, DELETE ON yucer_agent.agent_task_knowledge FROM yucer_svc;
  END IF;
  IF to_regclass('yucer_agent.agent_private_memory') IS NOT NULL THEN
    REVOKE UPDATE, DELETE ON yucer_agent.agent_private_memory FROM yucer_svc;
    GRANT UPDATE(text,kind,state,revision,updated_at) ON yucer_agent.agent_private_memory TO yucer_svc;
    REVOKE UPDATE, DELETE ON yucer_agent.agent_private_memory_revision FROM yucer_svc;
    REVOKE UPDATE, DELETE ON yucer_agent.agent_task_memory FROM yucer_svc;
  END IF;
END $$;

-- 0133 private task tables do not exist on the baseline's first pass.
DO $$ BEGIN
  IF to_regclass('yucer_agent.agent_task') IS NOT NULL THEN
    REVOKE UPDATE, DELETE ON yucer_agent.agent_task FROM yucer_svc;
    GRANT UPDATE (status, rule_version, revision, page, updated_at) ON yucer_agent.agent_task TO yucer_svc;
    REVOKE UPDATE, DELETE ON yucer_agent.agent_task_turn FROM yucer_svc;
    GRANT UPDATE (status, assistant_message_id, error_key, finished_at) ON yucer_agent.agent_task_turn TO yucer_svc;
    REVOKE UPDATE, DELETE ON yucer_agent.agent_task_reference FROM yucer_svc;
    REVOKE UPDATE, DELETE ON yucer_agent.agent_task_session FROM yucer_svc;
    REVOKE UPDATE, DELETE ON yucer_agent.agent_task_draft FROM yucer_svc;
    REVOKE UPDATE, DELETE ON yucer_agent.agent_task_checkpoint FROM yucer_svc;
  END IF;
END $$;

-- Global focus membership is independent of immutable annual commitments.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='yucer_core' AND table_name='account' AND column_name='is_focus') THEN
    GRANT UPDATE (is_focus) ON yucer_core.account TO yucer_svc;
  END IF;
END $$;
