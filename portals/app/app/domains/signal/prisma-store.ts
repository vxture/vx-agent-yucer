import { discoveryEventKey } from "./lib/discovery";
import type { FunnelExitDraft } from "../shared/funnel-exit";
import { withDomainTransaction, getPrismaClient } from "../../lib/db";
import { assertWritable } from "../shared/column-locks";
import type { SignalStatus, SignalType } from "./lib/scoring";
import type {
  LeadFilter,
  LeadRecord,
  LeadStatus,
  NewLead,
  NewSignal,
  SignalFilter,
  SignalRecord,
  SignalStore,
  FunnelExitRecord,
} from "./store";
import { lockKey } from "../shared/allocate";
import type { Prisma } from "@prisma/client";

// Prisma-backed SignalStore over yucer_pipeline.
//
// Two write paths, two different reasons for care:
//
//   recordSignal  - a unique-constraint collision on (workspace, source,
//                   source_ref) is NORMAL. A feed replaying its own records is
//                   ordinary traffic, so the collision returns null instead of
//                   throwing, and the caller counts it.
//   resolveSignal - checked against the column-lock mirror before it goes out,
//                   so an attempt to write evidence fails here with a named
//                   violation rather than at the driver.

const SIGNAL_TABLE = "yucer_pipeline.signal";
const LEAD_TABLE = "yucer_pipeline.lead";

async function nextLeadNo(tx: Prisma.TransactionClient, workspaceId: string): Promise<string> {
  // Count + 1 collides after a deleted earlier record leaves a gap. Allocate
  // above surviving business numbers, under the workspace allocation lock.
  const [row] = await tx.$queryRaw<{ next_no: bigint }[]>`SELECT COALESCE(MAX(substring(lead_no FROM '^LEAD-([0-9]+)$')::bigint), 0) + 1 AS next_no
    FROM yucer_pipeline.lead WHERE workspace_id = ${workspaceId}::uuid`;
  return `LEAD-${String(row!.next_no).padStart(5, "0")}`;
}

/** One mapping, so the per-subject and workspace-wide reads cannot disagree. */
function toExit(r: Record<string, unknown>): FunnelExitRecord {
  return {
    id: String(r.id),
    stage: r.stage as FunnelExitDraft["stage"],
    subjectId: String(r.subjectId),
    outcome: String(r.outcome),
    reasonCode: String(r.reasonCode),
    note: (r.note as string | null) ?? null,
    decidedBySub: String(r.decidedBySub),
    decidedAt: r.decidedAt as Date,
  };
}

export class PrismaSignalStore implements SignalStore {
  async conversionTransaction<T>(workspaceId: string, leadId: string, work: () => Promise<T>): Promise<T> {
    return withDomainTransaction(async () => {
      const p = await getPrismaClient();
      await p.$queryRaw`SELECT id FROM yucer_pipeline.lead WHERE workspace_id = ${workspaceId}::uuid AND id = ${leadId}::uuid FOR UPDATE`;
      return work();
    });
  }

  async recordSignal(workspaceId: string, signal: NewSignal): Promise<SignalRecord | null> {
    const p = await getPrismaClient();
    // ON CONFLICT keeps a normal replay from aborting the enclosing sync
    // transaction. Other constraints still fail the whole batch.
    const rows = await p.signal.createManyAndReturn({
      data: [{
        workspaceId, source: signal.source, sourceRef: signal.sourceRef,
        signalType: signal.signalType, subject: signal.subject,
        payload: (signal.payload ?? {}) as Record<string, never>,
        detectedAt: signal.detectedAt ?? new Date(), accountId: signal.accountId ?? null,
      }],
      skipDuplicates: true,
    });
    return rows[0] ? toSignal(rows[0] as Record<string, unknown>) : null;
  }

