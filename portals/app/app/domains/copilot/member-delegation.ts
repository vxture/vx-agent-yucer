import { can, type PermissionHolder } from "../../authz/decide";
import { autopilotAuthorized } from "../../authz/gate";
import type { Entitlement } from "../../entitlement/types";
import { getPrismaClient, prismaEnabled, withDomainTransaction } from "../../lib/db";
import { getCopilotStore } from "../shared/registry";
import { assertWritable } from "../shared/column-locks";
import { delegationView, readDelegationMode, type MemberDelegation } from "./lib/delegation";
import type { AutonomyMode } from "./lib/autonomy";
export interface DelegationContext { workspaceId: string; sub: string; holder: PermissionHolder; entitlement: Entitlement }
const offline = new Map<string, MemberDelegation>();
const key = (c: DelegationContext) => `${c.workspaceId}:${c.sub}`;
function gate(c: DelegationContext) {
  if (c.entitlement.workspace_id !== c.workspaceId || !can(c.holder, c.entitlement, "copilot.ask", "data").allowed) throw Error("permission_denied");
}
export async function readMemberDelegation(c: DelegationContext): Promise<MemberDelegation | null> {
  gate(c);
  if (!prismaEnabled()) return offline.get(key(c)) ?? null;
  const row = await (await getPrismaClient()).agentMemberDelegation.findUnique({ where: { workspaceId_actorSub: { workspaceId: c.workspaceId, actorSub: c.sub } } });
  return row ? { mode: readDelegationMode(row.mode), revision: row.revision, updatedAt: row.updatedAt } : null;
}
export async function memberDelegationView(c: DelegationContext) {
  gate(c);
  const [member, ceiling] = await Promise.all([readMemberDelegation(c), getCopilotStore().getAutonomy(c.workspaceId)]);
  const allowed = autopilotAuthorized({ entitlement: c.entitlement, held: c.holder.permissions, workspaceOptIn: !!ceiling && ceiling.mode !== "ask_always" }).allowed;
  return delegationView(member, ceiling?.mode ?? "ask_always", allowed);
}
export async function changeMemberDelegation(c: DelegationContext, input: { mode: string; revision: number }) {
  gate(c);
  const mode = readDelegationMode(input.mode);
  if (!Number.isSafeInteger(input.revision) || input.revision < 0 || Object.keys(input).some(k => !["mode", "revision"].includes(k))) throw Error("invalid_delegation");
  const view = await memberDelegationView(c);
  if (mode !== "ask_always" && (!view.canDelegate || view.ceiling === "ask_high_risk" && mode === "autonomous")) throw Error("permission_denied");
  const at = new Date();
  if (!prismaEnabled()) {
    if ((offline.get(key(c))?.revision ?? 0) !== input.revision) throw Error("delegation_changed");
    offline.set(key(c), { mode, revision: input.revision + 1, updatedAt: at });
  } else await withDomainTransaction(async () => {
    const db = await getPrismaClient(), data = { mode, revision: input.revision + 1, updatedAt: at };
    if (!assertWritable("yucer_agent.agent_member_delegation", data).ok) throw Error("invalid_delegation");
    if (input.revision === 0) {
      const created = await db.agentMemberDelegation.createMany({ data: [{ workspaceId: c.workspaceId, actorSub: c.sub, ...data }], skipDuplicates: true });
      if (created.count !== 1) throw Error("delegation_changed");
    } else {
      const changed = await db.agentMemberDelegation.updateMany({ where: { workspaceId: c.workspaceId, actorSub: c.sub, revision: input.revision }, data });
      if (changed.count !== 1) throw Error("delegation_changed");
    }
  });
  return memberDelegationView(c);
}
/** Hold current delegation and workspace ceiling until the business transaction commits. */
export async function currentDelegation(c: DelegationContext, lock = false): Promise<{ member: MemberDelegation | null; ceiling: { mode: AutonomyMode; updatedAt: Date } | null; allowed: boolean }> {
  gate(c);
  if (lock && prismaEnabled()) {
    const db = await getPrismaClient();
    await db.$queryRaw`SELECT workspace_id FROM yucer_agent.agent_autonomy WHERE workspace_id=${c.workspaceId}::uuid FOR SHARE`;
    await db.$queryRaw`SELECT actor_sub FROM yucer_agent.agent_member_delegation WHERE workspace_id=${c.workspaceId}::uuid AND actor_sub=${c.sub} FOR SHARE`;
  }
  const [member, ceiling] = await Promise.all([readMemberDelegation(c), getCopilotStore().getAutonomy(c.workspaceId)]);
  return { member, ceiling: ceiling ? { mode: ceiling.mode, updatedAt: ceiling.updatedAt } : null,
    allowed: autopilotAuthorized({ entitlement: c.entitlement, held: c.holder.permissions, workspaceOptIn: !!ceiling && ceiling.mode !== "ask_always" }).allowed };
}
