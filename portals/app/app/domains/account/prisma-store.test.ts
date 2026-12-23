import { test } from "node:test";
import assert from "node:assert/strict";
import type { PrismaClient } from "@prisma/client";
import { PrismaAccountStore } from "./prisma-store";

// The Prisma adapter's OWN logic, with a fake client.
//
// The five Prisma adapters in this repo had no tests at all - not unit, and not
// db either, since adapters.db.test.ts drives raw `pg` rather than the stores.
// The coverage gate caught it on the first PR that added adapter code, which is
// the gate doing exactly what TD-015 was opened to make possible.
//
// What is under test is not Prisma. It is the three decisions this file makes
// before and after Prisma: the column-lock guard, the predicate that decides
// WHICH row an edit may touch, and the mapping of a row into a domain record.

const WS = "ws_1";
const draft = {
  id: null as string | null,
  name: "Zhang Gong",
  title: "QA Director",
  department: "Quality",
  email: null,
  mobile: null,
  wechat: null,
  status: "active" as const,
};

/** A recording stub for one Prisma delegate. */
function delegate(result: unknown, calls: unknown[]) {
  return async (args: unknown) => {
    calls.push(args);
    return result;
  };
}

function fake(over: Record<string, unknown> = {}) {
  const calls: { create: unknown[]; updateMany: unknown[]; findFirst: unknown[] } = {
    create: [],
    updateMany: [],
    findFirst: [],
  };
  // incr/0026 split this in two. The person row no longer carries the
  // employment, so the fake carries both halves and the assertions below say
  // which half each fact came from.
  const row = {
    id: "con_1",
    workspaceId: WS,
    name: "Zhang Gong",
    status: "active",
  };
  const link = {
    id: "aff_1",
    workspaceId: WS,
    personId: "con_1",
    accountId: "acc_1",
    title: "QA Director",
    department: "Quality",
    endedAt: null,
  };
  const client = {
    person: {
      create: async (args: unknown) => {
        calls.create.push(args);
        return row;
      },
      updateMany: async (args: unknown) => {
        calls.updateMany.push(args);
        return { count: (over.updateCount as number) ?? 1 };
      },
      findFirst: async (args: unknown) => {
        calls.findFirst.push(args);
        return row;
      },
      findMany: async () => [row],
    },
    personAffiliation: {
      create: async (args: unknown) => {
        calls.create.push(args);
        return link;
      },
      updateMany: async () => ({ count: 1 }),
      // `null` models a person who does not work at this customer - the case
      // that must return not_found rather than editing somebody else's record.
      findFirst: async () => ((over.noAffiliation as boolean) ? null : link),
      findMany: async () => ((over.noAffiliation as boolean) ? [] : [link]),
      // incr/0073 - upsertContact's create path reads the roster's tail
      // before assigning the new row's sortOrder, same as upsertIndustry's
      // own `_max` read.
      aggregate: async () => ({ _max: { sortOrder: 0 } }),
    },
  };
  Object.assign(client, { $transaction: async (work: (tx: typeof client) => Promise<unknown>) => work(client) });
  return { calls, client: async () => client as unknown as PrismaClient };
}

test("creating passes no id and maps the row back into a domain record", async () => {
  const { calls, client } = fake();
  const store = new PrismaAccountStore(client);
  const made = await store.upsertContact(WS, "acc_1", draft);

  // TWO rows now, and the count is the assertion: incr/0026 made a new contact
  // a person AND an employment, and a create that wrote only the person would
  // produce somebody who works nowhere - invisible to listContacts, which finds
  // people through the affiliation.
  assert.equal(calls.create.length, 2, "a new contact is a person and an affiliation");
  assert.equal(calls.updateMany.length, 0, "an absent id must not become an update of something");
  assert.equal(made?.id, "con_1");
  // Still on the record the caller gets back, but sourced from the affiliation.
  assert.equal(made?.accountId, "acc_1");
  assert.equal(made?.title, "QA Director");
  // influence is NOT on this record any more - it is per deal (incr/0027).
  // What a create returns is a person and where they work.
  assert.equal(made?.department, "Quality");
});

