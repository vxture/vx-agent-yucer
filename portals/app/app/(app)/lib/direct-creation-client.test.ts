import { test } from "node:test";
import assert from "node:assert/strict";
import { XiaoyuClient } from "./xiaoyu-client";
import { DIRECT_CREATION_RULE, type DirectCreation } from "../../domains/copilot/lib/direct-creation";

function fixture() {
  const calls: Record<string, unknown>[] = [];
  let pointer: string | null = null;
  let handler: (body: Record<string, unknown>, signal?: AbortSignal) => Promise<Response> = async body => Response.json({ ok: true, state: {
    ruleVersion: DIRECT_CREATION_RULE, requestId: body.requestId, taskId: crypto.randomUUID(), revision: 1, module: "account",
    command: String(body.text ?? "Add a customer Acme"), answers: [], perform: true, fields: { name: "Acme" }, status: "succeeded", missing: [], sources: [],
    result: { kind: "account", id: crypto.randomUUID(), name: "Acme", number: "ACC-1", href: "/account/qa" },
  } });
  const create = () => new XiaoyuClient(async (url, init) => {
    if (url !== "/api/copilot/create") return Response.json([]);
    const body = JSON.parse(String(init?.body)); calls.push(body);
    return handler(body, init?.signal ?? undefined);
  }, () => {}, { sync: async () => assert.fail("short creation does not sync old forms"), open: () => assert.fail("no required navigation") },
  { read: () => pointer, write: id => { pointer = id; } });
  return { calls, create, setHandler: (next: typeof handler) => { handler = next; }, pointer: () => pointer };
}
function pending(requestId: string): DirectCreation {
  return { ruleVersion: DIRECT_CREATION_RULE, requestId, taskId: crypto.randomUUID(), revision: 2, module: "account", command: "Add a customer Acme",
    answers: [], perform: true, fields: { name: "Acme" }, status: "ready", missing: [], sources: [] };
}

test("one clear create request uses the short endpoint, has no extra confirmation and does not navigate", async () => {
  const f = fixture(), client = f.create(); await client.start(null);
  client.setInput("Add a customer Acme"); await client.send();
  assert.equal(f.calls.length, 1); assert.equal(f.calls[0]?.action, "start");
  assert.equal(client.getSnapshot().direct?.status, "succeeded");
  assert.equal(client.getSnapshot().input, ""); client.suspend();
});

test("contact creation uses the current customer only as a default and preserves a deliberate blank selection", async () => {
  const f = fixture(), client = f.create(); await client.start(null);
  client.setPageContext({ contractVersion: "page-context/1", module: "account", view: "detail", surface: "detail", object: { kind: "account", id: "a" } });
  await client.sendDirectCreation("新增联系人张三");
  assert.deepEqual(f.calls[0]?.fields, { accountId: "a" });
  await client.sendDirectCreation("新增联系人李四", { accountId: "", companyName: "" });
  assert.deepEqual(f.calls[1]?.fields, { accountId: "", companyName: "" });
  client.suspend();
});

test("two send events during one pending request cannot create two business requests", async () => {
  const f = fixture(); let release!: (r: Response) => void;
  f.setHandler(async body => new Promise<Response>(done => { release = done; }));
  const client = f.create(); await client.start(null); client.setInput("Add a customer Acme");
  const first = client.send(); await client.send(); assert.equal(f.calls.length, 1);
  release(Response.json({ ok: true, state: pending(String(f.calls[0]!.requestId)) })); await first;
  assert.equal(client.getSnapshot().busy, false); client.suspend();
});

test("a lost response checks the same request and the restored original text cannot become a second create", async () => {
  const f = fixture(); let state: DirectCreation;
  f.setHandler(async body => {
    state ??= pending(String(body.requestId));
    if (body.action === "start") throw Error("response_lost");
    return Response.json({ ok: true, state });
  });
  const client = f.create(); await client.start(null); client.setInput("Add a customer Acme"); await client.send();
  assert.equal(client.getSnapshot().directError, true); assert.equal(client.getSnapshot().input, "Add a customer Acme");
  await client.checkDirectCreation();
  assert.equal(client.getSnapshot().input, ""); assert.equal(f.calls[1]?.action, "check");
  client.setInput("Add a customer Acme"); await client.send();
  assert.equal(f.calls[2]?.action, "answer"); assert.equal(f.calls[2]?.requestId, f.calls[0]?.requestId); client.suspend();
});

