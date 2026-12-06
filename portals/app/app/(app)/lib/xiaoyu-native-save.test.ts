import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { NATIVE_SAVE_EVENT, saveBoundNativeForm, XiaoyuNativeSave, type NativeSaveEvent, type NativeSaveReceipt, type NativeSaveSnapshot } from "./xiaoyu-native-save";

const snapshot = (): NativeSaveSnapshot => ({ taskId: randomUUID(), key: "native-form", draftId: randomUUID(), module: "segment", targetId: null,
  fields: { name: "Reviewed exact input", criteria: { industries: [], regions: [], needSummary: "Original full input" } } });
const receipt = (input: NativeSaveSnapshot): NativeSaveReceipt => ({ id: randomUUID(), result: { object: { kind: input.module, id: input.targetId ?? randomUUID() },
  version: "verified-version", operation: "save", href: "/segment" } });
const request = (run: (input: string, init?: RequestInit) => Promise<Response>) => run as typeof fetch;

test("unknown native saves freeze deep request values and recover the same receipt without preparing a replacement draft", async () => {
  const input = snapshot(), result = receipt(input), bodies: string[] = [];
  let prepares = 0, requests = 0;
  const save = new XiaoyuNativeSave(request(async (_url, init) => {
    bodies.push(String(init?.body));
    if (++requests === 1) throw Error("connection_lost_after_commit");
    return Response.json(result);
  }));
  await assert.rejects(save.save(async () => { prepares++; return input; }), /native_save_unknown/);
  const frozen = structuredClone(save.snapshot);
  input.fields.name = "Later mutable page edit";
  (input.fields.criteria as Record<string, unknown>).needSummary = "Changed nested value";
  const exposed = save.snapshot!; exposed.fields.name = "Cannot mutate frozen request through getter";
  assert.deepEqual(save.snapshot, frozen);
  assert.deepEqual(await save.save(async () => { prepares++; throw Error("must_not_reprepare"); }), result);
  assert.equal(prepares, 1); assert.equal(bodies.length, 2); assert.equal(bodies[0], bodies[1]);
  assert.equal(save.snapshot, null);
});

test("an unknown outcome stays frozen through later 409, 403 and server failures until its exact receipt is verified", async () => {
  const input = snapshot(), result = receipt(input), statuses = [0, 409, 403, 503, 200], bodies: string[] = [];
  let prepares = 0;
  const save = new XiaoyuNativeSave(request(async (_url, init) => {
    bodies.push(String(init?.body));
    const status = statuses.shift()!;
    if (!status) throw Error("response_lost");
    return status === 200 ? Response.json(result) : new Response("refused", { status });
  }));
  for (let i = 0; i < 4; i++) {
    await assert.rejects(save.save(async () => { prepares++; return input; }), /native_save_unknown/);
    assert.deepEqual(save.snapshot, input);
  }
  assert.deepEqual(await save.save(async () => { prepares++; return snapshot(); }), result);
  assert.equal(prepares, 1); assert.equal(new Set(bodies).size, 1); assert.equal(save.snapshot, null);
});

test("a first definitive rejection releases only the unexecuted request and permits correction", async () => {
  const first = snapshot(), corrected = snapshot(), bodies: string[] = [];
  const save = new XiaoyuNativeSave(request(async (_url, init) => {
    bodies.push(String(init?.body));
    return bodies.length === 1 ? new Response("invalid exact input", { status: 409 }) : Response.json(receipt(corrected));
  }));
  await assert.rejects(save.save(async () => first), /native_save_refused/);
  assert.equal(save.snapshot, null);
  await save.save(async () => corrected);
  assert.notEqual(bodies[0], bodies[1]); assert.equal(save.snapshot, null);
});

test("HTTP success without a matching receipt remains unknown rather than declaring a business save", async () => {
  for (const bad of [
    () => new Response("not JSON", { status: 200 }),
    () => Response.json({ id: randomUUID(), result: { object: { kind: "account", id: randomUUID() }, operation: "save", version: "v1", href: "/account" } }),
    () => Response.json({ id: randomUUID(), result: { object: { kind: "segment", id: randomUUID() }, operation: "publish", version: "v1", href: "/segment" } }),
    () => Response.json({ id: randomUUID(), result: { object: { kind: "segment", id: randomUUID() }, operation: "save", version: "v1", href: "//foreign.example" } }),
    () => Response.json({ id: randomUUID(), result: { object: { kind: "segment", id: randomUUID() }, operation: "save", version: "v1", href: 42 } }),
  ]) {
    const input = snapshot(), save = new XiaoyuNativeSave(request(async () => bad()));
    await assert.rejects(save.save(async () => input), /native_save_unknown/);
    assert.deepEqual(save.snapshot, input);
  }
});

