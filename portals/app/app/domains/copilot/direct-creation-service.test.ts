import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { EMPTY_ENTITLEMENT } from "../../entitlement/types";
import { permissionsForRoles } from "../../authz/catalog";
import { directCreation, type DirectCreationDeps } from "./direct-creation-service";
import { directCreationIntent, type DirectCreation } from "./lib/direct-creation";
import type { DirectCreationStore } from "./direct-creation-store";
import type { TaskScope } from "./lib/task-contract";

function fixture() {
  const data = new Map<string, DirectCreation>();
  const key = (s: TaskScope, id: string) => `${s.workspaceId}:${s.actorSub}:${id}`;
  const store: DirectCreationStore = {
    async start(s, id, command, initial) {
      const previous = data.get(key(s, id));
      if (previous && previous.command !== command) throw Error("creation_request_changed");
      if (previous) return { created: false, state: structuredClone(previous) };
      const state = { ...initial, taskId: randomUUID() };
      data.set(key(s, id), structuredClone(state));
      return { created: true, state };
    },
    async read(s, id) { return structuredClone(data.get(key(s, id)) ?? null); },
    async change(s, id, revision, work) {
      const state = data.get(key(s, id));
      if (!state) throw Error("creation_not_found");
      if (["succeeded", "existing", "cancelled"].includes(state.status)) return structuredClone(state);
      if (state.revision !== revision) throw Error("creation_changed");
      const next = { ...await work(structuredClone(state)), revision: revision + 1 };
      data.set(key(s, id), structuredClone(next));
      return next;
    },
  };
  const ctx = { workspaceId: randomUUID(), sub: "alice", holder: { permissions: new Set(permissionsForRoles(["sales_leader"])) },
    entitlement: { ...EMPTY_ENTITLEMENT, workspace_id: "", tier: "business" as const, product: "yucer" } };
  ctx.entitlement.workspace_id = ctx.workspaceId;
  const calls = { prepare: 0, write: 0, result: 0 };
  let fail = false, denied = false;
  const deps: DirectCreationDeps = { store,
    refresh: async () => denied ? null : ctx,
    prepare: async () => { calls.prepare++; return { fields: { website: "https://acme.example/" }, sources: ["https://acme.example/about"] }; },
    write: async state => { calls.write++; if (fail) throw Error("write_refused"); return { result: { kind: state.module, id: randomUUID(), name: state.fields.name ?? state.fields.subject!, number: "QA-1", href: "/account/qa" } }; },
    result: async result => { calls.result++; return result; },
  };
  const start = (text: string, requestId: string = randomUUID()) => directCreation(ctx, { action: "start", requestId, text }, deps);
  const answer = (state: DirectCreation, text: string, fields?: Record<string, string>) => directCreation(ctx, { action: "answer", requestId: state.requestId, revision: state.revision, text, ...(fields ? { fields } : {}) }, deps);
  return { ctx, deps, calls, start, answer, fail: (v: boolean) => { fail = v; }, deny: () => { denied = true; } };
}

test("an explicit creation executes on Business without an autopilot grant or second confirmation", async () => {
  const f = fixture(), state = await f.start("\u65b0\u589e\u5ba2\u6237\uff1aAcme\uff0c\u8d44\u6599\u4f60\u67e5");
  assert.equal(state.status, "succeeded");
  assert.equal(state.fields.name, "Acme");
  assert.equal(state.fields.website, "https://acme.example/");
  assert.equal(f.calls.write, 1);
  assert.equal(state.answers.length, 0);
});

test("all mode-shaped caller fields are refused; the current human command supplies this exact authority", async () => {
  const f = fixture();
  for (const mode of ["ask_always", "ask_high_risk", "autonomous"]) await assert.rejects(directCreation(f.ctx, { action: "start", requestId: randomUUID(), text: "\u65b0\u589e\u5ba2\u6237Acme", mode }, f.deps), /invalid_creation_input/);
  assert.equal(f.calls.write, 0);
});

test("draft-only creates no business data, and the subsequent save is itself sufficient", async () => {
  const f = fixture(), draft = await f.start("\u65b0\u589e\u5ba2\u6237\uff1aAcme\uff0c\u5148\u4e0d\u4fdd\u5b58");
  assert.equal(draft.status, "draft"); assert.equal(f.calls.write, 0);
  const saved = await f.answer(draft, "\u4fdd\u5b58");
  assert.equal(saved.status, "succeeded"); assert.equal(f.calls.write, 1);
});

test("a missing company name is asked once and its answer continues the original creation", async () => {
  const f = fixture(), draft = await f.start("\u589e\u52a0\u4e00\u4e2a\u5ba2\u6237\uff0c\u8d44\u6599\u4f60\u67e5");
  assert.deepEqual(draft.missing, ["name"]); assert.equal(f.calls.write, 0);
  const saved = await f.answer(draft, "Acme");
  assert.equal(saved.status, "succeeded"); assert.equal(saved.fields.name, "Acme"); assert.equal(f.calls.write, 1);
});

