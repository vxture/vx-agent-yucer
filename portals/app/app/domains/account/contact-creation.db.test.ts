import assert from "node:assert/strict";
import { test } from "node:test";
import { Client } from "pg";
import { randomUUID } from "node:crypto";
import { PrismaAccountStore } from "./prisma-store";
import { upsertContact } from "./service";
import { contactDraftFromInput } from "./lib/contact-draft";
import { permissionsForRoles } from "../../authz/catalog";
import { scopeAccountStore } from "../../authz/scoped-stores";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";

const url = process.env.DATABASE_URL, skip = url ? false : "no DATABASE_URL";
async function fixture(work: (f: Awaited<ReturnType<typeof setup>>) => Promise<void>) {
  const f = await setup();
  try { await work(f); }
  finally {
    await f.prisma.$disconnect();
    await f.admin.query("DELETE FROM yucer_core.person WHERE workspace_id=$1", [f.ws]);
    await f.admin.query("DELETE FROM yucer_core.account WHERE workspace_id=$1", [f.ws]);
    await f.admin.end();
  }
}
async function setup() {
  const [{ PrismaClient }, { PrismaPg }] = await Promise.all([
    import("@prisma/client"), import("@prisma/adapter-pg"),
  ]);
  const admin = new Client({ connectionString: process.env.TEST_ADMIN_DATABASE_URL ?? url }); await admin.connect();
  const ws = randomUUID(), accountId = randomUUID(), hiddenId = randomUUID();
  // Only this test's ephemeral database service role is used for application
  // writes; the administrator connection creates and cleans random fixtures.
  const serviceUrl = new URL(url!); serviceUrl.username = "yucer_svc"; serviceUrl.password = "";
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: serviceUrl.href }) });
  await admin.query("INSERT INTO yucer_core.account(id,workspace_id,account_no,name,owner_sub,status) VALUES($1,$3,'ACC-CONTACT-QA','Acme','owner','active'),($2,$3,'ACC-CONTACT-HIDDEN','HiddenCo','other','active')", [accountId, hiddenId, ws]);
  const store = new PrismaAccountStore(async () => prisma);
  const ctx = { workspaceId: ws, sub: "owner", store, holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) }, entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: ws, product: "yucer", tier: "enterprise" as const } };
  assert.equal((await prisma.$queryRaw<Array<{ current_user: string }>>`SELECT current_user`)[0]!.current_user, "yucer_svc");
  return { admin, prisma, ws, accountId, hiddenId, store, ctx };
}
const optionalEmpty = { title: null, department: null, email: null, mobile: null, wechat: null, status: "active" as const };

test("service-role native create persists an optional-empty contact and independent roster readback is unique", { skip }, async () => fixture(async f => {
  const parsed = contactDraftFromInput("Company: Acme; name: Contact QA");
  assert.equal(parsed.literalOnly, true);
  const saved = await upsertContact(f.ctx, f.accountId, { ...optionalEmpty, name: parsed.patch.name! });
  assert.equal(saved.ok, true); if (!saved.ok) return;
  const read = await new PrismaAccountStore(async () => f.prisma).listContacts(f.ws, f.accountId);
  assert.equal(read.length, 1); assert.equal(read[0]!.id, saved.value.id); assert.equal(read[0]!.name, "Contact QA");
  for (const field of ["title", "department", "email", "mobile", "wechat"] as const) assert.equal(read[0]![field], null);
  assert.equal((await f.store.listContacts(randomUUID(), f.accountId)).length, 0);
}));

test("a failed relationship insert rolls back the person, and a corrected retry creates exactly one", { skip }, async () => fixture(async f => {
  const input = { ...optionalEmpty, name: "Rollback QA", department: "x".repeat(129) };
  await assert.rejects(() => upsertContact(f.ctx, f.accountId, input));
  const orphan = await f.admin.query("SELECT count(*)::int AS n FROM yucer_core.person WHERE workspace_id=$1 AND name=$2", [f.ws, input.name]);
  assert.equal(orphan.rows[0].n, 0);
  const saved = await upsertContact(f.ctx, f.accountId, { ...input, department: "QA" }); assert.equal(saved.ok, true);
  assert.equal((await f.store.listContacts(f.ws, f.accountId)).length, 1);
}));

test("a failed employment edit rolls back personal changes; an ordinary edit retains supplied channels", { skip }, async () => fixture(async f => {
  const input = { ...optionalEmpty, name: "Original QA", email: "qa@example.test", mobile: "test-channel", title: "Original title" };
  const created = await upsertContact(f.ctx, f.accountId, input); assert.equal(created.ok, true); if (!created.ok) return;
  await assert.rejects(() => upsertContact(f.ctx, f.accountId, { ...input, id: created.value.id, name: "Must roll back", department: "x".repeat(129) }));
  const unchanged = (await f.store.listContacts(f.ws, f.accountId))[0]!; assert.equal(unchanged.name, input.name); assert.equal(unchanged.title, input.title);
  const changed = await upsertContact(f.ctx, f.accountId, { ...input, id: created.value.id, title: "Updated title" }); assert.equal(changed.ok, true);
  const read = (await f.store.listContacts(f.ws, f.accountId))[0]!; assert.equal(read.id, created.value.id); assert.equal(read.email, input.email); assert.equal(read.mobile, input.mobile); assert.equal(read.title, "Updated title");
}));

test("save rechecks the visible customer and foreign identities never create or move contacts", { skip }, async () => fixture(async f => {
  const own = { ...f.ctx, store: scopeAccountStore(f.store, { kind: "own", sub: "owner", accountIds: [] }) };
  for (const [ctx, accountId] of [[own, f.hiddenId], [{ ...f.ctx, workspaceId: randomUUID() }, f.accountId], [f.ctx, randomUUID()]] as const)
    assert.equal((await upsertContact(ctx, accountId, { ...optionalEmpty, name: "Denied QA" })).ok, false);
  assert.equal((await f.store.listContacts(f.ws, f.hiddenId)).length, 0);
  const saved = await upsertContact(f.ctx, f.accountId, { ...optionalEmpty, name: "Kept QA" }); assert.equal(saved.ok, true); if (!saved.ok) return;
  assert.equal((await upsertContact(f.ctx, f.hiddenId, { ...optionalEmpty, id: saved.value.id, name: "Cannot move" })).ok, false);
  assert.equal((await f.store.listContacts(f.ws, f.accountId))[0]!.name, "Kept QA");
}));
