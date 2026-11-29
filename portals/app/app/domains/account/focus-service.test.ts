import { test } from "node:test";
import assert from "node:assert/strict";
import { InMemoryAccountStore, type AccountRecord } from "./store";
import { changeGlobalFocusAccounts, readGlobalFocusAccounts } from "./focus-service";
import { permissionsForRoles } from "../../authz/catalog";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
function fixture() {
  const store = new InMemoryAccountStore();
  store.seed({ accounts: ["a", "b", "foreign"].map(id => ({id,workspaceId:id === "foreign" ? "other" : "ws",name:"Same company",accountNo:id,tier:"standard",ownerSub:"ops"} as AccountRecord)) });
  return {workspaceId:"ws",sub:"ops",store,scope:{kind:"workspace" as const},holder:{permissions:new Set(permissionsForRoles(["sales_ops"]))},entitlement:{...EMPTY_ENTITLEMENT,workspace_id:"ws",product:"yucer",tier:"enterprise" as const}};
}
test("global designation deduplicates identity, preserves same-name customers and customer tier", async () => {
  const ctx=fixture();
  assert.equal((await changeGlobalFocusAccounts(ctx,["a","a","b"],true)).ok,true);
  const read=await readGlobalFocusAccounts(ctx);assert.ok(read.ok);
  assert.deepEqual(read.value.map(r=>r.id).sort(),["a","b"]);
  assert.ok(read.value.every(r=>r.tier === "standard"));
  assert.equal((await changeGlobalFocusAccounts(ctx,["a"],true)).ok,true);
  assert.equal((await changeGlobalFocusAccounts(ctx,["a"],false)).ok,true);
  const after=await readGlobalFocusAccounts(ctx);assert.ok(after.ok);assert.deepEqual(after.value.map(r=>r.id),["b"]);
  assert.equal((await ctx.store.listAccounts("ws")).length,2);
});
test("membership edits fail atomically for invisible or foreign customers", async () => {
  const ctx=fixture();
  for(const ids of [["a","foreign"],["a","missing"],[],Array(201).fill("a")])assert.equal((await changeGlobalFocusAccounts(ctx,ids,true)).ok,false);
  assert.deepEqual(await ctx.store.listFocusAccountIds("ws"),[]);
  await assert.rejects(ctx.store.setFocusAccounts("ws",["a","foreign"],true));
  assert.deepEqual(await ctx.store.listFocusAccountIds("ws"),[]);
});
test("maintenance requires workspace permission and reading requires both domain gates",async()=>{
  const ctx=fixture();
  assert.equal((await changeGlobalFocusAccounts({...ctx,scope:{kind:"own",sub:"ops",accountIds:["a"]}},["a"],true)).ok,false);
  assert.equal((await changeGlobalFocusAccounts({...ctx,holder:{permissions:new Set()}},["a"],true)).ok,false);
  assert.equal((await readGlobalFocusAccounts({...ctx,holder:{permissions:new Set()}})).ok,false);
});
