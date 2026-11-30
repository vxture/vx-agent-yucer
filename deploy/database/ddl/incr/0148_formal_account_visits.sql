-- Formal D4 visits. Private assistant tasks remain independent D8 records.
BEGIN;
CREATE TABLE IF NOT EXISTS yucer_field.visit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  account_id UUID NOT NULL REFERENCES yucer_core.account(id),
  visit_no VARCHAR(40) NOT NULL,
  subject VARCHAR(255) NOT NULL CHECK(length(trim(subject))>0),
  owner_sub VARCHAR(128) NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','scheduled','occurred','closed','cancelled')),
  revision INTEGER NOT NULL DEFAULT 1 CHECK(revision>0),
  current_plan_id UUID,
  confirmed_plan_id UUID,
  latest_feedback_id UUID,
  source_visit_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT visit_scope_key UNIQUE(id,workspace_id),
  CONSTRAINT visit_number_key UNIQUE(workspace_id,visit_no),
  CONSTRAINT visit_owner_fk FOREIGN KEY(workspace_id,owner_sub) REFERENCES local_authz.member(workspace_id,sub),
  CONSTRAINT visit_source_fk FOREIGN KEY(source_visit_id,workspace_id) REFERENCES yucer_field.visit(id,workspace_id)
);
CREATE INDEX visit_account_recent ON yucer_field.visit(workspace_id,account_id,updated_at DESC);

CREATE TABLE IF NOT EXISTS yucer_field.visit_plan_revision (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  visit_id UUID NOT NULL,
  revision INTEGER NOT NULL CHECK(revision>0),
  kind VARCHAR(16) NOT NULL CHECK(kind IN ('draft','confirmed')),
  confirms_revision_id UUID,
  content JSONB NOT NULL CHECK(jsonb_typeof(content)='object'),
  created_by_sub VARCHAR(128) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT visit_plan_scope_key UNIQUE(id,visit_id,workspace_id),
  CONSTRAINT visit_plan_revision_key UNIQUE(visit_id,revision),
  CONSTRAINT visit_plan_visit_fk FOREIGN KEY(visit_id,workspace_id) REFERENCES yucer_field.visit(id,workspace_id),
  CONSTRAINT visit_plan_confirms_fk FOREIGN KEY(confirms_revision_id,visit_id,workspace_id) REFERENCES yucer_field.visit_plan_revision(id,visit_id,workspace_id),
  CONSTRAINT visit_plan_author_fk FOREIGN KEY(workspace_id,created_by_sub) REFERENCES local_authz.member(workspace_id,sub),
  CONSTRAINT visit_plan_confirmation_check CHECK((kind='confirmed')=(confirms_revision_id IS NOT NULL))
);
CREATE TABLE IF NOT EXISTS yucer_field.visit_opportunity_scope (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  visit_id UUID NOT NULL,
  plan_revision_id UUID NOT NULL,
  opportunity_id UUID NOT NULL REFERENCES yucer_pipeline.opportunity(id),
  CONSTRAINT visit_plan_opportunity_key UNIQUE(plan_revision_id,opportunity_id),
  CONSTRAINT visit_scope_plan_fk FOREIGN KEY(plan_revision_id,visit_id,workspace_id) REFERENCES yucer_field.visit_plan_revision(id,visit_id,workspace_id)
);
CREATE INDEX visit_scope_opportunity ON yucer_field.visit_opportunity_scope(workspace_id,opportunity_id,visit_id);

