import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { NATIVE_SAVE_EVENT, NativeSaveFailure, nativeSaveFeedback, nativeSaveDiagnosticText, saveBoundNativeForm, XiaoyuNativeSave, type NativeSaveEvent, type NativeSaveReceipt, type NativeSaveSnapshot } from "./xiaoyu-native-save";

const snapshot = (): NativeSaveSnapshot => ({ taskId: randomUUID(), key: "native-form", draftId: randomUUID(), module: "segment", targetId: null,
  fields: { name: "Reviewed exact input", criteria: { industries: [], regions: [], needSummary: "Original full input" } } });
const receipt = (input: NativeSaveSnapshot): NativeSaveReceipt => ({ id: randomUUID(), result: { object: { kind: input.module, id: input.targetId ?? randomUUID() },
  version: "verified-version", operation: "save", href: "/segment" } });
const request = (run: (input: string, init?: RequestInit) => Promise<Response>) => run as typeof fetch;
const diagnosticWarning = (stage: string, status: number | null, code = "unknown") => [`[xiaoyu-native-save] ${JSON.stringify({stage,status,code})}`];

test("the default browser fetch is called without binding the native-save controller as its receiver", async t => {
  const input = snapshot(), result = receipt(input), calls: {url:string;body:string;receiver:unknown}[] = [];
  const browserFetch:typeof fetch = async function(this:unknown, url, init) {
    if(this!==undefined&&this!==globalThis)throw new TypeError("Illegal invocation");
    calls.push({url:String(url),body:String(init?.body),receiver:this});
    return Response.json(result);
  };
  t.mock.method(globalThis,"fetch",browserFetch);
  const save = new XiaoyuNativeSave();
  assert.deepEqual(await save.save(async()=>input),result);
  assert.equal(calls.length,1);
  assert.equal(calls[0]!.url,`/api/copilot/tasks/${input.taskId}/execution`);
  assert.deepEqual(JSON.parse(calls[0]!.body),{action:"native_save",key:input.key,draftId:input.draftId,module:input.module,targetId:input.targetId,fields:input.fields});
  assert.equal(save.snapshot,null);
});

test("an explicitly injected native-save transport keeps its existing receiver and immutable retry contract", async t => {
  t.mock.method(console,"warn",()=>{});
  const input = snapshot(), result = receipt(input), bodies:string[] = [];
  let owner:unknown, prepares=0;
  const injected:typeof fetch = async function(this:unknown,_url,init) {
    assert.equal(this,owner);
    bodies.push(String(init?.body));
    if(bodies.length===1)throw Error("lost_after_commit");
    return Response.json(result);
  };
  const save = new XiaoyuNativeSave(injected);owner=save;
  await assert.rejects(save.save(async()=>{prepares++;return input;}),/native_save_unknown/);
  const frozen=save.snapshot;
  input.fields.name="Later edit";
  assert.deepEqual(save.snapshot,frozen);
  assert.deepEqual(await save.save(async()=>{prepares++;throw Error("must_not_reprepare");}),result);
  assert.equal(prepares,1);assert.equal(bodies.length,2);assert.equal(bodies[0],bodies[1]);assert.equal(save.snapshot,null);
});

test("HTTP diagnostics clone only a known envelope code and keep a 503 retry immutable without private values", async t => {
  const warnings: unknown[][] = [];
  t.mock.method(console, "warn", (...args: unknown[]) => { warnings.push(args); });
  const canary = "PRIVATE_NATIVE_SAVE_CANARY", input = snapshot(), result = receipt(input), bodies: string[] = [];
  input.key = canary; input.fields.name = canary;
  const refused = Response.json({ code: "COPILOT_EXECUTION_EXECUTION_UNAVAILABLE", message: canary, field: canary,
    taskId: input.taskId, draftId: input.draftId, fields: input.fields, token: canary, url: `/private/${canary}` }, { status: 503, headers: { "x-private": canary } });
  const save = new XiaoyuNativeSave(request(async (_url, init) => {
    bodies.push(String(init?.body));
    return bodies.length === 1 ? refused : Response.json(result);
  }));
  await assert.rejects(save.save(async () => input), /native_save_unknown/);
  assert.equal(refused.bodyUsed, false);
  assert.equal((await refused.json()).message, canary);
  const frozen = save.snapshot;
  input.fields.name = "Later edit";
  assert.deepEqual(save.snapshot, frozen);
  assert.deepEqual(await save.save(async () => { assert.fail("unknown result must reuse its request"); }), result);
  assert.equal(bodies[0], bodies[1]); assert.equal(save.snapshot, null);
  assert.deepEqual(warnings, [diagnosticWarning("http", 503, "COPILOT_EXECUTION_EXECUTION_UNAVAILABLE")]);
  const logged = JSON.stringify(warnings);
  for (const secret of [canary, input.taskId, input.draftId, result.id, result.result.object.id, bodies[0]]) assert.equal(logged.includes(secret!), false);
});

