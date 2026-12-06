# 30-design - Architecture, ADRs, domain design, DB schema

Design documents for this repo: architecture, architecture decision records
(`decisions/`), domain design, and database schema docs.

Domain documents use the strict org underscore family `{kind}_{domain}_{NNN}_{slug}`
(kind in data/design/ops). This product's domain code is `yucer`.

| File | Holds |
|------|-------|
| `design_yucer_100_capability-domains.md` | 能力分区架构：分层、域->schema 映射、跨 schema 引用规则、两道门在代码中的落点 |
| `design_yucer_110_the-funnel.md` | 销售漏斗：五段贯穿、每段的入口条件与中途终止、终止原因的记录 |
| `design_yucer_120_panorama-layers.md` | 客户全景图信息架构：六层加证据底座、场景×层优先级、首屏裁决、不服务的四件事、成功度量 |
| `design_yucer_130_panorama-ownership.md` | 客户全景图业务架构：读侧聚合不拥有对象、对象归属清单、跨域写四条规矩、决策链特例、合同归 D7 |
| `design_yucer_140_panorama-rules.md` | 客户全景图规则：三条元规则、规则归域还是留页面、各规则的边界与退化、智能体产出的成分要求 |
| `design_yucer_150_panorama-agent.md` | 客户全景图智能体：六级阶梯与授权边界、ADR-003 的线落在哪、必须说「不知道」的三种情形、代办的三重同意 |
| `design_yucer_160_panorama-benchmark.md` | 客户全景图对标：四条方法论基线各取一段、页面级永不做与暂不做、差异化落点（对标**竞品**在 `20-specs/70`） |
| `design_yucer_170_copilot-experience.md` | 智能助手审计、上下文隔离、对话闭环与后续验收 |
| `design_yucer_180_workspace-layout.md` | 开放式工作区：入口与内部导航分离、按任务分配栏位、卡片保留准则 |
| `design_yucer_190_opportunity-progression.md` | 商机推进设计建议：跟进策划、拜访准备、反馈分析与下次行动的闭环归属 |
| `design_yucer_195_attainment-workspace.md` | 承诺达成工作区及销售规划承接：目标三档、当前/报送口径、区域/个人视角、支撑与操作闭环 |
| `data_yucer_200_domain-schemas.md` | 产品域数据模型：表清单、命名与类型约定、不可变约束、变更通道（**数字已陈旧**，见文件内注） |
| `design_yucer_210_regional-sales-planning.md` | 区域规划对象模型、完整版本、生效事件、历史目标绑定与旧目标接管 |
| `design_yucer_220_market-strategy-workspace.md` | 市场战略整合设计及首轮本地实现：市场库、客群、打法、版本与执行跟踪（原执行验证）；区分已实现与后续模型 |
| `design_yucer_225_strategy-card-layout.md` | 战略、市场、方案、产品的三类卡片布局：行距、内边距、分隔线、关联摘要与抽屉 |
| `design_yucer_230_deployment-workspace.md` | 作战部署四板块布局交互、现状差额、客户部署视图与集中复盘；设计规划，待实施 |
| `design_yucer_240_xiaoyu-collaboration.md` | 小聿协作设计：持续任务、统一面板、页面理解、批量登记、记忆边界及 Atlas/Runos 调度；基础已实施，共用面板为 HTML 预览 |
| `design_yucer_250_business-tooltips.md` | 业务数据提示：短口径、关联事实、12/14 字号层级、DS 表面及异常语气色 |
| `design_yucer_270_lead-workspace.md` | RC-C需求线索：集中补填、联系人复用、直接分派、预填转化与成果回查；本地预览 |
| `design_yucer_260_recon-workspaces.md` | RC-B营销活动与商机智探：活动执行成果归集、信号证据阅读、当前关注与精准动作；本地预览 |
| `design_yucer_280_recon-funnel.md` | RC-D漏斗批次与独立存量、关联去向／金额去重、问题与原因钻取、侦察域总览；本地预览 |

| `design_yucer_290_recon-collaboration.md` | RC-E页面理解、原生表单／集中补填、确认回执与真实来源状态；本地预览 |
| `design_yucer_300_position-visit-workspace.md` | 阵地经营：客户／多商机拜访业务模型、协作工作板、准备与成效复盘、材料／成果确认、布局及权限验收；PO-00原型待审阅，业务未实施 |
| `design_yucer_310_account-management-overview.md` | 客户管理主页的信息分组、两视图、授权聚合、行业字典及协作接续；CM-00设计和CM-01本地实施 |
| `design_yucer_320_opportunity-command-workspace.md` | 商机详情：六主板块、事实与动作总览、知识与协作归属、去重／草稿／本单范围及后续智能批次 |

| `design_yucer_330_settlement-workspace.md` | 合同、交付、回款与续约的独立标题／内容卡、当前范围与分币种、失败和续约通知期语义；本地改造 |

## Subdirectories

- `decisions/` - architecture decision records (`ADR-NNN`, append-only, stable IDs)

## 上游规格

设计文档回答「怎么做」，产品边界与业务口径的权威在 `docs/20-specs/`：
`20-capability-domains.md`（域边界）、`30-business-rules.md`（业务规则）。
两者冲突时以 `20-specs/` 为准。

- [ADR-045 受控官方采购来源](decisions/ADR-045-controlled-official-signal-acquisition.md)：两个国家级来源、业务入站边界、限频与持久进度；不冒充Arda契约。
