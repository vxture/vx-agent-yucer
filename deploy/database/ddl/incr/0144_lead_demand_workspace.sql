-- Demand stays separate from company identity. Legacy unknowns remain NULL.
BEGIN;
ALTER TABLE yucer_pipeline.lead
  ADD COLUMN subject VARCHAR(160),
  ADD COLUMN summary VARCHAR(500),
  ADD COLUMN contact_id UUID REFERENCES yucer_core.person(id) ON DELETE SET NULL,
  ADD COLUMN next_follow_up_on DATE,
  ADD CONSTRAINT chk_lead_subject CHECK (subject IS NULL OR length(trim(subject)) > 0);

-- Check the current affiliation when choosing a contact, not on later lifecycle
-- writes: a person leaving the customer must not prevent closing the lead.
CREATE FUNCTION yucer_pipeline.check_lead_contact() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  IF NEW.contact_id IS NOT NULL AND (
    TG_OP = 'INSERT' OR NEW.contact_id IS DISTINCT FROM OLD.contact_id
    OR NEW.account_id IS DISTINCT FROM OLD.account_id
  ) AND NOT EXISTS (
    SELECT 1 FROM yucer_core.person p
    JOIN yucer_core.person_affiliation a ON a.person_id=p.id
    JOIN yucer_core.account c ON c.id=a.account_id
    WHERE p.id=NEW.contact_id AND p.workspace_id=NEW.workspace_id
      AND p.status='active' AND p.deleted_at IS NULL
      AND a.workspace_id=NEW.workspace_id AND a.account_id=NEW.account_id
      AND a.ended_at IS NULL AND c.workspace_id=NEW.workspace_id AND c.deleted_at IS NULL
  ) THEN
    RAISE EXCEPTION 'lead contact unavailable' USING ERRCODE = '23503';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER check_lead_contact BEFORE INSERT OR UPDATE OF contact_id, account_id
ON yucer_pipeline.lead FOR EACH ROW EXECUTE FUNCTION yucer_pipeline.check_lead_contact();
REVOKE ALL ON FUNCTION yucer_pipeline.check_lead_contact() FROM PUBLIC;
REVOKE UPDATE ON yucer_pipeline.lead FROM yucer_svc;
GRANT UPDATE (company_name, contact_name, account_id, score, owner_sub, status,
  converted_opportunity_id, updated_at, subject, summary, contact_id, next_follow_up_on)
  ON yucer_pipeline.lead TO yucer_svc;
CREATE INDEX idx_lead_follow_up ON yucer_pipeline.lead(workspace_id, next_follow_up_on)
  WHERE status IN ('new','working','qualified');
COMMIT;
