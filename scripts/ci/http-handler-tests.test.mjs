import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { discoverDynamicRouteTests, loadDynamicRouteTests, REQUIRED_DYNAMIC_HTTP_TESTS, validateDynamicRouteTests } from "./http-handler-tests.mjs";
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../.."), appRoot = resolve(repoRoot, "portals/app");
test("every dynamic route test is discovered with all three real handler suites required", async () => {
  const files = discoverDynamicRouteTests(appRoot), loaded = [];
  assert.ok(REQUIRED_DYNAMIC_HTTP_TESTS.every(path => files.includes(path)));
  const count = await loadDynamicRouteTests(appRoot, async url => { loaded.push(fileURLToPath(url)); }, () => {});
  assert.equal(count, files.length); assert.deepEqual(loaded, files.map(path => resolve(appRoot, path)));
});
test("missing or duplicate dynamic handlers fail instead of producing a green empty bridge", () => {
  assert.throws(() => validateDynamicRouteTests(REQUIRED_DYNAMIC_HTTP_TESTS.slice(1)), /missing_dynamic_http_suite/);
  assert.throws(() => validateDynamicRouteTests([...REQUIRED_DYNAMIC_HTTP_TESTS, REQUIRED_DYNAMIC_HTTP_TESTS[0]]), /duplicate_dynamic_http_suite/);
});
test("handler import failures propagate and CI collects their actual coverage before normalization", async () => {
  await assert.rejects(loadDynamicRouteTests(appRoot, async () => { throw Error("handler_failed"); }, () => {}), /handler_failed/);
  const workflow = readFileSync(resolve(repoRoot, ".github/workflows/ci.yml"), "utf8");
  assert.match(workflow, /name: Run dynamic-route HTTP handlers[\s\S]*?--test[\s\S]*?lcov-http\.info[\s\S]*?http-handler-tests\.mjs/);
  assert.match(workflow, /merge-lcov\.mjs portals\/app\/coverage\/lcov\.info portals\/app\/coverage\/lcov\.info portals\/app\/coverage\/lcov-http\.info/);
});
