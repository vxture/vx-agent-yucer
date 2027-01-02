import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "check-design-pins.mjs");
const MANIFEST = { dependencies: { "@vxture/design-system": "17.0.0", "@vxture/design-ui": "14.0.0" } };
const LOCK = `lockfileVersion: '9.0'
importers:
  .: {}
  portals/app:
    dependencies:
      '@vxture/design-system':
        specifier: 17.0.0
        version: 17.0.0(react@19.0.0)
      '@vxture/design-ui':
        specifier: 14.0.0
        version: 14.0.0(react@19.0.0)
packages:
  '@vxture/design-system@17.0.0':
    resolution: {integrity: fixture}
  '@vxture/design-ui@14.0.0':
    resolution: {integrity: fixture}
  '@vxture/design-tokens@6.0.0':
    resolution: {integrity: fixture}
snapshots:
  '@vxture/design-system@17.0.0(react@19.0.0)':
    dependencies:
      '@vxture/design-ui': 14.0.0(react@19.0.0)
      '@vxture/design-tokens': 6.0.0(tailwindcss@4.0.0)
  '@vxture/design-ui@14.0.0(react@19.0.0)':
    dependencies:
      '@vxture/design-tokens': 6.0.0(tailwindcss@4.0.0)
  '@vxture/design-tokens@6.0.0(tailwindcss@4.0.0)': {}
`;

function fixture(t, manifest = MANIFEST, lock = LOCK) {
  const root = mkdtempSync(join(tmpdir(), "yucer-design-pins-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "portals/app"), { recursive: true });
  writeFileSync(join(root, "portals/app/package.json"), JSON.stringify(manifest));
  writeFileSync(join(root, "pnpm-lock.yaml"), lock);
  return spawnSync(process.execPath, [SCRIPT, "--root", root], { encoding: "utf8" });
}

test("accepts exact pins with one shared runtime, including CRLF lockfiles", t => {
  const result = fixture(t);
  assert.equal(result.status, 0);
  assert.match(result.stdout, /design-system 17\.0\.0, design-ui 14\.0\.0, design-tokens 6\.0\.0/);
  assert.equal(fixture(t, MANIFEST, LOCK.replaceAll("\n", "\r\n")).status, 0);
});

test("rejects split tokens versions or peer contexts and duplicate token runtimes", t => {
  const tokenRef = "'@vxture/design-tokens': 6.0.0(tailwindcss@4.0.0)";
  const uiRef = LOCK.lastIndexOf(tokenRef);
  for (const reference of ["6.1.0(tailwindcss@4.0.0)", "6.0.0(tailwindcss@3.0.0)"]) {
    const split = LOCK.slice(0, uiRef) + LOCK.slice(uiRef).replace(tokenRef, `'@vxture/design-tokens': ${reference}`);
    const result = fixture(t, MANIFEST, split);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /must reference the same tokens runtime/);
  }
  const version = fixture(t, MANIFEST, LOCK.replace("snapshots:", "  '@vxture/design-tokens@6.1.0': {}\nsnapshots:"));
  assert.equal(version.status, 1);
  assert.match(version.stderr, /@vxture\/design-tokens: lock packages must contain only/);
  const instance = fixture(t, MANIFEST, LOCK + "  '@vxture/design-tokens@6.0.0(tailwindcss@3.0.0)': {}\n");
  assert.equal(instance.status, 1);
  assert.match(instance.stderr, /@vxture\/design-tokens: lock must contain one matching runtime/);
});

test("rejects floating declarations even when the importer copies their range", t => {
  for (const pin of ["latest", "^17.0.0", "~17.0.0", "17.x", "*", "npm:@vxture/design-system@17.0.0"]) {
    const manifest = { dependencies: { ...MANIFEST.dependencies, "@vxture/design-system": pin } };
    const result = fixture(t, manifest, LOCK.replace("specifier: 17.0.0", `specifier: ${pin}`));
    assert.equal(result.status, 1, pin);
    assert.match(result.stderr, /declare an exact version/, pin);
  }
  const ui = fixture(t, { dependencies: { ...MANIFEST.dependencies, "@vxture/design-ui": "latest" } }, LOCK.replace("specifier: 14.0.0", "specifier: latest"));
  assert.equal(ui.status, 1);
  assert.match(ui.stderr, /@vxture\/design-ui: declare an exact version/);
});

test("rejects importer declaration drift and resolved-version drift", t => {
  const specifier = fixture(t, MANIFEST, LOCK.replace("specifier: 14.0.0", "specifier: 13.0.0"));
  assert.equal(specifier.status, 1);
  assert.match(specifier.stderr, /manifest and lock importer specifier differ/);
  const version = fixture(t, MANIFEST, LOCK.replace("version: 14.0.0", "version: 13.0.0"));
  assert.equal(version.status, 1);
  assert.match(version.stderr, /resolved importer version differs/);
});

test("rejects a second UI package version or runtime peer instance", t => {
  const version = fixture(t, MANIFEST, LOCK.replace("snapshots:", "  '@vxture/design-ui@13.0.0': {}\nsnapshots:"));
  assert.equal(version.status, 1);
  assert.match(version.stderr, /lock packages must contain only the declared version/);
  const peers = fixture(t, MANIFEST, LOCK + "  '@vxture/design-ui@14.0.0(react@18.0.0)': {}\n");
  assert.equal(peers.status, 1);
  assert.match(peers.stderr, /one matching runtime snapshot/);
});

test("rejects an umbrella reference pointing to another version or peer context", t => {
  for (const reference of ["13.0.0(react@19.0.0)", "14.0.0(react@18.0.0)"]) {
    const result = fixture(t, MANIFEST, LOCK.replace("'@vxture/design-ui': 14.0.0(react@19.0.0)", `'@vxture/design-ui': ${reference}`));
    assert.equal(result.status, 1);
    assert.match(result.stderr, /UI runtime reference must equal/);
  }
});

test("missing or unsupported lock structure fails closed", t => {
  for (const lock of ["", LOCK.replace("lockfileVersion: '9.0'", "lockfileVersion: '10.0'"), LOCK.replace("  portals/app:", "  renamed/app:"), LOCK.replace("      '@vxture/design-ui': 14.0.0(react@19.0.0)\n", "")]) {
    const result = fixture(t, MANIFEST, lock);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /cannot verify/);
  }
});

function frameworkFixture(t, version = "2.4.0", extraSnapshot = "") {
  const manifest = { dependencies: { "@vxture/design-system": "18.1.4", "@vxture/design-ui": "15.1.0", "@vxturestudio/app-framework": version } };
  const lock = LOCK.replaceAll("17.0.0", "18.1.4").replaceAll("14.0.0", "15.1.0")
    .replace("packages:", `      '@vxturestudio/app-framework':\n        specifier: ${version}\n        version: 2.4.0(react@19.0.0)\npackages:\n  '@vxturestudio/app-framework@2.4.0': {}`)
    + "  '@vxturestudio/app-framework@2.4.0(react@19.0.0)': {}\n" + extraSnapshot;
  return fixture(t, manifest, lock);
}
test("FW consumers retain the frozen official cohort and a single runtime", t => {
  assert.equal(frameworkFixture(t).status, 0);
  for (const version of ["^2.4.0", "2.4.1", "latest"]) {
    const result = frameworkFixture(t, version);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /owner-approved exact FW/);
  }
  const split = frameworkFixture(t, "2.4.0", "  '@vxturestudio/app-framework@2.4.0(react@18.0.0)': {}\n");
  assert.equal(split.status, 1);
  assert.match(split.stderr, /one matching runtime snapshot/);
});
