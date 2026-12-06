import assert from "node:assert/strict";
import { test } from "node:test";
import { requireCopilotMemberToken } from "./member-token";

test("the shared legacy and task HTTP member guard refuses missing, empty and blank tickets", async () => {
  for (const token of [null, "", " \t\n"]) {
    const result = await requireCopilotMemberToken({ accessToken: async () => token });
    assert.ok(result instanceof Response); assert.equal(result.status, 401);
    assert.match(await result.text(), /COPILOT_MEMBER_TOKEN_REQUIRED/);
  }
  assert.deepEqual(await requireCopilotMemberToken({ accessToken: async () => "member-ticket" }), { subjectToken: "member-ticket" });
});

test("the shared HTTP member guard sanitizes token read failures as 503 instead of selecting service identity", async () => {
  const result = await requireCopilotMemberToken({ accessToken: async () => { throw Error("private-token-detail"); } });
  assert.ok(result instanceof Response); assert.equal(result.status, 503);
  const body = await result.text(); assert.match(body, /COPILOT_TASK_UNAVAILABLE/); assert.doesNotMatch(body, /private-token-detail/);
});
