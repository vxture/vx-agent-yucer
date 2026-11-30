import { getPrismaClient, withDomainTransaction } from "../../lib/db";
import { assertWritable } from "../shared/column-locks";
import type {
  ClosureEvidenceKind,
  CommitmentDirection,
  CommitmentStatus,
  InteractionChannel,
} from "./lib/commitment";
import type {
  CommitmentClosurePatch,
  CommitmentFilter,
  CommitmentRecord,
  FieldStore,
  InteractionFilter,
  InteractionRecord,
  NewCommitment,
  NewInteraction,
  ParticipantRecord,
} from "./field-store";
import {
  DEFAULT_CONTACT_RECENCY_POLICY,
  type ContactRecencyPolicy,
} from "./lib/contact-recency-policy";

// Prisma-backed FieldStore over yucer_field (ADR-006).
//
// There is no updateInteraction here and there cannot be one: incr/0004 revokes
// UPDATE on the evidence tables and never grants DELETE, so a correction is a
// new row and an erasure is an operator action through db-init. The port has no
// method for either, which is the point.
//
// The commitment closure runs through assertWritable() like every other write
// in this repo, against the mirror that now reads the increment's locks too.

const COMMITMENT_TABLE = "yucer_field.commitment";
const CONTACT_RECENCY_POLICY_TABLE = "yucer_field.contact_recency_policy";

export class PrismaFieldStore implements FieldStore {
  transaction<T>(work: () => Promise<T>): Promise<T> { return withDomainTransaction(work); }
  private async supersededVisitSources(workspaceId:string):Promise<string[]> {
    const rows=await (await getPrismaClient()).visitFeedbackRevision.findMany({where:{workspaceId},select:{visitId:true,revision:true,interactionId:true}});
    const latest=new Map<string,number>();
    for(const row of rows)latest.set(row.visitId,Math.max(latest.get(row.visitId)??0,row.revision));
    return rows.filter(row=>row.revision!==latest.get(row.visitId)).map(row=>row.interactionId);
  }
  async recordInteraction(workspaceId: string, input: NewInteraction): Promise<InteractionRecord> {
    const p = await getPrismaClient();

    // One transaction. An interaction whose participants failed to write is a
    // meeting nobody attended - and participants are the half that answers
    // "has anyone here ever MET the economic buyer".
    return p.$transaction(async (tx) => {
      const row = await tx.interaction.create({
        data: {
          workspaceId,
          accountId: input.accountId,
          opportunityId: input.opportunityId ?? null,
          projectId: input.projectId ?? null,
          channel: input.channel,
          direction: input.direction ?? "outbound",
          occurredAt: input.occurredAt,
          actorSub: input.actorSub ?? "",
          subject: input.subject ?? null,
          rawNote: input.rawNote,
          summary: input.summary ?? null,
          captureMode: input.captureMode ?? "manual",
          correctsInteractionId: input.correctsInteractionId ?? null,
        },
      });

      for (const part of input.participants ?? []) {
        await tx.interactionParticipant.create({
          data: {
            workspaceId,
            interactionId: row.id as string,
            contactId: part.contactId ?? null,
            memberSub: part.memberSub ?? null,
            externalName: part.externalName ?? null,
            roleAtTime: part.roleAtTime ?? null,
          },
        });
      }

      return toInteraction(row as Record<string, unknown>);
    });
  }