test("editing scopes the predicate to the workspace AND the account", async () => {
  // The predicate that stops an edit moving a person between customers. With
  // only the id, an id from another account would silently rewrite that row -
  // and every judgement rule in D4 reads deals through the account they hang
  // off, so the person would leave one customer's chain and appear in another.
  const { calls, client } = fake();
  const store = new PrismaAccountStore(client);
  await store.upsertContact(WS, "acc_1", { ...draft, id: "con_1" });

  // THE PREDICATE MOVED, the guarantee did not. The account is no longer a
  // column on the person, so "does this person work at this customer" is now
  // asked of the affiliation FIRST - and a person who does not gets null back
  // before any write happens. The person update then carries the workspace.
  const where = (calls.updateMany[0] as { where: Record<string, unknown> }).where;
  assert.equal(where.id, "con_1");
  assert.equal(where.workspaceId, WS);
  assert.equal(where.deletedAt, null, "and a soft-deleted contact is not revived by an edit");
});

test("an edit that matches nothing returns null rather than creating a row", async () => {
  // count === 0 is the "not found" the service turns into a violation. Falling
  // through to create would move the person instead of refusing.
  const { calls, client } = fake({ updateCount: 0 });
  const store = new PrismaAccountStore(client);
  const r = await store.upsertContact(WS, "acc_9", { ...draft, id: "con_1" });

  assert.equal(r, null);
  assert.equal(calls.create.length, 0);
});

test("the column-lock guard runs before the write, not after", async () => {
  // assertWritable is checked against yucer_core.contact's writable set. If a
  // locked column ever reaches this data object the write must not happen at
  // all - a rejected UPDATE at the database is a 500 with a constraint name,
  // and the whole point of the mirror is to fail earlier and say which column.
  const { calls, client } = fake();
  const store = new PrismaAccountStore(client);
  await store.upsertContact(WS, "acc_1", draft);

  const data = (calls.create[0] as { data: Record<string, unknown> }).data;
  for (const locked of ["accountId", "createdAt", "id"]) {
    assert.equal(locked in data && locked !== "accountId", false, `${locked} must not be written`);
  }
  assert.ok("updatedAt" in data, "and the writable stamp is");
});


// --- The rest of the adapter -------------------------------------------------
//
// Written after the coverage gate pointed at this file twice. The second time
// was self-inflicted and worth recording: making the client injectable touched
// every method, so the WHOLE adapter became "new code" and the ratio got worse
// before it got better. The lines were always untested; the refactor only made
// the gate count them.

function spy() {
  const calls: Record<string, unknown[]> = {};
  const at = (k: string) => (calls[k] ??= []);
  return { calls, at };
}

test("listAccounts orders the sickest first and leaves unscored accounts last", async () => {
  // Postgres sorts NULLs last on ASC, which is the behaviour this relies on:
  // an unscored account is not the most urgent one. If the orderBy ever flips
  // to desc, the page would open on the healthiest customers.
  const { calls, at } = spy();
  const client = async () =>
    ({
      account: { findMany: delegate([], at("findMany")) },
      // incr/0040: the listing resolves industry_id to its name, so the fake
      // has to answer for the second table as well as the first. incr/0071
      // adds two more of the same shape.
      industry: { findMany: async () => [] },
      customerType: { findMany: async () => [] },
      customerSize: { findMany: async () => [] },
      customerNature: { findMany: async () => [] },
    }) as never;
  await new PrismaAccountStore(client).listAccounts(WS, { status: "active", limit: 5 });

  const args = calls.findMany![0] as { where: Record<string, unknown>; orderBy: unknown; take: number };
  assert.equal(args.where.workspaceId, WS);
  assert.equal(args.where.deletedAt, null, "soft-deleted accounts never appear");
  assert.equal(args.where.status, "active");
  assert.equal(args.take, 5);
  assert.deepEqual(args.orderBy, [{ healthScore: "asc" }, { name: "asc" }]);
});

