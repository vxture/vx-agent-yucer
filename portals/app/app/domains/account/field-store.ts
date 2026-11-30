// D4 evidence-plane persistence port (yucer_field, ADR-006).
//
// Separate from account/store.ts because it spans a different schema with a
// different write discipline - evidence is append-only and a commitment exposes
// only its lifecycle - but it belongs to the SAME capability domain. ADR-006 is
// explicit that a schema is not a domain.
//
// Two rules shape this interface:
//
//   1. There is no updateInteraction and no deleteInteraction. A correction is
//      recordInteraction() with correctsInteractionId set. The database agrees:
//      the increment revokes UPDATE and never grants DELETE.
//   2. closeCommitment takes a PLAN, not a status. planCommitmentClosure()
//      decides what a closure means; the port only writes what it was handed.
//      A port that accepted `status: "met"` directly would be the way around
//      the evidence rule.

import type {
  ClosureEvidenceKind,
  CommitmentDirection,
  CommitmentStatus,
  InteractionChannel,
} from "./lib/commitment";
import {
  DEFAULT_CONTACT_RECENCY_POLICY,
  type ContactRecencyPolicy,
} from "./lib/contact-recency-policy";

export interface InteractionRecord {
  id: string;
  workspaceId: string;
  accountId: string;
  opportunityId: string | null;
  projectId: string | null;
  channel: InteractionChannel;
  direction: "outbound" | "inbound";
  occurredAt: Date;
  actorSub: string;
  subject: string | null;
  /** Verbatim, and never rewritten by a later interpretation. */
  rawNote: string;
  summary: string | null;
  captureMode: string;
  correctsInteractionId: string | null;
}

export interface NewInteraction {
  accountId: string;
  /** Who on our side. Set by the service from the session, never by a caller. */
  actorSub: string;
  opportunityId?: string | null;
  projectId?: string | null;
  channel: InteractionChannel;
  direction?: "outbound" | "inbound";
  occurredAt: Date;
  subject?: string | null;
  rawNote: string;
  summary?: string | null;
  captureMode?: string;
  correctsInteractionId?: string | null;
  /** Who else was there. Written in the same unit of work as the interaction. */
  participants?: readonly NewParticipant[];
}

export interface NewParticipant {
  contactId?: string | null;
  memberSub?: string | null;
  externalName?: string | null;
  roleAtTime?: string | null;
}

export interface ParticipantRecord extends NewParticipant {
  id: string;
  workspaceId: string;
  interactionId: string;
}

export interface CommitmentRecord {
  id: string;
  workspaceId: string;
  accountId: string;
  opportunityId: string | null;
  originInteractionId: string | null;
  direction: CommitmentDirection;
  statement: string;
  ownerSub: string | null;
  counterpartContactId: string | null;
  dueAt: Date;
  status: CommitmentStatus;
  closureEvidenceKind: ClosureEvidenceKind | null;
  closureEvidenceId: string | null;
  metAt: Date | null;
  waivedBySub: string | null;
  waiveReason: string | null;
  /** incr/0104. Who recorded it; absent or null for rows older than that, and
   *  a null author is nobody (ADR-037). */
  createdBySub?: string | null;
}

export interface NewCommitment {
  accountId: string;
  opportunityId?: string | null;
  originInteractionId?: string | null;
  direction: CommitmentDirection;
  statement: string;
  ownerSub?: string | null;
  counterpartContactId?: string | null;
  dueAt: Date;
  /** Set by the service from the session, never by a caller. */
  createdBySub?: string | null;
}

/** The whitelisted lifecycle patch - exactly the columns the increment grants. */
export interface CommitmentClosurePatch {
  status: CommitmentStatus;
  closureEvidenceKind?: ClosureEvidenceKind;
  closureEvidenceId?: string;
  metAt?: Date;
  waivedBySub?: string;
  waiveReason?: string;
}

export interface InteractionFilter {
  accountId?: string;
  opportunityId?: string;
  limit?: number;
  /** Server-resolved complete opportunity visibility; never accept from a client. */
  readableOpportunityIds?: readonly string[];
}

export interface CommitmentFilter {
  accountId?: string;
  opportunityId?: string;
  status?: CommitmentStatus;
  /** Open and past this instant. The overdue list. */
  overdueAt?: Date;
  limit?: number;
}

