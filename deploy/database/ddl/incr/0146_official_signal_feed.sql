-- Operational progress only. Public notices remain immutable signal evidence.
BEGIN;
CREATE TABLE IF NOT EXISTS yucer_pipeline.official_feed_state (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL,
  source VARCHAR(16) NOT NULL CHECK (source IN ('ccgp','ggzy')),
  query_key VARCHAR(64) NOT NULL,
  state VARCHAR(16) NOT NULL DEFAULT 'queued' CHECK (state IN ('queued','running','updated','empty','failed','blocked')),
  checkpoint_at TIMESTAMPTZ,
  cursor JSONB,
  attempted_at TIMESTAMPTZ,
  succeeded_at TIMESTAMPTZ,
  next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  recorded INTEGER NOT NULL DEFAULT 0 CHECK (recorded >= 0),
  duplicates INTEGER NOT NULL DEFAULT 0 CHECK (duplicates >= 0),
  failures INTEGER NOT NULL DEFAULT 0 CHECK (failures >= 0),
  error VARCHAR(32) CHECK (error IN ('robots_denied','policy_unavailable','captcha','rate_limited','forbidden','network','http_error','structure_changed','page_limit','lease_lost','internal_error')),
  lease_token UUID,
  lease_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_official_feed_query CHECK (query_key ~ '^[a-f0-9]{64}$'),
  CONSTRAINT chk_official_feed_cursor CHECK (cursor IS NULL OR jsonb_typeof(cursor) = 'object'),
  CONSTRAINT chk_official_feed_lease CHECK ((lease_token IS NULL) = (lease_until IS NULL)),
  CONSTRAINT uidx_official_feed_query UNIQUE (workspace_id,source,query_key)
);
GRANT SELECT, INSERT, DELETE ON yucer_pipeline.official_feed_state TO yucer_svc;
REVOKE UPDATE ON yucer_pipeline.official_feed_state FROM yucer_svc;
GRANT UPDATE (state,checkpoint_at,cursor,attempted_at,succeeded_at,next_attempt_at,recorded,duplicates,failures,error,lease_token,lease_until,updated_at)
  ON yucer_pipeline.official_feed_state TO yucer_svc;
COMMIT;
