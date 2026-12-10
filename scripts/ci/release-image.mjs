import { appendFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { inflateRawSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';

const SHA = /^[a-f0-9]{40}$/;
const IMAGE_REPOSITORY = /^[a-z0-9][a-z0-9.:-]*\/[a-z0-9][a-z0-9_/-]*$/;
const DIGEST = /^sha256:[a-f0-9]{64}$/;
const positive = value => Number.isSafeInteger(value) && value > 0;
export function releaseIdentity(tag, commit) {
  let environment;
  if (/^v\d+\.\d+\.\d+$/.test(tag)) environment = 'production';
  else if (/^beta-\d{8}\.\d+$/.test(tag)) environment = 'beta';
  if (!environment || !SHA.test(commit)) throw new Error('invalid_release_identity');
  return { tag, commit, environment, imageTag: `sha-${commit.slice(0, 7)}` };
}
export function validateBuildRun(run, repository) {
  if (run.repository?.full_name !== repository || run.head_repository?.full_name !== repository ||
    run.path !== '.github/workflows/build.yml' || !['push', 'workflow_dispatch'].includes(run.event) ||
    run.status !== 'completed' || run.conclusion !== 'success' || !positive(run.id) || !positive(run.run_attempt)) {
    throw new Error('release_build_not_successful');
  }
  return releaseIdentity(run.head_branch, run.head_sha);
}
export function artifactName(run) { return `release-image-${run.id}-${run.run_attempt}`; }
export function selectReleaseArtifact(artifacts, run) {
  const matches = artifacts.filter(item => item.name === artifactName(run));
  if (matches.length !== 1 || matches[0].expired !== false || !positive(matches[0].id) ||
    !positive(matches[0].size_in_bytes) || matches[0].size_in_bytes > 1048576 ||
    !DIGEST.test(matches[0].digest ?? '') || matches[0].workflow_run?.head_sha !== run.head_sha) {
    throw new Error('release_artifact_unavailable');
  }
  return matches[0];
}
export function validateReleaseImage(value, run, repository) {
  const identity = validateBuildRun(run, repository);
  if (value?.schema !== 'release-image/1' || value.repository !== repository || value.buildRunId !== run.id ||
    value.buildAttempt !== run.run_attempt || value.tag !== identity.tag || value.commit !== identity.commit ||
    value.environment !== identity.environment || value.imageTag !== identity.imageTag ||
    !IMAGE_REPOSITORY.test(value.registries?.ghcr ?? '') || !IMAGE_REPOSITORY.test(value.registries?.acr ?? '') ||
    !DIGEST.test(value.imageDigest ?? '') || !DIGEST.test(value.configDigest ?? '') ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(value.buildTime ?? '')) {
    throw new Error('release_artifact_identity_mismatch');
  }
  return { ...identity, registries: value.registries, imageDigest: value.imageDigest, configDigest: value.configDigest, buildTime: value.buildTime,
    buildRunId: run.id, buildAttempt: run.run_attempt };
}

// Parse one small data file in memory. Never extract or execute artifact content.
// GitHub download-artifact warns on checksum mismatch; promotion must hard-fail.
export function parseReleaseArchive(bytes, expectedDigest) {
  const zip = Buffer.from(bytes);
  if (zip.length < 22 || zip.length > 1048576 || !DIGEST.test(expectedDigest ?? '') ||
    `sha256:${createHash('sha256').update(zip).digest('hex')}` !== expectedDigest) throw new Error('artifact_checksum_mismatch');
  let end = -1;
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 65557); i--) {
    if (zip.readUInt32LE(i) === 0x06054b50 && i + 22 + zip.readUInt16LE(i + 20) === zip.length) { end = i; break; }
  }
  const reject = () => { throw new Error('invalid_release_archive'); };
  if (end < 0 || zip.readUInt16LE(end + 4) !== 0 || zip.readUInt16LE(end + 6) !== 0 ||
    zip.readUInt16LE(end + 8) !== 1 || zip.readUInt16LE(end + 10) !== 1) reject();
  const central = zip.readUInt32LE(end + 16), centralSize = zip.readUInt32LE(end + 12);
  if (central + centralSize !== end || centralSize < 46 || central + 46 > end || zip.readUInt32LE(central) !== 0x02014b50) reject();
  const nameLength = zip.readUInt16LE(central + 28), extraLength = zip.readUInt16LE(central + 30), commentLength = zip.readUInt16LE(central + 32);
  const flags = zip.readUInt16LE(central + 8), method = zip.readUInt16LE(central + 10);
  const compressed = zip.readUInt32LE(central + 20), size = zip.readUInt32LE(central + 24), local = zip.readUInt32LE(central + 42);
  const mode = zip.readUInt32LE(central + 38) >>> 16;
  if (centralSize !== 46 + nameLength + extraLength + commentLength ||
    zip.subarray(central + 46, central + 46 + nameLength).toString() !== 'release-image.json' ||
    (mode & 0xf000) && (mode & 0xf000) !== 0x8000 || flags & ~0x808 || ![0, 8].includes(method) ||
    zip.readUInt16LE(central + 34) !== 0 || size < 2 || size > 16384 || compressed > 1048576 ||
    local + 30 > central || zip.readUInt32LE(local) !== 0x04034b50) reject();
  const localNameLength = zip.readUInt16LE(local + 26), localExtra = zip.readUInt16LE(local + 28);
  const start = local + 30 + localNameLength + localExtra;
  if (zip.readUInt16LE(local + 6) !== flags || zip.readUInt16LE(local + 8) !== method ||
    zip.subarray(local + 30, local + 30 + localNameLength).toString() !== 'release-image.json' || start + compressed > central) reject();
  const payload = zip.subarray(start, start + compressed);
  const json = method === 8 ? inflateRawSync(payload, { maxOutputLength: 16384 }) : payload;
  if (json.length !== size) reject();
  return JSON.parse(json.toString('utf8'));
}
async function dereferenceTag(github, repo, object, remaining = 5) {
  if (object.type !== 'tag') return object;
  if (remaining === 0) throw new Error('release_tag_changed');
  const { data } = await github.rest.git.getTag({ ...repo, tag_sha: object.sha });
  return dereferenceTag(github, repo, data.object, remaining - 1);
}
export async function readReleaseBuild(github, repo, runId) {
  if (!/^[1-9]\d{0,15}$/.test(String(runId)) || !positive(Number(runId))) throw new Error('invalid_build_run_id');
  const { data: run } = await github.rest.actions.getWorkflowRun({ ...repo, run_id: Number(runId) });
  if (run.id !== Number(runId)) throw new Error('build_run_id_mismatch');
  const repository = `${repo.owner}/${repo.repo}`;
  const identity = validateBuildRun(run, repository);
  const { data: tag } = await github.rest.git.getRef({ ...repo, ref: `tags/${identity.tag}` });
  const object = await dereferenceTag(github, repo, tag.object);
  if (object.type !== 'commit' || object.sha !== identity.commit) throw new Error('release_tag_changed');
  const { data: comparison } = await github.rest.repos.compareCommits({ ...repo, base: identity.commit, head: 'main' });
  if (!['ahead', 'identical'].includes(comparison.status)) throw new Error('release_not_on_main');
  const artifacts = await github.paginate(github.rest.actions.listWorkflowRunArtifacts, { ...repo, run_id: run.id, per_page: 100 });
  return { run, identity, artifact: selectReleaseArtifact(artifacts, run) };
}
export async function resolveReleaseImage(github, repo, runId, expectedRegistries) {
  const { run, artifact } = await readReleaseBuild(github, repo, runId);
  const { data } = await github.rest.actions.downloadArtifact({ ...repo, artifact_id: artifact.id, archive_format: 'zip' });
  const value = parseReleaseArchive(data, artifact.digest);
  const release = validateReleaseImage(value, run, `${repo.owner}/${repo.repo}`);
  if (!expectedRegistries || release.registries.ghcr !== expectedRegistries.ghcr || release.registries.acr !== expectedRegistries.acr) {
    throw new Error('release_registry_mismatch');
  }
  return { ...release, artifactId: artifact.id, artifactDigest: artifact.digest };
}
export function assertPromotionUnchanged(prepared, approved) {
  if (JSON.stringify(prepared) !== JSON.stringify(approved)) throw new Error('release_changed_during_approval');
}
export function assertReleaseTagMatches(release, requestedTag) {
  if (typeof requestedTag !== 'string' || requestedTag !== release.tag) throw new Error('release_tag_input_mismatch');
}
export function assertReleaseRefMatches(release, ref, commit) {
  if (ref !== `refs/tags/${release.tag}` || typeof commit !== 'string' || !SHA.test(commit) || commit !== release.commit) {
    throw new Error('release_ref_mismatch');
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [tag, commit] = process.argv.slice(2), identity = releaseIdentity(tag, commit);
  const output = { ...identity, schema: 'release-image/1', repository: process.env.GITHUB_REPOSITORY,
    buildRunId: Number(process.env.GITHUB_RUN_ID), buildAttempt: Number(process.env.GITHUB_RUN_ATTEMPT),
    registries: { ghcr: process.env.GHCR_IMAGE_REPOSITORY, acr: process.env.ACR_IMAGE_REPOSITORY },
    imageDigest: process.env.IMAGE_DIGEST, configDigest: process.env.CONFIG_DIGEST, buildTime: process.env.IMAGE_BUILD_TIME };
  validateReleaseImage(output, { id: output.buildRunId, run_attempt: output.buildAttempt, repository: { full_name: output.repository },
    head_repository: { full_name: output.repository }, path: '.github/workflows/build.yml', event: 'push', status: 'completed', conclusion: 'success',
    head_branch: tag, head_sha: commit }, output.repository);
  if (process.env.GITHUB_OUTPUT) for (const [key, value] of Object.entries(identity)) appendFileSync(process.env.GITHUB_OUTPUT, `${key}=${value}\n`);
  process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
}