CREATE TABLE IF NOT EXISTS yucer_field.visit_feedback_revision (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  visit_id UUID NOT NULL,
  revision INTEGER NOT NULL CHECK(revision>0),
  interaction_id UUID NOT NULL UNIQUE REFERENCES yucer_field.interaction(id),
  plan_revision_id UUID,
  corrects_feedback_id UUID UNIQUE,
  opportunity_ids UUID[] NOT NULL DEFAULT '{}' CHECK(cardinality(opportunity_ids)<=20),
  created_by_sub VARCHAR(128) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT visit_feedback_scope_key UNIQUE(id,visit_id,workspace_id),
  CONSTRAINT visit_feedback_revision_key UNIQUE(visit_id,revision),
  CONSTRAINT visit_feedback_visit_fk FOREIGN KEY(visit_id,workspace_id) REFERENCES yucer_field.visit(id,workspace_id),
  CONSTRAINT visit_feedback_plan_fk FOREIGN KEY(plan_revision_id,visit_id,workspace_id) REFERENCES yucer_field.visit_plan_revision(id,visit_id,workspace_id),
  CONSTRAINT visit_feedback_corrects_fk FOREIGN KEY(corrects_feedback_id,visit_id,workspace_id) REFERENCES yucer_field.visit_feedback_revision(id,visit_id,workspace_id),
  CONSTRAINT visit_feedback_author_fk FOREIGN KEY(workspace_id,created_by_sub) REFERENCES local_authz.member(workspace_id,sub)
);
CREATE UNIQUE INDEX visit_feedback_first ON yucer_field.visit_feedback_revision(visit_id) WHERE corrects_feedback_id IS NULL;
CREATE TABLE IF NOT EXISTS yucer_field.visit_feedback_scope (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  visit_id UUID NOT NULL,
  feedback_revision_id UUID NOT NULL,
  opportunity_id UUID NOT NULL REFERENCES yucer_pipeline.opportunity(id),
  CONSTRAINT visit_feedback_opportunity_key UNIQUE(feedback_revision_id,opportunity_id),
  CONSTRAINT visit_feedback_scope_fk FOREIGN KEY(feedback_revision_id,visit_id,workspace_id) REFERENCES yucer_field.visit_feedback_revision(id,visit_id,workspace_id)
);
CREATE INDEX visit_feedback_opportunity ON yucer_field.visit_feedback_scope(workspace_id,opportunity_id,visit_id);

CREATE TABLE IF NOT EXISTS yucer_field.visit_action (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  visit_id UUID NOT NULL,
  statement TEXT NOT NULL CHECK(length(trim(statement))>0 AND length(statement)<=2000),
  owner_sub VARCHAR(128) NOT NULL,
  due_at TIMESTAMPTZ NOT NULL,
  opportunity_id UUID REFERENCES yucer_pipeline.opportunity(id),
  plan_revision_id UUID,
  feedback_revision_id UUID,
  created_by_sub VARCHAR(128) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT visit_action_scope_key UNIQUE(id,visit_id,workspace_id),
  CONSTRAINT visit_action_basis CHECK((plan_revision_id IS NOT NULL)<>(feedback_revision_id IS NOT NULL)),
  CONSTRAINT visit_action_visit_fk FOREIGN KEY(visit_id,workspace_id) REFERENCES yucer_field.visit(id,workspace_id),
  CONSTRAINT visit_action_plan_fk FOREIGN KEY(plan_revision_id,visit_id,workspace_id) REFERENCES yucer_field.visit_plan_revision(id,visit_id,workspace_id),
  CONSTRAINT visit_action_feedback_fk FOREIGN KEY(feedback_revision_id,visit_id,workspace_id) REFERENCES yucer_field.visit_feedback_revision(id,visit_id,workspace_id),
  CONSTRAINT visit_action_owner_fk FOREIGN KEY(workspace_id,owner_sub) REFERENCES local_authz.member(workspace_id,sub),
  CONSTRAINT visit_action_author_fk FOREIGN KEY(workspace_id,created_by_sub) REFERENCES local_authz.member(workspace_id,sub)
);
CREATE TABLE IF NOT EXISTS yucer_field.visit_action_result (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  visit_id UUID NOT NULL,
  action_id UUID NOT NULL UNIQUE,
  result TEXT NOT NULL CHECK(length(trim(result))>0 AND length(result)<=10000),
  occurred_at TIMESTAMPTZ NOT NULL CHECK(occurred_at<=now()),
  created_by_sub VARCHAR(128) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT visit_action_result_scope_key UNIQUE(id,visit_id,workspace_id),
  CONSTRAINT visit_action_result_action_fk FOREIGN KEY(action_id,visit_id,workspace_id) REFERENCES yucer_field.visit_action(id,visit_id,workspace_id),
  CONSTRAINT visit_action_result_author_fk FOREIGN KEY(workspace_id,created_by_sub) REFERENCES local_authz.member(workspace_id,sub)
);

