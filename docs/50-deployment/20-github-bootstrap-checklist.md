# GitHub bootstrap checklist - yucer

One-time GitHub setup for this product repo (`vxture/vx-agent-yucer`).
Code-external, owner action. Authority: `140-repo-governance-standard.md`
section 1 / section 6 and `product_240_repo-template.md` section 2.8.

## BEFORE the first push - regenerate the lockfile

- [ ] Run `pnpm install` on a host that has Node 22+ and a `NODE_AUTH_TOKEN` with
      `read:packages`, then commit the updated `pnpm-lock.yaml`.

`portals/app/package.json` declares `@vxture/design-system@^9.0.4`, but
`pnpm-lock.yaml` has not been regenerated for it - the lockfile entry needs the
registry-issued `integrity` hash and signed tarball URL, which cannot be
hand-written. Until this runs, `pnpm install --frozen-lockfile` fails, which
takes down **two of the five required checks** (`build` and `test-coverage`,
`.github/workflows/ci.yml`) and the Dockerfile deps stage.

## Repo bootstrap - do these now

- [ ] Create the repo PUBLIC (dev-phase repos are public; 140 section 2). A
      public repo defaults to all-rights-reserved - ship no LICENSE file and no
      `license` field (public != open source); clean any stray open-source marker.
- [ ] Enable GitHub secret scanning + push protection (repo Settings) - free and
      fully available on a public repo, and the primary defense now that there is
      no private fallback.
- [ ] ORDER MATTERS (empty repo): first-push `main` and let CI run once so the
      required checks are produced, THEN apply the ruleset. Applying a restrictive
      ruleset before the first import blocks that import.
  - [ ] `git push -u origin main` (establishes `main`, triggers first CI run).
  - [ ] Confirm the five checks appear and go green: `quality-gate` / `build` /
        `test-coverage` / `audit` / `gitleaks`.
  - [ ] Apply the ruleset:
        `gh api repos/vxture/vx-agent-yucer/rulesets --method POST --input docs/50-deployment/rebuild/main-ruleset.json`
  - [ ] Verify: `gh api repos/vxture/vx-agent-yucer/rulesets` shows a branch
        ruleset whose required checks include the five contexts.
- [ ] Provide `NODE_AUTH_TOKEN` with read access to GitHub Packages so CI can
      resolve the `@vxture` scope. This repo DOES have a published-package
      dependency (`@vxture/shared`, inherited from the template), so unlike a
      bare governance shell this step is REQUIRED for `build` / `test-coverage`
      to pass.

## Deployment (batch 4) - PROD ONLY on worker02

Deploys are **production only** on **worker02** (in the tailnet, non-VPC -> GHCR
primary + ACR fallback), stack root `/srv/md0/yucer`. The workflows
(`deploy`/`build`/`rollback`/`db-init` + the `tailnet-ssh-connect` action) are
inherited from the template and already infra-verified there. The deploy layer
reads the product code from the `PRODUCT_CODE` repo variable, falling back to the
literal the instantiate script wrote (`yucer`).

### Repo configuration

- [x] `PRODUCT_CODE` repo variable = `yucer` (verified 2026-09-10, `gh variable list`).
- [x] `APP_PUBLISH_PORT` repo variable = `4060` (the platform port registry
      assigned yucer the L3 block `4060-4069` on 2026-09-10: prod `4060`,
      beta `4061`). Rule R3 makes the code fallback, compose, Dockerfile and
      `.env.example` the same number; `5000/5001` were self-assigned before
      registration and are gone.
- [x] `production` GitHub Environment + Required reviewer (deploy pauses until
      approved). Verified 2026-09-10: one protection rule on `production`. No
      `beta` (prod only) - see "No beta lane" below before cutting a `beta-*` tag.
      2026-09-14 (owner: 部署必须 review, 本人在 GitHub 上点击审批): deployment
      branch policy `main` + `v*.*.*`, admins cannot bypass, self-review stays
      allowed; an agent never approves. `30-deploy-review-runbook.md`,
      `rebuild/production-environment.json`.