export interface FieldStore {
  /** Joins a formal visit write so original text and its reference commit together. */
  transaction?<T>(work: () => Promise<T>): Promise<T>;
  /** In-memory projection of the formal immutable visit scope; SQL derives it from FKs. */
  bindVisitInteraction?(workspaceId: string, interactionId: string, opportunityIds: readonly string[], visitId: string): Promise<void>;
  /** Append-only. Returns the row, including the id later evidence cites. */
  recordInteraction(workspaceId: string, input: NewInteraction): Promise<InteractionRecord>;
  listInteractions(workspaceId: string, filter?: InteractionFilter): Promise<InteractionRecord[]>;
  /** One interaction by id, or null - what a commitment's evidence must point at. */
  getInteraction(workspaceId: string, id: string): Promise<InteractionRecord | null>;
  listParticipants(workspaceId: string, interactionId: string): Promise<ParticipantRecord[]>;
  listParticipantsBulk(workspaceId: string, interactionIds: readonly string[]): Promise<ParticipantRecord[]>;

  /**
   * Most recent recorded interaction per CONTACT on one account.
   *
   * Its own method rather than a join the caller assembles, because the join is
   * the whole point: interaction_participant is what turns "we contacted this
   * company" into "we contacted this person", and that distinction is what the
   * decision chain needs. A contact absent from the result has no recorded
   * interaction at all, which is deliberately different from having an old one.
   */
  lastContactByContact(workspaceId: string, accountId: string): Promise<Map<string, Date>>;

  /**
   * The most recent interaction instant for an account, or null.
   *
   * Exists as its own method rather than as listInteractions()[0] because it is
   * read on every health recompute and must not pull a note body to answer a
   * question about a date.
   */
  lastContactAt(workspaceId: string, accountId: string): Promise<Date | null>;

  createCommitment(workspaceId: string, input: NewCommitment): Promise<CommitmentRecord>;
  getCommitment(workspaceId: string, id: string): Promise<CommitmentRecord | null>;
  listCommitments(workspaceId: string, filter?: CommitmentFilter): Promise<CommitmentRecord[]>;
  /** ADR-037. Hard deletes - the service decides whether a row may go. */
  removeInteraction(workspaceId: string, id: string): Promise<boolean>;
  removeCommitment(workspaceId: string, id: string): Promise<boolean>;
  /**
   * What relies on one interaction: corrections of it, promises it originated,
   * promises closed on it, and (in the database) a deal's evidence and a
   * rival's basis. Zero means nothing does.
   */
  interactionCitations(workspaceId: string, id: string): Promise<number>;
  /** Takes a decided plan; see the note at the top of this file. */
  applyClosure(workspaceId: string, id: string, patch: CommitmentClosurePatch): Promise<boolean>;

  /** incr/0065. No row is a valid state - it means "shipped defaults", not an error. */
  getContactRecencyPolicy(workspaceId: string): Promise<ContactRecencyPolicy>;
  setContactRecencyPolicy(workspaceId: string, policy: ContactRecencyPolicy): Promise<void>;
}

export class InMemoryFieldStore implements FieldStore {
  private interactions: InteractionRecord[] = [];
  private participants: ParticipantRecord[] = [];
  private commitments = new Map<string, CommitmentRecord>();
  private recencyPolicies = new Map<string, ContactRecencyPolicy>();
  private seq = 0;
  private visitScopes = new Map<string, { visitId: string; opportunityIds: readonly string[] }>();
  private transactionTail: Promise<unknown> = Promise.resolve();
  private effectiveInteraction(workspaceId:string,interactionId:string):boolean {
    const key=`${workspaceId}:${interactionId}`,binding=this.visitScopes.get(key);
    if(!binding)return true;
    return [...this.visitScopes.entries()].filter(([id,value])=>id.startsWith(`${workspaceId}:`)&&value.visitId===binding.visitId).at(-1)?.[0]===key;
  }

  transaction<T>(work: () => Promise<T>): Promise<T> {
    const run = this.transactionTail.catch(() => undefined).then(async () => {
      const before = structuredClone({ interactions:this.interactions, participants:this.participants,
        commitments:this.commitments, recencyPolicies:this.recencyPolicies, visitScopes:this.visitScopes, seq:this.seq });
      try { return await work(); } catch (error) { Object.assign(this,before); throw error; }
    });
    this.transactionTail = run; return run;
  }

