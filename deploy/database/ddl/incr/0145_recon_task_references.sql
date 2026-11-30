BEGIN;
-- RC-E adds controlled signal evidence and campaign execution task references.
-- Existing kinds remain valid; legacy agent_action subjects are unchanged.
ALTER TABLE yucer_agent.agent_task_reference DROP CONSTRAINT agent_task_reference_object_kind_check;
ALTER TABLE yucer_agent.agent_task_reference ADD CONSTRAINT agent_task_reference_object_kind_check
  CHECK(object_kind IN ('account','opportunity','lead','signal','execution','strategy','segment','product','solution','campaign','project','plan','judgement','sales_target','sales_plan','access'));
COMMIT;