test("unlisted or malformed error envelopes log unknown and preserve the same pending request", async t => {
  const warnings: unknown[][] = [];
  t.mock.method(console, "warn", (...args: unknown[]) => { warnings.push(args); });
  const canary = "PRIVATE_UNLISTED_DIAGNOSTIC", input = snapshot(), result = receipt(input), bodies: string[] = [];
  const responses = [Response.json({ code: `COPILOT_EXECUTION_${canary}`, message: canary }, { status: 503 }),
    new Response(`<html>${canary}</html>`, { status: 502 }),
    Response.json({ error: { code: "COPILOT_EXECUTION_SOURCE_CHANGED" }, message: canary }, { status: 503 }),
    Response.json(result)];
  const save = new XiaoyuNativeSave(request(async (_url, init) => { bodies.push(String(init?.body)); return responses.shift()!; }));
  for (let i = 0; i < 3; i++) {
    await assert.rejects(save.save(async () => input), /native_save_unknown/);
    assert.deepEqual(save.snapshot, input);
  }
  await save.save(async () => { assert.fail("unreadable envelopes must not replace the request"); });
  assert.equal(new Set(bodies).size, 1);
  assert.deepEqual(warnings, [503, 502, 503].map(status => diagnosticWarning("http", status)));
  assert.equal(JSON.stringify(warnings).includes(canary), false);
});

test("registered permission and duplicate-customer refusals expose only their fixed code while preserving response bodies", async t => {
  const warnings:unknown[][]=[];
  t.mock.method(console,"warn",(...args:unknown[])=>{warnings.push(args);});
  const secret="PRIVATE_CUSTOMER_PERMISSION_RESPONSE_BODY";
  for(const [code,status] of [["COPILOT_EXECUTION_PERMISSION_DENIED",403],["COPILOT_EXECUTION_DUPLICATE_CUSTOMER",409]] as const){
    const input=snapshot(),response=Response.json({code,message:secret,fields:{name:secret},taskId:input.taskId,url:`https://private.invalid/${secret}`,token:secret},{status});
    const save=new XiaoyuNativeSave(request(async()=>response));
    const error=await save.save(async()=>input).catch(error=>error);
    assert.deepEqual(nativeSaveFeedback(error),{kind:"refused",diagnostic:{stage:"http",status,code}});
    assert.equal(response.bodyUsed,false);
    assert.equal((await response.json()).message,secret);
    assert.equal(save.snapshot,null);
    assert.deepEqual(warnings.at(-1),diagnosticWarning("http",status,code));
    assert.equal(JSON.stringify(nativeSaveFeedback(error)).includes(input.taskId),false);
  }
  assert.equal(JSON.stringify(warnings).includes(secret),false);
});

test("network diagnostics disclose no exception and later known 403 keeps an unknown request frozen", async t => {
  const warnings: unknown[][] = [];
  t.mock.method(console, "warn", (...args: unknown[]) => { warnings.push(args); });
  const canary = "PRIVATE_NETWORK_TOKEN_AND_URL", input = snapshot(), result = receipt(input), bodies: string[] = [];
  const save = new XiaoyuNativeSave(request(async (_url, init) => {
    bodies.push(String(init?.body));
    if (bodies.length === 1) throw Error(`https://private.invalid/${canary} ${input.taskId}`);
    return bodies.length === 2 ? Response.json({ code: "POLICY_DENIED", message: canary }, { status: 403 }) : Response.json(result);
  }));
  for (let i = 0; i < 2; i++) {
    await assert.rejects(save.save(async () => input), /native_save_unknown/);
    assert.deepEqual(save.snapshot, input);
  }
  await save.save(async () => { assert.fail("unknown then forbidden cannot clear the original request"); });
  assert.equal(new Set(bodies).size, 1);
  assert.deepEqual(warnings, [diagnosticWarning("network", null), diagnosticWarning("http", 403, "POLICY_DENIED")]);
  for (const secret of [canary, input.taskId, input.draftId, "https://private.invalid"]) assert.equal(JSON.stringify(warnings).includes(secret), false);
});