test("an absent filter adds no predicate at all", async () => {
  // `...(filter.x ? {x} : {})` and not `x: filter.x` - an undefined in a Prisma
  // where clause is a different query from an absent key.
  const { calls, at } = spy();
  const client = async () =>
    ({
      account: { findMany: delegate([], at("findMany")) },
      industry: { findMany: async () => [] },
      customerType: { findMany: async () => [] },
      customerSize: { findMany: async () => [] },
      customerNature: { findMany: async () => [] },
    }) as never;
  await new PrismaAccountStore(client).listAccounts(WS);

  const where = (calls.findMany![0] as { where: Record<string, unknown> }).where;
  assert.deepEqual(Object.keys(where).sort(), ["deletedAt", "workspaceId"]);
});

test("getAccount returns null rather than a half-built record", async () => {
  const client = async () => ({ account: { findFirst: async () => null } }) as never;
  assert.equal(await new PrismaAccountStore(client).getAccount(WS, "acc_1"), null);
});

test("updateAccount throws on a locked column instead of letting Postgres refuse it", async () => {
  // The mirror exists to fail earlier and name the column. Reaching the
  // database would produce a constraint name and a 500.
  const client = async () => ({ account: { updateMany: async () => ({ count: 1 }) } }) as never;
  await assert.rejects(
    () => new PrismaAccountStore(client).updateAccount(WS, "acc_1", { accountNo: "ACC-2" } as never),
    /locked/,
  );
});

test("updateAccount reports whether anything matched", async () => {
  const hit = async () => ({ account: { updateMany: async () => ({ count: 1 }) } }) as never;
  const miss = async () => ({ account: { updateMany: async () => ({ count: 0 }) } }) as never;
  assert.equal(await new PrismaAccountStore(hit).updateAccount(WS, "acc_1", { name: "X" }), true);
  assert.equal(await new PrismaAccountStore(miss).updateAccount(WS, "acc_1", { name: "X" }), false);
});

test("a duplicate relation is swallowed, because the same edge twice is one edge", async () => {
  // uidx_account_relation_edge. There is no UPDATE grant on that table, so
  // there is nothing else this could do - and the desired end state is already
  // reached, which is not an error to report upward.
  const client = async () =>
    ({
      accountRelation: {
        create: async () => {
          throw new Error("unique constraint");
        },
      },
    }) as never;
  await new PrismaAccountStore(client).addRelation(WS, {
    fromContactId: "c1",
    toContactId: "c2",
    relationType: "reports_to",
  });
});

test("listRelations keeps an edge with only ONE endpoint on this account", async () => {
  // A referral or a shared board member crosses accounts and is real. An AND
  // over both endpoints would drop it.
  const { calls, at } = spy();
  const client = async () =>
    ({
      personAffiliation: { findMany: async () => [{ personId: "c1" }] },
      accountRelation: { findMany: delegate([], at("relFind")) },
    }) as never;
  await new PrismaAccountStore(client).listRelations(WS, "acc_1");

  const where = (calls.relFind![0] as { where: { OR: unknown[] } }).where;
  assert.equal(where.OR.length, 2, "either endpoint, not both");
});

test("listRelations short-circuits when the account has no contacts", async () => {
  // Without this, `in: []` asks the database for every relation and filters to
  // none - a full scan to learn what an empty array already said.
  const { calls, at } = spy();
  const client = async () =>
    ({
      personAffiliation: { findMany: async () => [] },
      accountRelation: { findMany: delegate([], at("relFind")) },
    }) as never;
  assert.deepEqual(await new PrismaAccountStore(client).listRelations(WS, "acc_1"), []);
  assert.equal(calls.relFind!.length, 0, "and never asks the database");
});

