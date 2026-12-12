-- Shared request control is separate from immutable completed turn artifacts.
BEGIN;
CREATE TABLE IF NOT EXISTS yucer_agent.agent_task_run (
  task_id UUID NOT NULL,
  request_id UUID NOT NULL,
  workspace_id UUID NOT NULL,
  actor_sub VARCHAR(128) NOT NULL,
  question_hash VARCHAR(64) NOT NULL CHECK(question_hash ~ '^[a-f0-9]{64}$'),
  turn_id UUID,
  status VARCHAR(16) NOT NULL DEFAULT 'running' CHECK(status IN ('running','stop_requested','succeeded','failed','interrupted')),
  cancel_request_id UUID,
  sequence INTEGER NOT NULL DEFAULT 0 CHECK(sequence >= 0),
  events JSONB NOT NULL DEFAULT '[]' CHECK(jsonb_typeof(events)='array' AND jsonb_array_length(events)<=256 AND octet_length(events::text)<=196608),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ,
  PRIMARY KEY(task_id,request_id),
  CONSTRAINT agent_task_run_owner_fk FOREIGN KEY(task_id,workspace_id,actor_sub) REFERENCES yucer_agent.agent_task(id,workspace_id,actor_sub) ON DELETE CASCADE,
  FOREIGN KEY(turn_id) REFERENCES yucer_agent.agent_task_turn(id) ON DELETE CASCADE,
  CHECK((status IN ('running','stop_requested') AND finished_at IS NULL) OR (status IN ('succeeded','failed','interrupted') AND finished_at IS NOT NULL)),
  CHECK(status<>'stop_requested' OR cancel_request_id IS NOT NULL)
);
CREATE FUNCTION yucer_agent.guard_task_run() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_OP='INSERT' AND current_user='yucer_svc' AND (NEW.status<>'running' OR NEW.turn_id IS NOT NULL
  OR NEW.cancel_request_id IS NOT NULL OR NEW.sequence<>0 OR NEW.events<>'[]'::jsonb OR NEW.finished_at IS NOT NULL)
 THEN RAISE EXCEPTION 'task_run_initial_state' USING ERRCODE='23514'; END IF;
 -- Only the owner-run fixed retention function may erase old event metadata.
 -- Scope, control tombstone, sequence and original terminal dates stay frozen.
 IF TG_OP='UPDATE' AND current_user=pg_get_userbyid((SELECT relowner FROM pg_class WHERE oid=TG_RELID))
   AND OLD.status IN ('succeeded','failed','interrupted') AND OLD.finished_at<now()-interval '30 days'
   AND NEW.events='[]'::jsonb AND (to_jsonb(NEW)-'events')=(to_jsonb(OLD)-'events') THEN RETURN NEW; END IF;
 IF TG_OP='UPDATE' AND (OLD.status NOT IN ('running','stop_requested')
   OR (NEW.task_id,NEW.request_id,NEW.workspace_id,NEW.actor_sub,NEW.question_hash,NEW.created_at)
      IS DISTINCT FROM (OLD.task_id,OLD.request_id,OLD.workspace_id,OLD.actor_sub,OLD.question_hash,OLD.created_at)
   OR (OLD.turn_id IS NOT NULL AND NEW.turn_id IS DISTINCT FROM OLD.turn_id)
   OR (OLD.cancel_request_id IS NOT NULL AND NEW.cancel_request_id IS DISTINCT FROM OLD.cancel_request_id)
   OR (OLD.status='stop_requested' AND NEW.status NOT IN ('stop_requested','interrupted'))
   OR NEW.sequence<OLD.sequence)
 THEN RAISE EXCEPTION 'task_run_frozen' USING ERRCODE='23514'; END IF;
 IF NEW.turn_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM yucer_agent.agent_task_turn t
   WHERE t.id=NEW.turn_id AND t.task_id=NEW.task_id AND t.request_id=NEW.request_id
     AND t.workspace_id=NEW.workspace_id AND t.actor_sub=NEW.actor_sub)
 THEN RAISE EXCEPTION 'task_run_scope' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_task_run BEFORE INSERT OR UPDATE ON yucer_agent.agent_task_run
 FOR EACH ROW EXECUTE FUNCTION yucer_agent.guard_task_run();
GRANT SELECT,INSERT ON yucer_agent.agent_task_run TO yucer_svc;
REVOKE UPDATE,DELETE ON yucer_agent.agent_task_run FROM yucer_svc;
GRANT UPDATE(turn_id,status,cancel_request_id,sequence,events,finished_at) ON yucer_agent.agent_task_run TO yucer_svc;

-- Reclaim at most 100 eligible event arrays when the next tracked run opens.
-- Keep the opaque identity/state tombstone to preserve same-key recovery.
CREATE INDEX agent_task_run_event_retention ON yucer_agent.agent_task_run(finished_at)
 WHERE status IN ('succeeded','failed','interrupted') AND events<>'[]'::jsonb;
CREATE OR REPLACE FUNCTION yucer_agent.expire_agent_task_run_events() RETURNS void
 LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 UPDATE yucer_agent.agent_task_run SET events='[]'::jsonb WHERE ctid IN
  (SELECT ctid FROM yucer_agent.agent_task_run WHERE status IN ('succeeded','failed','interrupted')
   AND finished_at<now()-interval '30 days' AND events<>'[]'::jsonb
   ORDER BY finished_at LIMIT 100 FOR UPDATE SKIP LOCKED);
END $$;
REVOKE ALL ON FUNCTION yucer_agent.expire_agent_task_run_events() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION yucer_agent.expire_agent_task_run_events() TO yucer_svc;
COMMIT;