test("known first 4xx diagnostics retain the definitive rejection and allow a corrected request", async t => {
  const warnings: unknown[][] = [];
  t.mock.method(console, "warn", (...args: unknown[]) => { warnings.push(args); });
  const first = snapshot(), corrected = snapshot(), bodies: string[] = [];
  const save = new XiaoyuNativeSave(request(async (_url, init) => {
    bodies.push(String(init?.body));
    return bodies.length === 1 ? Response.json({ code: "COPILOT_EXECUTION_NATIVE_FORM_CHANGED", message: first.taskId }, { status: 409 }) : Response.json(receipt(corrected));
  }));
  await assert.rejects(save.save(async () => first), /native_save_refused/);
  assert.equal(save.snapshot, null);
  await save.save(async () => corrected);
  assert.notEqual(bodies[0], bodies[1]);
  assert.deepEqual(warnings, [diagnosticWarning("http", 409, "COPILOT_EXECUTION_NATIVE_FORM_CHANGED")]);
  assert.equal(JSON.stringify(warnings).includes(first.taskId), false);
});

test("successful HTTP with unreadable or invalid receipts logs only fixed validation stages", async t => {
  const warnings: unknown[][] = [];
  t.mock.method(console, "warn", (...args: unknown[]) => { warnings.push(args); });
  const canary = "PRIVATE_RECEIPT_BODY", input = snapshot();
  for (const response of [new Response(canary), Response.json({ id: canary, fields: input.fields })]) {
    const save = new XiaoyuNativeSave(request(async () => response));
    await assert.rejects(save.save(async () => input), /native_save_unknown/);
    assert.deepEqual(save.snapshot, input);
  }
  assert.deepEqual(warnings, ["receipt_parse", "receipt_validation"].map(stage => diagnosticWarning(stage, 200)));
  assert.equal(JSON.stringify(warnings).includes(canary), false);
});

test("visible feedback retains only the fixed diagnostic and distinguishes rejection from an unknown replay", async t => {
  const warnings: unknown[][]=[];
  t.mock.method(console,"warn",(...args:unknown[])=>{warnings.push(args);});
  const input=snapshot(),body=JSON.stringify(input),responses=[503,403];
  const save=new XiaoyuNativeSave(request(async()=>Response.json({code:"POLICY_DENIED",message:body},{status:responses.shift()!})));
  for(let i=0;i<2;i++){
    const error=await save.save(async()=>input).catch(error=>error);
    assert.deepEqual(nativeSaveFeedback(error),{kind:"unknown",diagnostic:{stage:"http",status:i===0?503:403,code:"POLICY_DENIED"}});
    assert.deepEqual(save.snapshot,input);
  }
  assert.equal(warnings.every(args=>args.length===1&&typeof args[0]==="string"),true);
  assert.deepEqual(warnings.map(args=>JSON.parse(String(args[0]).slice("[xiaoyu-native-save] ".length))),
    [503,403].map(status=>({stage:"http",status,code:"POLICY_DENIED"})));
  const rejected=new XiaoyuNativeSave(request(async()=>Response.json({code:"COPILOT_EXECUTION_NATIVE_FORM_CHANGED"},{status:409})));
  const error=await rejected.save(async()=>input).catch(error=>error);
  assert.equal(nativeSaveFeedback(error).kind,"refused");
  assert.equal(rejected.snapshot,null);
  assert.equal(JSON.stringify(warnings).includes(body),false);
});

test("feedback never reflects an exception message or injected diagnostic fields", () => {
  const secret="PRIVATE_DIAGNOSTIC_TOKEN_URL_ID_BODY";
  assert.deepEqual(nativeSaveFeedback(Object.assign(Error(secret),{diagnostic:{stage:"network",status:503,code:secret}})),{kind:"unknown"});
  for(const code of ["native_binding_unavailable","form_sync_failed","native_form_changed","form_changed"])
    assert.deepEqual(nativeSaveFeedback(Error(code)),{kind:"refused"});
  const injected={stage:"http" as const,status:503,code:secret,body:secret,url:secret,taskId:secret,token:secret};
  const safe=nativeSaveFeedback(new NativeSaveFailure("unknown",injected));
  assert.deepEqual(safe,{kind:"unknown",diagnostic:{stage:"http",status:503,code:"unknown"}});
  assert.equal(nativeSaveDiagnosticText(injected),JSON.stringify({stage:"http",status:503,code:"unknown"}));
  assert.equal(JSON.stringify(safe).includes(secret),false);
  const invalid={...injected,stage:secret} as unknown as typeof injected;
  assert.equal(nativeSaveDiagnosticText(invalid),undefined);
  assert.deepEqual(nativeSaveFeedback(new NativeSaveFailure("unknown",invalid)),{kind:"unknown"});
});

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