- [ ] Host secrets for worker02: `DEPLOY_HOST` = `vx-worker-02` (tailnet
      MagicDNS), `DEPLOY_USER`, `DEPLOY_PORT` = `22`. Verified 2026-09-10: the
      `production` environment holds `DEPLOY_HOST` and `DEPLOY_PORT` (values not
      readable from here); `DEPLOY_USER` is NOT there and must be added unless
      the org shares it.
- [ ] Domain `yucer.vxture.com` created and resolving (shared edge -> worker02
      at the assigned port). 2026-09-10: resolves to `198.18.0.5` (a benchmark
      range address, not a public edge) - confirm that is the intended tailnet
      / edge mapping before relying on it.
- [ ] Org-level shared credentials shared to this repo: `NODE_AUTH_TOKEN`,
      `ALIYUN_ACR_USERNAME/PASSWORD`, `TAILSCALE_OAUTH_*`; org vars
      `ALIYUN_ACR_REGISTRY/NAMESPACE`, `VXTURE_NPM_REGISTRY`,
      `TAILSCALE_OAUTH_CLIENT_TAG`. Not verifiable without `admin:org`; the repo
      level holds none of them, and `build.yml` fails fast on an empty
      `ALIYUN_ACR_REGISTRY` (`test -n`). An org admin checks with
      `gh api orgs/vxture/actions/variables` / `.../secrets` and the
      `selected_repositories` of each.
- [x] `ALIYUN_ACR_NAMESPACE` REPO variable = `vx-agentstudio` (owner,
      2026-09-09). A repo variable shadows the org one of the same name, and
      this product's images live in the 阿里云容器镜像服务 namespace
      `vx-agentstudio`, not the org default. It was `vx-foundation` from the
      2026-08-29 bootstrap until the owner corrected it; nothing had deployed
      in between. Verify with `gh variable list`.

### Secret values the owner must supply

- [ ] `DEPLOY_SSH_KEY` - a private key authorized on `vx-worker-02`
      (+ optional `DEPLOY_KEY_PASSPHRASE`).
- [ ] `DEPLOY_KNOWN_HOSTS` - `ssh-keyscan -p 22 vx-worker-02` from a trusted
      network (fail-closed; no TOFU).
- [ ] `ENV_FILE_BASE64` - base64 of the yucer `.env` (domain `yucer.vxture.com`,
      DB `vxturebiz_yucer_prod` / role `yucer_svc`, plus the OIDC/webhook/job
      secrets). The skeleton with every supported key is `.env.example`, produced
      by `node scripts/init/instantiate.mjs yucer` (regenerate with `--dry-run`).
- [ ] SSH `vx-worker-02` once: create `/srv/md0/yucer`, confirm GHCR/ACR login.
      2026-09-10: no `yucer-app` package exists on GHCR yet - nothing has ever
      been built, which is consistent with no deploy having run.

### Verification, 2026-09-10 (owner: 首先需要确认发布规划、目录、产品代码、主机是否符合预期)

Current release flow: release tag starts **build only**. After a successful run,
dispatch `deploy.yml` from that release tag with its successful `build_run_id` and matching
`release_tag`; production still requires the owner's GitHub approval. The historical
bootstrap observations below describe
the original combined flow; current operations follow `30-deploy-review-runbook.md`.

What the original workflows did on a `v*.*.*` tag, read off `deploy.yml` /
`build.yml` / `db-init.yml` / `docker-compose.yml` rather than assumed:

| Item | Value | State |
|------|-------|-------|
| product code | `yucer` (`PRODUCT_CODE`, fallback literal) | verified |
| host | `vx-worker-02` via `tailnet-ssh-connect` (action present) | secret set, value unverified |
| directory | `/srv/md0/yucer` (`stack_root` in deploy.yml) | fixed in workflow; host bootstrap unticked |
| compose project / containers | `yucer` / `yucer-app`, `yucer-redis`, `yucer-db` | from compose |
| image | `ghcr.io/vxture/yucer-app` primary, `<ACR>/vx-agentstudio/yucer-app` fallback | namespace verified; registry var org-level, unverified |
| port | `4060:4060` (`APP_PUBLISH_PORT=4060`) | verified |
| database | `vxturebiz_yucer_prod`, role `yucer_svc`, structure via `db-init.yml` only | workflow verified; never run |
| domain | `yucer.vxture.com` | resolves to `198.18.0.5`; mapping unconfirmed |
| trigger | `v*.*.*` -> `production`, paused on the reviewer; `beta-*` -> refused | verified |

