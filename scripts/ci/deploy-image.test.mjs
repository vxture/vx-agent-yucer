import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const deployScript = readFileSync(new URL('../../deploy/deploy.sh', import.meta.url), 'utf8');
const digest = `sha256:${'a'.repeat(64)}`;
const imageId = `sha256:${'b'.repeat(64)}`;
const expected = { EXPECTED_RELEASE_SHA: '1234567890abcdef1234567890abcdef12345678', EXPECTED_APP_VERSION: 'v0.1.172',
  EXPECTED_DEPLOY_STAGE: 'production', EXPECTED_BUILD_TIME: '2026-12-09T08:00:00.000Z', EXPECTED_CONFIG_DIGEST: `sha256:${'c'.repeat(64)}` };
const primary = `primary.example/fixture/yucer-app@${digest}`;
const fallback = `fallback.example/fixture/yucer-app@${digest}`;

const dockerMock = String.raw`#!/usr/bin/env node
const fs = require('node:fs');
const args = process.argv.slice(2), fixture = process.env.FIXTURE;
const state = JSON.parse(fs.readFileSync(fixture + '/state.json', 'utf8'));
const ref = args.at(-1), scenario = process.env.SCENARIO;
const primary = process.env.PRIMARY_REF, fallback = process.env.FALLBACK_REF;
const id = process.env.EXPECTED_IMAGE_ID;
fs.appendFileSync(fixture + '/calls.jsonl', JSON.stringify({ args, appImageRef: process.env.APP_IMAGE_REF ?? null }) + '\n');
const save = () => fs.writeFileSync(fixture + '/state.json', JSON.stringify(state));
if (args[0] === 'image' && args[1] === 'inspect') {
  if (!state.images.includes(ref)) process.exit(1);
  if (!args.includes('--format')) process.exit(0);
  const format = args[args.indexOf('--format') + 1];
  if (format.includes('RepoDigests')) {
    console.log(scenario === 'wrong-digest' || scenario === 'wrong-cache' ? ref.replace(/sha256:[a-f0-9]{64}/, 'sha256:' + 'c'.repeat(64)) : ref);
  } else if (format === '{{.Id}}') {
    console.log(scenario === 'malformed-id' ? 'not-an-image-id' : id);
  } else if (format.includes('.Config.Env')) {
    const values = { APP_VERSION: process.env.EXPECTED_APP_VERSION, GIT_SHA: process.env.EXPECTED_RELEASE_SHA.slice(0, 8),
      DEPLOY_STAGE: process.env.EXPECTED_DEPLOY_STAGE, BUILD_TIME: process.env.EXPECTED_BUILD_TIME };
    if (scenario === 'wrong-version') values.APP_VERSION = 'v0.1.171';
    if (scenario === 'wrong-stage') values.DEPLOY_STAGE = 'beta';
    if (scenario === 'wrong-sha') values.GIT_SHA = 'ffffffff';
    if (scenario === 'wrong-time') values.BUILD_TIME = '2026-12-01T00:00:00Z';
    if (scenario === 'missing-env') delete values.GIT_SHA;
    for (const [key, value] of Object.entries(values)) console.log(key + '=' + value);
    if (scenario === 'duplicate-env') console.log('GIT_SHA=' + values.GIT_SHA);
  } else if (format.includes('org.opencontainers.image.revision')) {
    console.log(scenario === 'missing-label' ? '' : scenario === 'wrong-label' ? 'f'.repeat(40) : process.env.EXPECTED_RELEASE_SHA);
  } else if (format.includes('org.opencontainers.image.version')) {
    console.log(scenario === 'wrong-version-label' ? 'v0.1.171' : '');
  } else process.exit(9);
} else if (args[0] === 'pull') {
  if (scenario === 'legacy-fallback' && ref.startsWith('primary.example/')) process.exit(124);
  if ((scenario === 'fallback' || scenario === 'both-fail' || scenario === 'fallback-cached') && ref === primary) process.exit(124);
  if (scenario === 'both-fail' && ref === fallback) process.exit(1);
  state.images.push(ref); save();
} else if (args[0] === 'tag') {
  state.images.push(ref); save();
} else if (args[0] === 'compose') {
  const operation = args[args.indexOf('-f') + 2];
  if (operation === 'up') {
    if (scenario === 'compose-failure') process.exit(1);
    state.runningRef = process.env.APP_IMAGE_REF || 'legacy-tag';
    state.runningId = scenario === 'container-id-mismatch' ? 'sha256:' + 'd'.repeat(64) : id;
    if (scenario === 'container-ref-mismatch') state.runningRef = 'unexpected.example/app:latest';
    save();
  }
} else if (args[0] === 'container' && args[1] === 'inspect') {
  if (!state.runningRef) process.exit(1);
  const format = args[args.indexOf('--format') + 1];
  if (format === '{{.Config.Image}}') console.log(state.runningRef);
  else if (format === '{{.Image}}') console.log(state.runningId);
  else process.exit(9);
} else if (args[0] === 'exec') {
  if (!args.includes('node')) process.exit(0);
  const cp = require('node:child_process');
  const execEnv = { ...process.env };
  for (let i = 0; i < args.length; i++) if (args[i] === '-e') {
    const setting = args[i + 1], split = setting.indexOf('=');
    if (split !== -1) execEnv[setting.slice(0, split)] = setting.slice(split + 1);
  }
  const body = { status: 'ok', version: execEnv.EXPECTED_APP_VERSION, gitSha: execEnv.EXPECTED_RELEASE_SHA.slice(0, 8),
    stage: execEnv.EXPECTED_DEPLOY_STAGE, buildTime: execEnv.EXPECTED_BUILD_TIME };
  if (scenario.startsWith('health-wrong-')) body[scenario.slice('health-wrong-'.length)] = 'unexpected';
  const text = scenario === 'health-invalid-json' ? '{' : scenario === 'health-oversize' ? 'x'.repeat(16385) : JSON.stringify(body);
  const prelude = 'globalThis.fetch = async () => new Response(' + JSON.stringify(text) + ', {status:' + (scenario === 'health-status' ? 503 : 200) + '});\n';
  const result = cp.spawnSync(process.execPath, ['--eval', prelude + args.at(-1)], { env: execEnv, encoding: 'utf8' });
  if (result.stderr) process.stderr.write(result.stderr);
  process.exit(result.status ?? 1);
} else process.exit(9);
`;

