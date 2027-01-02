#!/usr/bin/env node
// Owner-directed exact pins, checked without installing or consulting a registry.
// This is deliberately a reader for pnpm's v9 generated mapping layout, not a
// general YAML parser. Unsupported/missing structure fails closed.
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const EXACT = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[\dA-Za-z-]+(?:\.[\dA-Za-z-]+)*)?(?:\+[\dA-Za-z-]+(?:\.[\dA-Za-z-]+)*)?$/;
const PACKAGES = ["@vxture/design-system", "@vxture/design-ui"];

const scalar = value => value.replace(/^(['"])(.*)\1$/, "$2");

/** Mapping entries at one known indentation; nested fields remain in body. */
function mapping(source, indent) {
  const headers = [...source.matchAll(new RegExp(`^ {${indent}}(\\S[^\\n]*?):(?:[ \\t]*\\{\\})?[ \\t]*$`, "gm"))];
  const entries = new Map();
  for (let i = 0; i < headers.length; i++) {
    const key = scalar(headers[i][1]);
    if (entries.has(key)) throw Error(`duplicate mapping entry: ${key}`);
    entries.set(key, source.slice(headers[i].index + headers[i][0].length, headers[i + 1]?.index ?? source.length));
  }
  return entries;
}

function required(entries, key) {
  if (!entries.has(key)) throw Error(`missing mapping: ${key}`);
  return entries.get(key);
}

function field(body, name, indent) {
  const matches = [...body.matchAll(new RegExp(`^ {${indent}}${name}:[ \\t]*(.+?)[ \\t]*$`, "gm"))];
  if (matches.length !== 1) throw Error(`expected one ${name} field`);
  return scalar(matches[0][1]);
}

function runtime(name, pin, version, packages, snapshots, problems) {
  const packageKeys = [...packages.keys()].filter(key => key.startsWith(`${name}@`));
  if (packageKeys.length !== 1 || packageKeys[0] !== `${name}@${pin}`) problems.push(`${name}: lock packages must contain only the declared version`);
  const snapshotKeys = [...snapshots.keys()].filter(key => key.startsWith(`${name}@`));
  if (snapshotKeys.length !== 1 || snapshotKeys[0] !== `${name}@${version}`) problems.push(`${name}: lock must contain one matching runtime snapshot`);
}

export function checkDesignPins(root = ROOT) {
  const problems = [];
  const versions = {};
  try {
    const manifest = JSON.parse(readFileSync(join(root, "portals/app/package.json"), "utf8"));
    const lock = readFileSync(join(root, "pnpm-lock.yaml"), "utf8").replaceAll("\r\n", "\n");
    if (!/^lockfileVersion: ['"]?9\.0['"]?$/m.test(lock)) throw Error("expected pnpm lockfile v9.0");
    const sections = mapping(lock, 0);
    const importer = required(mapping(required(sections, "importers"), 2), "portals/app");
    const dependencies = mapping(required(mapping(importer, 4), "dependencies"), 6);
    const packages = mapping(required(sections, "packages"), 2);
    const snapshots = mapping(required(sections, "snapshots"), 2);
    const resolved = new Map();
    for (const name of PACKAGES) {
      const pin = manifest.dependencies?.[name];
      if (typeof pin !== "string" || !EXACT.test(pin)) problems.push(`${name}: declare an exact version, not a tag or range`);
      const dependency = required(dependencies, name);
      const specifier = field(dependency, "specifier", 8);
      const version = field(dependency, "version", 8);
      if (specifier !== pin) problems.push(`${name}: manifest and lock importer specifier differ`);
      if (version.split("(")[0] !== pin) problems.push(`${name}: resolved importer version differs from the declared pin`);
      runtime(name, pin, version, packages, snapshots, problems);
      resolved.set(name, version);
      versions[name] = pin;
    }
    const frameworkNames = ["app-framework", "app-framework-server", "ai-framework", "ai-framework-server"];
    const installedFramework = frameworkNames.map(name => `@vxturestudio/${name}`).filter(name => manifest.dependencies?.[name] !== undefined);
    for (const name of installedFramework) {
      const pin = manifest.dependencies[name];
      if (pin !== "2.4.0") problems.push(`${name}: retain the owner-approved exact FW 2.4.0 pin`);
      const dependency = required(dependencies, name);
      const version = field(dependency, "version", 8);
      if (field(dependency, "specifier", 8) !== pin || version.split("(")[0] !== pin) problems.push(`${name}: manifest and lock importer differ`);
      runtime(name, pin, version, packages, snapshots, problems);
      versions[name] = pin;
    }
    if (installedFramework.length && manifest.dependencies["@vxture/design-system"] !== "18.1.4") problems.push("FW 2.4.0 requires the approved DS 18.1.4 cohort");
    for (const [server, client] of [["app-framework-server", "app-framework"], ["ai-framework-server", "ai-framework"]]) {
      if (manifest.dependencies?.[`@vxturestudio/${server}`] && !manifest.dependencies?.[`@vxturestudio/${client}`]) problems.push(`${server}: declare its paired ${client} as a direct product consumer`);
    }
    const umbrella = required(snapshots, `@vxture/design-system@${resolved.get("@vxture/design-system")}`);
    const umbrellaDependencies = required(mapping(umbrella, 4), "dependencies");
    const ui = field(umbrellaDependencies, "'@vxture/design-ui'", 6);
    if (ui !== resolved.get("@vxture/design-ui")) problems.push("design-system: UI runtime reference must equal the app's direct UI reference, including peers");
    const uiSnapshot = required(snapshots, `@vxture/design-ui@${resolved.get("@vxture/design-ui")}`);
    const uiDependencies = required(mapping(uiSnapshot, 4), "dependencies");
    const tokens = field(umbrellaDependencies, "'@vxture/design-tokens'", 6);
    if (tokens !== field(uiDependencies, "'@vxture/design-tokens'", 6)) problems.push("design-system and design-ui must reference the same tokens runtime, including peers");
    const tokenVersion = tokens.split("(")[0];
    if (!EXACT.test(tokenVersion)) problems.push("design-tokens: the shared runtime must resolve to an exact version");
    runtime("@vxture/design-tokens", tokenVersion, tokens, packages, snapshots, problems);
    versions["@vxture/design-tokens"] = tokenVersion;
  } catch (error) {
    problems.push(`cannot verify design dependency pins: ${error.message}`);
  }
  return { problems, versions };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const rootIndex = process.argv.indexOf("--root");
  const { problems, versions } = checkDesignPins(rootIndex < 0 ? ROOT : resolve(process.argv[rootIndex + 1] ?? ""));
  if (problems.length) {
    for (const problem of problems) console.error(`[design-pins] ${problem}`);
    process.exitCode = 1;
  } else console.log(`[design-pins] OK - design-system ${versions["@vxture/design-system"]}, design-ui ${versions["@vxture/design-ui"]}, design-tokens ${versions["@vxture/design-tokens"]}; exact pins and one shared runtime`);
}