Still missing before a `v*` tag can succeed: `DEPLOY_USER`, `DEPLOY_SSH_KEY`,
`DEPLOY_KNOWN_HOSTS`, `ENV_FILE_BASE64` on the `production` environment; the
org-shared credentials and vars; the host directory; the domain mapping.

### Beta lane (wired 2026-09-10; owner: 接通 beta 通道, /srv/md1 on worker02)

Two tiers on ONE host, told apart by the compose project name and the stack
root; the same image serves both.

| | production | beta |
|---|---|---|
| tag | `v*.*.*` | `beta-*` |
| GitHub Environment | `production` (required reviewer) | `beta` (no reviewer) |
| stack root | `/srv/md0/yucer` | `/srv/md1/yucer` (second array) |
| where that is set | Environment variable `STACK_ROOT` on `production` | Environment variable `STACK_ROOT` on `beta` |
| compose project / containers | `yucer` / `yucer-app`, `-redis`, `-db`, net `yucer-net` | `yucer-beta` / `yucer-beta-app`, `-redis`, `-db`, net `yucer-beta-net` |
| published port | `4060` | `4061` (from the stack's own `etc/.env`) |
| database | `vxturebiz_yucer_prod` | `vxturebiz_yucer_beta` |
| OIDC client | `yucer` | `yucer-beta` |
| db-init / rollback | `-f environment=production` | `-f environment=beta` |

The current route is derived from the selected build's verified release tag in `deploy.yml` prepare. EVERYTHING
ELSE THE PIPELINE NEEDS IS READ FROM A GITHUB LAYER, never a literal (owner,
2026-09-10: 对照 GitHub 全套多层密码和变量，提供了你不用就是严重错误); the deploy job
refuses to run without any of them, naming the missing one and its layer.

| Value | Layer | Name | production | beta |
|-------|-------|------|------------|------|
| product code | repo var | `PRODUCT_CODE` | `yucer` | same |
| image namespace on ACR | repo var (shadows the org's) | `ALIYUN_ACR_NAMESPACE` | `vx-agentstudio` | same |
| published port | repo var, Environment var shadows | `APP_PUBLISH_PORT` | `4060` (repo) | `4061` (Environment) |
| stack root on the host | Environment var | `STACK_ROOT` | `/srv/md0/yucer` | `/srv/md1/yucer` |
| compose project | Environment var | `PROJECT_NAME` | `yucer` | `yucer-beta` |
| ACR registry (public) | org var | `ALIYUN_ACR_REGISTRY` | shared | shared |
| ACR registry the host pulls from | Environment var, optional | `ACR_PULL_REGISTRY` | unset -> public | unset -> public; a VPC host sets it to the org's `ALIYUN_ACR_INTERNAL_HOST` |
| npm registry for `@vxture/*` | org var | `VXTURE_NPM_REGISTRY` | shared | shared |
| tailnet tag | org var | `TAILSCALE_OAUTH_CLIENT_TAG` | shared | shared |
| GHCR namespace | context | `github.repository_owner` | `vxture` | same |
| host, user, port | Environment secrets | `DEPLOY_HOST` / `DEPLOY_USER` / `DEPLOY_PORT` | set | set |
| SSH key, passphrase, known hosts | Environment secrets | `DEPLOY_SSH_KEY` / `DEPLOY_SSH_KEY_PASSPHRASE` / `DEPLOY_KNOWN_HOSTS` | set | set |
| the stack's `.env` | Environment secret | `ENV_FILE_BASE64` | missing | missing |
| an overlay of keys for the stack's `.env` | Environment secret, optional | `ENV_PATCH_BASE64` | set 2026-09-14 (the platform-issued OIDC / webhook values) | unset | `env-update.yml mode=patch` upserts only these; both modes lay it on top last |
| registry / tailnet / npm credentials | org secrets | `ALIYUN_ACR_USERNAME` / `_PASSWORD`, `TAILSCALE_OAUTH_CLIENT_ID` / `_SECRET`, `NODE_AUTH_TOKEN` | shared | shared |

The deploy directory is always `<STACK_ROOT>/deploy` and is rsync --delete'd on
every deploy; there is no override, because one pointed at the stack root
would wipe `etc/` and `data/`. The published port is passed by CI from the
variable, so the stack's `.env` does not carry it. The container port stays
the registry allocation baked into the image (rule R3).

- [x] `beta` GitHub Environment, no reviewer (created 2026-09-10 by API).
- [x] Environment variables (2026-09-10): `STACK_ROOT`, `PROJECT_NAME` and
      `APP_PUBLISH_PORT` on `beta`; `STACK_ROOT` and `PROJECT_NAME` on
      `production`. `gh variable list --env <name>` shows them.
- [ ] Secrets on the `beta` Environment: `DEPLOY_HOST` = `vx-worker-02`,
      `DEPLOY_USER`, `DEPLOY_PORT` = `22`, `DEPLOY_SSH_KEY`, `DEPLOY_KNOWN_HOSTS`
      (same host as production - GitHub cannot share environment secrets, so
      they are entered twice), and `ENV_FILE_BASE64` for the BETA `.env`:
      `NEXT_PUBLIC_APP_ENV=beta`, `POSTGRES_DB=vxturebiz_yucer_beta`, `DATABASE_URL=...@yucer-beta-db:5432/vxturebiz_yucer_beta`,
      `OIDC_CLIENT_ID=yucer-beta`, and the beta app URL - the beta DOMAIN is
      not decided in this repo; `.env.example` carries the prod one only.
- [ ] Register the `yucer-beta` OIDC client on the platform (10-platform-registration-checklist).
- [ ] SSH `vx-worker-02` once: create `/srv/md1/yucer`, confirm the array is
      mounted there and writable by `DEPLOY_USER`.
- [ ] First beta release: `git tag beta-YYYYMMDD.1 <sha> && git push origin beta-YYYYMMDD.1`
      (builds only; dispatch `deploy.yml` on that exact tag with its successful `build_run_id`
      and matching `release_tag=beta-YYYYMMDD.1`, no reviewer gate), then
      `gh workflow run db-init.yml -f environment=beta -f action=apply -f confirm=yes -f expected_sha=<sha>`
      for the structure. Order for a fresh stack: deploy first (it creates the
      db container the DDL runs in), db-init second, then the app reconnects.
- [ ] Liaison: the template (`vx-agent-vxtpl`) is prod-only; carry this route
      back to it, or the next instantiated product loses it.

### Release

- [ ] DB structure first, via `db-init.yml` (`confirm=yes` + `expected_sha`) -
      never through the deploy chain. For yucer this applies the three-part
      baseline (34 tables across 8 schemas) plus
      `incr/0001_seed_authz_catalog.sql` (the role/permission catalog seed).
- [ ] Release: push the exact release tag -> successful standalone build -> dispatch
      deploy on that exact tag with its successful `build_run_id` and matching `release_tag`
      -> owner approves `production`.


## db-init 的账本（ADR-032，2026-09-10）

db-init 不再每次全量重放 DDL。它先应用 `deploy/database/ddl/ledger.sql`（建
`yucer_meta.applied_ddl`），然后：账本里没有 `baseline` 才跑 00 / 97 / 98；每个增量
只在账本里没有时应用，应用后记账。远端脚本是仓库文件 `deploy/db-init-remote.sh`，
本地可用 `DB_URL=postgres://... bash deploy/db-init-remote.sh` 演练。

**账本之前的老库只需一次 bootstrap**：账本为空但基线已在时，db-init 拒绝执行，
直到传入 `bootstrap_through=NNNN`（该库已应用到的最后一个增量），此时把 baseline
与 0001..NNNN 记为已应用（`applied_by = bootstrap`），再从 NNNN+1 起正常应用。
账本已有记录时再传该参数会被拒绝。

```bash
gh workflow run db-init.yml -f environment=production -f action=apply -f confirm=yes -f expected_sha=<sha> -f bootstrap_through=0052
```

`action=verify` 会打印账本行数与最近五条。

**DDL 随运行走**：db-init 把 `expected_sha` 那次检出的 `deploy/database/ddl` rsync 到主机
`<STACK_ROOT>/db-init/<sha>/`，对着它运行；不再依赖上次发布 rsync 到 `<STACK_ROOT>/deploy`
的那份，结构变更不必等发布。

### twin 必须回放失败的运行（2026-09-14）

演练 0055-0067 前按记忆配方搭 twin：32d7320 的 DDL 空库全跑（生产 run 1），
2e16cdd 的脚本 `BOOTSTRAP_THROUGH=0052`（run 3）。这样搭出来的 twin 与 HEAD
全新库**完全一致**，什么也测不出。把 09-10 18:55 那次**失败的** run 2 也回放
（baseline 重跑、97 重跑、98 跑到 `account.industry` 死掉）之后，357 个 db
测试败 7 个，`pg_dump --schema-only` 对比全新库只差 GRANT：

- `yucer_core.account` 的 15 个列级 UPDATE 全没了——98 的 `REVOKE UPDATE` 跑了，
  再授权的那条死在 `industry`（0040 已删该列）；0006/0024/0025/0035/0040 各自
  加的授权一并被 REVOKE 带走。生产从那天起 service role 改不了任何客户字段。
- `local_authz.member.scope`（0022）的 UPDATE 丢了。
- 五张只 SELECT+INSERT 的表多了 DELETE：97 的 `GRANT ... ON ALL TABLES` 在重跑
  时才够得着增量建的表。

结构、约束、索引零差异。修复是 `incr/0068`（纯授权，全新库上是空操作）。
同一次对比还发现 `incr/0051` 在生产应用后被 PR #244 原地改过（根节点
`hq` -> `headquarters`），账本只应用一次，生产模板表仍是旧值；`incr/0069`
是那次改动本该有的形态（TD-028 登记了缺口）。**两条规矩**：twin 要把失败的
运行也回放；演练前跑 `git diff <生产账本记录的 sha> HEAD --
deploy/database/ddl/incr/` 查已应用的增量有没有被改过。

## 设置路径型的 secret / variable：一律走 stdin（2026-09-10）

移植自 vx-agent-tenderforge 的真实事故：在 Windows 的 Git Bash 里执行
`gh variable set STACK_ROOT --env production --body '/srv/md0/x'`（或 `gh secret set ... --body`），
MSYS 的路径转换会把这个实参改写成 `D:/Program Files/Git/srv/md0/x` 再交给 `gh.exe`，存进去
的就是这个值——而它在 Linux 上是一个**合法的相对路径**，`mkdir -p`、rsync、compose 断言、
远端第一次 `cd` 全部一致地成功，直到某个脚本从已经切进去的目录再解析一次才失败，报出来的
错离病因已经很远。做成 secret 的话连诊断都看不见：日志里全是 `***`。

**任何看起来像文件系统路径的值**（`STACK_ROOT` 是目前唯一一个），一律走 stdin，不用 `--body`：

```bash
printf '%s' '/srv/md0/yucer' | gh variable set STACK_ROOT --env production
```

`deploy/assert-stack-root.sh` 是这个值唯一的报错面：四个使用点（deploy / db-init / rollback /
env-update）在任何远端命令之前都会先调它——非空、无反斜杠、无冒号、以 `/` 开头、不以 `/`
结尾。`scripts/guardrails/check-stack-root-guard.mjs`（CI 的 `static-checks` 必需检查之一）
既跑真实事故的那个值验证脚本本身拦得住，也扫四个工作流确认都真的调用了它。
