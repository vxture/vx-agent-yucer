#!/usr/bin/env node
import { readdirSync, readFileSync, mkdirSync, lstatSync, realpathSync } from "node:fs";
import { dirname, resolve, relative, isAbsolute, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

// These suites exercise application Prisma writes with production grants.
// Their separate admin connection only creates/cleans isolated test fixtures.
// All other database suites retain the legacy administrator fixture contract.
export const SERVICE_ROLE_DB_TESTS = Object.freeze([
  "app/domains/copilot/acceptance-chain.db.test.ts",
  "app/domains/copilot/ai03-business-acceptance.db.test.ts",
  "app/domains/copilot/ai04-native-save-acceptance.db.test.ts",
  "app/domains/copilot/ai04-settlement-acceptance.db.test.ts",
  "app/domains/copilot/execution.db.test.ts",
  "app/domains/copilot/knowledge-prisma-store.db.test.ts",
  "app/domains/copilot/memory-prisma-store.db.test.ts",
  "app/domains/copilot/memory-read-concurrency.db.test.ts",
  "app/domains/copilot/task-run.db.test.ts",
  "app/domains/copilot/recon-execution.db.test.ts",
  "app/domains/copilot/task-continuity.db.test.ts",
  "app/domains/copilot/task-prisma-store.db.test.ts",
  "app/domains/copilot/visit-task-adapter.db.test.ts",
]);

export function validateDbTestPath(path) {
  // Test arguments must be ordinary app-relative filenames, never options,
  // traversal, shell fragments or control characters supplied through a PR.
  if (typeof path !== "string" || /[\u0000-\u001f\u007f]/u.test(path) || !/^app\/(?:[A-Za-z0-9_][A-Za-z0-9_.-]*\/)*[A-Za-z0-9_][A-Za-z0-9_.-]*\.db\.test\.ts$/u.test(path)) throw Error("unsafe_db_suite_path");
  return path;
}

function validateDbTestFile(appRoot, path) {
  validateDbTestPath(path);
  const absolute = resolve(appRoot, path), root = realpathSync(resolve(appRoot, "app"));
  const within = relative(root, realpathSync(absolute));
  if (!lstatSync(absolute).isFile() || within === ".." || within.startsWith(`..${sep}`) || isAbsolute(within)) throw Error("unsafe_db_suite_file");
  return path;
}

export function discoverDbTests(appRoot) {
  const found = [];
  function visit(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = resolve(directory, entry.name);
      if (entry.isDirectory()) visit(path);
      else if (entry.name.endsWith(".db.test.ts")) found.push(validateDbTestFile(appRoot, relative(appRoot, path).replaceAll("\\", "/")));
    }
  }
  visit(resolve(appRoot, "app"));
  return found.sort((left, right) => left.localeCompare(right, "en"));
}

/** Every discovered file runs exactly once. A renamed/missing registered suite
 * fails loudly; an added ordinary suite automatically enters the admin lane. */
export function partitionDbTests(files, read, serviceFiles = SERVICE_ROLE_DB_TESTS) {
  for (const path of [...files, ...serviceFiles]) validateDbTestPath(path);
  const all = new Set(files), service = new Set(serviceFiles);
  if (all.size !== files.length || service.size !== serviceFiles.length) throw Error("duplicate_db_suite");
  for (const path of service) if (!all.has(path)) throw Error(`missing_service_db_suite:${path}`);
  for (const path of files) {
    // New strict acceptance suites must never accidentally inherit superuser
    // execution. The explicit current_user assertion remains in each test too.
    const strict = /current_user[\s\S]{0,240}["']yucer_svc["']/.test(read(path));
    if (strict && !service.has(path) && /(?:ai\d+.*acceptance|visit-task-adapter)\.db\.test\.ts$/.test(path)) throw Error(`unregistered_service_db_suite:${path}`);
  }
  return { admin: files.filter(path => !service.has(path)).sort((left, right) => left.localeCompare(right, "en")), service: files.filter(path => service.has(path)).sort((left, right) => left.localeCompare(right, "en")) };
}

export function validateLaneEnvironment(lane, env) {
  if (!["admin", "service"].includes(lane)) throw Error("usage: db-test-lanes.mjs admin|service");
  if (!env.DATABASE_URL) throw Error("DATABASE_URL_required");
  const url = new URL(env.DATABASE_URL);
  if (lane === "service") {
    if (decodeURIComponent(url.username) !== "yucer_svc") throw Error("service_lane_requires_yucer_svc");
    if (!env.TEST_ADMIN_DATABASE_URL) throw Error("TEST_ADMIN_DATABASE_URL_required");
    const admin = new URL(env.TEST_ADMIN_DATABASE_URL);
    if (decodeURIComponent(admin.username) !== "postgres" || admin.host !== url.host || admin.pathname !== url.pathname) throw Error("service_lane_requires_same_database_admin");
  } else if (decodeURIComponent(url.username) !== "postgres") throw Error("admin_lane_requires_postgres");
}

export function runLane(lane, { repoRoot, env = process.env, spawn = spawnSync, log = console.log } = {}) {
  validateLaneEnvironment(lane, env);
  // Use only fixed CLI arguments after validating the external lane selector.
  const coverageArgument = lane === "admin" ? "--test-reporter-destination=coverage/lcov-db-admin.info" : "--test-reporter-destination=coverage/lcov-db-service.info";
  const appRoot = resolve(repoRoot, "portals/app");
  const groups = partitionDbTests(discoverDbTests(appRoot), path => readFileSync(resolve(appRoot, path), "utf8"));
  const files = groups[lane];
  if (!files.length) throw Error("empty_db_lane");
  mkdirSync(resolve(appRoot, "coverage"), { recursive: true });
  log(`[db-contract] ${lane}: ${files.length} suites (${groups.admin.length} admin + ${groups.service.length} service = ${groups.admin.length + groups.service.length} total)`);
  for (const file of files) log(`[db-contract] ${lane}: ${file}`);
  const child = spawn(process.execPath, [
    "--enable-source-maps", "--import", "tsx", "--test", "--test-concurrency=1", "--experimental-test-coverage",
    "--test-reporter=spec", "--test-reporter-destination=stdout", "--test-reporter=lcov",
    coverageArgument, "--", ...files,
  ], { cwd: appRoot, env, stdio: "inherit" });
  if (child.error) throw child.error;
  return child.status ?? 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { process.exitCode = runLane(process.argv[2], { repoRoot: resolve(dirname(fileURLToPath(import.meta.url)), "../..") }); }
  catch (error) { console.error(`[db-contract] ${error.message}`); process.exitCode = 1; }
}
