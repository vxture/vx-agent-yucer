#!/usr/bin/env node
import { readdirSync } from "node:fs";
import { resolve, relative, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const REQUIRED_DYNAMIC_HTTP_TESTS = Object.freeze([
  "app/api/copilot/tasks/[taskId]/execution/handler.test.ts",
  "app/api/copilot/tasks/[taskId]/forms/handler.test.ts",
  "app/api/copilot/tasks/[taskId]/inheritance/handler.test.ts",
  "app/api/copilot/tasks/[taskId]/run/handler.test.ts",
]);
/** Node's CLI glob parser treats route brackets as character classes. Import
 * their file URLs from this ordinary filename so the real tests always run. */
export function discoverDynamicRouteTests(appRoot) {
  const files = [];
  function visit(directory) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = resolve(directory, entry.name);
      if (entry.isDirectory()) visit(path);
      else if (entry.isFile() && entry.name.endsWith(".test.ts")) {
        const name = relative(appRoot, path).replaceAll("\\", "/");
        if (/[\[\]]/.test(name)) files.push(name);
      }
    }
  }
  visit(resolve(appRoot, "app"));
  return files.sort((left, right) => left.localeCompare(right, "en"));
}
export function validateDynamicRouteTests(files) {
  for (const path of REQUIRED_DYNAMIC_HTTP_TESTS) if (!files.includes(path)) throw Error(`missing_dynamic_http_suite:${path}`);
  if (new Set(files).size !== files.length) throw Error("duplicate_dynamic_http_suite");
  return files;
}
export async function loadDynamicRouteTests(appRoot, load = url => import(url), log = console.log) {
  const files = validateDynamicRouteTests(discoverDynamicRouteTests(appRoot));
  for (const path of files) { log(`[http-handlers] ${path}`); await load(pathToFileURL(resolve(appRoot, path)).href); }
  return files.length;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await loadDynamicRouteTests(resolve(dirname(fileURLToPath(import.meta.url)), "../../portals/app"));
}
