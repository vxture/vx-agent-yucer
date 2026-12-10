# 30 - 生产部署审批 runbook

## 规则（owner，2026-09-14）

部署必须 review：每一次到 production 的运行都停在 GitHub Environment
`production` 的门上，由 owner 本人（GitHub `stonesmoker`）在 GitHub 页面点击
Review deployments 批准。agent（Claude）可以调度、可以推 tag，**不得代为批准**
——`pending_deployments` API 用 owner 的 token 一样能批，这条禁令是流程规则，
不是技术限制，写在 `CLAUDE.md` 里让每个会话都读到。

## 哪些运行会停在门上

| 工作流 | 触发 | 停门的 job |
|--------|------|-----------|
| `deploy.yml` | 从精确发布 tag dispatch，填写成功的 `build_run_id` 和对应的 `release_tag`，版本为 `vX.Y.Z` | `Deploy <已核验版本> · <环境>`，在发布记录只读校验之后 |
| `db-init.yml` | dispatch `environment=production` | `db-init` |
| `env-update.yml` | dispatch `environment=production` | `env-update` |
| `rollback.yml` | dispatch `environment=production` | `rollback` |

四个工作流共用并发组 `deploy-production`，同一时刻只有一个在跑，不取消进行中的。
GitHub concurrency 不保证先进先出，且只保留一个 pending，因此每次明确调度一个发布。
普通 deploy 会对实际运行镜像做祖先检查，旧候选不能覆盖更新版本；有意降级使用 rollback。
`beta` 不设 reviewer 门（owner，2026-09-10），但同样需要显式选择成功构建。

## 在哪点

1. 通知：GitHub 给 required reviewer 发「Deployment review required」（站内 +
   邮件）。
2. Actions -> 该 run -> 顶部黄条「Review deployments」-> 勾 `production` ->
   可留 comment -> Approve and deploy，或 Reject。
3. 命令行只看不批：`gh run view <id>` 显示 `waiting`；
   `gh api repos/vxture/vx-agent-yucer/actions/runs/<id>/pending_deployments`
   显示 environment、reviewers、`current_user_can_approve`。

## 批准前核对（按工作流）

- **db-init（apply）**：`expected_sha` 等于 main 当前提交，且该提交的 PR 已合并、
  六个必需检查绿；PR 里有 twin 演练记录（应用数、二次 apply 为空操作、与全新
  库的 `pg_dump` diff、db 测试两库都过——见 `20-github-bootstrap-checklist.md`
  「twin 必须回放失败的运行」）；`bootstrap_through` 只在账本为空的第一次给；
  分清 `action=apply` 与 `verify`。
- **deploy（成功构建晋升）**：先完成该提交需要的 db-init；核对 prepare 摘要中的
  build run/attempt、release tag、完整 SHA、目标环境、双仓库和 manifest digest。
  填写的 `release_tag` 只用于显示与匹配，必须严格等于成功构建清单中的 tag；审批前
  和审批后都校验，不能通过它覆盖环境、提交或镜像。实际运行 ref 及完整 SHA 也必须
  等于 Build 的 tag 及提交；摘要标明 `refs/tags/<tag>@SHA` 发布控制器和已验证产物。
  生产版本只能来自 production tag，不能 override beta；选中构建必须成功且仍在 main
  历史上，tag 不得移动。artifact ZIP 自身 SHA256 与镜像 digest 分别核验，清单
  缺失、过期、重复或被修改即停止，不能自动选最近一次构建。owner 批准后在 SSH 前
  重验同一清单；Environment 的 `STACK_ROOT` / `PROJECT_NAME` / `APP_PUBLISH_PORT`
  与目标一致。构建重跑改变 attempt／artifact 时，必须重新执行 prepare 并由本人
  重新审批；不能只重跑 deploy job 复用原 prepare 输出。
- **env-update**：`mode=replace`（默认）要求 `ENV_FILE_BASE64` 是**完整**文件——
  它整体替换 `etc/.env`；`mode=patch` 只把 `ENV_PATCH_BASE64` 里的 `KEY=VALUE`
  行合并进主机上现有的文件，其余键不动（2026-09-14 加，因为没有能 ssh 到主机
  的操作机）。两种模式下只要 `ENV_PATCH_BASE64` 存在都会在最后叠加一次，所以
  过期的 `ENV_FILE_BASE64` 也不会把平台值冲回空白。`.env.prev` 会保留一份，坏
  值一步可退。核对：补丁只含要改的键，且不含 `POSTGRES_PASSWORD` /
  `DATABASE_URL`（改它们不会改数据库里的真密码）。
