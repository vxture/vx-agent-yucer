-- A member's own standing delegation, never a workspace-wide consent.
BEGIN;
CREATE TABLE IF NOT EXISTS yucer_agent.agent_member_delegation (
  workspace_id UUID NOT NULL,
  actor_sub VARCHAR(128) NOT NULL,
  mode VARCHAR(24) NOT NULL CHECK(mode IN ('ask_always','ask_high_risk','autonomous')),
  revision INTEGER NOT NULL DEFAULT 1 CHECK(revision > 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY(workspace_id,actor_sub)
);
ALTER TABLE yucer_agent.agent_execution_grant ADD COLUMN delegation_revision INTEGER,
  ADD COLUMN ceiling_updated_at TIMESTAMPTZ;
GRANT SELECT, INSERT ON yucer_agent.agent_member_delegation TO yucer_svc;
GRANT UPDATE(mode,revision,updated_at) ON yucer_agent.agent_member_delegation TO yucer_svc;
COMMIT;