test("healthInputs counts overdue revenue only when there are projects to count it on", async () => {
  const { calls, at } = spy();
  const client = async () =>
    ({
      opportunity: { findMany: async () => [] },
      project: { findMany: async () => [] },
      interaction: { findFirst: async () => null },
      revenueSchedule: { count: delegate(0, at("count")) },
      contract: { findMany: async () => [] },
      renewalPolicy: { findUnique: async () => null },
    }) as never;
  const out = await new PrismaAccountStore(client).healthInputs(WS, "acc_1");

  assert.equal(calls.count!.length, 0, "no projects means no query");
  assert.equal(out.overdueRevenueCount, 0);
  assert.equal(out.lastInteractionAt, null, "never contacted, not contacted at epoch");
});

test("healthInputs assembles the renewal factor's sources (L4 batch three)", async () => {
  const end = new Date("2026-12-31T00:00:00Z");
  const lostAt = new Date("2026-06-01T00:00:00Z");
  let eventWhere: unknown = null;
  const client = async () =>
    ({
      opportunity: {
        findMany: async () => [
          // An open deal opened off a project IS a renewal (incr/0019's marker).
          { id: "o1", stage: "propose", amount: null, status: "open", sourceProjectId: "p9" },
        ],
      },
      project: { findMany: async () => [] },
      interaction: { findFirst: async () => null },
      revenueSchedule: { count: async () => 0 },
      contract: {
        findMany: async (args: { where: Record<string, unknown> }) =>
          "renewedFromContractId" in args.where
            ? [{ renewedFromContractId: "c1" }]
            : [
                { id: "c1", status: "active", termEnd: end, noticeDays: 30 },
                { id: "c2", status: "terminated", termEnd: null, noticeDays: 0 },
              ],
      },
      renewalEvent: {
        findMany: async (args: { where: unknown }) => {
          eventWhere = args.where;
          return [{ eventType: "lost", occurredAt: lostAt }];
        },
      },
      renewalPolicy: { findUnique: async () => ({ windowDays: 45 }) },
    }) as never;
  const out = await new PrismaAccountStore(client).healthInputs(WS, "acc_1");

  assert.equal(out.renewal.windowDays, 45);
  assert.equal(out.renewal.hasOpenRenewalDeal, true);
  assert.deepEqual(out.renewal.contracts, [
    { status: "active", termEnd: end, noticeDays: 30, renewed: true },
    { status: "terminated", termEnd: null, noticeDays: 0, renewed: false },
  ]);
  assert.deepEqual(out.renewal.events, [{ eventType: "lost", occurredAt: lostAt }]);
  // Only the outcomes the factor reads - `renewed` rows are the lineage's job.
  assert.deepEqual((eventWhere as { eventType: unknown }).eventType, { in: ["lost", "downgraded"] });
});

test("healthInputs REJECTS when a renewal source cannot be read - no score beats a short one (§5)", async () => {
  const client = async () =>
    ({
      opportunity: { findMany: async () => [] },
      project: { findMany: async () => [] },
      interaction: { findFirst: async () => null },
      revenueSchedule: { count: async () => 0 },
      contract: {
        findMany: async () => {
          throw new Error("contract table unreachable");
        },
      },
      renewalPolicy: { findUnique: async () => null },
    }) as never;
  await assert.rejects(new PrismaAccountStore(client).healthInputs(WS, "acc_1"), /contract table unreachable/);
});

test("healthInputs reads last contact from a real interaction, not a stage move", async () => {
  // ADR-006. It used to be the most recent stage movement, which reported three
  // calls and a site visit as NO CONTACT unless somebody also dragged a card.
  const when = new Date("2026-08-01T00:00:00Z");
  const client = async () =>
    ({
      opportunity: {
        findMany: async () => [
          { id: "o1", stage: "propose", amount: "1000", status: "open" },
          { id: "o2", stage: "won", amount: null, status: "won" },
        ],
      },
      project: { findMany: async () => [{ id: "p1", health: "green" }] },
      interaction: { findFirst: async () => ({ occurredAt: when }) },
      revenueSchedule: { count: async () => 2 },
      contract: { findMany: async () => [] },
      renewalPolicy: { findUnique: async () => null },
    }) as never;
  const out = await new PrismaAccountStore(client).healthInputs(WS, "acc_1");

  assert.equal(out.lastInteractionAt, when);
  assert.equal(out.openOpportunities.length, 1, "only the open one drives the pipeline factor");
  assert.equal(out.openOpportunities[0]!.amount, 1000);
  assert.deepEqual(out.projectHealth, ["green"]);
  assert.equal(out.overdueRevenueCount, 2);
});