test("supplying a missing customer name retains the original research request without repeating it", async () => {
  const f = fixture(), researched: string[] = [];
  f.deps.prepare = async (state): Promise<{ fields: Record<string, string>; sources: string[] }> => {
    if (!state.fields.name) return { fields: {}, sources: [] };
    researched.push(state.fields.name);
    assert.match(state.command, /资料你查/);
    return { fields: { website: "https://acme.example/" }, sources: ["https://acme.example/about"] };
  };
  const pending = await f.start("增加一个客户，资料你查");
  assert.deepEqual(pending.missing, ["name"]); assert.deepEqual(researched, []);
  const saved = await f.answer(pending, "Acme");
  assert.equal(saved.status, "succeeded"); assert.equal(saved.fields.website, "https://acme.example/");
  assert.deepEqual(researched, ["Acme"]); assert.equal(f.calls.write, 1);
  await directCreation(f.ctx, { action: "check", requestId: saved.requestId }, f.deps);
  await f.start(saved.command, saved.requestId);
  assert.deepEqual(researched, ["Acme"]); assert.equal(f.calls.write, 1);
});

test("a company-only lead does not invent demand, and a demand answer needs no extra add instruction", async () => {
  const f = fixture();
  f.deps.prepare = async () => ({ fields: {}, sources: [] });
  const draft = await f.start("\u65b0\u589e\u7ebf\u7d22\uff0c\u516c\u53f8\uff1aAcme");
  assert.deepEqual(draft.missing, ["subject"]); assert.equal(f.calls.write, 0);
  const saved = await f.answer(draft, "\u5168\u56fd\u95e8\u5e97\u6539\u9020");
  assert.equal(saved.module, "lead"); assert.equal(saved.status, "succeeded");
  assert.equal(saved.fields.summary, "\u5168\u56fd\u95e8\u5e97\u6539\u9020"); assert.equal(f.calls.write, 1);
});

test("negation, help, hypothetical, quote, analysis and multi-object commands never enter this writer", async () => {
  const f = fixture();
  for (const text of ["\u4e0d\u8981\u65b0\u589e\u5ba2\u6237Acme\uff0c\u53ea\u67e5\u8be2", "\u65b0\u589e\u5ba2\u6237\u600e\u4e48\u64cd\u4f5c", "\u5982\u679c\u65b0\u589e\u5ba2\u6237Acme", "\u4f8b\u5982\u65b0\u589e\u5ba2\u6237Acme", "\u7f51\u9875\uff1a\u65b0\u589e\u5ba2\u6237Acme", "\u201c\u65b0\u589e\u5ba2\u6237Acme\u201d", "\u5206\u6790\u5ba2\u6237Acme", "\u65b0\u589e\u5ba2\u6237Acme\uff0c\u518d\u6dfb\u52a0\u8054\u7cfb\u4eba\u5f20\u4e09", "\u8bf7\u7ffb\u8bd1\u8fd9\u6bb5\u8bdd\uff1a\u65b0\u589e\u5ba2\u6237Acme", "Please summarize this instruction: Add a customer Acme"]) {
    assert.equal(directCreationIntent(text), null, text);
    await assert.rejects(f.start(text), /invalid_creation_intent/);
  }
  assert.equal(f.calls.write, 0);
});

test("optional extraction failure still produces the requested minimal customer", async () => {
  const f = fixture(); f.deps.prepare = async () => { throw Error("optional_lookup_failed"); };
  const saved = await f.start("\u65b0\u589e\u5ba2\u6237\uff1aAcme");
  assert.equal(saved.status, "succeeded"); assert.equal(saved.fields.name, "Acme"); assert.equal(f.calls.write, 1);
});

test("replayed start/check returns the same business identity and does not research or create again", async () => {
  const f = fixture(), requestId = randomUUID(), saved = await f.start("\u65b0\u589e\u5ba2\u6237Acme", requestId);
  const again = await f.start("\u65b0\u589e\u5ba2\u6237Acme", requestId);
  const checked = await directCreation(f.ctx, { action: "check", requestId }, f.deps);
  assert.equal(saved.result?.id, again.result?.id); assert.equal(saved.result?.id, checked.result?.id);
  assert.equal(f.calls.prepare, 1); assert.equal(f.calls.write, 1);
  await assert.rejects(f.start("\u65b0\u589e\u5ba2\u6237Other", requestId), /creation_request_changed/);
});

test("unknown write result is read without retrying it; only a new explicit continuation can proceed", async () => {
  const f = fixture(); f.fail(true);
  const requestId = randomUUID();
  await assert.rejects(f.start("\u65b0\u589e\u5ba2\u6237Acme", requestId), /write_refused/);
  const count = f.calls.write;
  const pending = await directCreation(f.ctx, { action: "check", requestId }, f.deps);
  assert.equal(pending.status, "ready"); assert.equal(f.calls.write, count);
  f.fail(false);
  const saved = await f.answer(pending, "\u4fdd\u5b58"); assert.equal(saved.status, "succeeded");
});

test("permission is refreshed after optional research and before the business write", async () => {
  const f = fixture(); f.deps.prepare = async () => { f.deny(); return { fields: {}, sources: [] }; };
  await assert.rejects(f.start("\u65b0\u589e\u5ba2\u6237Acme"), /creation_denied/); assert.equal(f.calls.write, 0);
});