CREATE TABLE IF NOT EXISTS yucer_field.visit_command_receipt (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  actor_sub VARCHAR(128) NOT NULL,
  request_id UUID NOT NULL,
  request_hash VARCHAR(64) NOT NULL CHECK(request_hash ~ '^[a-f0-9]{64}$'),
  action VARCHAR(32) NOT NULL CHECK(action IN ('create','save_plan','confirm_plan','record_feedback','schedule_action','record_action_result')),
  visit_id UUID NOT NULL,
  revision INTEGER NOT NULL CHECK(revision>0),
  plan_revision_id UUID,
  feedback_revision_id UUID,
  action_id UUID,
  action_result_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT visit_request_key UNIQUE(workspace_id,actor_sub,request_id),
  CONSTRAINT visit_receipt_visit_fk FOREIGN KEY(visit_id,workspace_id) REFERENCES yucer_field.visit(id,workspace_id),
  CONSTRAINT visit_receipt_plan_fk FOREIGN KEY(plan_revision_id,visit_id,workspace_id) REFERENCES yucer_field.visit_plan_revision(id,visit_id,workspace_id),
  CONSTRAINT visit_receipt_feedback_fk FOREIGN KEY(feedback_revision_id,visit_id,workspace_id) REFERENCES yucer_field.visit_feedback_revision(id,visit_id,workspace_id),
  CONSTRAINT visit_receipt_action_fk FOREIGN KEY(action_id,visit_id,workspace_id) REFERENCES yucer_field.visit_action(id,visit_id,workspace_id),
  CONSTRAINT visit_receipt_result_fk FOREIGN KEY(action_result_id,visit_id,workspace_id) REFERENCES yucer_field.visit_action_result(id,visit_id,workspace_id),
  CONSTRAINT visit_receipt_actor_fk FOREIGN KEY(workspace_id,actor_sub) REFERENCES local_authz.member(workspace_id,sub)
);
ALTER TABLE yucer_field.visit ADD CONSTRAINT visit_current_plan_fk FOREIGN KEY(current_plan_id,id,workspace_id)
  REFERENCES yucer_field.visit_plan_revision(id,visit_id,workspace_id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE yucer_field.visit ADD CONSTRAINT visit_confirmed_plan_fk FOREIGN KEY(confirmed_plan_id,id,workspace_id)
  REFERENCES yucer_field.visit_plan_revision(id,visit_id,workspace_id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE yucer_field.visit ADD CONSTRAINT visit_latest_feedback_fk FOREIGN KEY(latest_feedback_id,id,workspace_id)
  REFERENCES yucer_field.visit_feedback_revision(id,visit_id,workspace_id) DEFERRABLE INITIALLY DEFERRED;

CREATE OR REPLACE FUNCTION yucer_field.guard_visit_identity() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM yucer_core.account a WHERE a.id=NEW.account_id AND a.workspace_id=NEW.workspace_id AND a.deleted_at IS NULL) THEN
    RAISE EXCEPTION 'visit_account_scope';
  END IF;
  IF NEW.source_visit_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM yucer_field.visit WHERE id=NEW.source_visit_id AND workspace_id=NEW.workspace_id AND account_id=NEW.account_id AND id<>NEW.id) THEN RAISE EXCEPTION 'visit_source_scope'; END IF;
  IF TG_OP='UPDATE' THEN
    IF NEW.id<>OLD.id OR NEW.workspace_id<>OLD.workspace_id OR NEW.account_id<>OLD.account_id OR NEW.owner_sub<>OLD.owner_sub OR NEW.visit_no<>OLD.visit_no OR NEW.created_at<>OLD.created_at OR NEW.source_visit_id IS DISTINCT FROM OLD.source_visit_id THEN
      RAISE EXCEPTION 'visit_identity_immutable';
    END IF;
    IF NEW.revision<>OLD.revision+1 THEN RAISE EXCEPTION 'visit_revision_conflict'; END IF;
    IF OLD.latest_feedback_id IS NOT NULL AND (NEW.current_plan_id IS DISTINCT FROM OLD.current_plan_id OR NEW.confirmed_plan_id IS DISTINCT FROM OLD.confirmed_plan_id) THEN RAISE EXCEPTION 'visit_plan_frozen'; END IF;
    IF OLD.status IN ('closed','cancelled') AND NEW.status<>OLD.status THEN RAISE EXCEPTION 'visit_finished'; END IF;
    IF OLD.status='occurred' AND NEW.status NOT IN ('occurred','closed') THEN RAISE EXCEPTION 'visit_already_occurred'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_visit_identity BEFORE INSERT OR UPDATE ON yucer_field.visit FOR EACH ROW EXECUTE FUNCTION yucer_field.guard_visit_identity();

