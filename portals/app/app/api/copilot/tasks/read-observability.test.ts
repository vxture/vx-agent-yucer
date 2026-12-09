import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import { test, mock } from "node:test";
import { taskReadObservation, readDiagnosticsRequested, TASK_READ_PHASES, type TaskReadObservation } from "./read-observability";
import type { TaskContext } from "../../../domains/copilot/task-service";

const PRIVATE = "PRIVATE_ID_URL_SQL_TEXT_CREDENTIAL";
const response = () => Response.json({ allowed: true }, { headers: { "Cache-Control": "private, no-store" } });
const opted = new Request("https://example.invalid/api/copilot/tasks?readDiagnostics=1");
const request = (value: string, method = "GET") => new Request(`https://example.invalid/api/copilot/tasks${value}`, { method });

test("diagnostics require one exact flag on GET only", () => {
  assert.equal(readDiagnosticsRequested(opted), true);
  for (const value of ["", "?readDiagnostics=", "?readDiagnostics=0", "?readDiagnostics=true", "?readDiagnostics=1&readDiagnostics=1", "?readDiagnostics=1&readDiagnostics=0", "?readDiagnostics=01"]) assert.equal(readDiagnosticsRequested(request(value)), false);
  for (const method of ["POST", "PATCH", "DELETE"]) assert.equal(readDiagnosticsRequested(request("?readDiagnostics=1", method)), false);
});

test("read wrappers preserve receivers private fields AsyncLocalStorage and recursively fresh contexts without extra calls", async () => {
  const storage = new AsyncLocalStorage<string>(), calls: string[] = [], logs: TaskReadObservation[] = [];
  class Store {
    #receiver = "store";
    async record() { assert.equal(this.#receiver, "store"); assert.equal(storage.getStore(), "request-scope"); calls.push("record"); return null; }
    async untouched() { assert.equal(this.#receiver, "store"); calls.push("untouched"); return PRIVATE; }
  }
  const store = new Store();
  const fresh = { store, source: async () => { calls.push("fresh-source"); return null; }, refresh: async () => fresh } as unknown as TaskContext;
  const original = { store, async refresh() { assert.equal(this, original); calls.push("refresh"); return fresh; } } as unknown as TaskContext;
  const observation = taskReadObservation("detail", { log: value => logs.push(value) });
  const wrapped = observation.context(original);
  assert.equal(observation.context(original), wrapped);
  await storage.run("request-scope", async () => {
    await wrapped.store.record({ workspaceId: PRIVATE, actorSub: PRIVATE }, PRIVATE);
    assert.equal(await (wrapped.store as unknown as Store).untouched(), PRIVATE);
    const next = (await wrapped.refresh())!;
    assert.notEqual(next, fresh);
    assert.equal(next, observation.context(fresh));
    await next.source({ kind: "project", id: PRIVATE });
    await next.store.record({ workspaceId: PRIVATE, actorSub: PRIVATE }, PRIVATE);
  });
  await observation.finish(response(), "success", true);
  assert.deepEqual(calls, ["record", "untouched", "refresh", "fresh-source", "record"]);
  assert.deepEqual(logs[0].phases.map(row => [row.phase, row.count]), [["identity", 1], ["store_record", 2], ["source_project", 1]]);
  assert.doesNotMatch(JSON.stringify(logs), new RegExp(PRIVATE));
});

test("method getters remain lazy and preserve the original thrown value", async () => {
  const error = Error(PRIVATE); let getters = 0;
  const store = Object.defineProperty({}, "load", { get() { getters++; throw error; } });
  const original = { store } as unknown as TaskContext, observation = taskReadObservation("detail", { log: () => {} });
  const wrapped = observation.context(original);
  assert.equal(getters, 0);
  assert.throws(() => wrapped.store.load, value => value === error);
  assert.equal(getters, 1);
});

test("parallel spans have inclusive totals and independent requests never share phases", async () => {
  let now = 0;
  const a = taskReadObservation("detail", { now: () => now, log: () => {} }), b = taskReadObservation("list", { now: () => now, log: () => {} });
  const original = { source: async () => { await Promise.resolve(); now = 10; return null; } } as unknown as TaskContext;
  const first = a.context(original), second = b.context(original);
  assert.notEqual(first, second);
  await Promise.all([first.source({ kind: "project", id: PRIVATE }), first.source({ kind: "project", id: PRIVATE })]);
  const body = await (await a.finish(response(), "success", true)).json();
  assert.equal(body.readDiagnostics.wallMs, 10);
  assert.deepEqual(body.readDiagnostics.phases, [{ phase: "source_project", count: 2, sumMs: 20, maxMs: 10 }]);
  assert.equal(body.readDiagnostics.inclusive, true);
  assert.deepEqual((await (await b.finish(response(), "success", true)).json()).readDiagnostics.phases, []);
});

test("fixed buckets numeric limits and hostile errors never serialize private data", async () => {
  let now = 0;
  const logs: TaskReadObservation[] = [], observation = taskReadObservation("detail", { now: () => now, log: value => logs.push(value) });
  const wrapped = observation.context({ source: async () => { now = Number.MAX_SAFE_INTEGER; throw Object.defineProperty({}, "code", { get() { throw Error(PRIVATE); } }); } } as unknown as TaskContext);
  await assert.rejects(wrapped.source({ kind: PRIVATE, id: PRIVATE } as never));
  const failed = await observation.finish(Response.json({ code: "SAFE" }, { status: 503 }), "unavailable", true);
  const body = await failed.json();
  assert.deepEqual(Object.keys(body.readDiagnostics).sort(), ["inclusive", "operation", "outcome", "version", "wallMs"]);
  assert.equal(body.readDiagnostics.wallMs, 600000);
  assert.equal(failed.headers.get("server-timing"), "read_wall;dur=600000");
  assert.equal(logs[0].failure?.phase, "source_other");
  assert.equal(logs[0].failure?.kind, "unexpected");
  assert.ok(logs[0].phases.every(row => TASK_READ_PHASES.includes(row.phase) && [row.count, row.sumMs, row.maxMs].every(Number.isSafeInteger)));
  assert.doesNotMatch(JSON.stringify(logs) + JSON.stringify(body), new RegExp(PRIVATE));
  assert.equal(TASK_READ_PHASES.length, 33);
});

test("clock logger and header failures cannot replace the original response", async () => {
  const observation = taskReadObservation("detail", { now: () => { throw Error(PRIVATE); }, log: () => { throw Error(PRIVATE); } });
  assert.equal(await observation.measure("context", () => 7), 7);
  const original = response();
  const patch = mock.method(Headers.prototype, "set", () => { throw Error(PRIVATE); });
  try { assert.equal(await observation.finish(original, "success", true), original); }
  finally { patch.mock.restore(); }
  assert.deepEqual(await original.json(), { allowed: true });
});

test("logger mutations cannot inject fields into public diagnostics", async () => {
  const observation = taskReadObservation("detail", { log: value => { value.phases.push({ phase: PRIVATE, count: 1, sumMs: 1, maxMs: 1 } as never); } });
  await observation.measure("context", () => null);
  const result = await observation.finish(response(), "success", true);
  assert.doesNotMatch(JSON.stringify(await result.json()) + result.headers.get("server-timing"), new RegExp(PRIVATE));
});
