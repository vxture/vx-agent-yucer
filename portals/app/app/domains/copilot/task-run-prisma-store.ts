import type { Prisma } from "@prisma/client";
import { getPrismaClient } from "../../lib/db";
import type { TaskScope } from "./lib/task-contract";
import { safeRunEvent, TaskStopRequested, type RunEventInput, type RunStatus, type TaskRun, type TaskRunStore } from "./lib/task-run";

type DBRun = { request_id: string; turn_id: string | null; status: RunStatus; cancel_request_id: string | null; created_at: Date; finished_at: Date | null; sequence: number; events: TaskRun["events"]; question_hash: string };
const view = (r: DBRun): TaskRun => ({ requestId: r.request_id, turnId: r.turn_id, status: r.status, cancelRequestId: r.cancel_request_id,
  createdAt: r.created_at.toISOString(), finishedAt: r.finished_at?.toISOString() ?? null, sequence: r.sequence, events: r.events });
type SQL = Pick<Prisma.TransactionClient, "$queryRaw" | "$executeRaw">;

export async function lockTaskRun(tx: SQL, s: TaskScope, taskId: string, requestId: string) {
  const rows = await tx.$queryRaw<DBRun[]>`SELECT * FROM yucer_agent.agent_task_run WHERE task_id=${taskId}::uuid AND request_id=${requestId}::uuid AND workspace_id=${s.workspaceId}::uuid AND actor_sub=${s.actorSub} FOR UPDATE`;
  return rows[0];
}
export async function completeTaskRun(tx: SQL, s: TaskScope, taskId: string, requestId: string, result: "succeeded" | "failed" | "interrupted", defer = false) {
  const row = await lockTaskRun(tx, s, taskId, requestId);
  if (!row) return; // Old turns predate this sidecar and retain their normal recovery.
  if (result === "succeeded" && row.status === "stop_requested") throw new TaskStopRequested();
  if (defer && result === "succeeded") return row.status;
  const status = row.status === "stop_requested" ? "interrupted" : result;
  await tx.$executeRaw`UPDATE yucer_agent.agent_task_run SET status=${status},finished_at=now() WHERE task_id=${taskId}::uuid AND request_id=${requestId}::uuid AND workspace_id=${s.workspaceId}::uuid AND actor_sub=${s.actorSub} AND status IN ('running','stop_requested')`;
  return status;
}
export class PrismaTaskRunStore implements TaskRunStore {
  async open(s: TaskScope, taskId: string, requestId: string, hash: string) {
    const p = await getPrismaClient();
    await p.$executeRaw`SELECT yucer_agent.expire_agent_task_run_events()`;
    const inserted = await p.$executeRaw`INSERT INTO yucer_agent.agent_task_run(task_id,request_id,workspace_id,actor_sub,question_hash) SELECT id,${requestId}::uuid,workspace_id,actor_sub,${hash} FROM yucer_agent.agent_task WHERE id=${taskId}::uuid AND workspace_id=${s.workspaceId}::uuid AND actor_sub=${s.actorSub} ON CONFLICT DO NOTHING`;
    const rows = await p.$queryRaw<DBRun[]>`SELECT * FROM yucer_agent.agent_task_run WHERE task_id=${taskId}::uuid AND request_id=${requestId}::uuid AND workspace_id=${s.workspaceId}::uuid AND actor_sub=${s.actorSub}`;
    const row = rows[0]; if (!row || row.question_hash !== hash) throw Error("request_conflict");
    return { acquired: inserted === 1, run: view(row) };
  }
  async read(s: TaskScope, taskId: string, requestId: string) {
    const p = await getPrismaClient();
    const rows = await p.$queryRaw<DBRun[]>`SELECT * FROM yucer_agent.agent_task_run WHERE task_id=${taskId}::uuid AND request_id=${requestId}::uuid AND workspace_id=${s.workspaceId}::uuid AND actor_sub=${s.actorSub}`;
    return rows[0] ? view(rows[0]) : null;
  }
  async stop(s: TaskScope, taskId: string, requestId: string, cancelRequestId: string) {
    const p = await getPrismaClient();
    await p.$executeRaw`UPDATE yucer_agent.agent_task_run SET status='stop_requested',cancel_request_id=${cancelRequestId}::uuid,sequence=sequence+1,events=(SELECT coalesce(jsonb_agg(e ORDER BY n),'[]'::jsonb) FROM jsonb_array_elements(events || jsonb_build_object('phase','stop_requested','sequence',sequence+1,'at',now())) WITH ORDINALITY x(e,n) WHERE n>greatest(0,jsonb_array_length(events)+1-256)) WHERE task_id=${taskId}::uuid AND request_id=${requestId}::uuid AND workspace_id=${s.workspaceId}::uuid AND actor_sub=${s.actorSub} AND status='running'`;
    return this.read(s, taskId, requestId);
  }
  async event(s: TaskScope, taskId: string, requestId: string, input: RunEventInput) {
    const p = await getPrismaClient(), event = JSON.stringify(safeRunEvent(input));
    await p.$executeRaw`UPDATE yucer_agent.agent_task_run SET sequence=sequence+1,events=(SELECT coalesce(jsonb_agg(e ORDER BY n),'[]'::jsonb) FROM jsonb_array_elements(events || ( ${event}::jsonb || jsonb_build_object('sequence',sequence+1,'at',now()) )) WITH ORDINALITY x(e,n) WHERE n>greatest(0,jsonb_array_length(events)+1-256)) WHERE task_id=${taskId}::uuid AND request_id=${requestId}::uuid AND workspace_id=${s.workspaceId}::uuid AND actor_sub=${s.actorSub} AND status IN ('running','stop_requested')`;
  }
  async close(s: TaskScope, taskId: string, requestId: string, status: "failed" | "interrupted" | "succeeded") {
    const p = await getPrismaClient();
    await p.$transaction(tx => completeTaskRun(tx, s, taskId, requestId, status));
  }
}