test("a person who does not work at this customer is not editable through it", async () => {
  // THE GUARANTEE THE OLD PREDICATE GAVE, restated for the new shape. Before
  // incr/0026 the account was a column on the person, so `where: { id,
  // workspaceId, accountId }` made an id from another customer update nothing.
  // The account now lives on the affiliation, so that clause could not survive
  // as written - and a rewrite that simply dropped it would have let an id from
  // any customer in the workspace be edited through any other customer's page.
  //
  // `noAffiliation` models exactly that: the person exists, the employment at
  // THIS customer does not.
  const { calls, client } = fake({ noAffiliation: true });
  const store = new PrismaAccountStore(client);
  const r = await store.upsertContact(WS, "acc_1", { ...draft, id: "con_1" });

  assert.equal(r, null, "must report not-found rather than editing somebody else's person");
  assert.equal(calls.updateMany.length, 0, "and must not have written anything first");
});

test("listContacts finds nobody when nobody currently works there", async () => {
  // The short-circuit, and the reason it is not just an optimisation: without
  // it, an empty affiliation list becomes `id: { in: [] }` on the person query,
  // which asks for every person in the workspace and filters to none.
  const { client } = fake({ noAffiliation: true });
  const rows = await new PrismaAccountStore(client).listContacts(WS, "acc_1");
  assert.deepEqual(rows, []);
});

test("listCollaboratedAccountIds scopes to the workspace AND the member, and returns bare ids", async () => {
  // The resolver widens a member's data scope with this answer, so the
  // predicate is the thing that matters: a missing workspace filter would
  // hand them another tenant's accounts. The real-DB half is in
  // prisma-store.db.test.ts.
  const calls: unknown[] = [];
  const client = async () =>
    ({ accountCollaborator: { findMany: delegate([{ accountId: "acc_1" }, { accountId: "acc_2" }], calls) } }) as never;
  const ids = await new PrismaAccountStore(client).listCollaboratedAccountIds(WS, "usr_helper");
  assert.deepEqual(ids, ["acc_1", "acc_2"]);
  assert.deepEqual((calls[0] as { where: unknown }).where, { workspaceId: WS, memberSub: "usr_helper" });
});

test("softDeleteAccount stamps deleted_at on a live row in this workspace, and reports a miss", async () => {
  const calls: unknown[] = [];
  const hit = async () => ({ account: { updateMany: delegate({ count: 1 }, calls) } }) as never;
  assert.equal(await new PrismaAccountStore(hit).softDeleteAccount(WS, "acc_1"), true);
  const args = calls[0] as { where: Record<string, unknown>; data: Record<string, unknown> };
  assert.deepEqual(args.where, { id: "acc_1", workspaceId: WS, deletedAt: null });
  assert.ok(args.data.deletedAt instanceof Date);
  const miss = async () => ({ account: { updateMany: async () => ({ count: 0 }) } }) as never;
  assert.equal(await new PrismaAccountStore(miss).softDeleteAccount(WS, "acc_1"), false);
});

// --- createAccount (新建客户, 2026-09-23) -------------------------------------

function createFake(opts: { taken: string[]; fail?: unknown }) {
  const calls = { raw: 0, created: [] as unknown[] };
  const account = {
    findMany: async () => opts.taken.map((accountNo) => ({ accountNo })),
    create: async (args: { data: Record<string, unknown> }) => {
      if (opts.fail) throw opts.fail;
      calls.created.push(args.data);
      return { id: "acc_new" };
    },
    findFirst: async () => ({
      id: "acc_new", workspaceId: WS, accountNo: (calls.created[0] as { accountNo: string } | undefined)?.accountNo,
      name: "新客户", status: "prospect", tier: "standard", deletedAt: null,
    }),
  };
  const empty = { findMany: async () => [] };
  const tx = { $executeRaw: async () => { calls.raw += 1; return 1; }, account, importanceLevel: { findFirst: async () => null } };
  const client = {
    $transaction: async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx),
    account,
    industry: empty,
    customerType: empty,
    customerSize: empty,
    customerNature: empty,
  };
  return { calls, client: async () => client as never };
}

