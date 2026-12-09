import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test, { after } from 'node:test';
import { assertReleaseForward, resolveMainRevision } from './assert-release-forward.mjs';

const fixture = mkdtempSync(join(tmpdir(), 'release-forward-'));
after(() => rmSync(fixture, { recursive: true, force: true }));
const env = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
const git = (...args) => execFileSync('git', ['-c', 'core.hooksPath=/dev/null', ...args], {
  cwd: fixture, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
}).trim();
const commit = (message) => {
  git('commit', '--allow-empty', '-m', message);
  return git('rev-parse', 'HEAD');
};
git('init', '--initial-branch=main');
git('config', 'user.name', 'Release Guard Fixture');
git('config', 'user.email', 'release@example.invalid');
const base = commit('base');
git('branch', 'side');
git('branch', 'off-main');
const first = commit('main first');
const second = commit('main second');
git('switch', 'side');
const side = commit('side');
git('switch', 'main');
git('merge', '--no-ff', 'side', '-m', 'merge side into main');
const latest = git('rev-parse', 'HEAD');
git('update-ref', 'refs/remotes/origin/main', latest);
git('switch', 'off-main');
const offMain = commit('unmerged branch');
git('switch', 'main');
const options = { cwd: fixture };
const script = fileURLToPath(new URL('./assert-release-forward.mjs', import.meta.url));
const cli = (...args) => spawnSync(process.execPath, [script, ...args], { cwd: fixture, env, encoding: 'utf8' });

test('real main history allows forward releases from full and eight-character identities', () => {
  for (const [current, resolved] of [[base, base], [base.slice(0, 8), base], [first, first],
    [first.slice(0, 8), first], [side, side]]) {
    assert.deepEqual(assertReleaseForward(current, latest, options), { currentCommit: resolved, candidateCommit: latest });
  }
});

test('same commit is a safe release retry for full and short current identities', () => {
  for (const current of [latest, latest.slice(0, 8)]) {
    assert.deepEqual(assertReleaseForward(current, latest, options), { currentCommit: latest, candidateCommit: latest });
  }
});

test('first deployment still requires a candidate in fetched main history', () => {
  assert.deepEqual(assertReleaseForward('absent', latest, options), { currentCommit: null, candidateCommit: latest });
  assert.throws(() => assertReleaseForward('absent', offMain, options), /revision_unknown/);
});

test('real main history rejects downgrade and diverged commits reachable through a merge', () => {
  assert.throws(() => assertReleaseForward(latest, first, options), /not_forward/);
  assert.throws(() => assertReleaseForward(latest.slice(0, 8), base, options), /not_forward/);
  assert.throws(() => assertReleaseForward(side, second, options), /not_forward/);
});

test('unknown and unmerged identities fail even when objects exist locally', () => {
  assert.throws(() => assertReleaseForward(offMain, latest, options), /revision_unknown/);
  assert.throws(() => assertReleaseForward(offMain.slice(0, 8), latest, options), /revision_unknown/);
  assert.throws(() => assertReleaseForward(base, offMain, options), /revision_unknown/);
  assert.throws(() => assertReleaseForward('0'.repeat(8), latest, options), /revision_unknown/);
  assert.throws(() => assertReleaseForward(base, '0'.repeat(40), options), /revision_unknown/);
});

test('ambiguous eight-character main prefixes cannot select a commit', () => {
  const history = ['12345678' + 'a'.repeat(32), '12345678' + 'b'.repeat(32)];
  assert.throws(() => resolveMainRevision('12345678', history), /revision_ambiguous/);
  assert.equal(resolveMainRevision(history[0], history), history[0]);
  assert.throws(() => resolveMainRevision('87654321', history), /revision_unknown/);
});

test('strict current parameter validation happens before Git access', () => {
  for (const current of [undefined, null, '', 'ABSENT', 'absent\n', 'a'.repeat(7), 'a'.repeat(9),
    'a'.repeat(39), 'a'.repeat(41), 'ABCDEF12', 'a'.repeat(7) + '\n', 'a'.repeat(40) + '\n',
    'main', '--help', '$(touch injected)']) {
    assert.throws(() => assertReleaseForward(current, latest, { cwd: join(fixture, 'missing') }), /current_invalid/);
  }
});

test('candidate must be exactly forty lowercase hexadecimal characters', () => {
  for (const candidate of [undefined, null, '', latest.slice(0, 8), 'a'.repeat(39), 'a'.repeat(41),
    'A'.repeat(40), 'g'.repeat(40), 'a'.repeat(39) + '\n', 'a'.repeat(40) + '\n', '--help']) {
    assert.throws(() => assertReleaseForward('absent', candidate, { cwd: join(fixture, 'missing') }), /candidate_invalid/);
  }
});

test('missing remote main fails closed without falling back to local main', () => {
  git('update-ref', '-d', 'refs/remotes/origin/main');
  try {
    assert.throws(() => assertReleaseForward(base, latest, options), /main_unavailable/);
    assert.throws(() => assertReleaseForward('absent', latest, options), /main_unavailable/);
  } finally {
    git('update-ref', 'refs/remotes/origin/main', latest);
  }
});

test('CLI uses the actual Git repository and preserves rejection status', () => {
  for (const current of [base.slice(0, 8), latest, 'absent']) {
    const result = cli(current, latest);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Release progression verified:/);
    assert.ok(result.stdout.includes(latest));
  }
  for (const args of [[latest, base], [side, second], [offMain, latest], ['absent', offMain],
    ['main', latest], ['absent', latest.toUpperCase()], [], [base], [base, latest, 'extra']]) {
    const result = cli(...args);
    assert.equal(result.status, 1, JSON.stringify(args));
    assert.match(result.stderr, /Release progression refused:/);
    assert.equal(result.stdout, '');
  }
});


test('release guard ignores a malicious git executable injected into PATH', () => {
  const binaries = join(fixture, 'untrusted-bin'), marker = join(fixture, 'untrusted-git-ran');
  mkdirSync(binaries);
  writeFileSync(join(binaries, 'git'), '#!/bin/sh\nprintf attacked > "$MALICIOUS_GIT_MARKER"\nexit 1\n', { mode: 0o755 });
  const result = spawnSync(process.execPath, [script, base, latest], {
    cwd: fixture, env: { ...env, PATH: binaries, MALICIOUS_GIT_MARKER: marker }, encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(existsSync(marker), false);
});