  async listInteractions(workspaceId: string, filter: InteractionFilter = {}): Promise<InteractionRecord[]> {
    const p = await getPrismaClient();
    const feedback=await p.visitFeedbackRevision.findMany({where:{workspaceId},select:{id:true,interactionId:true,visitId:true,revision:true}});
    const scopes=feedback.length?await p.visitFeedbackScope.findMany({where:{workspaceId,feedbackRevisionId:{in:feedback.map(row=>row.id)}},select:{feedbackRevisionId:true,opportunityId:true}}):[];
    const readable=new Set(filter.readableOpportunityIds??[]),denied:string[]=[],related:string[]=[];
    const scopesByFeedback=new Map<string,string[]>(),historyByVisit=new Map<string,{latest:number;closure:Set<string>}>();
    for(const source of scopes)scopesByFeedback.set(source.feedbackRevisionId,[...(scopesByFeedback.get(source.feedbackRevisionId)??[]),source.opportunityId]);
    for(const row of feedback){
      const history=historyByVisit.get(row.visitId)??{latest:0,closure:new Set<string>()};
      history.latest=Math.max(history.latest,row.revision);
      for(const id of scopesByFeedback.get(row.id)??[])history.closure.add(id);
      historyByVisit.set(row.visitId,history);
    }
    for(const row of feedback){
      const ids=scopesByFeedback.get(row.id)??[],history=historyByVisit.get(row.visitId)!;
      if(history.latest>row.revision||[...history.closure].some(id=>!readable.has(id)))denied.push(row.interactionId);
      else if(filter.opportunityId&&ids.includes(filter.opportunityId))related.push(row.interactionId);
    }
    const rows = await p.interaction.findMany({
      where: {
        workspaceId,
        ...(filter.accountId ? { accountId: filter.accountId } : {}),
        ...(denied.length ? {id:{notIn:denied}} : {}),
        ...(filter.opportunityId ? { OR:[{opportunityId:filter.opportunityId},{id:{in:related}}] } : {}),
      },
      orderBy: { occurredAt: "desc" },
      ...(filter.limit ? { take: filter.limit } : {}),
    });
    return rows.map((r: Record<string, unknown>) => toInteraction(r));
  }

  async getInteraction(workspaceId: string, id: string): Promise<InteractionRecord | null> {
    const p = await getPrismaClient();
    const row = await p.interaction.findFirst({ where: { workspaceId, id } });
    return row ? toInteraction(row as Record<string, unknown>) : null;
  }

  async lastContactByContact(workspaceId: string, accountId: string): Promise<Map<string, Date>> {
    const p = await getPrismaClient();
    const superseded=await this.supersededVisitSources(workspaceId);

    // Two queries rather than one join. interaction_participant carries no
    // Prisma relation to interaction, and adding one would change the schema
    // for a read this small - the participants of one account's interactions.
    const interactions = await p.interaction.findMany({
      where: { workspaceId, accountId,...(superseded.length?{id:{notIn:superseded}}:{}) },
      select: { id: true, occurredAt: true },
    });
    if (interactions.length === 0) return new Map();

    const occurredAt = new Map<string, Date>();
    for (const i of interactions as { id: string; occurredAt: Date }[]) {
      occurredAt.set(i.id, i.occurredAt);
    }

    const rows = await p.interactionParticipant.findMany({
      where: {
        workspaceId,
        contactId: { not: null },
        interactionId: { in: [...occurredAt.keys()] },
      },
      select: { contactId: true, interactionId: true },
    });

    const out = new Map<string, Date>();
    for (const r of rows as { contactId: string | null; interactionId: string }[]) {
      const at = r.contactId ? occurredAt.get(r.interactionId) : undefined;
      if (!r.contactId || !at) continue;
      const prior = out.get(r.contactId);
      // Max, taken explicitly. Relying on row order to make the last write win
      // would be relying on an ordering the query does not ask for.
      if (!prior || at.getTime() > prior.getTime()) out.set(r.contactId, at);
    }
    return out;
  }

  async listParticipants(workspaceId: string, interactionId: string): Promise<ParticipantRecord[]> {
    const p = await getPrismaClient();
    const rows = await p.interactionParticipant.findMany({ where: { workspaceId, interactionId } });
    return rows.map((r: Record<string, unknown>) => ({
      id: String(r.id),
      workspaceId: String(r.workspaceId),
      interactionId: String(r.interactionId),
      contactId: r.contactId == null ? null : String(r.contactId),
      memberSub: r.memberSub == null ? null : String(r.memberSub),
      externalName: r.externalName == null ? null : String(r.externalName),
      roleAtTime: r.roleAtTime == null ? null : String(r.roleAtTime),
    }));
  }

  async listParticipantsBulk(workspaceId: string, interactionIds: readonly string[]): Promise<ParticipantRecord[]> {
    if (interactionIds.length === 0) return [];
    const p = await getPrismaClient();
    const rows = await p.interactionParticipant.findMany({
      where: { workspaceId, interactionId: { in: [...interactionIds] } },
    });
    return rows.map((r: Record<string, unknown>) => ({
      id: String(r.id),
      workspaceId: String(r.workspaceId),
      interactionId: String(r.interactionId),
      contactId: r.contactId == null ? null : String(r.contactId),
      memberSub: r.memberSub == null ? null : String(r.memberSub),
      externalName: r.externalName == null ? null : String(r.externalName),
      roleAtTime: r.roleAtTime == null ? null : String(r.roleAtTime),
    }));
  }