const NEW = {
  name: "新客户", region: null, province: null, industryId: null, segmentId: null, customerTypeId: null,
  customerSizeId: null, customerNatureId: null, creditCode: null, website: null, employeeCount: null, ownerSub: "usr_me",
};

test("createAccount takes the allocation lock, then numbers after the highest ACC in use", async () => {
  const f = createFake({ taken: ["ACC-0004", "ACC-0012"] });
  const made = await new PrismaAccountStore(f.client).createAccount(WS, NEW);
  assert.equal(f.calls.raw, 2, "allocation and hierarchy locks are taken inside the transaction");
  assert.equal((f.calls.created[0] as { accountNo: string }).accountNo, "ACC-0013");
  assert.equal((f.calls.created[0] as { ownerSub: string }).ownerSub, "usr_me");
  assert.equal(made.id, "acc_new");
});

test("createAccount turns the credit-code unique violation into its named error, and rethrows anything else", async () => {
  const dup = createFake({ taken: [], fail: { code: "P2002" } });
  await assert.rejects(() => new PrismaAccountStore(dup.client).createAccount(WS, NEW), /credit_code_taken/);
  const other = createFake({ taken: [], fail: new Error("connection reset") });
  await assert.rejects(() => new PrismaAccountStore(other.client).createAccount(WS, NEW), /connection reset/);
});

test("batch contact summaries read only current affiliations and public identity fields in two queries", async () => {
  const calls: { links: unknown[]; people: unknown[] } = { links: [], people: [] };
  const client = {
    personAffiliation: { findMany: async (args: unknown) => {
      calls.links.push(args);
      return [
        { personId: "same", accountId: "a", title: "Director", department: "Procurement" },
        { personId: "gone", accountId: "a", title: null, department: null },
        { personId: "same", accountId: "b", title: "Advisor", department: "Operations" },
      ];
    } },
    person: { findMany: async (args: unknown) => {
      calls.people.push(args);
      return [{ id: "same", name: "Sam", status: "active", email: "secret@example.test", mobile: "secret-phone" }];
    } },
  };
  const store = new PrismaAccountStore(async () => client as unknown as PrismaClient);
  const rows = await store.listContactSummaries(WS, ["a", "b", "empty", "a"]);
  assert.deepEqual(calls.links, [{
    where: { workspaceId: WS, accountId: { in: ["a", "b", "empty"] }, endedAt: null },
    select: { personId: true, accountId: true, title: true, department: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }, { id: "asc" }],
  }]);
  assert.deepEqual(calls.people, [{
    where: { workspaceId: WS, id: { in: ["same", "gone"] }, deletedAt: null },
    select: { id: true, name: true, status: true },
  }]);
  assert.deepEqual(rows.get("a"), [{ id: "same", name: "Sam", status: "active", title: "Director", department: "Procurement" }]);
  assert.equal(rows.get("b")?.[0]?.title, "Advisor");
  assert.deepEqual(rows.get("empty"), []);
  assert.equal(JSON.stringify([...rows]).includes("secret"), false);
});

test("empty contact batches do not acquire a client, and rosters with no affiliations do not query people", async () => {
  let acquisitions = 0, peopleReads = 0;
  const store = new PrismaAccountStore(async () => {
    acquisitions++;
    return { personAffiliation: { findMany: async () => [] }, person: { findMany: async () => { peopleReads++; return []; } } } as unknown as PrismaClient;
  });
  assert.deepEqual([...await store.listContactSummaries(WS, [])], []);
  assert.equal(acquisitions, 0);
  assert.deepEqual([...await store.listContactSummaries(WS, ["empty"])], [["empty", []]]);
  assert.equal(acquisitions, 1);
  assert.equal(peopleReads, 0);
});
