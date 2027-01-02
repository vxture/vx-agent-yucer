import assert from "node:assert/strict";
import { test } from "node:test";
import { checkRuntime, runtimeProblems } from "./check-runtime.mjs";

const source = () => ({
  manifest: { engines: { node: ">=24 <25" } }, versionFile: "24\n", runtimeVersion: "24.24.0",
  dockerfile: "FROM node:24-alpine AS base\nFROM base AS builder\nFROM base AS runner\n",
  workflows: { ci: "steps:\n  - name: Set up Node\n    uses: actions/setup-node@v4\n    with:\n      node-version-file: .node-version\n  - run: corepack enable\n" },
});

test("current product uses the supported FW runtime in every lane", () => {
  assert.deepEqual(checkRuntime(new URL("../../", import.meta.url).pathname, "24.24.0"), []);
});
test("accepts the same inherited build and run runtime", () => assert.deepEqual(runtimeProblems(source()), []));
test("rejects an unsupported local runtime and an unbounded engine", () => {
  const input = source(); input.runtimeVersion = "26.7.0"; input.manifest.engines.node = ">=24";
  assert.equal(runtimeProblems(input).length, 2);
});
test("rejects a runner drifting from its builder", () => {
  const input = source(); input.dockerfile = input.dockerfile.replace("FROM base AS runner", "FROM node:22-alpine AS runner");
  assert.match(runtimeProblems(input).join(" "), /builder and runner/);
});
test("checks later setup-node steps and independent diagnostic workflows", () => {
  const input = source(); input.workflows.ci += "  - uses: actions/setup-node@v6\n    with:\n      node-version: 22\n";
  input.workflows.diagnostic = "steps:\n  - uses: actions/setup-node@v4\n    with:\n      node-version: 24\n";
  assert.equal(runtimeProblems(input).length, 2);
});
test("rejects a missing runtime setup and a mismatched local version file", () => {
  const input = source(); input.versionFile = "22\n"; input.workflows.ci = "steps:\n  - run: node --version\n";
  assert.equal(runtimeProblems(input).length, 2);
});
