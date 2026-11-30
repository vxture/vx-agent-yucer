-- Workspace acquisition presets. Raw notices remain immutable and independent.
BEGIN;
CREATE TABLE IF NOT EXISTS yucer_pipeline.signal_discovery_profile (
  workspace_id UUID PRIMARY KEY,
  profile JSONB NOT NULL CHECK (jsonb_typeof(profile) = 'object'),
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, DELETE ON yucer_pipeline.signal_discovery_profile TO yucer_svc;
REVOKE UPDATE ON yucer_pipeline.signal_discovery_profile FROM yucer_svc;
GRANT UPDATE (profile,revision,updated_at) ON yucer_pipeline.signal_discovery_profile TO yucer_svc;
COMMIT;
