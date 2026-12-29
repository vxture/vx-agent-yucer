import { getPrismaClient, prismaEnabled, withDomainTransaction } from "../../lib/db";
import { PrismaTaskStore } from "./task-prisma-store";
import { TASK_RULE_VERSION, type TaskScope } from "./lib/task-contract";
import { DIRECT_CREATION_KEY, DIRECT_CREATION_CONTRACT, DIRECT_CREATION_RULE, creationSourceObject, type DirectCreation } from "./lib/direct-creation";
import type { DirectCreationStore } from "./direct-creation-store";
import type { Prisma } from "@prisma/client";

// Ordinary notes/seed inheritance can write text only. This outer marker is
// written by this service and cannot be supplied inside a note's JSON string.
const json = (state: DirectCreation) => ({ text: JSON.stringify(state), serverOrigin: DIRECT_CREATION_RULE });
const finished = (s: DirectCreation) => ["succeeded", "existing", "cancelled"].includes(s.status);

/** Uses the existing private task/draft ledger only for this short request.
 * It does not assemble old conversations, memories, skills or task context. */
export class PrismaDirectCreationStore implements DirectCreationStore {
  private readonly tasks = new PrismaTaskStore();
  private async task(scope: TaskScope, requestId: string) {
    if (!prismaEnabled()) throw Error("creation_persistence_required");
    return (await getPrismaClient()).agentTask.findFirst({ where: { ...scope, requestId } });
  }
  private async state(scope: TaskScope, taskId: string): Promise<DirectCreation | null> {
    const row = await (await getPrismaClient()).agentTaskDraft.findFirst({
      where: { ...scope, taskId, draftKey: DIRECT_CREATION_KEY, contractVersion: DIRECT_CREATION_CONTRACT }, orderBy: { revision: "desc" },
    });
    if (!row) return null;
    const envelope = row.content as { text?: unknown; serverOrigin?: unknown };
    const text = envelope?.text;
    if (typeof text !== "string" || envelope.serverOrigin !== DIRECT_CREATION_RULE) throw Error("invalid_creation_state");
    const state = JSON.parse(text) as DirectCreation;
    if (state.taskId !== taskId || state.revision !== row.revision || state.ruleVersion !== DIRECT_CREATION_RULE) throw Error("invalid_creation_state");
    return state;
  }
  async read(scope: TaskScope, requestId: string) {
    const task = await this.task(scope, requestId);
    return task ? this.state(scope, task.id) : null;
  }
  private async lock(scope: TaskScope, taskId: string) {
    const db = await getPrismaClient();
    const rows = await db.$queryRaw<{ id: string }[]>`SELECT id FROM yucer_agent.agent_task WHERE id=${taskId}::uuid AND workspace_id=${scope.workspaceId}::uuid AND actor_sub=${scope.actorSub} FOR UPDATE`;
    if (!rows.length) throw Error("creation_not_found");
    return db;
  }
  async start(scope: TaskScope, requestId: string, command: string, initial: DirectCreation) {
    if (!prismaEnabled()) throw Error("creation_persistence_required");
    return withDomainTransaction(async () => {
      const task = await this.tasks.create(scope, command.slice(0, 1000), TASK_RULE_VERSION, [], requestId);
      const db = await this.lock(scope, task.id);
      const previous = await this.state(scope, task.id);
      if (previous) {
        if (previous.command !== command) throw Error("creation_request_changed");
        return { created: false, state: previous };
      }
      if (task.goal !== command.slice(0, 1000) || task.status !== "active" || task.ruleVersion !== TASK_RULE_VERSION || await db.agentTaskDraft.count({ where: { ...scope, taskId: task.id } })) throw Error("creation_request_changed");
      // Do not turn an unrelated task's client-generated request ID into a
      // creation request, even when it happens to have the same title.
      if (await db.agentMessage.count({ where: { workspaceId: scope.workspaceId, sessionId: task.sessionId } })) throw Error("creation_request_changed");
      const state = { ...initial, taskId: task.id, revision: 1 };
      await db.agentMessage.create({ data: { workspaceId: scope.workspaceId, sessionId: task.sessionId, seq: 1n, role: "user", content: command } });
      await db.agentTaskDraft.create({ data: { ...scope, taskId: task.id, draftKey: DIRECT_CREATION_KEY, contractVersion: DIRECT_CREATION_CONTRACT, revision: 1, content: json(state) } });
      return { created: true, state };
    });
  }
  async change(scope: TaskScope, requestId: string, revision: number, work: (state: DirectCreation) => Promise<DirectCreation>) {
    return withDomainTransaction(async () => {
      const task = await this.task(scope, requestId);
      if (!task) throw Error("creation_not_found");
      const db = await this.lock(scope, task.id);
      const state = await this.state(scope, task.id);
      if (!state) throw Error("creation_not_found");
      if (finished(state)) return state;
      const latest = await this.task(scope, requestId);
      if (latest?.status !== "active") throw Error("creation_not_active");
      if (revision !== state.revision) throw Error("creation_changed");
      const changed = await work(structuredClone(state));
      if (changed.command !== state.command || changed.module !== state.module || changed.requestId !== state.requestId || changed.taskId !== state.taskId || JSON.stringify(changed.catalogUpdate) !== JSON.stringify(state.catalogUpdate) || JSON.stringify(changed.businessOperation) !== JSON.stringify(state.businessOperation)) throw Error("creation_request_changed");
      const next = { ...changed, revision: state.revision + 1 };
      await db.agentTaskDraft.create({ data: { ...scope, taskId: task.id, draftKey: DIRECT_CREATION_KEY, contractVersion: DIRECT_CREATION_CONTRACT, revision: next.revision, content: json(next) as Prisma.InputJsonValue } });
      if (next.answers.length > state.answers.length) {
        const last = await db.agentMessage.findFirst({ where: { workspaceId: scope.workspaceId, sessionId: task.sessionId }, orderBy: { seq: "desc" } });
        await db.agentMessage.create({ data: { workspaceId: scope.workspaceId, sessionId: task.sessionId, seq: (last?.seq ?? 0n) + 1n, role: "user", content: next.answers.at(-1)! } });
      }
      if (next.result?.version) {
        const object = creationSourceObject(next.result);
        await db.agentTaskReference.create({ data: { ...scope, taskId: task.id, objectKind: object.kind, objectId: object.id, sourceVersion: next.result.version, role: "target" } });
      }
      await db.agentTask.updateMany({ where: { ...scope, id: task.id }, data: { status: next.status === "cancelled" ? "cancelled" : next.result ? "completed" : "active", updatedAt: new Date() } });
      return next;
    });
  }
}