test("an existing-target receipt must identify the exact customer or project selected on the page", async () => {
  const input = { ...snapshot(), targetId: randomUUID() }, wrong = receipt(input);
  wrong.result.object.id = randomUUID();
  const save = new XiaoyuNativeSave(request(async () => Response.json(wrong)));
  await assert.rejects(save.save(async () => input), /native_save_unknown/);
  assert.deepEqual(save.snapshot, input);
});

test("simultaneous save clicks share one preparation and one HTTP request", async () => {
  const input = snapshot(), result = receipt(input);
  let release!: () => void, prepares = 0, requests = 0;
  const hold = new Promise<void>(resolve => { release = resolve; });
  const save = new XiaoyuNativeSave(request(async () => { requests++; await hold; return Response.json(result); }));
  const first = save.save(async () => { prepares++; return input; }), second = save.save(async () => { prepares++; return snapshot(); });
  assert.equal(first, second); release();
  assert.deepEqual(await Promise.all([first, second]), [result, result]);
  assert.equal(prepares, 1); assert.equal(requests, 1);
});

test("preparation failure makes no HTTP request and cannot accidentally reuse another form", async () => {
  let requests = 0;
  const input = snapshot(), save = new XiaoyuNativeSave(request(async () => { requests++; return Response.json(receipt(input)); }));
  await assert.rejects(save.save(async () => { throw Error("form_sync_failed"); }), /form_sync_failed/);
  assert.equal(save.snapshot, null); assert.equal(requests, 0);
  await save.save(async () => input); assert.equal(requests, 1);
});

async function events(work: (surface: EventTarget) => Promise<void>) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, "window"), surface = new EventTarget();
  Object.defineProperty(globalThis, "window", { configurable: true, value: surface });
  try { await work(surface); }
  finally { if (previous) Object.defineProperty(globalThis, "window", previous); else Reflect.deleteProperty(globalThis, "window"); }
}

test("ordinary unbound forms retain their native path; malformed or incomplete binding refuses before dispatch", () => events(async surface => {
  let dispatched = 0;
  surface.addEventListener(NATIVE_SAVE_EVENT, () => { dispatched++; });
  assert.equal(await saveBoundNativeForm(null, null), null);
  for (const [task, key] of [[null, "form"], [randomUUID(), null], ["invalid", "form"], [randomUUID(), "bad/key"], [randomUUID(), ""]])
    await assert.rejects(saveBoundNativeForm(task!, key!), /native_binding_unavailable/);
  assert.equal(dispatched, 0);
}));

test("missing or duplicate native form listeners perform no save and invoke no deferred handler", () => events(async surface => {
  const input = snapshot(); let saves = 0;
  await assert.rejects(saveBoundNativeForm(input.taskId, input.key), /native_binding_unavailable/);
  surface.addEventListener(NATIVE_SAVE_EVENT, event => {
    const detail = (event as CustomEvent<NativeSaveEvent>).detail;
    for (let i = 0; i < 2; i++) detail.requests.push(async () => { saves++; return receipt(input); });
  });
  await assert.rejects(saveBoundNativeForm(input.taskId, input.key), /native_binding_unavailable/);
  assert.equal(saves, 0);
}));

test("only the unique matching form executes; failures propagate without selecting a fallback save", () => events(async surface => {
  const input = snapshot(), result = receipt(input); let saves = 0;
  surface.addEventListener(NATIVE_SAVE_EVENT, event => {
    const detail = (event as CustomEvent<NativeSaveEvent>).detail;
    if (detail.taskId === input.taskId && detail.key === input.key) detail.requests.push(async () => { saves++; return result; });
  });
  await assert.rejects(saveBoundNativeForm(randomUUID(), input.key), /native_binding_unavailable/);
  assert.equal(saves, 0);
  assert.deepEqual(await saveBoundNativeForm(input.taskId, input.key), result); assert.equal(saves, 1);
}));

test("a unique native form's unknown-result error cannot become success or the ordinary native path", () => events(async surface => {
  const input = snapshot(); let saves = 0;
  surface.addEventListener(NATIVE_SAVE_EVENT, event => {
    (event as CustomEvent<NativeSaveEvent>).detail.requests.push(async () => { saves++; throw Error("native_save_unknown"); });
  });
  await assert.rejects(saveBoundNativeForm(input.taskId, input.key), /native_save_unknown/); assert.equal(saves, 1);
}));