test("reload restores only the opaque request pointer and performs a read check, never a new start", async () => {
  const f = fixture(), first = f.create(); await first.start(null);
  first.setInput("Add a customer Acme"); await first.send();
  const id = f.pointer(); first.suspend(); const second = f.create(); await second.start(null);
  assert.equal(f.calls.length, 2); assert.equal(f.calls[1]?.action, "check"); assert.equal(f.calls[1]?.requestId, id);
  assert.equal(second.getSnapshot().direct?.status, "succeeded"); second.suspend();
});

test("native form submissions keep exact supplied fields, including manual clearing, and cannot pass a mode grant", async () => {
  const f = fixture(), client = f.create(); await client.start(null);
  await client.sendDirectCreation("Add a customer Acme", { website: "", employeeCount: "0" });
  assert.deepEqual(f.calls[0]?.fields, { website: "", employeeCount: "0" });
  assert.equal(f.calls[0]?.mode, undefined); client.suspend();
});

test("stopping an in-flight request preserves the request identity and check does not start it again", async () => {
  const f = fixture(); let state: DirectCreation;
  f.setHandler(async (body, signal) => {
    state ??= pending(String(body.requestId));
    if (body.action === "check") return Response.json({ ok: true, state });
    return new Promise<Response>((_resolve, reject) => signal?.addEventListener("abort", () => reject(Error("aborted")), { once: true }));
  });
  const client = f.create(); await client.start(null); client.setInput("Add a customer Acme");
  const sending = client.send(); client.stopDirectCreation(); await sending;
  assert.equal(client.getSnapshot().directError, true);
  await client.checkDirectCreation(); assert.deepEqual(f.calls.map(x => x.action), ["start", "check"]);
  assert.equal(client.getSnapshot().direct?.status, "ready"); client.suspend();
});

test("four sales workflows use the same short endpoint and original request continuation", async () => {
  const commands = ["新增商机；名称：库存管理；客户：测试客户；需求：统一库存", "新增拜访；客户：测试客户；主题：需求交流", "新增营销活动；名称：需求交流会", "新增活动执行项；标题：客户邀约；活动：需求交流会"];
  for (const text of commands) {
    const f = fixture(), client = f.create(); await client.start(null); client.setInput(text); await client.send();
    assert.equal(f.calls.length, 1); assert.equal(f.calls[0]?.action, "start"); assert.equal(f.calls[0]?.text, text); client.suspend();
  }
});
test("opportunity and visit customer defaults remain optional and deliberate clearing survives", async () => {
  const f = fixture(), client = f.create(); await client.start(null);
  client.setPageContext({ contractVersion: "page-context/1", module: "account", view: "detail", surface: "detail", object: { kind: "account", id: "original" } });
  await client.sendDirectCreation("新增商机；名称：库存管理；需求：统一库存"); assert.deepEqual(f.calls[0]?.fields, { accountId: "original" });
  await client.sendDirectCreation("新增拜访；主题：需求交流", { accountId: "", companyName: "" }); assert.deepEqual(f.calls[1]?.fields, { accountId: "", companyName: "" });
  client.suspend();
});
test("a current campaign or opportunity supplies only the relevant parent, with explicit blanks taking precedence", async () => {
  const f = fixture(), client = f.create(); await client.start(null);
  client.setPageContext({ contractVersion: "page-context/1", module: "campaign", view: "detail", surface: "detail", object: { kind: "campaign", id: "campaign" } });
  await client.sendDirectCreation("新增执行项；标题：客户邀约"); assert.deepEqual(f.calls[0]?.fields, { campaignId: "campaign" });
  await client.sendDirectCreation("新增执行项；标题：二次邀约", { campaignId: "" }); assert.deepEqual(f.calls[1]?.fields, { campaignId: "" });
  client.setPageContext({ contractVersion: "page-context/1", module: "pipeline", view: "detail", surface: "detail", object: { kind: "opportunity", id: "opportunity" } });
  await client.sendDirectCreation("新增拜访；主题：需求交流"); assert.deepEqual(f.calls[2]?.fields, { opportunityId: "opportunity" });
  await client.sendDirectCreation("新增拜访；主题：另一交流；客户：其他客户"); assert.equal(f.calls[3]?.fields, undefined);
  client.suspend();
});
test("explicit collection project overrides customer page defaults, while deliberate empty project selection stays empty", async () => {
  const f = fixture(), client = f.create(); await client.start(null);
  client.setPageContext({ contractVersion: "page-context/1", module: "account", view: "detail", surface: "detail", object: { kind: "account", id: "a" } });
  await client.sendDirectCreation("新增回款计划；项目：PRJ-OTHER；金额：100"); assert.equal(f.calls[0]?.fields, undefined);
  client.setPageContext({ contractVersion: "page-context/1", module: "delivery", view: "detail", surface: "detail", object: { kind: "project", id: "p" } });
  await client.sendDirectCreation("新增里程碑；名称：方案确认", { projectId: "", projectRef: "" });
  assert.deepEqual(f.calls[1]?.fields, { projectId: "", projectRef: "" }); client.suspend();
});