  async lastContactAt(workspaceId: string, accountId: string): Promise<Date | null> {
    const p = await getPrismaClient();
    const superseded=await this.supersededVisitSources(workspaceId);
    // select the one column - this is read on every health recompute and must
    // not pull note bodies to answer a question about a date.
    const row = await p.interaction.findFirst({
      where: { workspaceId, accountId,...(superseded.length?{id:{notIn:superseded}}:{}) },
      orderBy: { occurredAt: "desc" },
      select: { occurredAt: true },
    });
    return row ? (row.occurredAt as Date) : null;
  }

  async createCommitment(workspaceId: string, input: NewCommitment): Promise<CommitmentRecord> {
    const p = await getPrismaClient();
    const row = await p.commitment.create({
      data: {
        workspaceId,
        accountId: input.accountId,
        opportunityId: input.opportunityId ?? null,
        originInteractionId: input.originInteractionId ?? null,
        direction: input.direction,
        statement: input.statement,
        ownerSub: input.ownerSub ?? null,
        counterpartContactId: input.counterpartContactId ?? null,
        dueAt: input.dueAt,
        createdBySub: input.createdBySub ?? null,
      },
    });
    return toCommitment(row as Record<string, unknown>);
  }

  async removeInteraction(workspaceId: string, id: string): Promise<boolean> {
    const p = await getPrismaClient();
    // The participants go with it (ON DELETE CASCADE, incr/0004).
    const res = await p.interaction.deleteMany({ where: { id, workspaceId } });
    return res.count > 0;
  }

  async removeCommitment(workspaceId: string, id: string): Promise<boolean> {
    const p = await getPrismaClient();
    const res = await p.commitment.deleteMany({ where: { id, workspaceId } });
    return res.count > 0;
  }

  async interactionCitations(workspaceId: string, id: string): Promise<number> {
    const p = await getPrismaClient();
    const [corrections, origin, closedOn, evidence, rivals, visits] = await Promise.all([
      p.interaction.count({ where: { workspaceId, correctsInteractionId: id } }),
      p.commitment.count({ where: { workspaceId, originInteractionId: id } }),
      p.commitment.count({ where: { workspaceId, closureEvidenceKind: "interaction", closureEvidenceId: id } }),
      p.opportunityEvidence.count({ where: { workspaceId, interactionId: id } }),
      p.opportunityCompetitor.count({ where: { workspaceId, interactionId: id } }),
      p.visitFeedbackRevision.count({ where: { workspaceId, interactionId: id } }),
    ]);
    return corrections + origin + closedOn + evidence + rivals + visits;
  }

  async getCommitment(workspaceId: string, id: string): Promise<CommitmentRecord | null> {
    const p = await getPrismaClient();
    const row = await p.commitment.findFirst({ where: { id, workspaceId } });
    return row ? toCommitment(row as Record<string, unknown>) : null;
  }

  async listCommitments(workspaceId: string, filter: CommitmentFilter = {}): Promise<CommitmentRecord[]> {
    const p = await getPrismaClient();
    const rows = await p.commitment.findMany({
      where: {
        workspaceId,
        ...(filter.accountId ? { accountId: filter.accountId } : {}),
        ...(filter.opportunityId ? { opportunityId: filter.opportunityId } : {}),
        ...(filter.status ? { status: filter.status } : {}),
        ...(filter.overdueAt ? { status: "open", dueAt: { lt: filter.overdueAt } } : {}),
      },
      // Soonest due first: the oldest broken promise is the one that matters.
      orderBy: { dueAt: "asc" },
      ...(filter.limit ? { take: filter.limit } : {}),
    });
    return rows.map((r: Record<string, unknown>) => toCommitment(r));
  }

