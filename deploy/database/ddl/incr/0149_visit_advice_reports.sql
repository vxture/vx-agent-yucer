-- Formal business-only advice snapshots and explicit publication receipts.
BEGIN;
CREATE TABLE IF NOT EXISTS yucer_field.visit_advice_report (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  visit_id UUID NOT NULL,
  account_id UUID NOT NULL REFERENCES yucer_core.account(id),
  capability VARCHAR(32) NOT NULL CHECK(capability IN ('account.visit.prepare','account.visit.review')),
  run_id UUID NOT NULL,
  visit_revision INTEGER NOT NULL CHECK(visit_revision>0),
  plan_revision_id UUID,
  feedback_revision_id UUID,
  source_fingerprint VARCHAR(64) NOT NULL CHECK(source_fingerprint ~ '^[a-f0-9]{64}$'),
  opportunity_ids UUID[] NOT NULL DEFAULT '{}',
  input JSONB NOT NULL CHECK(jsonb_typeof(input)='object'),
  content JSONB NOT NULL CHECK(jsonb_typeof(content)='object'),
  model_codes TEXT[] NOT NULL DEFAULT '{}',
  created_by_sub VARCHAR(128) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT visit_advice_run_key UNIQUE(workspace_id,run_id),
  CONSTRAINT visit_advice_scope_key UNIQUE(id,visit_id,workspace_id),
  CONSTRAINT visit_advice_visit_fk FOREIGN KEY(visit_id,workspace_id) REFERENCES yucer_field.visit(id,workspace_id),
  CONSTRAINT visit_advice_plan_fk FOREIGN KEY(plan_revision_id,visit_id,workspace_id) REFERENCES yucer_field.visit_plan_revision(id,visit_id,workspace_id),
  CONSTRAINT visit_advice_feedback_fk FOREIGN KEY(feedback_revision_id,visit_id,workspace_id) REFERENCES yucer_field.visit_feedback_revision(id,visit_id,workspace_id),
  CONSTRAINT visit_advice_author_fk FOREIGN KEY(workspace_id,created_by_sub) REFERENCES local_authz.member(workspace_id,sub)
);
CREATE INDEX visit_advice_visit_recent ON yucer_field.visit_advice_report(workspace_id,visit_id,created_at);
CREATE INDEX visit_advice_account_recent ON yucer_field.visit_advice_report(workspace_id,account_id,created_at);