CREATE OR REPLACE FUNCTION yucer_field.guard_visit_opportunity() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM yucer_field.visit v JOIN yucer_pipeline.opportunity o ON o.account_id=v.account_id AND o.workspace_id=v.workspace_id
    WHERE v.id=NEW.visit_id AND v.workspace_id=NEW.workspace_id AND o.id=NEW.opportunity_id AND o.deleted_at IS NULL) THEN
    RAISE EXCEPTION 'visit_opportunity_scope';
  END IF;
  IF TG_TABLE_NAME='visit_opportunity_scope' THEN
    IF NOT EXISTS(SELECT 1 FROM yucer_field.visit_plan_revision p WHERE p.id=NEW.plan_revision_id AND p.content->'opportunityIds' @> to_jsonb(ARRAY[NEW.opportunity_id::TEXT])) THEN RAISE EXCEPTION 'visit_plan_scope_mismatch'; END IF;
  ELSE
    IF NOT EXISTS(SELECT 1 FROM yucer_field.visit_feedback_revision f WHERE f.id=NEW.feedback_revision_id AND NEW.opportunity_id=ANY(f.opportunity_ids)) THEN RAISE EXCEPTION 'visit_feedback_scope_mismatch'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_visit_plan_opportunity BEFORE INSERT ON yucer_field.visit_opportunity_scope FOR EACH ROW EXECUTE FUNCTION yucer_field.guard_visit_opportunity();
CREATE TRIGGER guard_visit_feedback_opportunity BEFORE INSERT ON yucer_field.visit_feedback_scope FOR EACH ROW EXECUTE FUNCTION yucer_field.guard_visit_opportunity();

CREATE OR REPLACE FUNCTION yucer_field.guard_visit_plan_state() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v yucer_field.visit; prior JSONB;
BEGIN
  SELECT * INTO STRICT v FROM yucer_field.visit WHERE id=NEW.visit_id AND workspace_id=NEW.workspace_id;
  IF v.latest_feedback_id IS NOT NULL OR v.status IN ('occurred','closed','cancelled') THEN RAISE EXCEPTION 'visit_plan_frozen'; END IF;
  IF NEW.created_by_sub<>v.owner_sub THEN RAISE EXCEPTION 'visit_not_owner'; END IF;
  IF NEW.revision NOT IN (v.revision,v.revision+1) THEN RAISE EXCEPTION 'visit_revision_conflict'; END IF;
  IF NEW.kind='confirmed' THEN
    SELECT content INTO prior FROM yucer_field.visit_plan_revision WHERE id=NEW.confirms_revision_id AND visit_id=NEW.visit_id AND workspace_id=NEW.workspace_id AND kind='draft';
    IF prior IS NULL OR prior<>NEW.content OR NEW.confirms_revision_id IS DISTINCT FROM v.current_plan_id THEN RAISE EXCEPTION 'visit_plan_changed'; END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_visit_plan_state BEFORE INSERT ON yucer_field.visit_plan_revision FOR EACH ROW EXECUTE FUNCTION yucer_field.guard_visit_plan_state();
