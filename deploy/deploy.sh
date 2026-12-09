#!/usr/bin/env bash
# On-host deployment lifecycle for one yucer stack. Invoked by CI
# (deploy.yml / rollback.yml) after the image build. TWO STACKS ON THE HOST
# since 2026-09-10 - production under /srv/md0, beta under /srv/md1 - told
# apart by PROJECT_NAME (CI passes it; <code> or <code>-beta), which prefixes
# every container and the network. worker02 is a data-array box, so a
# full-stack pull + up -d is fine.
#
#   bash deploy.sh all       # directories -> start -> verify
#   bash deploy.sh start     # pull image (registry-agnostic; primary + fallback
#                            # are whichever the caller sets - worker02 being a
#                            # mainland host, deploy.yml/env-update.yml/
#                            # rollback.yml all set ACR primary, GHCR fallback
#                            # since 2026-09-16) + up -d
#   bash deploy.sh verify    # health check
#
# The image tag + registries come from the environment CI sets:
#   IMAGE_REGISTRY / IMAGE_NAMESPACE / IMAGE_TAG (legacy primary),
#   IMAGE_DIGEST (optional; when set, require and deploy this exact digest),
#   FALLBACK_IMAGE_REGISTRY / FALLBACK_IMAGE_NAMESPACE (fallback). This script
# does not hardcode which registry is which - see the callers.
set -euo pipefail

DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$DEPLOY_DIR/.." && pwd)"     # the stack root: the Environment's STACK_ROOT
ENV_FILE="$ROOT/etc/.env"
COMPOSE_FILE="$DEPLOY_DIR/docker-compose.yml"

# Product code: from the environment (CI passes PRODUCT_CODE), else the
# yucer literal an instantiated product repo already replaced.
PRODUCT_CODE="${PRODUCT_CODE:-yucer}"
PRODUCT_CODE_SNAKE="${PRODUCT_CODE//-/_}"
IMAGE_NAME="${PRODUCT_CODE}-app"
PROJECT_NAME="${PROJECT_NAME:-$PRODUCT_CODE}"
# The port the app listens on INSIDE the container (Dockerfile: PORT=4060,
# EXPOSE 4060). It was 3000 here since the template, which the health check
# curled and could never have found - fixed with the beta lane, 2026-09-10.
APP_PORT="4060"
# Persistent data lives OUTSIDE the deploy dir (which is rsync --delete'd on every
# deploy) - container-written data is root-owned and would otherwise break the
# next deploy's rsync. Absolute path under the stack root.
DATA_DIR="${DATA_DIR:-$ROOT/data}"
# Only this script selects the compose image. Never accept a caller's free-form
# APP_IMAGE_REF in place of the release digest (or legacy tag).
DEPLOY_APP_IMAGE_REF=""

log() { echo "[deploy] $*"; }

compose() {
  PRODUCT_CODE="$PRODUCT_CODE" \
  PRODUCT_CODE_SNAKE="$PRODUCT_CODE_SNAKE" \
  PROJECT_NAME="$PROJECT_NAME" \
  APP_PUBLISH_PORT="${APP_PUBLISH_PORT:-}" \
  DATA_DIR="$DATA_DIR" \
  APP_ENV_FILE="$ENV_FILE" \
  IMAGE_REGISTRY="${IMAGE_REGISTRY:-ghcr.io}" \
  IMAGE_NAMESPACE="${IMAGE_NAMESPACE:-vxture}" \
  IMAGE_TAG="${IMAGE_TAG:-latest}" \
  APP_IMAGE_REF="$DEPLOY_APP_IMAGE_REF" \
  docker compose --project-name "$PROJECT_NAME" --env-file "$ENV_FILE" -f "$COMPOSE_FILE" "$@"
}

digest_requested() { [[ "${IMAGE_DIGEST+x}" == x ]]; }

