import test from "node:test";
import assert from "node:assert/strict";
import { visitResponse } from "./http";
import { fail,ok,violation } from "../../domains/shared/result";
test("visit API consistently refuses revoked scope and concurrent drafts without exposing domain text",async()=>{
 const cases:[[string,number],...[string,number][]]=[["not_found",404],["visit_scope_unavailable",404],["permission_denied",403],["visit_not_owner",403],["visit_conflict",409],["visit_plan_frozen",409],["visit_advice_sources_changed",409],["invalid_visit_input",400]];
 for(const [code,status] of cases){const r=visitResponse(fail(violation(code,"PRIVATE_DETAIL")));assert.equal(r.status,status);assert.equal(r.headers.get("Cache-Control"),"private, no-store");assert.ok(!(await r.text()).includes("PRIVATE_DETAIL"));}
 const r=visitResponse(ok({id:"v1"}));assert.deepEqual(await r.json(),{id:"v1"});
});