CREATE TABLE IF NOT EXISTS yucer_field.visit_advice_publication (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  visit_id UUID NOT NULL,
  account_id UUID NOT NULL REFERENCES yucer_core.account(id),
  report_id UUID NOT NULL,
  target_opportunity_id UUID REFERENCES yucer_pipeline.opportunity(id),
  block_ids TEXT[] NOT NULL DEFAULT '{}',
  content JSONB NOT NULL CHECK(jsonb_typeof(content)='object'),
  source_fingerprint VARCHAR(64) NOT NULL CHECK(source_fingerprint ~ '^[a-f0-9]{64}$'),
  actor_sub VARCHAR(128) NOT NULL,
  request_id UUID NOT NULL,
  request_hash VARCHAR(64) NOT NULL CHECK(request_hash ~ '^[a-f0-9]{64}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT visit_advice_publication_request_key UNIQUE(workspace_id,actor_sub,request_id),
  CONSTRAINT visit_advice_publication_report_fk FOREIGN KEY(report_id,visit_id,workspace_id) REFERENCES yucer_field.visit_advice_report(id,visit_id,workspace_id),
  CONSTRAINT visit_advice_publication_actor_fk FOREIGN KEY(workspace_id,actor_sub) REFERENCES local_authz.member(workspace_id,sub)
);
CREATE INDEX visit_advice_publication_account ON yucer_field.visit_advice_publication(workspace_id,account_id,created_at);
CREATE INDEX visit_advice_publication_opportunity ON yucer_field.visit_advice_publication(workspace_id,target_opportunity_id,created_at);

CREATE FUNCTION yucer_field.guard_visit_advice_report() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v yucer_field.visit; p yucer_field.visit_plan_revision; f yucer_field.visit_feedback_revision; target UUID; n INTEGER;
BEGIN
  SELECT * INTO STRICT v FROM yucer_field.visit WHERE id=NEW.visit_id AND workspace_id=NEW.workspace_id FOR UPDATE;
  IF v.account_id<>NEW.account_id OR v.status='cancelled' OR NEW.visit_revision<>v.revision THEN RAISE EXCEPTION 'visit_advice_source_changed'; END IF;
  IF NEW.plan_revision_id IS NOT NULL THEN SELECT * INTO STRICT p FROM yucer_field.visit_plan_revision WHERE id=NEW.plan_revision_id AND visit_id=v.id AND workspace_id=v.workspace_id; END IF;
  IF NEW.capability='account.visit.prepare' THEN
    IF NEW.feedback_revision_id IS NOT NULL OR NEW.plan_revision_id IS DISTINCT FROM v.current_plan_id THEN RAISE EXCEPTION 'visit_advice_source_changed'; END IF;
  ELSE
    IF NEW.feedback_revision_id IS NULL OR NEW.feedback_revision_id IS DISTINCT FROM v.latest_feedback_id THEN RAISE EXCEPTION 'visit_advice_source_changed'; END IF;
    SELECT * INTO STRICT f FROM yucer_field.visit_feedback_revision WHERE id=NEW.feedback_revision_id AND visit_id=v.id AND workspace_id=v.workspace_id;
    IF NEW.plan_revision_id IS DISTINCT FROM f.plan_revision_id THEN RAISE EXCEPTION 'visit_advice_source_changed'; END IF;
  END IF;
  IF NEW.content->>'schemaVersion' IS DISTINCT FROM '1' OR NEW.content->>'capability' IS DISTINCT FROM NEW.capability OR
    NEW.content->>'visitId' IS DISTINCT FROM NEW.visit_id::TEXT OR NEW.content->>'accountId' IS DISTINCT FROM NEW.account_id::TEXT OR
    NEW.content->>'planRevision' IS DISTINCT FROM p.revision::TEXT OR NEW.content->>'feedbackRevision' IS DISTINCT FROM f.revision::TEXT OR
    jsonb_typeof(NEW.content->'blocks') IS DISTINCT FROM 'array' OR NEW.input->>'workspaceId' IS DISTINCT FROM NEW.workspace_id::TEXT OR
    NEW.input->>'visitId' IS DISTINCT FROM NEW.visit_id::TEXT OR NEW.input->'account'->>'id' IS DISTINCT FROM NEW.account_id::TEXT THEN RAISE EXCEPTION 'visit_advice_invalid_snapshot'; END IF;
  SELECT count(DISTINCT value) INTO n FROM unnest(NEW.opportunity_ids) value;
  IF n<>cardinality(NEW.opportunity_ids) THEN RAISE EXCEPTION 'visit_advice_duplicate_scope'; END IF;
  FOREACH target IN ARRAY NEW.opportunity_ids LOOP
    IF NOT EXISTS(SELECT 1 FROM yucer_pipeline.opportunity WHERE id=target AND workspace_id=v.workspace_id AND account_id=v.account_id AND deleted_at IS NULL) OR
      (NOT EXISTS(SELECT 1 FROM yucer_field.visit_opportunity_scope WHERE plan_revision_id=NEW.plan_revision_id AND opportunity_id=target AND workspace_id=v.workspace_id) AND
       NOT EXISTS(SELECT 1 FROM yucer_field.visit_feedback_scope WHERE feedback_revision_id=NEW.feedback_revision_id AND opportunity_id=target AND workspace_id=v.workspace_id)) THEN RAISE EXCEPTION 'visit_advice_invalid_scope'; END IF;
  END LOOP;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_visit_advice_report BEFORE INSERT ON yucer_field.visit_advice_report FOR EACH ROW EXECUTE FUNCTION yucer_field.guard_visit_advice_report();

CREATE FUNCTION yucer_field.visit_advice_projection(original JSONB, selected_ids TEXT[], target UUID) RETURNS JSONB LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE projected JSONB; selected_blocks JSONB; goals TEXT[]; opportunities TEXT[]; category TEXT; findings JSONB;
BEGIN
  SELECT coalesce(jsonb_agg(value ORDER BY ord),'[]'::jsonb) INTO selected_blocks FROM jsonb_array_elements(original->'blocks') WITH ORDINALITY AS block(value,ord) WHERE value->>'id'=ANY(selected_ids);
  SELECT coalesce(array_agg(value->>'goalId'),'{}') INTO goals FROM jsonb_array_elements(selected_blocks);
  SELECT coalesce(array_agg(value->>'opportunityId'),'{}') INTO opportunities FROM jsonb_array_elements(selected_blocks);
  projected:=jsonb_set(original,'{blocks}',selected_blocks);
  IF original->>'capability'='account.visit.review' THEN
    FOREACH category IN ARRAY ARRAY['positive','gaps','mistakes','uncertain','actions'] LOOP
      SELECT coalesce(jsonb_agg(value ORDER BY ord),'[]'::jsonb) INTO findings FROM jsonb_array_elements(original->category) WITH ORDINALITY AS item(value,ord)
        WHERE (target IS NULL OR value->>'opportunityId'=target::TEXT) AND
          ((value->>'goalId' IS NULL AND (jsonb_array_length(selected_blocks)=0 OR value->>'opportunityId' IS NULL OR value->>'opportunityId'=ANY(opportunities))) OR value->>'goalId'=ANY(goals));
      projected:=jsonb_set(projected,ARRAY[category],findings);
    END LOOP;
  END IF;
  RETURN projected;
END $$;
CREATE FUNCTION yucer_field.guard_visit_advice_publication() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE r yucer_field.visit_advice_report; v yucer_field.visit; n INTEGER;
BEGIN
  SELECT * INTO STRICT r FROM yucer_field.visit_advice_report WHERE id=NEW.report_id AND visit_id=NEW.visit_id AND workspace_id=NEW.workspace_id;
  SELECT * INTO STRICT v FROM yucer_field.visit WHERE id=NEW.visit_id AND workspace_id=NEW.workspace_id FOR UPDATE;
  IF NEW.account_id<>r.account_id OR NEW.source_fingerprint<>r.source_fingerprint OR
    (r.capability='account.visit.prepare' AND r.plan_revision_id IS DISTINCT FROM v.current_plan_id) OR
    (r.capability='account.visit.review' AND r.feedback_revision_id IS DISTINCT FROM v.latest_feedback_id) THEN RAISE EXCEPTION 'visit_advice_source_changed'; END IF;
  SELECT count(DISTINCT value) INTO n FROM unnest(NEW.block_ids) value;
  IF n<>cardinality(NEW.block_ids) OR (n=0 AND jsonb_array_length(r.content->'blocks')>0) THEN RAISE EXCEPTION 'visit_advice_invalid_selection'; END IF;
  IF NEW.target_opportunity_id IS NOT NULL AND (NOT NEW.target_opportunity_id=ANY(r.opportunity_ids) OR
    NOT EXISTS(SELECT 1 FROM yucer_pipeline.opportunity WHERE id=NEW.target_opportunity_id AND workspace_id=r.workspace_id AND account_id=r.account_id AND deleted_at IS NULL)) THEN RAISE EXCEPTION 'visit_advice_invalid_scope'; END IF;
  IF EXISTS(SELECT 1 FROM unnest(NEW.block_ids) selected_id WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(r.content->'blocks') block WHERE block->>'id'=selected_id AND (NEW.target_opportunity_id IS NULL OR block->>'opportunityId'=NEW.target_opportunity_id::TEXT))) THEN RAISE EXCEPTION 'visit_advice_invalid_selection'; END IF;
  IF NEW.content IS DISTINCT FROM yucer_field.visit_advice_projection(r.content,NEW.block_ids,NEW.target_opportunity_id) THEN RAISE EXCEPTION 'visit_advice_publication_not_copy'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_visit_advice_publication BEFORE INSERT ON yucer_field.visit_advice_publication FOR EACH ROW EXECUTE FUNCTION yucer_field.guard_visit_advice_publication();

GRANT SELECT, INSERT ON yucer_field.visit_advice_report TO yucer_svc;
GRANT SELECT, INSERT ON yucer_field.visit_advice_publication TO yucer_svc;
REVOKE UPDATE, DELETE ON yucer_field.visit_advice_report FROM yucer_svc;
REVOKE UPDATE, DELETE ON yucer_field.visit_advice_publication FROM yucer_svc;
COMMIT;