CREATE OR REPLACE FUNCTION yucer_field.guard_visit_plan_content() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v yucer_field.visit; item JSONB; contact UUID; prior JSONB; n INTEGER;
BEGIN
  SELECT * INTO STRICT v FROM yucer_field.visit WHERE id=NEW.visit_id AND workspace_id=NEW.workspace_id;
  IF NEW.content->>'schemaVersion' IS DISTINCT FROM '1' OR NEW.content->>'timeZone' IS DISTINCT FROM 'Asia/Shanghai' OR
    jsonb_typeof(NEW.content->'goals') IS DISTINCT FROM 'array' OR jsonb_typeof(NEW.content->'opportunityIds') IS DISTINCT FROM 'array' OR
    jsonb_typeof(NEW.content->'attendees') IS DISTINCT FROM 'array' OR jsonb_typeof(NEW.content->'partners') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'invalid_visit_plan'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_object_keys(NEW.content) k WHERE k NOT IN ('schemaVersion','opportunityIds','goals','attendees','plannedAt','timeZone','durationMinutes','mode','partners','location')) THEN RAISE EXCEPTION 'invalid_visit_plan'; END IF;
  IF jsonb_array_length(NEW.content->'goals')>30 OR jsonb_array_length(NEW.content->'opportunityIds')>20 OR jsonb_array_length(NEW.content->'attendees')>50 OR jsonb_array_length(NEW.content->'partners')>20 THEN RAISE EXCEPTION 'invalid_visit_plan'; END IF;
  IF NEW.content->>'durationMinutes' IS NULL OR (NEW.content->>'durationMinutes')::INTEGER NOT BETWEEN 15 AND 480 OR NEW.content->>'mode' IS NULL OR NEW.content->>'mode' NOT IN ('solo','partner') THEN RAISE EXCEPTION 'invalid_visit_plan'; END IF;
  IF NEW.kind='confirmed' THEN
    IF jsonb_array_length(NEW.content->'goals')=0 OR jsonb_array_length(NEW.content->'attendees')=0 OR NEW.content->>'plannedAt' IS NULL THEN RAISE EXCEPTION 'visit_confirmation_incomplete'; END IF;
  END IF;
  IF NEW.content->>'plannedAt' IS NOT NULL THEN
    IF NEW.content->>'plannedAt' !~ '([zZ]|[+-][0-9]{2}:[0-9]{2})$' THEN RAISE EXCEPTION 'invalid_visit_time'; END IF;
    PERFORM (NEW.content->>'plannedAt')::TIMESTAMPTZ;
  END IF;
  SELECT count(DISTINCT value->>'id') INTO n FROM jsonb_array_elements(NEW.content->'goals');
  IF n<>jsonb_array_length(NEW.content->'goals') THEN RAISE EXCEPTION 'visit_duplicate_goal'; END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(NEW.content->'goals') LOOP
    IF item->>'id' IS NULL THEN RAISE EXCEPTION 'invalid_visit_goal'; END IF;
    PERFORM (item->>'id')::UUID;
    IF item->>'expectation' IS NULL OR item->>'expectation' NOT IN ('full','mostly','partial','explore') OR jsonb_typeof(item->'text') IS DISTINCT FROM 'string' OR jsonb_typeof(item->'expectedResult') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'invalid_visit_goal'; END IF;
    IF NEW.kind='confirmed' AND (length(trim(item->>'text'))=0 OR length(trim(item->>'expectedResult'))=0) THEN RAISE EXCEPTION 'visit_confirmation_incomplete'; END IF;
    IF item->>'opportunityId' IS NOT NULL AND NOT EXISTS(SELECT 1 FROM yucer_field.visit_opportunity_scope s WHERE s.plan_revision_id=NEW.id AND s.opportunity_id=(item->>'opportunityId')::UUID AND s.workspace_id=NEW.workspace_id) THEN RAISE EXCEPTION 'visit_goal_outside_scope'; END IF;
  END LOOP;
  SELECT count(*) INTO n FROM yucer_field.visit_opportunity_scope WHERE plan_revision_id=NEW.id;
  IF n<>jsonb_array_length(NEW.content->'opportunityIds') THEN RAISE EXCEPTION 'visit_plan_scope_mismatch'; END IF;
  SELECT count(DISTINCT value) INTO n FROM jsonb_array_elements_text(NEW.content->'opportunityIds');
  IF n<>jsonb_array_length(NEW.content->'opportunityIds') THEN RAISE EXCEPTION 'visit_duplicate_scope'; END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(NEW.content->'opportunityIds') LOOP
    IF NOT EXISTS(SELECT 1 FROM yucer_field.visit_opportunity_scope WHERE plan_revision_id=NEW.id AND opportunity_id=(item#>>'{}')::UUID) THEN RAISE EXCEPTION 'visit_plan_scope_mismatch'; END IF;
  END LOOP;
  FOR item IN SELECT value FROM jsonb_array_elements(NEW.content->'attendees') LOOP
    contact:=(item->>'contactId')::UUID;
    IF (contact IS NULL)=(item->>'externalName' IS NULL) THEN RAISE EXCEPTION 'invalid_visit_attendee'; END IF;
    IF contact IS NOT NULL AND NOT EXISTS(SELECT 1 FROM yucer_core.person_affiliation a JOIN yucer_core.person p ON p.id=a.person_id AND p.workspace_id=a.workspace_id
      WHERE a.person_id=contact AND a.workspace_id=v.workspace_id AND a.account_id=v.account_id AND a.ended_at IS NULL AND p.deleted_at IS NULL AND p.status='active') THEN RAISE EXCEPTION 'visit_attendee_scope'; END IF;
  END LOOP;
  IF NEW.content->>'mode'='solo' AND jsonb_array_length(NEW.content->'partners')<>0 THEN RAISE EXCEPTION 'invalid_visit_partners'; END IF;
  IF NEW.kind='confirmed' AND NEW.content->>'mode'='partner' AND jsonb_array_length(NEW.content->'partners')=0 THEN RAISE EXCEPTION 'visit_confirmation_incomplete'; END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(NEW.content->'partners') LOOP
    IF NOT EXISTS(SELECT 1 FROM local_authz.member WHERE workspace_id=v.workspace_id AND sub=item->>'memberSub' AND status='active') THEN RAISE EXCEPTION 'visit_partner_scope'; END IF;
    IF NEW.kind='confirmed' AND coalesce(length(trim(item->>'role')),0)=0 THEN RAISE EXCEPTION 'visit_confirmation_incomplete'; END IF;
  END LOOP;
  RETURN NULL;
END $$;
-- Scope rows are inserted after the immutable snapshot, before commit.
CREATE CONSTRAINT TRIGGER guard_visit_plan_content AFTER INSERT ON yucer_field.visit_plan_revision
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION yucer_field.guard_visit_plan_content();

CREATE OR REPLACE FUNCTION yucer_field.guard_visit_feedback_source() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v yucer_field.visit; i yucer_field.interaction; previous yucer_field.visit_feedback_revision; adopted_plan UUID;
BEGIN
  SELECT * INTO STRICT v FROM yucer_field.visit WHERE id=NEW.visit_id AND workspace_id=NEW.workspace_id;
  SELECT * INTO STRICT i FROM yucer_field.interaction WHERE id=NEW.interaction_id;
  IF v.status IN ('closed','cancelled') OR i.workspace_id<>v.workspace_id OR i.account_id<>v.account_id OR i.actor_sub<>NEW.created_by_sub OR i.occurred_at>now() THEN RAISE EXCEPTION 'visit_feedback_source_scope'; END IF;
  IF NEW.revision<>v.revision+1 THEN RAISE EXCEPTION 'visit_revision_conflict'; END IF;
  SELECT id INTO adopted_plan FROM yucer_field.visit_plan_revision WHERE id=v.confirmed_plan_id AND created_at<=i.occurred_at;
  IF NEW.corrects_feedback_id IS DISTINCT FROM v.latest_feedback_id OR NEW.plan_revision_id IS DISTINCT FROM adopted_plan THEN RAISE EXCEPTION 'visit_feedback_changed'; END IF;
  IF NEW.corrects_feedback_id IS NOT NULL THEN
    SELECT * INTO STRICT previous FROM yucer_field.visit_feedback_revision WHERE id=NEW.corrects_feedback_id AND visit_id=NEW.visit_id AND workspace_id=NEW.workspace_id;
    IF previous.created_by_sub<>NEW.created_by_sub OR i.corrects_interaction_id IS DISTINCT FROM previous.interaction_id THEN RAISE EXCEPTION 'visit_feedback_correction_scope'; END IF;
  ELSIF i.corrects_interaction_id IS NOT NULL THEN RAISE EXCEPTION 'visit_feedback_correction_scope'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_visit_feedback_source BEFORE INSERT ON yucer_field.visit_feedback_revision FOR EACH ROW EXECUTE FUNCTION yucer_field.guard_visit_feedback_source();

CREATE OR REPLACE FUNCTION yucer_field.guard_visit_feedback_content() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE i yucer_field.interaction; v yucer_field.visit; n INTEGER; unique_ids INTEGER; single_id UUID;
BEGIN
  SELECT * INTO STRICT i FROM yucer_field.interaction WHERE id=NEW.interaction_id;
  SELECT * INTO STRICT v FROM yucer_field.visit WHERE id=NEW.visit_id;
  SELECT count(*) INTO n FROM yucer_field.visit_feedback_scope WHERE feedback_revision_id=NEW.id;
  SELECT count(DISTINCT value) INTO unique_ids FROM unnest(NEW.opportunity_ids) value;
  IF n<>cardinality(NEW.opportunity_ids) OR unique_ids<>n THEN RAISE EXCEPTION 'visit_feedback_scope_mismatch'; END IF;
  IF n=1 THEN SELECT opportunity_id INTO single_id FROM yucer_field.visit_feedback_scope WHERE feedback_revision_id=NEW.id; END IF;
  IF i.opportunity_id IS DISTINCT FROM single_id THEN RAISE EXCEPTION 'visit_feedback_scope_mismatch'; END IF;
  IF NOT EXISTS(SELECT 1 FROM yucer_field.interaction_participant WHERE interaction_id=i.id AND workspace_id=i.workspace_id) THEN RAISE EXCEPTION 'visit_actual_attendees_required'; END IF;
  IF EXISTS(SELECT 1 FROM yucer_field.interaction_participant p WHERE p.interaction_id=i.id AND
    (p.workspace_id<>i.workspace_id OR (p.contact_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM yucer_core.person_affiliation a WHERE a.person_id=p.contact_id AND a.account_id=v.account_id AND a.workspace_id=v.workspace_id AND a.ended_at IS NULL))
    OR (p.member_sub IS NOT NULL AND NOT EXISTS(SELECT 1 FROM local_authz.member m WHERE m.workspace_id=v.workspace_id AND m.sub=p.member_sub AND m.status='active')))) THEN RAISE EXCEPTION 'visit_actual_attendee_scope'; END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER guard_visit_feedback_content AFTER INSERT ON yucer_field.visit_feedback_revision DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION yucer_field.guard_visit_feedback_content();

CREATE OR REPLACE FUNCTION yucer_field.guard_visit_action_basis() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v yucer_field.visit;
BEGIN
  SELECT * INTO STRICT v FROM yucer_field.visit WHERE id=NEW.visit_id AND workspace_id=NEW.workspace_id;
  IF v.status='cancelled' OR NOT EXISTS(SELECT 1 FROM local_authz.member WHERE workspace_id=NEW.workspace_id AND sub=NEW.owner_sub AND status='active') THEN RAISE EXCEPTION 'visit_action_unavailable'; END IF;
  IF NEW.plan_revision_id IS NOT NULL AND NEW.plan_revision_id IS DISTINCT FROM v.confirmed_plan_id THEN RAISE EXCEPTION 'visit_action_basis_changed'; END IF;
  IF NEW.feedback_revision_id IS NOT NULL AND NEW.feedback_revision_id IS DISTINCT FROM v.latest_feedback_id THEN RAISE EXCEPTION 'visit_action_basis_changed'; END IF;
  IF NEW.opportunity_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM yucer_pipeline.opportunity WHERE id=NEW.opportunity_id AND workspace_id=v.workspace_id AND account_id=v.account_id AND deleted_at IS NULL) THEN RAISE EXCEPTION 'visit_opportunity_scope'; END IF;
  IF NEW.opportunity_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM yucer_field.visit_opportunity_scope WHERE plan_revision_id=NEW.plan_revision_id AND opportunity_id=NEW.opportunity_id)
    AND NOT EXISTS(SELECT 1 FROM yucer_field.visit_feedback_scope WHERE feedback_revision_id=NEW.feedback_revision_id AND opportunity_id=NEW.opportunity_id) THEN RAISE EXCEPTION 'visit_action_outside_scope'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_visit_action_basis BEFORE INSERT ON yucer_field.visit_action FOR EACH ROW EXECUTE FUNCTION yucer_field.guard_visit_action_basis();