  async recordInteraction(workspaceId: string, input: NewInteraction): Promise<InteractionRecord> {
    this.seq += 1;
    const row: InteractionRecord = {
      id: `int_${this.seq}`,
      workspaceId,
      accountId: input.accountId,
      opportunityId: input.opportunityId ?? null,
      projectId: input.projectId ?? null,
      channel: input.channel,
      direction: input.direction ?? "outbound",
      occurredAt: input.occurredAt,
      actorSub: input.actorSub,
      subject: input.subject ?? null,
      rawNote: input.rawNote,
      summary: input.summary ?? null,
      captureMode: input.captureMode ?? "manual",
      correctsInteractionId: input.correctsInteractionId ?? null,
    };
    this.interactions.push(row);

    for (const p of input.participants ?? []) {
      this.seq += 1;
      this.participants.push({
        id: `par_${this.seq}`,
        workspaceId,
        interactionId: row.id,
        contactId: p.contactId ?? null,
        memberSub: p.memberSub ?? null,
        externalName: p.externalName ?? null,
        roleAtTime: p.roleAtTime ?? null,
      });
    }
    return { ...row };
  }

  async listInteractions(workspaceId: string, filter: InteractionFilter = {}): Promise<InteractionRecord[]> {
    let rows = this.interactions.filter((i) => i.workspaceId === workspaceId);
    if (filter.accountId) rows = rows.filter((i) => i.accountId === filter.accountId);
    const readable=new Set(filter.readableOpportunityIds??[]);
    rows=rows.filter(row=>{
      const key=`${workspaceId}:${row.id}`,binding=this.visitScopes.get(key);
      if(!binding)return true;
      const history=[...this.visitScopes.entries()].filter(([id,value])=>id.startsWith(`${workspaceId}:`)&&value.visitId===binding.visitId);
      return history.at(-1)?.[0]===key&&history.every(([,value])=>value.opportunityIds.every(id=>readable.has(id)));
    });
    if (filter.opportunityId) rows = rows.filter((i) => i.opportunityId === filter.opportunityId || this.visitScopes.get(`${workspaceId}:${i.id}`)?.opportunityIds.includes(filter.opportunityId!));
    // Newest first, matching the adapter's ORDER BY.
    rows = [...rows].sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime());
    return filter.limit ? rows.slice(0, filter.limit) : rows;
  }
  async bindVisitInteraction(workspaceId:string,interactionId:string,opportunityIds:readonly string[],visitId:string) {
    if(!this.interactions.some(row=>row.workspaceId===workspaceId&&row.id===interactionId))throw Error("visit_feedback_source_unavailable");
    this.visitScopes.set(`${workspaceId}:${interactionId}`,{visitId,opportunityIds:[...new Set(opportunityIds)]});
  }

  async getInteraction(workspaceId: string, id: string): Promise<InteractionRecord | null> {
    return this.interactions.find((i) => i.workspaceId === workspaceId && i.id === id) ?? null;
  }

  async lastContactByContact(workspaceId: string, accountId: string): Promise<Map<string, Date>> {
    const onAccount = new Map<string, Date>();
    for (const i of this.interactions) {
      if (i.workspaceId !== workspaceId || i.accountId !== accountId || !this.effectiveInteraction(workspaceId,i.id)) continue;
      onAccount.set(i.id, i.occurredAt);
    }
    const out = new Map<string, Date>();
    for (const p of this.participants) {
      if (p.workspaceId !== workspaceId || !p.contactId) continue;
      const at = onAccount.get(p.interactionId);
      if (!at) continue;
      const prior = out.get(p.contactId);
      if (!prior || at.getTime() > prior.getTime()) out.set(p.contactId, at);
    }
    return out;
  }

  async listParticipants(workspaceId: string, interactionId: string): Promise<ParticipantRecord[]> {
    return this.participants.filter((p) => p.workspaceId === workspaceId && p.interactionId === interactionId);
  }

  async listParticipantsBulk(workspaceId: string, interactionIds: readonly string[]): Promise<ParticipantRecord[]> {
    const ids = new Set(interactionIds);
    return this.participants.filter((p) => p.workspaceId === workspaceId && ids.has(p.interactionId));
  }

  async lastContactAt(workspaceId: string, accountId: string): Promise<Date | null> {
    const rows = this.interactions.filter((i) => i.workspaceId === workspaceId && i.accountId === accountId && this.effectiveInteraction(workspaceId,i.id));
    if (rows.length === 0) return null;
    return new Date(Math.max(...rows.map((i) => i.occurredAt.getTime())));
  }

  async removeInteraction(workspaceId: string, id: string): Promise<boolean> {
    const at = this.interactions.findIndex((i) => i.workspaceId === workspaceId && i.id === id);
    if (at < 0) return false;
    this.interactions.splice(at, 1);
    return true;
  }

  async removeCommitment(workspaceId: string, id: string): Promise<boolean> {
    const held = this.commitments.get(id);
    if (!held || held.workspaceId !== workspaceId) return false;
    this.commitments.delete(id);
    return true;
  }

  async interactionCitations(workspaceId: string, id: string): Promise<number> {
    // The pipeline's own citations (a deal's evidence, a rival's basis) live in
    // another store; the database counts those, and the db test covers them.
    const corrections = this.interactions.filter(
      (i) => i.workspaceId === workspaceId && i.correctsInteractionId === id,
    ).length;
    const promises = [...this.commitments.values()].filter(
      (c) =>
        c.workspaceId === workspaceId &&
        (c.originInteractionId === id || (c.closureEvidenceKind === "interaction" && c.closureEvidenceId === id)),
    ).length;
    return corrections + promises + (this.visitScopes.has(`${workspaceId}:${id}`) ? 1 : 0);
  }

  async createCommitment(workspaceId: string, input: NewCommitment): Promise<CommitmentRecord> {
    this.seq += 1;
    const row: CommitmentRecord = {
      id: `cmt_${this.seq}`,
      workspaceId,
      accountId: input.accountId,
      opportunityId: input.opportunityId ?? null,
      originInteractionId: input.originInteractionId ?? null,
      direction: input.direction,
      statement: input.statement,
      ownerSub: input.ownerSub ?? null,
      counterpartContactId: input.counterpartContactId ?? null,
      dueAt: input.dueAt,
      status: "open",
      closureEvidenceKind: null,
      closureEvidenceId: null,
      metAt: null,
      waivedBySub: null,
      waiveReason: null,
      createdBySub: input.createdBySub ?? null,
    };
    this.commitments.set(row.id, row);
    return { ...row };
  }

  async getCommitment(workspaceId: string, id: string): Promise<CommitmentRecord | null> {
    const row = this.commitments.get(id);
    return row && row.workspaceId === workspaceId ? { ...row } : null;
  }

  async listCommitments(workspaceId: string, filter: CommitmentFilter = {}): Promise<CommitmentRecord[]> {
    let rows = [...this.commitments.values()].filter((c) => c.workspaceId === workspaceId);
    if (filter.accountId) rows = rows.filter((c) => c.accountId === filter.accountId);
    if (filter.opportunityId) rows = rows.filter((c) => c.opportunityId === filter.opportunityId);
    if (filter.status) rows = rows.filter((c) => c.status === filter.status);
    if (filter.overdueAt) {
      const at = filter.overdueAt.getTime();
      rows = rows.filter((c) => c.status === "open" && c.dueAt.getTime() < at);
    }
    // Soonest due first: the overdue list is a work queue, and the oldest
    // broken promise is the one that matters most.
    rows = [...rows].sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());
    return filter.limit ? rows.slice(0, filter.limit) : rows;
  }

  async applyClosure(workspaceId: string, id: string, patch: CommitmentClosurePatch): Promise<boolean> {
    const row = this.commitments.get(id);
    if (!row || row.workspaceId !== workspaceId) return false;
    row.status = patch.status;
    if (patch.closureEvidenceKind !== undefined) row.closureEvidenceKind = patch.closureEvidenceKind;
    if (patch.closureEvidenceId !== undefined) row.closureEvidenceId = patch.closureEvidenceId;
    if (patch.metAt !== undefined) row.metAt = patch.metAt;
    if (patch.waivedBySub !== undefined) row.waivedBySub = patch.waivedBySub;
    if (patch.waiveReason !== undefined) row.waiveReason = patch.waiveReason;
    return true;
  }

  async getContactRecencyPolicy(workspaceId: string): Promise<ContactRecencyPolicy> {
    return this.recencyPolicies.get(workspaceId) ?? DEFAULT_CONTACT_RECENCY_POLICY;
  }

  async setContactRecencyPolicy(workspaceId: string, policy: ContactRecencyPolicy): Promise<void> {
    this.recencyPolicies.set(workspaceId, { ...policy });
  }

  /** Test/offline helper. */
  seed(input: {
    interactions?: InteractionRecord[];
    commitments?: CommitmentRecord[];
    participants?: ParticipantRecord[];
  }): void {
    this.interactions.push(...(input.interactions ?? []));
    for (const c of input.commitments ?? []) this.commitments.set(c.id, { ...c });
    // Participants are seeded separately rather than nested in the interaction,
    // because who was in the room is the join the decision chain reads and a
    // fixture that omitted it would silently render every contact as never
    // having been met.
    this.participants.push(...(input.participants ?? []));
  }
}