  async listSignals(workspaceId: string, filter: SignalFilter = {}): Promise<SignalRecord[]> {
    const p = await getPrismaClient();
    const rows = await p.signal.findMany({
      where: {
        workspaceId,
        ...(filter.id ? { id: filter.id } : {}),
        ...(filter.term ? { OR: [{ subject: filter.term }, ...(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(filter.term) ? [{ id: filter.term }] : [])] } : {}),
        ...(filter.status ? { status: filter.status } : {}),
        ...(filter.signalType ? { signalType: filter.signalType } : {}),
        ...(filter.accountId ? { accountId: filter.accountId } : {}),
        ...(filter.minScore != null ? { score: { gte: filter.minScore } } : {}),
      },
      // Matches idx_signal_ws_status_score. Highest first, newest as tie-break:
      // the inbox exists to put the best lead at the top.
      // nulls last, explicitly: Postgres puts NULLs FIRST on a bare DESC, which
      // would float unscored signals above a 90 at the top of the inbox.
      orderBy: [{ score: { sort: "desc", nulls: "last" } }, { detectedAt: "desc" }],
      ...(filter.limit ? { take: filter.limit } : {}),
    });
    return rows.map((r: Record<string, unknown>) => toSignal(r));
  }

  async getSignal(workspaceId: string, id: string): Promise<SignalRecord | null> {
    const p = await getPrismaClient();
    const row = await p.signal.findFirst({ where: { id, workspaceId } });
    return row ? toSignal(row as Record<string, unknown>) : null;
  }

  async resolveSignal(
    workspaceId: string,
    id: string,
    patch: { accountId?: string | null; score?: number; status?: SignalStatus },
    expected?: { accountId: string | null; score: number | null; status: SignalStatus },
  ): Promise<boolean> {
    const p = await getPrismaClient();
    const data: Record<string, unknown> = { ...patch, updatedAt: new Date() };

    const guard = assertWritable(SIGNAL_TABLE, data);
    if (!guard.ok) {
      throw new Error(
        `refusing to write signal evidence: ${guard.violations.map((v) => v.message).join("; ")}`,
      );
    }

    // A structurally compatible snapshot can carry evidence and scope fields.
    // Compare only resolution fields; never spread a record into Prisma filters.
    const res = await p.signal.updateMany({
      where: {
        id,
        workspaceId,
        ...(expected ? { accountId: expected.accountId, score: expected.score, status: expected.status } : {}),
      },
      data,
    });
    return res.count > 0;
  }