CREATE OR REPLACE FUNCTION yucer_field.guard_visit_action_result() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM yucer_field.visit_action WHERE id=NEW.action_id AND visit_id=NEW.visit_id AND workspace_id=NEW.workspace_id AND owner_sub=NEW.created_by_sub) THEN RAISE EXCEPTION 'visit_action_not_owner'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_visit_action_result BEFORE INSERT ON yucer_field.visit_action_result FOR EACH ROW EXECUTE FUNCTION yucer_field.guard_visit_action_result();

CREATE OR REPLACE FUNCTION yucer_field.guard_visit_pointers() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v yucer_field.visit;
BEGIN
  SELECT * INTO STRICT v FROM yucer_field.visit WHERE id=NEW.id;
  IF v.confirmed_plan_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM yucer_field.visit_plan_revision WHERE id=v.confirmed_plan_id AND visit_id=v.id AND workspace_id=v.workspace_id AND kind='confirmed' AND revision<=v.revision) THEN RAISE EXCEPTION 'visit_confirmation_pointer'; END IF;
  IF v.status='scheduled' AND v.confirmed_plan_id IS NULL THEN RAISE EXCEPTION 'visit_confirmation_pointer'; END IF;
  IF (v.status IN ('occurred','closed'))<>(v.latest_feedback_id IS NOT NULL) THEN RAISE EXCEPTION 'visit_feedback_pointer'; END IF;
  IF v.latest_feedback_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM yucer_field.visit_feedback_revision WHERE id=v.latest_feedback_id AND visit_id=v.id AND workspace_id=v.workspace_id AND revision<=v.revision) THEN RAISE EXCEPTION 'visit_feedback_pointer'; END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER guard_visit_pointers AFTER INSERT OR UPDATE ON yucer_field.visit DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION yucer_field.guard_visit_pointers();

