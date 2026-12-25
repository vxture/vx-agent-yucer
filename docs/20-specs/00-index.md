# 20-specs - 产品与业务规格

yucer 的产品定义落在这一层。yucer 是面向企业市场销售的超级智能体，覆盖
「市场战略 -> 销售规划 -> 市场执行 -> 客户管理 -> 商机侦探 -> 商机管理 ->
项目落地 -> 智能助手」的全链路。

本层回答**产品是什么、边界在哪、业务规则是什么**；不回答怎么实现（实现设计在
`docs/30-design/`）。

| 文件 | 内容 |
|------|------|
| `10-product-definition.md` | 产品定义、目标用户、核心价值主张、非目标 |
| `20-capability-domains.md` | 九个能力分区（D1-D9）的边界与交接契约 |
| `30-business-rules.md` | 全链路业务规则：阶段机、评分、预测、归因、人机边界 |
| `35-sales-planning.md` | 区域销售规划：阶梯目标、客户/团队支撑、整版发布、调整与历史口径（已实施；运行验收按当前批次记录） |
| `36-deployment-workspace.md` | 作战部署四板块目标规格：销售规划、重点客户、承诺达成、赢丢复盘；已确认归集，待实施 |
| `37-xiaoyu-collaboration.md` | 小聿规格：持续任务、全局业务操作与页面理解、五条记忆铁律及 Atlas/Runos 调度；基础已实施，任务共用面板补充为 HTML 阶段 |
| `38-position-visit-workspace.md` | 阵地经营目标规格：客户／多商机拜访准备、反馈复盘、协作空间、成果确认与行动闭环；设计完成，PO-00原型待审阅，业务待实施 |
| `39-account-management-overview.md` | 客户管理主页：身份、联系人、商机、跟进与行动、行业分类及有依据的智能判断；按169分批实施 |
| `40-capability-matrix.md` | 商业档位 x 能力（tier -> feature key），与 `capability.ts` 一一对应 |
| `41-xiaoyu-business-execution.md` | U00统一业务契约：明确指令已授权、三模式处理未获准后续、动作／人工事实、最小交互、工具／流程和Runos边界；U01起接运行 |
| `42-xiaoyu-action-catalog.md` | U00全产品动作目录：五域及协作、动作效果／原服务／未接能力／批次；目录登记不代表功能已接通 |
| `50-role-permission-catalog.md` | 产品角色/权限目录，与 `local_authz` 种子数据一一对应 |
| `60-metering-capability-inventory.md` | 计量能力盘点（能测什么），给平台侧的对接输入，不等同于 `40-capability-matrix.md` 的计量裁定 |
| `70-competitive-gap-analysis.md` | 对标通用 CRM / 销售情报类 / Agent 原生销售工具的功能差距梳理，按域列出差距等级与优先级 |

## 两道门的分工（不要混淆）

产品里任何一个动作都要过两道独立的门，缺一不可：

1. **权益门（买没买）** - 平台 C2 通道下发的 `Entitlement`，决定这个 workspace
   的档位解锁了哪些 feature key。权威在平台，产品只读消费，**绝不本地重算商业
   结论**。见 `40-capability-matrix.md`。
2. **权限门（能不能做）** - 产品自有的 `local_authz` 角色/权限，决定这个成员在
   本 workspace 内可否执行该动作。权威在产品。见 `50-role-permission-catalog.md`。

先过权益门，再过权限门。两者互不替代：企业版买了 `copilot.autopilot`，不代表
一个只读角色的成员可以让智能体自动执行动作。