- **rollback**：`commit_sha` 是以前部署过的构建（镜像还在 GHCR / ACR）；数据库
  结构不回滚——增量不可逆，回滚只回滚应用镜像。

## 批准后看什么

- db-init：日志里 `[db-init] increments: N applied, M already recorded`，N 等于
  预期；可再 dispatch 一次 `action=verify` 看账本最新五条。
- deploy：确认 digest 拉取及容器身份核验、health 的 version/stage/gitSha/buildTime
  与清单匹配。成功后才更新主机 `VERSION` 和 `release-record.json`。失败保留上次
  成功记录；自动开或更新 `deploy-failure` issue，成功自动关。部署重试复用同一
  build run/attempt 和 digest，不触发 build 或重打 tag。
- 回填：账本高水位记入文档；生产 `.env` 有变动就同步 `ENV_FILE_BASE64`。

## Environment 配置（2026-09-14 收紧）

| 项 | 值 | 为什么 |
|----|----|--------|
| required reviewers | User `stonesmoker`（owner） | 唯一审批人 |
| prevent_self_review | off | 单人仓：触发者与审批人是同一个人，开了就没人能批 |
| wait_timer | 0 | 门是人，不是时间 |
| deployment branch policy | custom：`main`（branch）+ `v*.*.*`（tag） | deploy 从发布 v tag 调度；db-init／env-update／rollback 仍从 main 调度；其他分支 dispatch 到 production 会被拒 |
| can_admins_bypass | off | 管理员也不能绕过审批人列表；owner 本人就是审批人，不受影响 |

配置文件：`rebuild/production-environment.json`，应用与核对命令在
`rebuild/00-index.md`。核对：

```bash
gh api repos/vxture/vx-agent-yucer/environments/production --jq '{rules: [.protection_rules[] | {type, prevent_self_review, reviewers: [.reviewers[]?.reviewer.login]}], branch_policy: .deployment_branch_policy, can_admins_bypass}'
```

```bash
gh api repos/vxture/vx-agent-yucer/environments/production/deployment-branch-policies --jq '.branch_policies[] | "\(.type): \(.name)"'
```

## 已知边界

- `beta` 无门，按 owner 2026-09-10 的裁定。
- 这套门管的是**运行**，不管**合并**：`main` 的 ruleset 是 0 approvals，检查即门
  （`CLAUDE.md`）。
- `can_admins_bypass` 可以通过 REST PUT 设置（2026-09-14 已验证，随
  `rebuild/production-environment.json` 一起应用）；页面 Settings ->
  Environments -> production 上也能改，改完用上面的核对命令确认。

## 独立构建与部署操作

1. 精确 main 提交的必需检查通过后，推 `vX.Y.Z` 或 `beta-YYYYMMDD.N`。
2. 在 Actions 的 **build** 等待完成。它只构建、核验双仓镜像并扫描，不连接部署主机。
   Trivy 保持 report-only；执行成功不能解释为没有漏洞，SARIF 上传失败也会单独可见。
3. 记录 build run ID 和对应 tag；在 **deploy → Run workflow** 的 ref 选择器中选择
   **同一个发布 tag**，填写
   `build_run_id`、`release_tag`。
   或 `gh workflow run deploy.yml --ref <tag> -f build_run_id=<id> -f release_tag=<tag>`。
   列表标题显示 `Build <tag> · <环境>` / `Deploy <tag> · <环境> · build <id>`。
   Deploy 标题来自填写值，prepare 通过后，审批 job 标题与摘要使用已验证清单。
   Actions 列表的 ref 标记显示真实发布 tag；标题不用于替代 ref。
   工作流定义和两次控制器 checkout 都固定到该 tag 的完整提交，而非浮动 main。
   prepare 输出前和审批后记录／SSH 前，实际 ref 与 SHA 必须分别等于已验证 Build 的
   `refs/tags/<tag>` 和完整提交。原 tag 当前指向及 main 祖先关系仍逐次核实。
4. prepare 核验成功后按上述本人审批流程执行；失败时先处理具体校验错误。
5. 旧版合并工作流不产生新清单，不能直接作为此 deploy 的输入。历史回滚与 env-update
   保留旧 sha-tag 接口；常规新版本使用完整 digest，不回退到浮动 tag。

此入口仅对包含新工作流的后续发布 tag 生效。v0.1.180 及此前 tag 保留当时工作流；
需要重试旧独立部署时，在原有 deploy run 选择 **Re-run all jobs**，按原工作流重新
prepare 和本人审批；选定 Build／manifest 必须仍有效，并继续接受反降级校验。
不移动 tag、不为显示标签重部署，也不把新工作流的 ref guard 放宽成 main。
历史运行的 ref 标记不可事后修改。