validate_digest() {
  [[ "${IMAGE_DIGEST:-}" =~ ^sha256:[a-f0-9]{64}$ ]] || {
    log "IMAGE_DIGEST must be sha256 followed by 64 lowercase hex characters" >&2
    return 1
  }
  [[ "${EXPECTED_RELEASE_SHA:-}" =~ ^[a-f0-9]{40}$ &&
     "${EXPECTED_CONFIG_DIGEST:-}" =~ ^sha256:[a-f0-9]{64}$ &&
     "${EXPECTED_BUILD_TIME:-}" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]+)?Z$ ]] || {
    log "missing or invalid expected release provenance" >&2
    return 1
  }
  if [[ "${EXPECTED_DEPLOY_STAGE:-}" == production ]]; then
    [[ "${EXPECTED_APP_VERSION:-}" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || return 1
  elif [[ "${EXPECTED_DEPLOY_STAGE:-}" == beta ]]; then
    [[ "${EXPECTED_APP_VERSION:-}" =~ ^beta-[0-9]{8}\.[0-9]+$ ]] || return 1
  else
    log "expected release environment must be production or beta" >&2
    return 1
  fi
}

digest_ref() {
  local registry="$1" namespace="$2"
  # These are repository coordinates, never URLs, tags or shell fragments.
  [[ "$registry" =~ ^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:[0-9]{1,5})?$ ]] &&
  [[ "$namespace" =~ ^[a-z0-9]+([._-][a-z0-9]+)*(/[a-z0-9]+([._-][a-z0-9]+)*)*$ ]] &&
  [[ "$IMAGE_NAME" =~ ^[a-z0-9]+([._-][a-z0-9]+)*$ ]] || {
    log "invalid digest image repository coordinates" >&2
    return 1
  }
  printf '%s/%s/%s@%s\n' "$registry" "$namespace" "$IMAGE_NAME" "$IMAGE_DIGEST"
}

image_has_digest() {
  local ref="$1" entries entry
  entries="$(docker image inspect --format '{{range .RepoDigests}}{{println .}}{{end}}' "$ref" 2>/dev/null)" || return 1
  while IFS= read -r entry; do
    [[ "$entry" == "$ref" ]] && return 0
  done <<< "$entries"
  return 1
}

verified_image_id() {
  local ref="$1" image_id
  image_has_digest "$ref" || { log "image RepoDigests do not contain the exact requested reference" >&2; return 1; }
  image_id="$(docker image inspect --format '{{.Id}}' "$ref")" || return 1
  [[ "$image_id" =~ ^sha256:[a-f0-9]{64}$ ]] || { log "invalid local image identity" >&2; return 1; }
  verify_image_provenance "$ref" || return 1
  printf '%s\n' "$image_id"
}

verify_image_provenance() {
  local ref="$1" entries key expected entry count revision version
  entries="$(docker image inspect --format '{{range .Config.Env}}{{println .}}{{end}}' "$ref")" || return 1
  for key in APP_VERSION GIT_SHA DEPLOY_STAGE BUILD_TIME; do
    case "$key" in
      APP_VERSION) expected="$EXPECTED_APP_VERSION" ;;
      GIT_SHA) expected="${EXPECTED_RELEASE_SHA:0:8}" ;;
      DEPLOY_STAGE) expected="$EXPECTED_DEPLOY_STAGE" ;;
      BUILD_TIME) expected="$EXPECTED_BUILD_TIME" ;;
      *) log "unexpected image provenance field" >&2; return 1 ;;
    esac
    count=0
    while IFS= read -r entry; do
      if [[ "$entry" == "$key="* ]]; then
        count=$((count + 1))
        [[ "$entry" == "$key=$expected" ]] || { log "image runtime provenance mismatch: $key" >&2; return 1; }
      fi
    done <<< "$entries"
    [[ "$count" == 1 ]] || { log "missing or duplicate image runtime provenance: $key" >&2; return 1; }
  done
  # Digest releases also require the full SHA label. Historical tag callers
  # stay on the legacy path. Docker .Id is only a local engine identity, NOT the raw
  # config digest; the trusted manifest binds EXPECTED_CONFIG_DIGEST upstream.
  revision="$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$ref")" || return 1
  version="$(docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.version"}}' "$ref")" || return 1
  [[ "$revision" == "$EXPECTED_RELEASE_SHA" ]] || {
    log "image revision label mismatch" >&2; return 1;
  }
  [[ -z "$version" || "$version" == '<no value>' || "$version" == "$EXPECTED_APP_VERSION" ]] || {
    log "image version label mismatch" >&2; return 1;
  }
}