  async createLead(workspaceId: string, lead: NewLead): Promise<LeadRecord> {
    const p = await getPrismaClient();
    // lead_no is a human-facing immutable business number. Serialised by an
    // advisory lock, not merely by the transaction - see domains/shared/allocate.ts.
    return p.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${lockKey("lead_no")}::int, hashtext(${workspaceId})::int)`;
      const leadNo = await nextLeadNo(tx, workspaceId);
      const row = await tx.lead.create({
        data: {
          workspaceId,
          leadNo,
          subject: lead.subject ?? null, summary: lead.summary ?? null, contactId: lead.contactId ?? null,
          nextFollowUpOn: lead.nextFollowUpOn ? new Date(lead.nextFollowUpOn) : null,
          companyName: lead.companyName,
          contactName: lead.contactName ?? null,
          accountId: lead.accountId,
          signalId: lead.signalId,
          campaignId: lead.campaignId,
          score: lead.score,
          ownerSub: lead.ownerSub ?? null,
        },
      });
      return toLead(row as Record<string, unknown>);
    });
  }

  async listLeads(workspaceId: string, filter: LeadFilter = {}): Promise<LeadRecord[]> {
    const p = await getPrismaClient();
    const rows = await p.lead.findMany({
      where: {
        workspaceId,
        ...(filter.id ? { id: filter.id } : {}),
        ...(filter.term ? { OR: [{ companyName: filter.term }, { subject: filter.term }, { leadNo: filter.term }] } : {}),
        ...(filter.status ? { status: filter.status } : {}),
        ...(filter.ownerSub ? { ownerSub: filter.ownerSub } : {}),
      },
      orderBy: [{ score: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
      ...(filter.limit ? { take: filter.limit } : {}),
    });
    return rows.map((r: Record<string, unknown>) => toLead(r));
  }

  async promoteToLead(workspaceId: string, signalId: string, lead: NewLead,
    expected: { score: number | null; accountId: string | null; status?: SignalStatus }): Promise<LeadRecord | null> {
    const p = await getPrismaClient();
    return p.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${lockKey("lead_no")}::int, hashtext(${workspaceId})::int)`;
      // The existing workspace allocation lock also serializes cross-source
      // copies. Re-read after taking it; a pre-lock snapshot is insufficient.
      const target = await tx.signal.findFirst({ where: { workspaceId, id: signalId } });
      if (!target) return null;
      const eventKey = discoveryEventKey(toSignal(target as Record<string, unknown>));
      if (!eventKey.startsWith("record:")) {
        const peers = await tx.signal.findMany({ where: { workspaceId, source: { in: ["ccgp", "ggzy"] }, status: "promoted", id: { not: signalId } } });
        if (peers.some(peer => discoveryEventKey(toSignal(peer as Record<string, unknown>)) === eventKey)) return null;
      }
      if (expected.score === null && expected.status !== "new") return null;
      const moved = await tx.signal.updateMany({
        where: { id: signalId, workspaceId, status: expected.status ?? "scored", score: expected.score, accountId: expected.accountId },
        data: { status: "promoted", updatedAt: new Date() },
      });
      if (moved.count !== 1) return null;
      const leadNo = await nextLeadNo(tx, workspaceId);
      const row = await tx.lead.create({ data: {
        workspaceId, leadNo,
        subject: lead.subject ?? null, summary: lead.summary ?? null, contactId: lead.contactId ?? null,
        nextFollowUpOn: lead.nextFollowUpOn ? new Date(lead.nextFollowUpOn) : null,
        companyName: lead.companyName, contactName: lead.contactName ?? null,
        accountId: expected.accountId, signalId, campaignId: lead.campaignId,
        score: expected.score, ownerSub: lead.ownerSub ?? null,
      } });
      return toLead(row as Record<string, unknown>);
    });
  }

  async getLead(workspaceId: string, id: string): Promise<LeadRecord | null> {
    const p = await getPrismaClient();
    const row = await p.lead.findFirst({ where: { id, workspaceId } });
    return row ? toLead(row as Record<string, unknown>) : null;
  }

  async updateLead(
    workspaceId: string,
    id: string,
    patch: {
      subject?: string | null;
      summary?: string | null;
      contactId?: string | null;
      nextFollowUpOn?: string | null;
      companyName?: string;
      contactName?: string | null;
      accountId?: string | null;
      score?: number;
      ownerSub?: string | null;
      status?: LeadStatus;
      convertedOpportunityId?: string | null;
    },
    expected?: LeadRecord,
  ): Promise<boolean> {
    const p = await getPrismaClient();
    const data: Record<string, unknown> = { ...patch, updatedAt: new Date() };

    if (patch.nextFollowUpOn !== undefined) data.nextFollowUpOn = patch.nextFollowUpOn ? new Date(patch.nextFollowUpOn) : null;

    // signal_id and campaign_id are the attribution record. They are absent from
    // the patch type, and this catches anything that got past the type system.
    const guard = assertWritable(LEAD_TABLE, data);
    if (!guard.ok) {
      throw new Error(
        `refusing to write lead attribution: ${guard.violations.map((v) => v.message).join("; ")}`,
      );
    }

    const res = await p.lead.updateMany({ where: { id, workspaceId, ...(expected ? {
      status: expected.status, accountId: expected.accountId, ownerSub: expected.ownerSub,
      contactId: expected.contactId ?? null, subject: expected.subject ?? null, summary: expected.summary ?? null,
      companyName: expected.companyName, contactName: expected.contactName,
      nextFollowUpOn: expected.nextFollowUpOn ? new Date(expected.nextFollowUpOn) : null,
    } : {}) }, data });
    return res.count > 0;
  }

  async deleteLead(workspaceId: string, id: string): Promise<boolean> {
    const p = await getPrismaClient();
    // deleteMany rather than delete: it takes the workspace predicate in the
    // same statement and returns a count instead of throwing on a miss, so a
    // lead in another tenant reads as "not found" rather than as an error
    // that says the row exists.
    // THE EXIT ROWS GO FIRST, in the same transaction. subject_id is
    // polymorphic and has no foreign key, so nothing cascades for it
    // (incr/0033) - and a note explaining why a lead ended must not outlive
    // the lead. Ordered this way so a failure leaves the lead AND its notes,
    // rather than notes with nothing to attach to.
    const deleted = await p.$transaction(async tx => {
      await tx.funnelExit.deleteMany({ where: { workspaceId, stage: "lead", subjectId: id } });
      return tx.lead.deleteMany({ where: { id, workspaceId } });
    });
    return deleted.count > 0;
  }

  async recordFunnelExit(workspaceId: string, input: FunnelExitDraft): Promise<void> {
    const p = await getPrismaClient();
    // INSERT ONLY - the table has no UPDATE grant (incr/0033). A correction is
    // a new row, because this is somebody's account of why something ended.
    await p.funnelExit.create({ data: { workspaceId, ...input } });
  }

  async listFunnelExits(workspaceId: string, subjectId: string): Promise<FunnelExitRecord[]> {
    const p = await getPrismaClient();
    const rows = await p.funnelExit.findMany({
      where: { workspaceId, subjectId },
      orderBy: { decidedAt: "desc" },
    });
    return rows.map(toExit);
  }

  async closeSignal(workspaceId: string, id: string, from: SignalStatus,
    to: "dismissed" | "duplicate", exit: FunnelExitDraft): Promise<boolean> {
    const p = await getPrismaClient();
    return p.$transaction(async tx => {
      const result = await tx.signal.updateMany({ where: { id, workspaceId, status: from }, data: { status: to, updatedAt: new Date() } });
      if (result.count !== 1) return false;
      await tx.funnelExit.create({ data: { workspaceId, ...exit } });
      return true;
    });
  }

  async listAllFunnelExits(workspaceId: string): Promise<FunnelExitRecord[]> {
    const p = await getPrismaClient();
    const rows = await p.funnelExit.findMany({
      where: { workspaceId },
      orderBy: { decidedAt: "desc" },
    });
    return rows.map(toExit);
  }
}

