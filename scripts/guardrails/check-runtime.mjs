#!/usr/bin/env node
// Product runtime prerequisite for the official FW packages (Node >=24 <25).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function runtimeProblems({ manifest, versionFile, dockerfile, workflows, runtimeVersion }) {
  const problems = [];
  if (manifest.engines?.node !== ">=24 <25") problems.push("package.json must require Node >=24 <25");
  if (versionFile.trim() !== "24") problems.push(".node-version must select Node 24");
  if (Number(runtimeVersion.split(".")[0]) !== 24) problems.push("Run product commands with Node 24");
  const stages = [...dockerfile.matchAll(/^FROM\s+(\S+)\s+AS\s+(\S+)\s*$/gim)].map(([, image, name]) => ({ image, name }));
  if (stages.length !== 3 || stages[0].image !== "node:24-alpine" || stages[0].name !== "base" ||
      stages[1].image !== "base" || stages[1].name !== "builder" ||
      stages[2].image !== "base" || stages[2].name !== "runner") {
    problems.push("Docker builder and runner must inherit the Node 24 base");
  }
  for (const [name, source] of Object.entries(workflows)) {
    const setups = source.split(/^[ \t]*- (?=name:|uses:|run:)/m)
      .filter(block => /^[ \t]*uses: actions\/setup-node@/m.test(block));
    if (!setups.length || setups.some(step =>
      !/^[ \t]*node-version-file:[ \t]*\.node-version[ \t]*$/m.test(step) || /^[ \t]*node-version:/m.test(step)
    )) problems.push(`${name}: every setup-node must use .node-version`);
  }
  return problems;
}

export function checkRuntime(root, runtimeVersion = process.versions.node) {
  const read = name => readFileSync(resolve(root, name), "utf8");
  const workflowNames = ["ci", "ds-upgrade-probe", "xiaoyu-supply-check"];
  return runtimeProblems({
    manifest: JSON.parse(read("package.json")), versionFile: read(".node-version"),
    dockerfile: read("portals/app/Dockerfile"), runtimeVersion,
    workflows: Object.fromEntries(workflowNames.map(name => [name, read(`.github/workflows/${name}.yml`)])),
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(import.meta.dirname, "../..");
  const problems = checkRuntime(root);
  if (problems.length) {
    problems.forEach(problem => console.error(`[runtime] ${problem}`));
    process.exitCode = 1;
  } else console.log("[runtime] Node 24 aligned across local commands, manifest, CI and container");
}
