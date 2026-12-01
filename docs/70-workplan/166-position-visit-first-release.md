# 166 阵地拜访工作板首轮正式版本

状态：拜访首轮正式版本及同批表单字号修正已发布至生产，当前版本 `v0.1.158`，
提交 `9b78f8a8b50f6d13e374dc83ba01d08700744b3b`。owner 已批准本批数据库、
首发应用及修正应用的 production Environment；修正应用于 2026-12-01 02:36:34 UTC
（America/Los_Angeles：2026-11-30 18:36:34）成功。0148／0149 在首发前已应用，
v158 无业务或 DDL 变化，未重复执行 DB init。签入只读界面及生产字号复验已完成；
持久写入闭环及真实模型成果质量仍待验收。本批范围及未完成项以下文为准。

## 本批交付边界

保留已审阅的准备页面规范，接入同一 `/copilot?visit=` 协作空间，不新增顶层导航。
五个环节沿用固定 56px 通用页头、四字阶段名称、独立标题与内容卡片、14/400
正文、16/500 板块标题、14/500 卡片标题和 12/400 元数据。人员头像为 1lh；
项目和预期有统一图标。准备四标题保持用户原文，不改成抽象功能分类。

真实服务包含：稳定拜访编号、单客户多商机目标范围、逐目标预期、准备草稿及确认
快照、实际参会人、一次原始反馈、追加更正、独立智能准备／复盘报告、逐块选择
沉淀、内部行动安排与结果、下一轮独立草稿、正式 Markdown 下载和客户／商机回查。
沉淀的是经用户确认的业务资料，不直接覆盖预算、阶段、角色或客户承诺。

文字材料支持 UTF-8 TXT／Markdown，24KB／8000字符，先预览、再明确选入反馈，
最后随反馈保存。PDF／DOCX 原件与页段解析、实际 PDF 成果导出、对客选段版本、
价格／方案／报价交接、取消／撤回／行动更正及今日节奏投影仍未实施。本批不得
标记 PO-01 至 PO-09 全部完成，也没有“90%智能覆盖”的实测结论。

## 数据与权限

- 0148：D4 拜访、版本、按单范围、反馈源、回执、行动及行动结果。
- 0149：正式智能报告与明确沉淀回执；来源快照和报告内容不可更新。
- 读写分别使用现有 `account.view`／`account.interaction.record`，商机始终通过
  当前 session 的 scoped pipeline store 验证；多单原文要求完整范围可读。
- 同客户、同工作区、确认基准不可回写、反馈源唯一、精确版本和请求幂等既由
  服务验证，也由数据库外键、触发器、唯一键和列权限保证。
- 模型准备／复盘使用注册能力 `account.visit.prepare`／`account.visit.review`，
  映射既有 `account.manage` 档位，使用 drafting profile，不扩增19项商业功能。
- 正式模型调用建立独立会话，只投影已保存业务来源；私聊、私有记忆和普通任务
  导出内容不进入正式成果。模型前后刷新源和权限，变化则拒绝发布当前结果。
- 输出以版本化原子块表示目标准备／目标对照，逐字引用对应来源；探索不评分，
  反馈不足不假定目标已达成。模板是组件，不使用 HTML／任意 JSON 执行器。
- 当前普通协作对话继续使用既有任务会话。工作板支持明确环节快捷入口；自由
  对话自动提议结构化拜访编辑仍待正式契约，不以关键词模拟智能改写。

## #802 计划修正

经营计划按当前时间读取有效记录，季度优先年度；历史和未来保留并独立回查。
同有效范围别名歧义显式拒绝，编辑／关闭／恢复绑定用户实际看到的精确目标版本，
父客户事务锁及全部字段指纹防止覆盖。年度预算按明确年度与来源计划读取，不受
季度当前计划选择影响。

## 验证与发布记录

已按 PR→六必需检查→squash main→main 检查→DB 先于应用的流程完成生产发布。
`production` Environment 的数据库和应用部署均由 owner 在 GitHub 亲自批准；
代理未批准、未绕过，也未创建 beta 替代生产关口。部署成功和业务验收分开记录。

