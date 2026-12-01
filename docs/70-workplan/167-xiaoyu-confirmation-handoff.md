# 167 — 小聿待确认交接与保存回执

状态：本批已随 `v0.1.159` 发布至生产，完整提交
`f46c5bbf979ea98050c2f4ef0f5a8a7024a4869b`。[PR #854](https://github.com/vxture/vx-agent-yucer/pull/854)
已合并，owner `stonesmoker` 本人批准 production Environment；
[部署 run 46578567087](https://github.com/vxture/vx-agent-yucer/actions/runs/46578567087)
于 2026-12-01 06:14:56 UTC（America/Los_Angeles：2026-11-30 22:14:56）完成成功。
线上健康身份与镜像提交已独立核实。本批没有 DDL 或部署配置变更，未重复生产 DB init。
原生页面直接保存与任务回执的联动仍未实现；生产持久业务保存和真实模型质量仍待验收。

## 用户问题与交互

用户反馈：小聿准备了两份修正表单，但需要人工确认的提醒埋在普通聊天文字中；没有直接接受、重做、已保存后核验的入口，也容易漏掉另一份修正。

- 在聊天输入区上方固定待确认卡，使用强调边线、图标、主操作及已保存计数。
- 每份表单一行；主操作集中查看本批修改，单行入口可独立查看。
- “接受并保存”先展示真实字段的原值与拟填值，再确认精确草稿版本。
- “重新调整”收集要求并显式发给小聿，保护人工字段；不覆盖未发送的输入框内容。
- “我已保存 · 检查”只重新读取服务端回执，不凭用户表述或模型文字认定成功。
- 页面重新获得焦点、恢复可见及可见状态下15秒轮询，自动核对真实回执；不会自动提交或调用模型。
- 全部当前草稿有可读保存回执后才出现继续入口。剩余项始终留在队列；来源过期时明确要求复核。

## 数据与执行边界

1. 私有表单自动同步仍不是业务保存。队列以taskId/formKey稳定排序，以当前draftId匹配save步骤及可读回执；旧草稿、publish回执、失败、撤权和不明响应均不计为保存。
2. 工作板执行清单与聊天交接共用一个读取快照及写锁。切任务中止旧请求；保存时冻结聊天发送及任务操作，重复点击不会重复授权。
3. 确认先同步本地编辑、重新读取当前任务，只有用户查看的相同草稿和表单才可提案；授权只含显式所选save步骤，使用ask_always与精确confirmedIds。
4. 已发起授权的同一快照发生响应中断后只查回执，不用再次提交判断结果；仅提案响应中断时，用户可以再次明确接受并复用服务端幂等提案。服务端重新准备可以收窄来源闭包，但不能更改已复核字段、基线、目标或来源版本。
5. 来源失效后仅保留不透明key/draftId以恢复计数；不恢复被拒绝的旧表单正文、标题或写权限。
6. 同批两个已有目标需要在首次写入前全部检查原始来源与版本；采用严格显式确认的原子save批次，任一失败全部回滚，业务写与真实回执在同一事务。不会改写旧来源版本来让第二项通过。
7. 多成果续接逐张核验所选回执，把全部成果关联到新的后续任务；旧授权不随新任务复制。

## 验证与预览

- `/handoff-preview`仅开发环境可用，共用实际卡片和修改对照原子组件，演示操作不调用模型或业务保存。
- 已通过桌面与390px浏览器走查：待确认、单项对照、1/2进度、2/2完成及继续入口；390px无横向溢出，正文与标题均14px。
- 纯状态投影16项、保存控制器16项、既有客户端21项通过；国际化、文案和DS字阶14项通过；域服务、原生表单、任务与导出调用守卫66项通过。
- 真实PG18／yucer_svc执行回归18/18通过、0失败／0跳过，包含两已有目标原子保存、后写失败全部回滚、任一来源外改零写、同grant并发与丢响应恢复、跨目标依赖拒绝、预算／权限／撤权、全部成果续接、单项两种API幂等以及100来源上限。日志：`/private/tmp/yucer-po01-visits-1m0euu4u/handoff-execution-final-v2.log`。HTTP边界3项通过。
- 类型检查、页面入口清单与新增源码ASCII检查通过；不将模拟预览当成真实模型质量或生产验收。

## 原页面保存限制

原生业务页面的直接保存尚未统一绑定task/draft/receipt，不能仅按名称找记录或事后补造执行回执。原页面手工保存后，检查入口会如实保留未核实状态。后续可按模块把带xyTask/xyForm的原生保存接入现有执行事务；需先核对人工编号、字段契约和业务权限，不能无条件替换所有原生保存分支。

当前批次不含DDL或部署配置变更，无需重复生产DB init；发布检查发现既有间接依赖漏洞后，追加最小安全升级。发布范围含此前已审阅的讨论焦点图标对齐修正。按feature PR、六必需检查及CodeQL、实际Sonar质量分析、squash main、精确提交复核、版本镜像构建与production Environment本人审批执行；代理不得代批。


## 发布前检查

2026-11-30（America/Los_Angeles）用户明确要求推进上线。最终审阅修复了提案响应中断后无法再次明确接受的可用性问题，16项控制器回归通过；未发授权前可复用幂等提案，未知授权响应仍只读恢复。独立11项静态检查全部通过（类型、88页面／77槽位、文档编号、DDL原文件／授权／150表、端口、stack-root、错误信封、SCA一致性、diff）；供应诊断Python29项及Node19项通过。回执：`/private/tmp/yucer-handoff-release-checks-xqampgu_/summary.json`和`/private/tmp/yucer-handoff-release-checks-xqampgu_/supply-summary.json`。最终 PR 质量门及生产回执见下节。

PR #854首轮检查：正式构建、CodeQL、静态／密钥检查通过；安全门发现cross-spawn7.0.6命中Critical GHSA-ghv9-86vm-4v8m，增加窄范围pnpm override并按包管理器生成锁文件，实际升级至7.1.2，未改OSV例外或门槛。单元门发现重复import和页面清单数量仍为87，两处均按真实代码／88页面修正；不把首轮失败记为通过。最终 head 已完整重跑通过，结果见下节。

第二轮head4f80c774的六必需检查与CodeQL均通过：单元统计4448项（3878通过／570数据库条件跳过／0失败），独立数据库572/572、0跳过。实际Sonar门发现共享执行Provider两处finally中的return（S1143）；已改为正向条件包裹收尾动作，保留任务／请求身份检查及写锁清理。该轮新增覆盖98.5%、重复0%、漏洞／热点0，但可靠性D，不能将扫描job成功描述为质量门通过；修正后的精确 head 结果见下节。


## 正式发布与验收回执

### 最终 PR 与主分支

- [PR #854](https://github.com/vxture/vx-agent-yucer/pull/854) 最终 head 为
  `62e6ebbaceab7f694825b955084823dad6030aa2`，六个必需检查及 CodeQL 均成功。
  实际 Sonar PR 门为 OK，分析 commit 完整匹配；可靠性、安全性、可维护性均为 A，
  新增覆盖率 98.4%、新增重复 0%，新增 BUG、漏洞、安全热点均为 0，保留 35 个
  CODE_SMELL。不能把这些维护项记为零，也不能用 scanner job 成功代替实际质量门。
- PR 于 2026-12-01 04:44:29 UTC 合并为
  `f46c5bbf979ea98050c2f4ef0f5a8a7024a4869b`，合并后的树与最终 PR 完全一致。
  精确 main 的 [CI run 46577917146](https://github.com/vxture/vx-agent-yucer/actions/runs/46577917146)、
  [CodeQL run 46577917223](https://github.com/vxture/vx-agent-yucer/actions/runs/46577917223)
  和 [secret-scan run 46577917177](https://github.com/vxture/vx-agent-yucer/actions/runs/46577917177)
  均成功；六必需检查全部通过。单元统计 4448 项：3878 通过、570 项数据库条件跳过、
  0 失败；独立数据库测试 572/572、0 失败、0 跳过。镜像来源 15 项、供应探针 Node
  19 项和 Python 29 项通过。
- main 的实际 Sonar 分析 ID 为 `2d9fc34f-3be8-4157-80d7-18c3645dac46`，revision
  完整匹配发布提交。质量门仍为 ERROR：2026-08-15 previous_version 存量基线下可靠性 E、
  安全性 C，覆盖 91.6%、新增重复 1.1%、热点已审阅 100% 通过。相对发布前 main
  `13c14913` 的 issue key 比对仍为 5 BUG／11 漏洞，新增与移除均为空，待审热点 0；
  不宣称 main Sonar 全绿，历史问题继续按 #684 跟踪。

### 镜像与生产部署

- 标签 `v0.1.159` 指向完整发布提交，镜像构建 job `142407134652` 成功。
  GHCR 的 `v0.1.159` 与 `sha-f46c5bb` 两标签经过实际 registry manifest／config 读取及
  摘要校验，manifest digest 均为
  `sha256:52c726bcf10f0ee4409ed1f15f5143991998d163db18ad112d9bccc5a96fc9ea`，
  config digest 为
  `sha256:4d92924f6c3119fb51bf68de62c68183c1d2176a0ee902f66cd28eb152dc6d2f`。
  身份为 `APP_VERSION=v0.1.159`、`GIT_SHA=f46c5bbf`、
  `BUILD_TIME=2026-12-01T04:50:12Z`、`DEPLOY_STAGE=production`，linux／amd64。
- ACR 两标签推送完成由实际构建日志取证。生产主机实际拉取 ACR `sha-f46c5bb`，
  部署日志的 digest 与上述 manifest 一致；ACR 证据是推送／主机拉取日志，
  不声称直接读取了 ACR registry manifest／config。
- approval API 记录 production 由 `stonesmoker` 批准，pending deployments 为空；
  代理未代批。deploy job `142409428127` 于 06:14:01 UTC 开始、06:14:56 UTC 成功结束，
  run 为 completed／success。日志在 06:14:54 UTC 两次记录 `verify OK (health 200)`。
- 独立健康响应时间 `2026-12-01T06:17:33.918Z`：`status=ok`、`service=yucer-app`、
  `product=yucer`、`version=v0.1.159`、`gitSha=f46c5bbf`、`stage=production`、
  `buildTime=2026-12-01T04:50:12Z`，与发布标签和镜像身份一致。

本批证据目录：`/private/tmp/yucer-handoff-release-1u4xki2b/`。关键文件为
`pr854-62e6ebba-sonar-summary.json`、`main-f46c5bbf-sonar-summary.json`、
`v159-ghcr-provenance.json`、`v159-registry-push-proof.json`、
`v159-deploy-approvals.json`、`v159-deploy-observed-independent.log` 和
`v159-final-deploy-evidence-independent.json`。

### 保留的验收与后续范围

上述证据确认代码质量、构建、部署、镜像身份和只读运行健康，不等于生产持久业务保存或
真实模型成果质量已验收。原生业务页面的直接保存尚未与协作任务回执统一绑定，不能把
“我已保存”或普通聊天文字当成保存成功证明。开发预览仍仅模拟交互结果。

本次上线后用户另报板块切换时的会话问题，正在独立本地修正与走查；不属于 `v0.1.159`
已发布内容。该后续变更尚待用户评审及明确发布方向，不因本次已批准而自动创建新标签。
