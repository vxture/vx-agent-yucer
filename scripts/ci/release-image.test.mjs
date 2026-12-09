import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { deflateRawSync } from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { releaseIdentity, validateBuildRun, selectReleaseArtifact, validateReleaseImage,
  parseReleaseArchive, resolveReleaseImage, assertPromotionUnchanged } from './release-image.mjs';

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