### 本地与持续集成验证

- 最终原文件在独立 PostgreSQL 18 上验证：fresh 完整 150 项；从 0147 基线升级
  追加 0148／0149 共 2 项；再次执行 0 applied／150 recorded。两库 schema-only
  dump（含外键、触发器和授权）SHA256 同为
  `4e6c4ece3b44e0eeacc674f3b3a1ac2f03717b6bab9af144b702e0828bbf9b1a`，diff=0。
- 两库完整数据库测试各 564/564，无失败、无跳过；最终反馈有效集合修补后，90 项
  相关单元、3 项服务角色新流程及 14 项旧 FieldStore 数据库回归通过。应用连接
  使用 `yucer_svc`。开发过程中曾有两项清单预期失败，已修复并以最终完整重跑替代。
- 最终 main 提交 `9b78f8a8b50f6d13e374dc83ba01d08700744b3b` 的
  [CI run 46559964830](https://github.com/vxture/vx-agent-yucer/actions/runs/46559964830)
  已完成成功：单元统计 4408 项，3846 通过、562 项数据库条件跳过、0 失败；独立
  数据库测试 564/564、0 跳过、0 失败。镜像复用 15 项、供应探针 19 项、Python 29 项
  通过。六个必需检查、CodeQL run 46559964701 和 secret-scan run 46559964808
  均成功。无业务 DDL 变化，修正批未重复本地数据库测试或生产 DB init。原始
  回执见 QA 目录 `main-9b78f8a8-quality-summary.json`。
- 类型、150 表 DDL／Prisma、增量授权、错误信封、文档编号、端口和 diff 检查通过。
  页面清单覆盖 87 页面、77 并行槽位，0 错误；隔离生产构建通过。
- 隔离正式页面已走查客户登记进入拜访、外部参会人、逐目标预期、日期、反馈保存、
  冲突刷新保留未存原文、行动与结果、下一轮独立 ID 草稿、正式 Markdown 下载。
  已修复共享路由双助手／画布零宽，以及首次创建立即导航导致旧 revision 覆盖确认
  结果；末轮复验准备确认、首次反馈保存及 390px 反馈／行动切换通过。
- 独立业务审阅修复了无基准复盘导出误用事后确认／草稿目标，以及重放沉淀回执
  未重验完整来源 scope 的问题。仍有权读取历史发表资料时复用原回执，不重复发表。
- 智能契约、来源隔离与服务回归使用可控模拟 Atlas，只证明契约和异常边界。
  本地未配置 Atlas／S2S，未调用替代模型绕过产品路由；真实模型质量单列待验收。

本地数据库回执在 `/private/tmp/yucer-po01-visits-1m0euu4u/schema-parity.json`。
最终迁移原文件 SHA256：0148 为
`7596852d5010b6654c511c81ab226372078c2f1b2d07d1921abbf2f7b6469b96`；0149 为
`9a8f21ab79e9fdd5bbebfd3bf76261898c3750d28542475ebfdf975635834bad`。

### PR 与质量分析

[PR #850](https://github.com/vxture/vx-agent-yucer/pull/850) 合并为
`ceda9dc06acb00bc13de47a8df13582fdb5cd38b`；后续
[PR #851](https://github.com/vxture/vx-agent-yucer/pull/851) 修复四处显式字符串排序，
并收敛中立的拜访展示组件，合并为首发 v157 提交 `dde026c5`。未修改质量门、覆盖排除
或冻结后的 DDL。日期、目标、人员头像及样式共享后经浏览器复查，样例仍仅由
development 预览导入。

PR #851 最终 head `a681cc67cf653218a92ee4709518860f0311a548` 的外部 Sonar 门
为 OK：新增覆盖 94.3%，新增重复行 0／0.0%，新增 BUG、漏洞、安全热点均为 0；
可靠性、安全性、可维护性均为 A。剩余 9 项为 CODE_SMELL。

随后 [PR #852](https://github.com/vxture/vx-agent-yucer/pull/852) 仅修正表单字号契约，
最终 head 为 `0397a8d49e5e8ca40621745224fda8f1783563b3`；六个必需检查和 CodeQL
均成功，外部 Sonar 门为 OK：新增 BUG、漏洞、CODE_SMELL、安全热点均为 0，
新增重复行 0／0.0%，可靠性、安全性、可维护性均为 A。新增可覆盖执行行 0，
API 未提供新增覆盖率，不填写 100%。该 PR 合并为本次 v158 提交 `9b78f8a8`。

main 精确提交的公开分析编号为 `bf60f9ed-7249-4125-8801-7b5437623871`，revision
完整匹配 `9b78f8a8b50f6d13e374dc83ba01d08700744b3b`。外部 Sonar 门仍为 ERROR：
previous_version 基线从 2026-08-15 起算，可靠性 E、安全性 C、可维护性 A；覆盖
91.6%、重复 1.1%、热点已审阅 100% 通过。相较首发 v157 的 `dde026c5`，未解决
BUG／漏洞新增及清除 issue key 均为空，仍为 5 个 BUG／11 个漏洞，待审热点 0。
不能记为“main Sonar 全绿”，历史问题仍需后续治理。证据为 QA 目录的
`main-9b78f8a8-quality-summary.json`、`main-9b78f8a8-sonar-dde-comparison.json`
及 `pr852-0397a8d4-quality-summary.json`。

### 生产数据库与首发 v157 记录

- [DB run 46523234284](https://github.com/vxture/vx-agent-yucer/actions/runs/46523234284)
  经 owner 批准后，使用提交 `dde026c5970c649160eb3cc0406cb7f7e0de4e36` 的原始
  0148／0149；2026-12-01 01:30:26 UTC 日志明确记录
  `increments: 2 applied, 148 already recorded`，run 已完成成功。这是生产迁移
  记录，与前述本地迁移演练分别取证。
- [应用 run 46553956279](https://github.com/vxture/vx-agent-yucer/actions/runs/46553956279)
  经 owner 批准，于 2026-12-01 01:42:51 UTC 部署成功。构建提交为完整
  `dde026c5970c649160eb3cc0406cb7f7e0de4e36`，buildTime 为
  `2026-12-01T01:31:16Z`。
- GHCR 的 `v0.1.157` 与 `sha-dde026c` 两标签经过实际 registry manifest／config
  读取及内容摘要校验；两者 manifest digest 均为
  `sha256:f7fd862a4a9e2d95a32fc453b179efb643c405684627cbbef7648353d0fa2b7d`，
  config digest 为
  `sha256:d94e1139d375675bd0f5787bdae2a39dfe352d893a016847dead2753ec00e337`。
  config 身份为 `APP_VERSION=v0.1.157`、`GIT_SHA=dde026c5`、
  `BUILD_TIME=2026-12-01T01:31:16Z`、`DEPLOY_STAGE=production`。
- ACR 的两个标签推送完成由构建日志取证；生产主机拉取 ACR `sha-dde026c` 的
  日志 digest 与上述 manifest 一致。此处 ACR 证据为实际推送／主机拉取日志，
  没有额外声称直接读取 ACR registry manifest／config。详见
  `v157-registry-push-proof.json`、`v157-ghcr-provenance.json` 及
  `v157-deploy-observed.log`。
- 部署日志两次 `verify OK (health 200)`；随后读取的健康身份为
  `status=ok`、`service=yucer-app`、`product=yucer`、`version=v0.1.157`、
  `gitSha=dde026c5`、`stage=production`、`buildTime=2026-12-01T01:31:16Z`。
  健康响应 `time=2026-12-01T01:43:40.758Z`。完整回执位于
  `/private/tmp/yucer-po01-visits-1m0euu4u/v157-deploy-final-evidence.json`。

### 同批字号修正 v158 发布

- owner 批准 [应用 run 46561154766](https://github.com/vxture/vx-agent-yucer/actions/runs/46561154766)，
  deploy job 于 2026-12-01 02:36:34 UTC 完成成功，run 于 02:36:35 UTC 更新。
  构建提交为 `9b78f8a8b50f6d13e374dc83ba01d08700744b3b`，buildTime 为
  `2026-12-01T02:27:20Z`。此补丁无业务逻辑、DDL 或配置变化，未重跑生产 DB init。
- GHCR 的 `v0.1.158` 与 `sha-9b78f8a` 两标签经过实际 registry manifest／config
  读取和摘要校验；两者 manifest digest 均为
  `sha256:71b563872e8ea0e9a09d47a191b78ce511e413e64bd93d9c37103a89a9e2ba26`，
  config digest 为
  `sha256:c524e1612b6cc6ab3b91a331c06c47b2a545d217fd250c60ba179dfb37829f79`。
  config 身份为 `APP_VERSION=v0.1.158`、`GIT_SHA=9b78f8a8`、
  `BUILD_TIME=2026-12-01T02:27:20Z`、`DEPLOY_STAGE=production`。
- ACR 两标签推送完成由构建日志取证；主机实际拉取 ACR `sha-9b78f8a` 的日志
  digest 与上述 manifest 一致。ACR 证据限于推送及主机拉取日志，不声称直接读取
  ACR registry manifest／config。证据为 `v158-registry-push-proof.json`、
  `v158-ghcr-provenance.json` 及 `v158-deploy-observed.log`。
- 部署日志两次 `verify OK (health 200)`；随后独立健康响应为 `status=ok`、
  `service=yucer-app`、`product=yucer`、`version=v0.1.158`、`gitSha=9b78f8a8`、
  `stage=production`、`buildTime=2026-12-01T02:27:20Z`，响应时间为
  `2026-12-01T02:37:33.816Z`。完整回执为 QA 目录 `v158-final-deploy-evidence.json`。

### 线上业务验收状态

已有 OAuth 用户会话已恢复；签入生产只读走查完成：客户详情新入口、商机跟进
工作区入口与当前商机预选、五阶段切换及无记录状态、客户／商机／联系人背景抽屉、
人员选择与1lh头像、返回应用导航、390px准备／反馈／行动切换和排版。仅操作未保存
的人员选择后撤回，没有保存拜访、反馈、报告、沉淀或行动，没有模型调用。窄屏
页面scrollWidth=clientWidth=390；临时viewport已恢复。客户和商机身份按原生记录读取，
不将同名的不同联系人去重。正式业务写入闭环及资料下载仍仅有本地与真库证据。

走查还发现全局操作控件规则将部分内容表单覆盖为12px，正文与h2分别仍为14／16。
同批修正让工作板正文、抽屉、手机阶段选择器及人员弹窗使用已有
`data-business-fields` 契约，恢复输入及下拉的DS body14／400；操作按钮和通用
页头继续按现有规则。本地实际渲染复验通过后，v158 签入生产页面再次读取实际
计算样式：行动内容、负责人、关联项目、时间及人员搜索均为 14px／20px／400，
板块标题 16px／500；390px 手机阶段选择器为 14px／20px／400、高度 32px，
页面 scrollWidth=clientWidth=390。临时 viewport 已恢复，原 tab 1 保留；只操作新建
但未保存的拜访表单，无业务保存或模型调用。生产实测回执为 QA 目录
`v158-browser-typography-evidence.json`。类型、文档编号、diff、PR #852 和精确
main 六必需检查／CodeQL 已通过；该修正已随 v0.1.158 发布。

真实 Atlas 准备／复盘的生成与业务内容质量：待验收。线上持久写入验收需要真实
业务上下文；当前没有整单拜访／报告／沉淀／行动的一键撤销，不生成虚构拜访后
承诺清理。健康接口、只读界面和本地模拟测试不能替代这些验收。

本批未实现项继续保留在“本批交付边界”，不宣称 PO-01 至 PO-09 全部完成，
也不宣称已达到 90% 智能覆盖。验收后在本节原位补入实际结果，避免叠加矛盾状态。