  async applyClosure(workspaceId: string, id: string, plan: CommitmentClosurePatch): Promise<boolean> {
    const p = await getPrismaClient();

    const patch: Record<string, unknown> = { status: plan.status, updatedAt: new Date() };
    if (plan.closureEvidenceKind !== undefined) patch.closureEvidenceKind = plan.closureEvidenceKind;
    if (plan.closureEvidenceId !== undefined) patch.closureEvidenceId = plan.closureEvidenceId;
    if (plan.metAt !== undefined) patch.metAt = plan.metAt;
    if (plan.waivedBySub !== undefined) patch.waivedBySub = plan.waivedBySub;
    if (plan.waiveReason !== undefined) patch.waiveReason = plan.waiveReason;

    const guard = assertWritable(COMMITMENT_TABLE, patch);
    if (!guard.ok) {
      throw new Error(
        `refusing to write locked columns: ${guard.violations.map((v) => v.message).join("; ")}`,
      );
    }

    const updated = await p.commitment.updateMany({ where: { id, workspaceId }, data: patch });
    return updated.count > 0;
  }

  /* --- 联系提醒阈值 (incr/0065) ------------------------------------------------
     NO ROW IS A VALID STATE, same discipline as forecast_threshold: incr/0065
     seeds every workspace that already has an account, and a workspace created
     afterwards has none until somebody changes something. */

  async getContactRecencyPolicy(workspaceId: string): Promise<ContactRecencyPolicy> {
    const p = await getPrismaClient();
    const row = await p.contactRecencyPolicy.findUnique({ where: { workspaceId } });
    if (!row) return DEFAULT_CONTACT_RECENCY_POLICY;
    return {
      quietDays: row.quietDays,
      staleDays: row.staleDays,
      chainWarmDays: row.chainWarmDays,
    };
  }

  async setContactRecencyPolicy(workspaceId: string, policy: ContactRecencyPolicy): Promise<void> {
    const p = await getPrismaClient();
    const update = {
      quietDays: policy.quietDays,
      staleDays: policy.staleDays,
      chainWarmDays: policy.chainWarmDays,
      updatedAt: new Date(),
    };
    const guard = assertWritable(CONTACT_RECENCY_POLICY_TABLE, update);
    if (!guard.ok) {
      throw new Error(
        `refusing to write a locked contact_recency_policy column: ${guard.violations.map((v) => v.message).join("; ")}`,
      );
    }
    await p.contactRecencyPolicy.upsert({
      where: { workspaceId },
      update,
      create: { workspaceId, ...update },
    });
  }
}

function toInteraction(r: Record<string, unknown>): InteractionRecord {
  return {
    id: String(r.id),
    workspaceId: String(r.workspaceId),
    accountId: String(r.accountId),
    opportunityId: r.opportunityId == null ? null : String(r.opportunityId),
    projectId: r.projectId == null ? null : String(r.projectId),
    channel: String(r.channel) as InteractionChannel,
    direction: String(r.direction) as "outbound" | "inbound",
    occurredAt: r.occurredAt as Date,
    actorSub: String(r.actorSub),
    subject: r.subject == null ? null : String(r.subject),
    rawNote: String(r.rawNote),
    summary: r.summary == null ? null : String(r.summary),
    captureMode: String(r.captureMode),
    correctsInteractionId: r.correctsInteractionId == null ? null : String(r.correctsInteractionId),
  };
}

function toCommitment(r: Record<string, unknown>): CommitmentRecord {
  return {
    id: String(r.id),
    workspaceId: String(r.workspaceId),
    accountId: String(r.accountId),
    opportunityId: r.opportunityId == null ? null : String(r.opportunityId),
    originInteractionId: r.originInteractionId == null ? null : String(r.originInteractionId),
    direction: String(r.direction) as CommitmentDirection,
    statement: String(r.statement),
    ownerSub: r.ownerSub == null ? null : String(r.ownerSub),
    counterpartContactId: r.counterpartContactId == null ? null : String(r.counterpartContactId),
    dueAt: r.dueAt as Date,
    status: String(r.status) as CommitmentStatus,
    closureEvidenceKind: r.closureEvidenceKind == null ? null : (String(r.closureEvidenceKind) as ClosureEvidenceKind),
    closureEvidenceId: r.closureEvidenceId == null ? null : String(r.closureEvidenceId),
    metAt: (r.metAt as Date | null) ?? null,
    waivedBySub: r.waivedBySub == null ? null : String(r.waivedBySub),
    waiveReason: r.waiveReason == null ? null : String(r.waiveReason),
    createdBySub: r.createdBySub == null ? null : String(r.createdBySub),
  };
}