function toSignal(r: Record<string, unknown>): SignalRecord {
  return {
    id: String(r.id),
    workspaceId: String(r.workspaceId),
    source: String(r.source),
    sourceRef: (r.sourceRef as string | null) ?? null,
    signalType: r.signalType as SignalType,
    subject: String(r.subject),
    payload: (r.payload ?? {}) as Record<string, unknown>,
    detectedAt: r.detectedAt as Date,
    accountId: (r.accountId as string | null) ?? null,
    score: (r.score as number | null) ?? null,
    targeting: (r.targeting as SignalRecord["targeting"]) ?? null,
    status: r.status as SignalStatus,
  };
}

function toLead(r: Record<string, unknown>): LeadRecord {
  return {
    subject: r.subject as string | null ?? null, summary: r.summary as string | null ?? null,
    contactId: r.contactId as string | null ?? null,
    nextFollowUpOn: r.nextFollowUpOn instanceof Date ? r.nextFollowUpOn.toISOString().slice(0, 10) : null,
    id: String(r.id),
    workspaceId: String(r.workspaceId),
    leadNo: String(r.leadNo),
    companyName: String(r.companyName),
    contactName: (r.contactName as string | null) ?? null,
    accountId: (r.accountId as string | null) ?? null,
    signalId: (r.signalId as string | null) ?? null,
    campaignId: (r.campaignId as string | null) ?? null,
    score: (r.score as number | null) ?? null,
    ownerSub: (r.ownerSub as string | null) ?? null,
    status: r.status as LeadStatus,
    convertedOpportunityId: (r.convertedOpportunityId as string | null) ?? null,
    createdAt: r.createdAt as Date,
  };
}