function runDeploy({ scenario = 'primary', imageDigest = digest, images = [], command = 'start', runningRef, runningId = imageId, env = {} } = {}) {
  const fixture = mkdtempSync(join(tmpdir(), 'deploy-image-'));
  try {
    mkdirSync(join(fixture, 'bin'));
    mkdirSync(join(fixture, 'deploy'));
    writeFileSync(join(fixture, 'deploy/deploy.sh'), deployScript);
    writeFileSync(join(fixture, 'state.json'), JSON.stringify({ images, runningRef, runningId }));
    writeFileSync(join(fixture, 'calls.jsonl'), '');
    writeFileSync(join(fixture, 'docker.cjs'), dockerMock);
    writeFileSync(join(fixture, 'bin/docker'), '#!/bin/sh\nexec "$NODE_BINARY" -- "$FIXTURE/docker.cjs" "$@"\n', { mode: 0o755 });
    writeFileSync(join(fixture, 'timeout.cjs'), String.raw`#!/usr/bin/env node
const fs = require('node:fs'), cp = require('node:child_process'), args = process.argv.slice(2);
fs.appendFileSync(process.env.FIXTURE + '/calls.jsonl', JSON.stringify({ timeout: args }) + '\n');
const result = cp.spawnSync(args[1], args.slice(2), { env: process.env, stdio: 'inherit' });
process.exit(result.status ?? 1);
`);
    writeFileSync(join(fixture, 'bin/timeout'), '#!/bin/sh\nexec "$NODE_BINARY" -- "$FIXTURE/timeout.cjs" "$@"\n', { mode: 0o755 });
    // Failed health scenarios stop at the first retry boundary, with no wait.
    writeFileSync(join(fixture, 'bin/sleep'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
    const deployEnv = {
      PATH: `${join(fixture, 'bin')}:${dirname(process.execPath)}:/usr/bin:/bin`,
      FIXTURE: fixture, NODE_BINARY: process.execPath, SCENARIO: scenario, PRIMARY_REF: primary, FALLBACK_REF: fallback, EXPECTED_IMAGE_ID: imageId,
      IMAGE_REGISTRY: 'primary.example', IMAGE_NAMESPACE: 'fixture', IMAGE_TAG: 'sha-1234567',
      FALLBACK_IMAGE_REGISTRY: 'fallback.example', FALLBACK_IMAGE_NAMESPACE: 'fixture',
      ...expected,
      ...env,
    };
    if (imageDigest !== null) deployEnv.IMAGE_DIGEST = imageDigest;
    const result = spawnSync('/bin/bash', [join(fixture, 'deploy/deploy.sh'), command], {
      env: deployEnv, encoding: 'utf8', timeout: 10000,
    });
    const calls = readFileSync(join(fixture, 'calls.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line));
    return { ...result, calls, state: JSON.parse(readFileSync(join(fixture, 'state.json'), 'utf8')) };
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
}

const pulls = result => result.calls.filter(call => call.args?.[0] === 'pull').map(call => call.args[1]);
const composeUps = result => result.calls.filter(call => call.args?.[0] === 'compose' && call.args.includes('up'));
function assertStarted(result, expectedRef) {
  assert.equal(result.status, 0, result.stderr || result.stdout);
  const ups = composeUps(result);
  assert.equal(ups.length, 1);
  assert.equal(ups[0].appImageRef, expectedRef);
  assert.deepEqual(ups[0].args.slice(-5), ['up', '-d', '--no-build', '--pull', 'never']);
  assert.equal(result.state.runningRef, expectedRef);
  assert.ok(result.calls.some(call => call.args?.[0] === 'container'), 'checks actual container image');
  assert.ok(!result.calls.some(call => call.args?.[0] === 'tag'), 'digest mode never retags');
}

test('pulls and starts the exact primary digest, ignoring free-form compose override', () => {
  const result = runDeploy({ env: { APP_IMAGE_REF: 'untrusted.example/app:latest' } });
  assertStarted(result, primary);
  assert.deepEqual(pulls(result), [primary]);
  assert.deepEqual(result.calls.find(call => call.timeout).timeout, ['120', 'docker', 'pull', primary]);
});

test('only an exact primary RepoDigest permits cached reuse', () => {
  const result = runDeploy({ images: [primary] });
  assertStarted(result, primary);
  assert.deepEqual(pulls(result), []);
});

test('a cached tag cannot substitute for the requested digest', () => {
  const result = runDeploy({ images: ['primary.example/fixture/yucer-app:sha-1234567'] });
  assertStarted(result, primary);
  assert.deepEqual(pulls(result), [primary]);
});

test('a primary timeout uses the same digest in fallback and pins the actual fallback repository', () => {
  const result = runDeploy({ scenario: 'fallback' });
  assertStarted(result, fallback);
  assert.deepEqual(pulls(result), [primary, fallback]);
  assert.equal(result.calls.filter(call => call.timeout).length, 2);
});

test('fallback cache is also checked by exact RepoDigest', () => {
  const result = runDeploy({ scenario: 'fallback-cached', images: [fallback] });
  assertStarted(result, fallback);
  assert.deepEqual(pulls(result), [primary]);
});

for (const [name, options] of [
  ['both registries unavailable', { scenario: 'both-fail' }],
  ['no fallback after primary failure', { scenario: 'fallback', env: { FALLBACK_IMAGE_REGISTRY: '', FALLBACK_IMAGE_NAMESPACE: '' } }],
  ['successful pull with wrong digest', { scenario: 'wrong-digest' }],
  ['cached wrong RepoDigest', { scenario: 'wrong-cache', images: [primary] }],
  ['malformed config image ID', { scenario: 'malformed-id' }],
  ...['wrong-version', 'wrong-stage', 'wrong-sha', 'wrong-time', 'missing-env', 'duplicate-env', 'missing-label', 'wrong-label', 'wrong-version-label']
    .map(scenario => [scenario, { scenario }]),
]) {
  test(`${name} refuses compose up`, () => {
    const result = runDeploy(options);
    assert.notEqual(result.status, 0);
    assert.equal(composeUps(result).length, 0);
  });
}

for (const invalid of ['', `sha256:${'A'.repeat(64)}`, `sha256:${'a'.repeat(63)}`, `${digest}\nextra`, 'sha-1234567']) {
  test(`invalid digest ${JSON.stringify(invalid)} fails before Docker`, () => {
    const result = runDeploy({ imageDigest: invalid });
    assert.notEqual(result.status, 0);
    assert.equal(result.calls.length, 0);
  });
}

for (const env of [
  { IMAGE_REGISTRY: 'https://primary.example' },
  { IMAGE_NAMESPACE: '../fixture' },
  { FALLBACK_IMAGE_REGISTRY: 'fallback.example', FALLBACK_IMAGE_NAMESPACE: '' },
]) {
  test(`invalid repository coordinates ${JSON.stringify(env)} fail before Docker`, () => {
    const result = runDeploy({ env });
    assert.notEqual(result.status, 0);
    assert.equal(result.calls.length, 0);
  });
}

for (const scenario of ['compose-failure', 'container-id-mismatch', 'container-ref-mismatch']) {
  test(`${scenario} cannot report a successful start`, () => {
    const result = runDeploy({ scenario });
    assert.notEqual(result.status, 0);
    assert.doesNotMatch(result.stdout, /started \(verified release digest\)/);
  });
}

test('standalone verify accepts a digest-pinned fallback container', () => {
  const result = runDeploy({ command: 'verify', images: [fallback], runningRef: fallback });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /verify OK/);
  assert.deepEqual(pulls(result), []);
});

for (const scenario of ['health-status', 'health-invalid-json', 'health-oversize', ...['status', 'version', 'gitSha', 'stage', 'buildTime'].map(key => `health-wrong-${key}`)]) {
  test(`health allowlist rejects ${scenario} without exposing the response`, () => {
    const result = runDeploy({ command: 'verify', scenario, images: [primary], runningRef: primary });
    assert.notEqual(result.status, 0);
    assert.doesNotMatch(result.stdout + result.stderr, /unexpected|2026-12-09T08:00/);
    assert.ok(result.calls.some(call => call.args?.[0] === 'exec'));
  });
}

test('digest deployment requires the complete expected release provenance', () => {
  for (const key of Object.keys(expected)) {
    const result = runDeploy({ env: { [key]: '' } });
    assert.notEqual(result.status, 0);
    assert.equal(result.calls.length, 0);
  }
});

for (const [name, options] of [
  ['mutable tag', { runningRef: 'primary.example/fixture/yucer-app:sha-1234567' }],
  ['different repository', { runningRef: `other.example/fixture/yucer-app@${digest}` }],
  ['different container config identity', { runningRef: primary, images: [primary], runningId: `sha256:${'e'.repeat(64)}` }],
  ['local image lacks exact RepoDigest', { runningRef: primary }],
]) {
  test(`standalone verify rejects ${name} before health`, () => {
    const result = runDeploy({ command: 'verify', ...options });
    assert.notEqual(result.status, 0);
    assert.ok(!result.calls.some(call => call.args?.[0] === 'exec'));
  });
}

test('legacy cached sha tag remains usable for env-update/rollback without implicit builds', () => {
  const ref = 'primary.example/fixture/yucer-app:sha-1234567';
  const result = runDeploy({ imageDigest: null, images: [ref] });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(pulls(result), []);
  assert.deepEqual(composeUps(result)[0].args.slice(-3), ['up', '-d', '--no-build']);
});

test('legacy tag fallback retains retag compatibility', () => {
  const result = runDeploy({ imageDigest: null, scenario: 'legacy-fallback' });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(composeUps(result)[0].args.slice(-3), ['up', '-d', '--no-build']);
  assert.deepEqual(pulls(result), ['primary.example/fixture/yucer-app:sha-1234567', 'fallback.example/fixture/yucer-app:sha-1234567']);
  assert.ok(result.calls.some(call => call.args?.[0] === 'tag'));
});