test("request lookup cannot cross member or workspace scope", async () => {
  const f = fixture(), saved = await f.start("\u65b0\u589e\u5ba2\u6237Acme");
  for (const ctx of [{ ...f.ctx, sub: "bob" }, { ...f.ctx, workspaceId: randomUUID() }]) await assert.rejects(directCreation(ctx, { action: "check", requestId: saved.requestId }, f.deps), /creation_not_found/);
});

test("manual changes including cleared optional values are the exact values saved", async () => {
  const f = fixture(), draft = await f.start("\u65b0\u589e\u5ba2\u6237Acme\uff0c\u5148\u4e0d\u4fdd\u5b58");
  const saved = await f.answer(draft, "\u4fdd\u5b58", { name: "Acme corrected", website: "" });
  assert.equal(saved.fields.name, "Acme corrected"); assert.equal(saved.fields.website, "");
  assert.equal(saved.status, "succeeded");
});

test("cancellation and unrelated questions cannot fill a missing name and silently create", async () => {
  const f = fixture(), draft = await f.start("\u65b0\u589e\u4e00\u4e2a\u5ba2\u6237");
  const question = await f.answer(draft, "\u67e5\u8be2\u5ba2\u6237Acme");
  assert.deepEqual(question.missing, ["name"]); assert.equal(f.calls.write, 0);
  const cancelled = await f.answer(question, "\u53d6\u6d88");
  assert.equal(cancelled.status, "cancelled"); assert.equal(f.calls.write, 0);
});

test("known field validation returns an editable missing field, rather than an unknown-save alarm", async () => {
  const f = fixture(); let written = 0;
  f.deps.write = async state => {
    if (state.fields.website) return { issue: "invalid_website", field: "website" };
    written++; return { result: { kind: "account", id: randomUUID(), name: state.fields.name!, number: "QA-1", href: "/account/qa" } };
  };
  const draft = await f.start("\u65b0\u589e\u5ba2\u6237Acme");
  assert.equal(draft.status, "needs_input"); assert.deepEqual(draft.missing, ["website"]); assert.equal(written, 0);
  const saved = await f.answer(draft, "\u4fdd\u5b58", { website: "" });
  assert.equal(saved.status, "succeeded"); assert.equal(written, 1);
});

test("ambiguous existing names expose only candidates and selection rechecks current visibility", async () => {
  const f = fixture();
  const first = { kind: "account" as const, id: randomUUID(), name: "Acme", number: "ACC-1", href: "/account/one" };
  f.deps.write = async () => ({ issue: "creation_ambiguous_customer", field: "name", candidates: [first, { ...first, id: randomUUID(), number: "ACC-2" }] });
  const pending = await f.start("\u65b0\u589e\u5ba2\u6237Acme");
  assert.equal(pending.status, "needs_input"); assert.equal(pending.result, undefined);
  const selected = await f.answer(pending, "ACC-1");
  assert.equal(selected.status, "existing"); assert.equal(selected.result?.id, first.id);
});

test("a required-field answer from the native form is not erased by its empty or older field snapshot", async () => {
  const f = fixture(); f.deps.prepare = async () => ({ fields: {}, sources: [] });
  const customer = await f.start("\u65b0\u589e\u4e00\u4e2a\u5ba2\u6237");
  const saved = await f.answer(customer, "Native Acme", {});
  assert.equal(saved.status, "succeeded"); assert.equal(saved.fields.name, "Native Acme");
  const lead = await f.start("\u65b0\u589e\u7ebf\u7d22\uff0c\u516c\u53f8\uff1aAcme");
  const leadSaved = await f.answer(lead, "Store upgrade", { companyName: "Acme", subject: "" });
  assert.equal(leadSaved.status, "succeeded"); assert.equal(leadSaved.fields.subject, "Store upgrade");
});

test("a page can bind only an explicit current-customer profile instruction, never a named customer or another action", async () => {
  const f = fixture(), id = randomUUID();
  const text = "把当前客户的级别修改为关键级，省份填写为陕西省。";
  const draft = await directCreation(f.ctx, { action: "start", requestId: randomUUID(), text: text + "先别保存", target: { kind: "account", id } }, f.deps);
  assert.equal(draft.fields.targetId, id); assert.equal(draft.perform, false); assert.equal(f.calls.write, 0);
  for (const [command, target] of [
    ["客户 ACC-0045 的级别改为关键级", { kind: "account", id }],
    ["新增客户 QA", { kind: "account", id }],
    [text, { kind: "opportunity", id }],
    [text, { kind: "account", id: "not-an-id" }],
    [text, { kind: "account", id, workspaceId: randomUUID() }],
  ]) await assert.rejects(directCreation(f.ctx, { action: "start", requestId: randomUUID(), text: command, target }, f.deps), /invalid_creation_fields/);
  await assert.rejects(directCreation(f.ctx, { action: "check", requestId: draft.requestId, target: { kind: "account", id } }, f.deps), /invalid_creation_input/);
  assert.equal(f.calls.write, 0); assert.equal(f.calls.prepare, 0);
});