verify_release_health() {
  docker exec \
    -e "EXPECTED_APP_VERSION=$EXPECTED_APP_VERSION" \
    -e "EXPECTED_RELEASE_SHA=$EXPECTED_RELEASE_SHA" \
    -e "EXPECTED_DEPLOY_STAGE=$EXPECTED_DEPLOY_STAGE" \
    -e "EXPECTED_BUILD_TIME=$EXPECTED_BUILD_TIME" \
    "${PROJECT_NAME}-app" node -e '
      (async () => {
        const response = await fetch("http://127.0.0.1:4060/api/health", { signal: AbortSignal.timeout(5000) });
        if (response.status !== 200 || !response.body) throw new Error("release_health_unavailable");
        const reader = response.body.getReader(), chunks = []; let size = 0;
        for (;;) {
          const { done, value } = await reader.read(); if (done) break;
          size += value.length;
          if (size > 16384) { await reader.cancel(); throw new Error("release_health_oversize"); }
          chunks.push(Buffer.from(value));
        }
        const value = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        const expected = { status: "ok", version: process.env.EXPECTED_APP_VERSION,
          gitSha: process.env.EXPECTED_RELEASE_SHA.slice(0, 8), stage: process.env.EXPECTED_DEPLOY_STAGE,
          buildTime: process.env.EXPECTED_BUILD_TIME };
        for (const [key, wanted] of Object.entries(expected)) {
          if (value[key] !== wanted) throw new Error("release_health_identity_mismatch");
        }
      })().catch(() => { process.stderr.write("release health identity check failed\n"); process.exitCode = 1; });
    '
}

verify_container_image() {
  local ref="$1" expected_id="$2" actual_ref actual_id
  actual_ref="$(docker container inspect --format '{{.Config.Image}}' "${PROJECT_NAME}-app")" || return 1
  actual_id="$(docker container inspect --format '{{.Image}}' "${PROJECT_NAME}-app")" || return 1
  [[ "$actual_ref" == "$ref" && "$actual_id" == "$expected_id" ]] || {
    log "running container image does not match the verified release digest" >&2
    return 1
  }
}

verify_digest_container() {
  validate_digest || return 1
  local primary fallback="" actual_ref expected_id
  primary="$(digest_ref "${IMAGE_REGISTRY:-ghcr.io}" "${IMAGE_NAMESPACE:-vxture}")" || return 1
  if [[ -n "${FALLBACK_IMAGE_REGISTRY:-}" || -n "${FALLBACK_IMAGE_NAMESPACE:-}" ]]; then
    fallback="$(digest_ref "${FALLBACK_IMAGE_REGISTRY:-}" "${FALLBACK_IMAGE_NAMESPACE:-}")" || return 1
  fi
  actual_ref="$(docker container inspect --format '{{.Config.Image}}' "${PROJECT_NAME}-app")" || return 1
  [[ "$actual_ref" == "$primary" || ( -n "$fallback" && "$actual_ref" == "$fallback" ) ]] || {
    log "running container is not pinned to an allowed release digest reference" >&2
    return 1
  }
  expected_id="$(verified_image_id "$actual_ref")" || return 1
  verify_container_image "$actual_ref" "$expected_id"
}

start_digest_image() {
  validate_digest || return 1
  local primary fallback="" expected_id
  primary="$(digest_ref "${IMAGE_REGISTRY:-ghcr.io}" "${IMAGE_NAMESPACE:-vxture}")" || return 1
  if [[ -n "${FALLBACK_IMAGE_REGISTRY:-}" || -n "${FALLBACK_IMAGE_NAMESPACE:-}" ]]; then
    fallback="$(digest_ref "${FALLBACK_IMAGE_REGISTRY:-}" "${FALLBACK_IMAGE_NAMESPACE:-}")" || return 1
  fi
  DEPLOY_APP_IMAGE_REF="$primary"
  if image_has_digest "$primary"; then
    log "exact release digest is already cached"
  elif ! timeout 120 docker pull "$primary"; then
    [[ -n "$fallback" ]] || { log "primary digest pull failed; no fallback configured" >&2; return 1; }
    log "primary digest pull failed or timed out; trying the same digest in fallback"
    DEPLOY_APP_IMAGE_REF="$fallback"
    if ! image_has_digest "$fallback"; then
      timeout 120 docker pull "$fallback" || return 1
    fi
  fi
  # A successful pull with a wrong/missing RepoDigest is an integrity failure;
  # do not hide it by retagging or trying another identity.
  expected_id="$(verified_image_id "$DEPLOY_APP_IMAGE_REF")" || return 1
  compose pull redis db || true
  compose up -d --no-build --pull never
  verify_container_image "$DEPLOY_APP_IMAGE_REF" "$expected_id" || return 1
  log "started (verified release digest)"
}

