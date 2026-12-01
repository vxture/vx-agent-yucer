import { test } from "node:test";
import assert from "node:assert/strict";
import { Client } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { scopeAccountStore } from "../../authz/scoped-stores";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { InMemoryPipelineStore } from "../pipeline/store";
import { readAccountOverview } from "./overview-read";
import { PrismaAccountStore } from "./prisma-store";

const skip = process.env.DATABASE_URL ? false : "no DATABASE_URL - see ci.yml db-contract";
const WS = "caa17001-0000-0000-0000-000000000001", OTHER = "caa17001-0000-0000-0000-000000000002";
const A = "caa17001-0000-0000-0000-0000000000a1", B = "caa17001-0000-0000-0000-0000000000a2", F = "caa17001-0000-0000-0000-0000000000a3";
const ACTIVE = "caa17001-0000-0000-0000-0000000000b1", INACTIVE = "caa17001-0000-0000-0000-0000000000b2";
const DELETED = "caa17001-0000-0000-0000-0000000000b3", ENDED = "caa17001-0000-0000-0000-0000000000b4", FOREIGN = "caa17001-0000-0000-0000-0000000000b5";

test("real contact batch excludes ended affiliations, deleted people and other workspaces without losing per-customer roles", { skip }, async () => {
  const { PrismaClient } = await import("@prisma/client");
  const pg = new Client({ connectionString: process.env.DATABASE_URL });
  await pg.connect();
  const url = new URL(process.env.DATABASE_URL!);
  url.searchParams.set("options", "-c role=yucer_svc");
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.toString() }) });
  const clean = async () => {
    await pg.query("DELETE FROM yucer_core.person_affiliation WHERE workspace_id IN ($1,$2)", [WS, OTHER]);
    await pg.query("DELETE FROM yucer_core.person WHERE workspace_id IN ($1,$2)", [WS, OTHER]);
    await pg.query("DELETE FROM yucer_core.account WHERE workspace_id IN ($1,$2)", [WS, OTHER]);
  };
  try {
    await clean();
    await pg.query(`INSERT INTO yucer_core.account (id,workspace_id,account_no,name,owner_sub)
      VALUES ($1,$4,'OV-A','Visible','rep'),($2,$4,'OV-B','Private','other'),($3,$5,'OV-F','Foreign','rep')`, [A, B, F, WS, OTHER]);
    await pg.query(`INSERT INTO yucer_core.person (id,workspace_id,name,status,email,deleted_at)
      VALUES ($1,$6,'Active','active','secret@example.test',NULL),($2,$6,'Inactive','left',NULL,NULL),
      ($3,$6,'Deleted','active',NULL,now()),($4,$6,'Ended','active',NULL,NULL),($5,$7,'Foreign','active',NULL,NULL)`,
    [ACTIVE, INACTIVE, DELETED, ENDED, FOREIGN, WS, OTHER]);
    await pg.query(`INSERT INTO yucer_core.person_affiliation (workspace_id,person_id,account_id,title,sort_order,ended_at)
      VALUES ($1,$4,$3,'Director',2,NULL),($1,$5,$3,'Former role',0,NULL),($1,$6,$3,NULL,1,NULL),
      ($1,$7,$3,NULL,0,now()),($1,$4,$8,'Advisor',0,NULL),($2,$9,$10,'Foreign role',0,NULL)`,
    [WS, OTHER, A, ACTIVE, INACTIVE, DELETED, ENDED, B, FOREIGN, F]);
    const store = new PrismaAccountStore(async () => prisma);
    const batch = await store.listContactSummaries(WS, [A, B, F]);
    assert.deepEqual(batch.get(A)?.map(row => row.id), [INACTIVE, ACTIVE]);
    assert.equal(batch.get(B)?.[0]?.title, "Advisor");
    assert.deepEqual(batch.get(F), []);
    assert.equal(JSON.stringify([...batch]).includes("secret"), false);

    const scoped = scopeAccountStore(store, { kind: "own", sub: "rep", accountIds: [] });
    assert.deepEqual([...await scoped.listContactSummaries(WS, [A, B, F])].map(([id]) => id), [A]);
    const summaries = await readAccountOverview({
      workspaceId: WS, sub: "rep", store: scoped, pipeline: new InMemoryPipelineStore(),
      holder: { permissions: new Set(["account.read", "pipeline.read"] as const) },
      entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: WS, product: "yucer", tier: "starter" },
    }, [A, B, F]);
    assert.deepEqual([...summaries.keys()], [A]);
    assert.deepEqual(summaries.get(A)?.contacts, {
      state: "ready", total: 2, first: { id: ACTIVE, name: "Active", title: "Director", department: null, status: "active" },
    });
  } finally {
    await clean();
    await prisma.$disconnect();
    await pg.end();
  }
});
