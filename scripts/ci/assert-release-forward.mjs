import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

// GitHub Ubuntu runners and supported macOS validation hosts provide this path.
// Do not resolve a release-control executable through a caller-controlled PATH.
const GIT_BINARY = '/usr/bin/git';

function isRevision(value, lengths) {
  return typeof value === 'string' && lengths.includes(value.length) && /^[a-f0-9]+$/.test(value);
}

// Resolve short production identities only against the fetched main history.
export function resolveMainRevision(revision, history) {
  const matches = history.filter((commit) => commit.startsWith(revision));
  if (matches.length === 0) throw new Error('release_forward_revision_unknown');
  if (matches.length !== 1) throw new Error('release_forward_revision_ambiguous');
  return matches[0];
}

export function assertReleaseForward(currentRevision, candidateFullSHA, { cwd = process.cwd() } = {}) {
  if (currentRevision !== 'absent' && !isRevision(currentRevision, [8, 40])) {
    throw new Error('release_forward_current_invalid');
  }
  if (!isRevision(candidateFullSHA, [40])) throw new Error('release_forward_candidate_invalid');

  const gitOptions = { cwd, encoding: 'utf8', timeout: 30000, maxBuffer: 16 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'] };
  let history;
  try {
    const output = execFileSync(GIT_BINARY, ['rev-list', 'origin/main'], gitOptions).trim();
    history = output ? output.split('\n') : [];
  } catch {
    throw new Error('release_forward_main_unavailable');
  }
  if (history.some((commit) => !isRevision(commit, [40]))) {
    throw new Error('release_forward_main_history_invalid');
  }
  const candidateCommit = resolveMainRevision(candidateFullSHA, history);
  if (currentRevision === 'absent') return { currentCommit: null, candidateCommit };
  const currentCommit = resolveMainRevision(currentRevision, history);
  try {
    execFileSync(GIT_BINARY, ['merge-base', '--is-ancestor', currentCommit, candidateCommit], gitOptions);
  } catch (error) {
    if (error.status === 1) throw new Error('release_forward_not_forward');
    throw new Error('release_forward_ancestry_unavailable');
  }
  return { currentCommit, candidateCommit };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const args = process.argv.slice(2);
    if (args.length !== 2) throw new Error('usage: assert-release-forward.mjs currentRevision candidateFullSHA');
    const result = assertReleaseForward(...args);
    console.log(`Release progression verified: ${result.currentCommit ?? 'absent'} -> ${result.candidateCommit}`);
  } catch (error) {
    console.error(`Release progression refused: ${error.message}`);
    process.exitCode = 1;
  }
}