cmd_environment() {
  # THE PUBLISHED PORT IS CONFIGURATION (the APP_PUBLISH_PORT variable, per
  # tier) and CI passes it; a run without it would publish the compose
  # default and silently collide with the other tier on this host.
  test -n "${APP_PUBLISH_PORT:-}" || { log "APP_PUBLISH_PORT not passed by CI"; exit 1; }
  test -f "$ENV_FILE" || { log "missing $ENV_FILE"; exit 1; }
  test -f "$COMPOSE_FILE" || { log "missing $COMPOSE_FILE"; exit 1; }
  log "environment OK ($ROOT)"
}

cmd_directories() {
  mkdir -p "$DATA_DIR/redis" "$DATA_DIR/db"
  log "directories ready ($DATA_DIR)"
}

cmd_start() {
  if digest_requested; then
    start_digest_image
    return
  fi
  local reg="${IMAGE_REGISTRY:-ghcr.io}" ns="${IMAGE_NAMESPACE:-vxture}" tag="${IMAGE_TAG:-latest}"
  local primary="${reg}/${ns}/${IMAGE_NAME}:${tag}"
  # AN IMMUTABLE TAG ALREADY ON THE HOST IS NOT PULLED AGAIN (2026-09-28).
  # sha-<7> names one build forever; env-update recreates the app on the image
  # that is already running, and re-pulling it only adds a way to fail (it
  # did: an expired registry login stopped an env change from taking effect).
  if [[ "$tag" == sha-* ]] && docker image inspect "$primary" >/dev/null 2>&1; then
    log "${primary} is already on this host; not pulling"
    compose pull redis db || true
    compose up -d --no-build
    log "started"
    return
  fi
  log "pulling ${primary}"
  # GHCR is a cross-border pull from this host, and it does not fail, it
  # occasionally just stalls: observed twice (v0.1.13, v0.1.17) as 5 of 6
  # layers completing in seconds and the 6th taking ~10 minutes with no error
  # at any point - `docker pull` eventually exits 0, so the fallback below
  # never ran no matter how long the wait. A timeout converts "very slow"
  # into "failed", which is exactly the condition the ACR fallback already
  # exists to handle - it is a domestic mirror kept for this precise case.
  if ! timeout 120 docker pull "$primary"; then
    local fb="${FALLBACK_IMAGE_REGISTRY:-}/${FALLBACK_IMAGE_NAMESPACE:-}/${IMAGE_NAME}:${tag}"
    log "primary pull failed or stalled past 120s; trying fallback ${fb}"
    docker pull "$fb"
    docker tag "$fb" "$primary"
  fi
  # Data-array box: full-stack recreate is fine.
  compose pull redis db || true
  compose up -d --no-build
  log "started"
}

cmd_verify() {
  if digest_requested; then verify_digest_container || return 1; fi
  local tries=0
  until [ "$tries" -ge 20 ]; do
    local healthy=1
    if digest_requested; then
      verify_release_health >/dev/null 2>&1 && healthy=0
    else
      docker exec "${PROJECT_NAME}-app" wget -qO- "http://127.0.0.1:${APP_PORT}/api/health" >/dev/null 2>&1 && healthy=0
    fi
    if [[ "$healthy" == 0 ]]; then
      if digest_requested; then verify_digest_container || return 1; fi
      log "verify OK (health 200)"
      return 0
    fi
    tries=$((tries + 1))
    sleep 3
  done
  log "verify FAILED: /api/health not healthy"
  compose ps
  exit 1
}

cmd_all() {
  if digest_requested; then validate_digest || return 1; fi
  cmd_environment
  cmd_directories
  cmd_start
  cmd_verify
}

case "${1:-}" in
  all)         cmd_all ;;
  environment) cmd_environment ;;
  directories) cmd_directories ;;
  start)       cmd_start ;;
  verify)      cmd_verify ;;
  *) echo "usage: bash deploy.sh {all|environment|directories|start|verify}"; exit 1 ;;
esac