test("catalog corrections from every surface use the same zero-history short endpoint without page defaults", async () => {
  const f = fixture(), client = f.create(); await client.start(null);
  client.setPageContext({ contractVersion: "page-context/1", module: "account", view: "detail", surface: "detail", object: { kind: "account", id: crypto.randomUUID() } });
  for (const text of ["把产品 PRD-0001 的名称改为 New product", "方案 SOL-0001 的简介改为 New summary", "细分市场 MKT-0001 的客户痛点改为 New need"]) {
    client.setInput(text); await client.send();
    const request = f.calls.at(-1)!; assert.equal(request.action, "start"); assert.equal(request.text, text); assert.equal(request.fields, undefined);
    assert.equal(client.getSnapshot().busy, false);
  }
  assert.equal(f.calls.length, 3); client.suspend();
});

test("an explicit new correction replaces the pending operation rather than becoming its missing field", async () => {
  const f = fixture();
  f.setHandler(async body => Response.json({ ok: true, state: { ...pending(String(body.requestId)), module: "solution", command: body.text ?? "Original", catalogUpdate: { field: "summary", originalTarget: "SOL-0001" }, fields: { targetRef: "SOL-0001" }, status: "needs_input", missing: ["value"] } }));
  const client = f.create(); await client.start(null); client.setInput("方案 SOL-0001 的简介改为"); await client.send();
  client.setInput("产品 PRD-0001 的名称改为 New product"); await client.send();
  assert.equal(f.calls[1]?.action, "start"); assert.notEqual(f.calls[0]?.requestId, f.calls[1]?.requestId); client.suspend();
});


test("a stopped correction that never reached the server clears its dead request but retains editable input", async () => {
  const f=fixture(),command="方案 SOL-0001 的简介改为 New";
  f.setHandler(async body=>{if(body.action==="start")throw Error("aborted before server");return Response.json({ok:false},{status:404});});
  const client=f.create();await client.start(null);client.setInput(command);await client.send();assert.equal(client.getSnapshot().directError,true);
  await client.checkDirectCreation();assert.equal(client.getSnapshot().directRequestId,null);assert.equal(client.getSnapshot().direct,null);assert.equal(client.getSnapshot().input,command);client.suspend();
});

test("manual and absent focus never send an explicit business instruction through old task analysis", async () => {
  for (const focus of [{ mode: "none" as const }, { mode: "manual" as const, object: { kind: "account" as const, id: crypto.randomUUID() } }]) {
    const f = fixture(), client = f.create(); await client.start(null); client.setFocus(focus);
    client.setInput("Add a customer Acme"); await client.send();
    assert.equal(f.calls[0]?.action, "start"); assert.equal(client.getSnapshot().direct?.status, "succeeded"); client.suspend();
  }
});

test("a manually selected customer supplies a default, and changing pages never retargets a required answer", async () => {
  const f = fixture(), client = f.create(), selected = crypto.randomUUID(), page = crypto.randomUUID();
  await client.start(null); client.setFocus({ mode: "manual", object: { kind: "account", id: selected } });
  client.setPageContext({ contractVersion: "page-context/1", module: "account", view: "detail", object: { kind: "account", id: page } });
  f.setHandler(async body => Response.json({ ok: true, state: { ...pending(String(body.requestId)), module: "contact", command: "新增联系人张三", fields: { accountId: selected }, missing: ["name"], status: "needs_input" } }));
  client.setInput("新增联系人张三"); await client.send(); assert.equal((f.calls[0]?.fields as Record<string, string>).accountId, selected);
  client.setFocus({ mode: "auto" }); client.setPageContext({ contractVersion: "page-context/1", module: "account", view: "detail", object: { kind: "account", id: page } });
  client.setInput("张三"); await client.send(); assert.equal(f.calls[1]?.action, "answer"); assert.equal(f.calls[1]?.requestId, f.calls[0]?.requestId); assert.equal(f.calls[1]?.fields, undefined);
  client.suspend();
});
