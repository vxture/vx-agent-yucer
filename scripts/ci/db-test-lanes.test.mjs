import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
import { dirname, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { discoverDbTests, partitionDbTests, SERVICE_ROLE_DB_TESTS, validateLaneEnvironment, validateDbTestPath, runLane } from "./db-test-lanes.mjs";
import { run as mergeCoverage } from "./merge-lcov.mjs";

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../.."), appRoot = resolve(repoRoot, "portals/app");
const admin = "postgresql://postgres@127.0.0.1:5432/test", service = "postgresql://yucer_svc@127.0.0.1:5432/test";
test("the live database inventory has complete disjoint lanes and every registered service suite", () => {
  const files = discoverDbTests(appRoot), groups = partitionDbTests(files, path => readFileSync(resolve(appRoot, path), "utf8"));
  assert.ok(groups.admin.length > 50); assert.equal(groups.service.length, 13);
  assert.ok(groups.service.includes("app/domains/copilot/memory-read-concurrency.db.test.ts"));
  assert.deepEqual([...groups.admin, ...groups.service].sort((left, right) => left.localeCompare(right, "en")), files);
  assert.ok(groups.admin.every(path => !groups.service.includes(path)));
  assert.deepEqual(groups.service, [...SERVICE_ROLE_DB_TESTS].sort((left, right) => left.localeCompare(right, "en")));
});
test("missing registrations, duplicate entries and new strict acceptance suites cannot disappear from the gate", () => {
  assert.throws(() => partitionDbTests(["app/a.db.test.ts"], () => "", ["app/missing.db.test.ts"]), /missing_service_db_suite/);
  assert.throws(() => partitionDbTests(["app/a.db.test.ts", "app/a.db.test.ts"], () => "", []), /duplicate_db_suite/);
  assert.throws(() => partitionDbTests(["app/a.db.test.ts"], () => "", ["app/a.db.test.ts", "app/a.db.test.ts"]), /duplicate_db_suite/);
  assert.throws(() => partitionDbTests(["app/ai05-acceptance.db.test.ts"], () => "SELECT current_user; assert.equal(user, 'yucer_svc')", []), /unregistered_service_db_suite/);
  assert.deepEqual(partitionDbTests(["app/new.db.test.ts"], () => "", []), { admin: ["app/new.db.test.ts"], service: [] });
});
test("unsafe filenames, paths and lane arguments are rejected before the child process can start", () => {
  for (const path of ["--inspect.db.test.ts", "app/--inspect.db.test.ts", "app/a\n--inspect.db.test.ts", "app/a\u0000.db.test.ts", "app/a;whoami.db.test.ts", "app/../escape.db.test.ts", "app/./a.db.test.ts", "/tmp/a.db.test.ts", "app/a\\b.db.test.ts"]) {
    assert.throws(() => validateDbTestPath(path), /unsafe_db_suite_path/);
  }
  let spawned = false;
  const spawn = () => { spawned = true; return { status: 0 }; };
  assert.throws(() => runLane("admin\n--inspect", { repoRoot, env: { DATABASE_URL: admin }, spawn }), /usage:/);
  const fixture = mkdtempSync(resolve(tmpdir(), "yucer-db-lane-paths-"));
  try {
    const directory = resolve(fixture, "portals/app/app");
    mkdirSync(directory, { recursive: true });
    for (const name of ["--inspect.db.test.ts", "a\n--inspect.db.test.ts", "a;whoami.db.test.ts"]) {
      const path = resolve(directory, name);
      writeFileSync(path, "");
      assert.throws(() => runLane("admin", { repoRoot: fixture, env: { DATABASE_URL: admin }, spawn, log() {} }), /unsafe_db_suite_path/);
      rmSync(path);
    }
    const outside = resolve(fixture, "outside.db.test.ts");
    writeFileSync(outside, "");
    symlinkSync(outside, resolve(directory, "escaped.db.test.ts"));
    assert.throws(() => runLane("admin", { repoRoot: fixture, env: { DATABASE_URL: admin }, spawn, log() {} }), /unsafe_db_suite_file/);
    assert.equal(spawned, false);
  } finally { rmSync(fixture, { recursive: true, force: true }); }
});
test("service application connections and isolated administrator fixtures cannot be silently swapped", () => {
  assert.throws(() => validateLaneEnvironment("service", { DATABASE_URL: admin, TEST_ADMIN_DATABASE_URL: admin }), /requires_yucer_svc/);
  assert.throws(() => validateLaneEnvironment("service", { DATABASE_URL: service }), /TEST_ADMIN_DATABASE_URL_required/);
  assert.throws(() => validateLaneEnvironment("service", { DATABASE_URL: service, TEST_ADMIN_DATABASE_URL: admin.replace("/test", "/other") }), /same_database_admin/);
  assert.throws(() => validateLaneEnvironment("admin", { DATABASE_URL: service }), /admin_lane_requires_postgres/);
  validateLaneEnvironment("service", { DATABASE_URL: service, TEST_ADMIN_DATABASE_URL: admin });
  validateLaneEnvironment("admin", { DATABASE_URL: admin });
});
test("each runner passes explicit filenames, preserves failures and writes a separate unmerged coverage report", () => {
  for (const lane of ["admin", "service"]) {
    let observed;
    const status = runLane(lane, { repoRoot, env: { DATABASE_URL: lane === "service" ? service : admin, TEST_ADMIN_DATABASE_URL: admin }, log() {},
      spawn: (binary, args, options) => { observed = { binary, args, options }; return { status: 7 }; } });
    assert.equal(status, 7); assert.equal(observed.binary, process.execPath);
    assert.ok(observed.args.includes("--test-concurrency=1"));
    assert.ok(observed.args.includes(`--test-reporter-destination=coverage/lcov-db-${lane}.info`));
    const separator = observed.args.indexOf("--");
    assert.ok(separator > 0);
    assert.deepEqual(observed.args.slice(separator + 1), discoverDbTests(appRoot).filter(path => lane === "service" ? SERVICE_ROLE_DB_TESTS.includes(path) : !SERVICE_ROLE_DB_TESTS.includes(path)));
    assert.ok(observed.args.filter(arg => arg.endsWith(".db.test.ts")).every(arg => lane === "service" ? SERVICE_ROLE_DB_TESTS.includes(arg) : !SERVICE_ROLE_DB_TESTS.includes(arg)));
    assert.equal(observed.options.stdio, "inherit");
  }
});
test("Node runs a validated filename literally after its option terminator", () => {
  const fixture = mkdtempSync(resolve(tmpdir(), "yucer-db-node-boundary-"));
  try {
    mkdirSync(resolve(fixture, "app"));
    writeFileSync(resolve(fixture, "app/literal.db.test.ts"), 'import { test } from "node:test"; test("literal suite executed", () => {});');
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT;
    const child = spawnSync(process.execPath, ["--test", "--test-reporter=spec", "--", validateDbTestPath("app/literal.db.test.ts")], { cwd: fixture, env, encoding: "utf8", timeout: 10000 });
    assert.equal(child.status, 0, child.stderr);
    assert.match(child.stdout, /literal suite executed/);
    assert.match(child.stdout, /tests 1/);
    assert.match(child.stdout, /pass 1/);
  } finally { rmSync(fixture, { recursive: true, force: true }); }
});
test("both CI lanes run after DDL even when another lane fails; Sonar requires both reports", () => {
  const workflow = readFileSync(resolve(repoRoot, ".github/workflows/ci.yml"), "utf8");
  assert.match(workflow, /name: Run administrator DB tests[\s\S]*?if:.*!cancelled\(\).*steps\.db-schema\.outcome == 'success'[\s\S]*?node scripts\/ci\/db-test-lanes\.mjs admin/);
  assert.match(workflow, /name: Run service-role DB tests[\s\S]*?if:.*!cancelled\(\).*steps\.db-schema\.outcome == 'success'[\s\S]*?node scripts\/ci\/db-test-lanes\.mjs service/);
  assert.match(workflow, /Merge database role coverage[\s\S]*?merge-lcov\.mjs coverage-db\/lcov-db\.info coverage-db\/lcov-db-admin\.info coverage-db\/lcov-db-service\.info/);
  assert.match(workflow, /name: db-contract/);
});
test("coverage cannot discard a missing or empty role lane and combines hits from both roles", () => {
  const report = hits => `TN:\nSF:app/domain.ts\nDA:1,${hits}\nLF:1\nLH:${hits ? 1 : 0}\nend_of_record\n`;
  for (const omitted of ["admin", "service"]) {
    let written = false;
    const io = { exists: path => path !== omitted, readFile: () => report(1), writeFile: () => { written = true; }, log() {}, error() {} };
    assert.equal(mergeCoverage(["out", "admin", "service"], io), 1); assert.equal(written, false);
    io.exists = () => true; io.readFile = path => path === omitted ? "" : report(1);
    assert.equal(mergeCoverage(["out", "admin", "service"], io), 1); assert.equal(written, false);
  }
  let output;
  assert.equal(mergeCoverage(["out", "admin", "service"], { exists: () => true, readFile: path => report(path === "admin" ? 2 : 3), writeFile: (_path, value) => { output = value; }, log() {}, error() {} }), 0);
  assert.match(output, /DA:1,5/); assert.match(output, /LF:1\nLH:1/);
});
