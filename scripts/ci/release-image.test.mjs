import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { deflateRawSync } from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { releaseIdentity, validateBuildRun, selectReleaseArtifact, validateReleaseImage,
  parseReleaseArchive, resolveReleaseImage, assertPromotionUnchanged, assertReleaseTagMatches, assertReleaseRefMatches } from './release-image.mjs';

const repository = 'vxture/vx-agent-yucer', repo = { owner: 'vxture', repo: 'vx-agent-yucer' };
const registries = { ghcr: 'ghcr.io/vxture/yucer-app', acr: 'acr.example/vxture/yucer-app' };
const sha = 'a'.repeat(40), digest = `sha256:${'b'.repeat(64)}`;
const run = { id: 123, run_attempt: 2, repository: { full_name: repository }, head_repository: { full_name: repository },
  path: '.github/workflows/build.yml', event: 'push', status: 'completed', conclusion: 'success', head_branch: 'v1.2.3', head_sha: sha };
const receipt = { schema: 'release-image/1', repository, buildRunId: 123, buildAttempt: 2, ...releaseIdentity(run.head_branch, sha),
  registries, imageDigest: digest, configDigest: digest, buildTime: '2026-12-09T01:02:03Z' };
const hash = bytes => `sha256:${createHash('sha256').update(bytes).digest('hex')}`;
// Real single-file ZIP, both store and deflate plus data-descriptor flag.
function archive(value = receipt, { name = 'release-image.json', mode = 0x81a4, method = 8, count = 1, flags = 0x808 } = {}) {
  const text = Buffer.from(typeof value === 'string' ? value : JSON.stringify(value)), filename = Buffer.from(name);
  const data = method === 8 ? deflateRawSync(text) : text;
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50); local.writeUInt16LE(flags, 6); local.writeUInt16LE(method, 8);
  local.writeUInt16LE(filename.length, 26);
  const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50); central.writeUInt16LE(flags, 8); central.writeUInt16LE(method, 10);
  central.writeUInt32LE(data.length, 20); central.writeUInt32LE(text.length, 24); central.writeUInt16LE(filename.length, 28);
  central.writeUInt32LE((mode * 65536) >>> 0, 38);
  const offset = local.length + filename.length + data.length;
  const end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); end.writeUInt16LE(count, 8); end.writeUInt16LE(count, 10);
  end.writeUInt32LE(central.length + filename.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([local, filename, data, central, filename, end]);
}
const bytes = archive();
const artifact = { id: 456, name: 'release-image-123-2', expired: false, size_in_bytes: bytes.length,
  digest: hash(bytes), workflow_run: { head_sha: sha } };