GRANT SELECT, INSERT ON yucer_field.visit TO yucer_svc;
REVOKE UPDATE, DELETE ON yucer_field.visit FROM yucer_svc;
GRANT UPDATE(status,revision,current_plan_id,confirmed_plan_id,latest_feedback_id,updated_at) ON yucer_field.visit TO yucer_svc;
GRANT SELECT, INSERT ON yucer_field.visit_plan_revision TO yucer_svc;
GRANT SELECT, INSERT ON yucer_field.visit_opportunity_scope TO yucer_svc;
GRANT SELECT, INSERT ON yucer_field.visit_feedback_revision TO yucer_svc;
GRANT SELECT, INSERT ON yucer_field.visit_feedback_scope TO yucer_svc;
GRANT SELECT, INSERT ON yucer_field.visit_command_receipt TO yucer_svc;
GRANT SELECT, INSERT ON yucer_field.visit_action TO yucer_svc;
GRANT SELECT, INSERT ON yucer_field.visit_action_result TO yucer_svc;
REVOKE UPDATE, DELETE ON yucer_field.visit_plan_revision FROM yucer_svc;
REVOKE UPDATE, DELETE ON yucer_field.visit_opportunity_scope FROM yucer_svc;
REVOKE UPDATE, DELETE ON yucer_field.visit_feedback_revision FROM yucer_svc;
REVOKE UPDATE, DELETE ON yucer_field.visit_feedback_scope FROM yucer_svc;
REVOKE UPDATE, DELETE ON yucer_field.visit_command_receipt FROM yucer_svc;
REVOKE UPDATE, DELETE ON yucer_field.visit_action FROM yucer_svc;
REVOKE UPDATE, DELETE ON yucer_field.visit_action_result FROM yucer_svc;
COMMIT;
