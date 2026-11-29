-- Membership is a global customer designation; plans retain their commitments.
BEGIN;
ALTER TABLE yucer_core.account ADD COLUMN is_focus BOOLEAN NOT NULL DEFAULT FALSE;
COMMENT ON COLUMN yucer_core.account.is_focus IS 'Global focus roster membership, independent of annual targets and customer tier';
CREATE INDEX idx_account_focus ON yucer_core.account(workspace_id) WHERE is_focus AND deleted_at IS NULL;
GRANT UPDATE (is_focus) ON yucer_core.account TO yucer_svc;

-- Exactly one effective, non-cancelled release per non-closed plan. Neither
-- drafts, scheduled releases nor superseded historical versions seed the list.
WITH current_release AS (
  SELECT DISTINCT ON (e.workspace_id,e.plan_id) e.workspace_id,e.plan_id,e.revision_id
  FROM yucer_gtm.sales_plan_event e
  WHERE e.kind='release' AND e.recorded_at<=now() AND e.effective_at<=now()
    AND NOT EXISTS (SELECT 1 FROM yucer_gtm.sales_plan_event c
      WHERE c.workspace_id=e.workspace_id AND c.plan_id=e.plan_id AND c.recorded_at<=now()
        AND ((c.kind='cancel' AND c.related_event_no=e.event_no) OR c.kind='close'))
  ORDER BY e.workspace_id,e.plan_id,e.effective_at DESC,e.event_no DESC
), current_content AS (
  SELECT c.workspace_id,r.content FROM current_release c
  JOIN yucer_gtm.sales_plan_revision r ON r.id=c.revision_id AND r.workspace_id=c.workspace_id AND r.state='sealed'
), membership AS (
  SELECT c.workspace_id,item->>'accountId' AS account_id
  FROM current_content c, LATERAL jsonb_array_elements(COALESCE(c.content->'budgets','[]'::jsonb)) item
  WHERE NOT EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(c.content->'contributions','[]'::jsonb)) x WHERE x->>'budgetKey'=item->>'key')
    OR EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(c.content->'contributions','[]'::jsonb)) x,
      jsonb_array_elements(COALESCE(c.content->'regions','[]'::jsonb)) region
      WHERE x->>'budgetKey'=item->>'key' AND x->>'regionId'=region->>'id' AND region->>'included'='true')
  UNION
  SELECT c.workspace_id,item->>'accountId'
  FROM current_content c, LATERAL jsonb_array_elements(COALESCE(c.content->'actions','[]'::jsonb)) item
  WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(c.content->'regions','[]'::jsonb)) region
    WHERE region->>'id'=item->>'regionId' AND region->>'included'='true')
)
UPDATE yucer_core.account a SET is_focus=TRUE
WHERE a.deleted_at IS NULL AND EXISTS (
  SELECT 1 FROM membership m WHERE m.workspace_id=a.workspace_id AND m.account_id=a.id::text
);
COMMIT;