function mock({ changedRun = {}, changedArtifact = {}, tagObject = { type: 'commit', sha }, comparison = 'ahead', payload = bytes, annotated = false } = {}) {
  return { rest: {
    actions: { getWorkflowRun: async () => ({ data: { ...run, ...changedRun } }),
      listWorkflowRunArtifacts() {}, downloadArtifact: async () => ({ data: payload }) },
    git: { getRef: async () => ({ data: { object: annotated ? { type: 'tag', sha: 'tag' } : tagObject } }),
      getTag: async () => ({ data: { object: tagObject } }) },
    repos: { compareCommits: async () => ({ data: { status: comparison } }) },
  }, paginate: async () => [{ ...artifact, ...changedArtifact }] };
}
test('production and beta identities derive environment without an override', () => {
  assert.equal(releaseIdentity('v1.2.3', sha).environment, 'production');
  assert.equal(releaseIdentity('beta-20261208.1', sha).environment, 'beta');
  for (const tag of ['main', 'v1.2.3-extra', 'beta-x', 'v1.2.3\n']) assert.throws(() => releaseIdentity(tag, sha));
  assert.throws(() => releaseIdentity('v1.2.3', sha.slice(0, 8)));
});
for (const [field, value] of Object.entries({ id: 0, run_attempt: 0, path: '.github/workflows/ci.yml', event: 'pull_request',
  status: 'in_progress', conclusion: 'failure', repository: { full_name: 'fork/repo' }, head_repository: { full_name: 'fork/repo' } })) {
  test(`reject build ${field}=${JSON.stringify(value)}`, () => assert.throws(() => validateBuildRun({ ...run, [field]: value }, repository)));
}
test('latest attempt artifact must be unique, available and tied to release commit', () => {
  assert.equal(selectReleaseArtifact([artifact], run).id, 456);
  for (const mutation of [{ expired: true }, { id: 0 }, { size_in_bytes: 1048577 }, { digest: 'bad' },
    { name: 'release-image-123-1' }, { workflow_run: { head_sha: 'c'.repeat(40) } }]) {
    assert.throws(() => selectReleaseArtifact([{ ...artifact, ...mutation }], run));
  }
  assert.throws(() => selectReleaseArtifact([artifact, artifact], run));
});
test('all receipt identities must match independently obtained build metadata', () => {
  assert.equal(validateReleaseImage(receipt, run, repository).commit, sha);
  for (const [key, value] of Object.entries({ schema: 'wrong', repository: 'fork/repo', buildRunId: 7, buildAttempt: 1,
    tag: 'v1.2.4', commit: 'c'.repeat(40), environment: 'beta', imageTag: 'latest', imageDigest: 'bad', configDigest: 'bad', buildTime: 'bad' })) {
    assert.throws(() => validateReleaseImage({ ...receipt, [key]: value }, run, repository), key);
  }
  assert.throws(() => validateReleaseImage(null, run, repository));
});
test('stored and deflated ZIP data are checksum-verified before parsing', () => {
  for (const method of [0, 8]) { const zip = archive(receipt, { method }); assert.deepEqual(parseReleaseArchive(zip, hash(zip)), receipt); }
  const tampered = Buffer.from(bytes); tampered[40] ^= 1;
  assert.throws(() => parseReleaseArchive(tampered, artifact.digest), /checksum/);
  assert.throws(() => parseReleaseArchive(bytes, 'bad'), /checksum/);
  assert.throws(() => parseReleaseArchive(Buffer.alloc(1048577), artifact.digest));
});
for (const [name, options, value] of [
  ['path traversal', { name: '../release-image.json' }], ['symlink', { mode: 0xa1ff }], ['directory', { mode: 0x41ff }],
  ['multiple entries', { count: 2 }], ['encrypted', { flags: 1 }], ['unsupported method', { method: 9 }],
  ['oversized JSON', {}, 'x'.repeat(16385)], ['invalid JSON', {}, '{'],
]) test(`reject archive ${name}`, () => { const zip = archive(value ?? receipt, options); assert.throws(() => parseReleaseArchive(zip, hash(zip))); });
test('truncated and invalid ZIP headers reject', () => {
  for (const size of [1, 21, bytes.length - 1]) assert.throws(() => parseReleaseArchive(bytes.subarray(0, size), hash(bytes.subarray(0, size))));
  const invalid = Buffer.from(bytes); invalid.writeUInt32LE(0, 0);
  assert.throws(() => parseReleaseArchive(invalid, hash(invalid)));
});
test('successful same-repository promotion resolves lightweight and annotated tags', async () => {
  const result = await resolveReleaseImage(mock(), repo, 123, registries);
  assert.equal(result.artifactDigest, artifact.digest); assert.equal(result.buildAttempt, 2);
  assert.deepEqual(await resolveReleaseImage(mock({ annotated: true }), repo, 123, registries), result);
  assert.doesNotThrow(() => assertPromotionUnchanged(result, { ...result }));
  assert.throws(() => assertPromotionUnchanged(result, { ...result, buildAttempt: 3 }), /changed_during/);
});
for (const [name, change] of [
  ['failed build', { changedRun: { conclusion: 'cancelled' } }], ['another run', { changedRun: { id: 124 } }],
  ['moved tag', { tagObject: { type: 'commit', sha: 'c'.repeat(40) } }], ['unresolved tag', { tagObject: { type: 'tag', sha: 'tag' } }],
  ['off-main commit', { comparison: 'diverged' }], ['stale attempt artifact', { changedRun: { run_attempt: 3 } }],
  ['tampered archive', { payload: archive({ ...receipt, environment: 'beta' }) }],
]) test(`end-to-end promotion rejects ${name}`, async () => assert.rejects(() => resolveReleaseImage(mock(change), repo, 123, registries)));
test('invalid build IDs never reach GitHub', async () => {
  for (const id of ['x', '0', '1;echo', '9999999999999999']) await assert.rejects(() => resolveReleaseImage(mock(), repo, id));
});
test('release CLI generates the same bounded contract', () => {
  const env = { ...process.env, GITHUB_REPOSITORY: repository, GITHUB_RUN_ID: '123', GITHUB_RUN_ATTEMPT: '2', IMAGE_DIGEST: digest,
    GHCR_IMAGE_REPOSITORY: registries.ghcr, ACR_IMAGE_REPOSITORY: registries.acr, CONFIG_DIGEST: digest, IMAGE_BUILD_TIME: receipt.buildTime, GITHUB_OUTPUT: '' };
  const result = spawnSync(process.execPath, ['scripts/ci/release-image.mjs', run.head_branch, sha], { env, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr); assert.deepEqual(JSON.parse(result.stdout), receipt);
  assert.notEqual(spawnSync(process.execPath, ['scripts/ci/release-image.mjs', 'main', sha], { env }).status, 0);
});
test('actual workflows separate build from promotion and preserve approval ordering', () => {
  const build = readFileSync('.github/workflows/build.yml', 'utf8'), deploy = readFileSync('.github/workflows/deploy.yml', 'utf8');
  assert.doesNotMatch(build, /workflow_call:|environment:\n/); assert.match(build, /target: runner/);
  assert.ok(build.indexOf('Verify release digest') < build.indexOf('Scan image'));
  assert.ok(build.indexOf('Scan image') < build.indexOf('Publish release image record'));
  assert.match(build, /image-ref: .*@\$\{\{ steps.verified.outputs.digest \}\}/);
  assert.doesNotMatch(deploy, /call-build|uses: .*build.yml|explicit_environment|\n  push:/);
  assert.match(deploy, /actions: read/); assert.doesNotMatch(deploy, /packages: write|NODE_AUTH_TOKEN/);
  assert.ok(deploy.indexOf('Revalidate promotion after approval') < deploy.indexOf('Join tailnet'));
  assert.ok(deploy.indexOf('Revalidate promotion after approval') < deploy.indexOf('Checkout verified release'));
  assert.match(deploy, /environment:\n      name: \$\{\{ needs.prepare.outputs.environment \}\}/);
  assert.match(deploy, /group: deploy-\$\{\{ needs.prepare.outputs.environment \}\}/);
  assert.match(deploy, /IMAGE_DIGEST=\$IMAGE_DIGEST/);
  assert.ok(deploy.indexOf('bash deploy.sh verify') < deploy.indexOf('mv VERSION.next VERSION'));
});

test('deployment repository configuration must match the verified artifact', async () => {
  await assert.rejects(() => resolveReleaseImage(mock(), repo, 123, { ...registries, acr: 'other.example/other/image' }), /registry_mismatch/);
  const payload = archive({ ...receipt, environment: 'beta' });
  await assert.rejects(() => resolveReleaseImage(mock({ payload, changedArtifact: { digest: hash(payload) } }), repo, 123, registries), /identity_mismatch/);
});

test('displayed release tag must match the verified record exactly for both environments', () => {
  for (const tag of ['v1.2.3', 'beta-20261210.1']) {
    const release = releaseIdentity(tag, sha);
    assert.doesNotThrow(() => assertReleaseTagMatches(release, tag));
    for (const requested of [undefined, null, 123, '', 'main', 'v1.2.4', ` ${tag}`, `${tag}\n`, '${{ github.sha }}', 'v1.2.3;echo']) {
      assert.throws(() => assertReleaseTagMatches(release, requested), /release_tag_input_mismatch/);
    }
  }
});
test('the actual deployment ref and full commit must identify the verified release', () => {
  for (const tag of ['v1.2.3', 'beta-20261210.1']) {
    const release = releaseIdentity(tag, sha);
    assert.doesNotThrow(() => assertReleaseRefMatches(release, `refs/tags/${tag}`, sha));
    for (const ref of [undefined, null, '', 'main', 'refs/heads/main', `refs/heads/${tag}`, 'refs/tags/v1.2.4',
      `refs/tags/${tag}\n`, `refs/tags/${tag}/extra`]) {
      assert.throws(() => assertReleaseRefMatches(release, ref, sha), /release_ref_mismatch/);
    }
    for (const commit of [undefined, null, '', sha.slice(0, 8), 'c'.repeat(40), `${sha}\n`]) {
      assert.throws(() => assertReleaseRefMatches(release, `refs/tags/${tag}`, commit), /release_ref_mismatch/);
    }
  }
});

const buildWorkflow = readFileSync('.github/workflows/build.yml', 'utf8');
const deployWorkflow = readFileSync('.github/workflows/deploy.yml', 'utf8');
const prepareStep = 'Verify selected build and artifact checksum';
const approvedStep = 'Revalidate promotion after approval before SSH';
function workflowScript(workflow, name, key, indent) {
  const step = workflow.split(`      - name: ${name}\n`)[1]?.split('\n      - name: ')[0];
  const match = step && `${step}\n`.match(new RegExp(`^ {${indent - 2}}${key}: \\|\\n((?: {${indent}}[^\\n]*\\n|\\n)*)`, 'm'));
  assert.ok(match, `${name} has an executable ${key} block`);
  return match[1].replace(new RegExp(`^ {${indent}}`, 'gm'), '');
}
function summaryRecorder() {
  return {
    rows: [], links: [], written: false,
    addHeading() { return this; },
    addTable(rows) { this.rows.push(...rows); return this; },
    addLink(...link) { this.links.push(link); return this; },
    addRaw() { return this; },
    async write() { this.written = true; },
  };
}
async function withEnvironment(values, execute) {
  const previous = Object.fromEntries(Object.keys(values).map(key => [key, process.env[key]]));
  try {
    for (const [key, value] of Object.entries(values)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
    return await execute();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  }
}
async function executePromotionStep(name, { requestedTag = run.head_branch, changes = {}, prepared,
  controllerRef = `refs/tags/${requestedTag}`, controllerSHA = sha } = {}) {
  const directory = mkdtempSync(join(tmpdir(), 'release-display-'));
  const outputs = {}, summary = summaryRecorder();
  const script = workflowScript(deployWorkflow, name, 'script', 12);
  try {
    return await withEnvironment({
      GITHUB_WORKSPACE: process.cwd(), RUNNER_TEMP: directory, BUILD_RUN_ID: '123', REQUESTED_RELEASE_TAG: requestedTag,
      GHCR_IMAGE_REPOSITORY: registries.ghcr, ACR_IMAGE_REPOSITORY: registries.acr,
      PREPARED_RELEASE: JSON.stringify(prepared),
    }, async () => {
      const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
      let error;
      try {
        await new AsyncFunction('github', 'context', 'core', script)(mock(changes),
          { repo, ref: controllerRef, sha: controllerSHA, serverUrl: 'https://github.com' },
          { summary, setOutput(key, value) { outputs[key] = value; } });
      } catch (caught) { error = caught; }
      const record = join(directory, 'release-record.json');
      return { error, outputs, summary, record: existsSync(record) ? JSON.parse(readFileSync(record, 'utf8')) : null };
    });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
function releaseFixture(tag) {
  const payload = archive({ ...receipt, ...releaseIdentity(tag, sha) });
  return { changedRun: { head_branch: tag }, changedArtifact: { digest: hash(payload) }, payload };
}

for (const tag of ['v1.2.3', 'beta-20261210.1']) {
  test(`actual workflow scripts bind the ${tag} run ref to its verified release commit`, async () => {
    const changes = releaseFixture(tag);
    const prepared = await resolveReleaseImage(mock(changes), repo, 123, registries);
    const preparation = await executePromotionStep(prepareStep, { requestedTag: tag, changes });
    assert.ifError(preparation.error);
    assert.deepEqual(JSON.parse(preparation.outputs.release), prepared);
    assert.equal(preparation.outputs.tag, tag);
    assert.equal(preparation.outputs.environment, prepared.environment);
    assert.ok(preparation.summary.written);
    const rows = Object.fromEntries(preparation.summary.rows);
    assert.equal(rows['Release controller'], `refs/tags/${tag}@${sha}`);
    assert.equal(rows['Release tag'], tag);
    assert.equal(rows['Release environment'], prepared.environment);
    assert.equal(rows['Release commit'], sha);
    assert.equal(rows['Build run / attempt'], '123 / 2');
    assert.equal(rows['Manifest digest'], digest);
    assert.deepEqual(preparation.summary.links, [['Source build', 'https://github.com/vxture/vx-agent-yucer/actions/runs/123/attempts/2']]);
    const approved = await executePromotionStep(approvedStep, { requestedTag: tag, changes, prepared });
    assert.ifError(approved.error);
    assert.deepEqual(approved.record, prepared);
  });
}

for (const name of [prepareStep, approvedStep]) {
  test(`actual ${name} refuses a different run ref or SHA before outputs or a release record`, async () => {
    for (const tag of ['v1.2.3', 'beta-20261210.1']) {
      const changes = releaseFixture(tag);
      const prepared = await resolveReleaseImage(mock(changes), repo, 123, registries);
      for (const controller of [{ controllerRef: 'refs/heads/main' }, { controllerRef: `refs/heads/${tag}` },
        { controllerRef: 'refs/tags/v1.2.4' }, { controllerRef: 'refs/tags/beta-20261211.1' },
        { controllerSHA: 'c'.repeat(40) }, { controllerSHA: sha.slice(0, 8) }]) {
        const result = await executePromotionStep(name, { requestedTag: tag, changes, prepared, ...controller });
        assert.match(result.error?.message ?? '', /release_ref_mismatch/);
        assert.deepEqual(result.outputs, {});
        assert.equal(result.summary.written, false);
        assert.equal(result.record, null);
      }
    }
  });
  test(`actual ${name} refuses incorrect display values before publishing outputs or a release record`, async () => {
    const prepared = await resolveReleaseImage(mock(), repo, 123, registries);
    for (const requestedTag of ['', 'main', 'v1.2.4', ' v1.2.3', 'v1.2.3\n', 'v1.2.3;echo']) {
      const result = await executePromotionStep(name, { requestedTag, prepared });
      assert.match(result.error?.message ?? '', /release_tag_input_mismatch/, requestedTag);
      assert.deepEqual(result.outputs, {});
      assert.equal(result.summary.written, false);
      assert.equal(result.record, null);
    }
  });
  test(`actual ${name} still rejects invalid builds and artifacts despite a matching display tag`, async () => {
    const prepared = await resolveReleaseImage(mock(), repo, 123, registries);
    for (const changes of [{ changedRun: { conclusion: 'failure' } },
      { tagObject: { type: 'commit', sha: 'c'.repeat(40) } }, { payload: archive({ ...receipt, imageTag: 'latest' }) }]) {
      const result = await executePromotionStep(name, { changes, prepared });
      assert.ok(result.error);
      assert.deepEqual(result.outputs, {});
      assert.equal(result.record, null);
    }
  });
}

test('actual post-approval script refuses a new valid attempt or digest before recording a release', async () => {
  const prepared = await resolveReleaseImage(mock(), repo, 123, registries);
  for (const update of [{ buildAttempt: 3 }, { imageDigest: `sha256:${'c'.repeat(64)}` }]) {
    const payload = archive({ ...receipt, ...update });
    const changes = { payload, changedRun: { run_attempt: update.buildAttempt ?? 2 },
      changedArtifact: { digest: hash(payload), name: `release-image-123-${update.buildAttempt ?? 2}` } };
    const result = await executePromotionStep(approvedStep, { changes, prepared });
    assert.match(result.error?.message ?? '', /release_changed_during_approval/);
    assert.equal(result.record, null);
  }
});

test('workflow titles use early contexts while the real tag ref and approval identities remain verified', () => {
  const buildTitle = buildWorkflow.split('\n').find(line => line.startsWith('run-name:'));
  const deployTitle = deployWorkflow.split('\n').find(line => line.startsWith('run-name:'));
  assert.match(buildTitle, /github.ref_name/);
  assert.match(buildTitle, /refs\/tags\/v.*production.*refs\/tags\/beta-.*beta.*invalid release ref/);
  assert.match(deployTitle, /inputs.release_tag.*production.*beta.*invalid release tag.*inputs.build_run_id/);
  assert.doesNotMatch(buildTitle + deployTitle, /needs\.|steps\.|jobs\./);
  assert.match(deployWorkflow, /release_tag:\n        description: [^\n]*\n        required: true\n        type: string/);
  assert.match(deployWorkflow, /name: "Deploy \$\{\{ needs.prepare.outputs.tag \}\}.*needs.prepare.outputs.environment/);
  assert.match(deployWorkflow, /DEPLOY_REF: \$\{\{ github.ref \}\}/);
  assert.doesNotMatch(deployWorkflow, /refs\/heads\/main|ref: main/);
  assert.equal((deployWorkflow.match(/ref: \$\{\{ github.sha \}\}/g) ?? []).length, 2);
  assert.match(deployWorkflow, /ref: \$\{\{ needs.prepare.outputs.commit \}\}/);
  for (const name of [prepareStep, approvedStep]) {
    const script = workflowScript(deployWorkflow, name, 'script', 12);
    assert.doesNotMatch(script, /\$\{\{\s*inputs\./);
    assert.ok(script.indexOf('assertReleaseTagMatches(release,') > script.indexOf('await resolveReleaseImage('));
    assert.ok(script.indexOf('assertReleaseRefMatches(release, context.ref, context.sha)') > script.indexOf('await resolveReleaseImage('));
  }
});
test('actual early shell gate accepts release tags and rejects branches and malformed tags', () => {
  const script = workflowScript(deployWorkflow, 'Require release tag', 'run', 10);
  const accepted = ['refs/tags/v1.2.3', 'refs/tags/beta-20261210.1'];
  const rejected = ['', 'refs/heads/main', 'refs/heads/v1.2.3', 'v1.2.3', 'refs/tags/v1.2.3-extra',
    'refs/tags/v1.2.3\n', 'refs/tags/beta-x', 'refs/tags/beta-20261210.1/extra'];
  for (const ref of [...accepted, ...rejected]) {
    const result = spawnSync('/bin/bash', ['-euo', 'pipefail', '-c', script], {
      encoding: 'utf8', env: { ...process.env, DEPLOY_REF: ref },
    });
    assert.equal(result.status === 0, accepted.includes(ref), ref);
  }
});

test('actual build summary carries the exact version, environment, attempt and matching deployment inputs', () => {
  const directory = mkdtempSync(join(tmpdir(), 'release-build-summary-'));
  try {
    const summary = join(directory, 'summary');
    const result = spawnSync('/bin/bash', ['-euo', 'pipefail', '-c', workflowScript(buildWorkflow, 'Summarize independent build', 'run', 10)], {
      encoding: 'utf8', env: { ...process.env, RELEASE_TAG: run.head_branch, RELEASE_ENVIRONMENT: 'production', RELEASE_SHA: sha,
        IMAGE_DIGEST: digest, CONFIG_DIGEST: digest, GITHUB_SERVER_URL: 'https://github.com', GITHUB_REPOSITORY: repository,
        GITHUB_RUN_ID: '123', GITHUB_RUN_ATTEMPT: '2', GITHUB_STEP_SUMMARY: summary },
    });
    assert.equal(result.status, 0, result.stderr);
    const text = readFileSync(summary, 'utf8');
    for (const expected of [run.head_branch, 'Environment: production', sha, 'Build run / attempt: 123 / 2', digest,
      '/actions/runs/123/attempts/2', 'verified release tag with --ref=v1.2.3, release_tag=v1.2.3 and build_run_id=123']) assert.ok(text.includes(expected), expected);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
