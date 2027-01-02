# 194 - 小聿剩余工作与验收待办

登记日期：2027-01-02。仓库：`vxture/vx-agent-yucer`。
状态：待办已归集；本文件不新增生产通过项。
用户决定：剩余工作保留待办，下一阶段参考 vxtpl 融合 DS / FW，进行底层升级。
升级批次见 [195](195-ds-framework-foundation-upgrade.md)。

## 1. 已交付基线与未完成边界

生产为 v0.16.4 / `e925241eaf677da18c96616a080a9b35bd5ef184`。
[193 §44](193-yucer-xiaoyu-unification.md#44-v0164上线与合同里程碑本组结案)
记录本次合同、里程碑组结案；源码 PR1014、文档 PR1015 正常合并。

- U00 至 U08 的本轮基本交付完成；11 项基本创建、客户基线、2 项追加登记有生产闭环。
- v0.16.2 六项修正、联系人／商机／项目／活动本组管理补验、合同／里程碑本组补验已经结案。
- 当前累计版本的正式镜像 Docker 启动和真实数据库验证已补齐，不重复追跑旧 tag。
- **全产品 AI 的完整矩阵、严格效率和真实多身份验证尚未全部完成。**
  代表样本、目录数量、源码上线、单测、真实 PG、生产证据分别记录。

以下优先级用于安排后续工作，不表示已发生对应故障。P1 为优先补齐的业务／身份验收，
P2 为覆盖扩展与专项观察。当前不额外运行生产写入、模型或受控故障。

## 2. 待办清单

| 待办 | 优先级 | 剩余范围与已有依据 | 依赖／下一步 | 验收完成条件 |
| --- | --- | --- | --- | --- |
| [ ] AI-R01 完整读取边界 | P1 | 16 类基础事实、5 类关联资料、2 类列表及比较已有基本生产观察；非空关联、全量分页／筛选／汇总、未知值及拒绝边界尚未穷举 | 沿 U05 原清单复用原 QA；FW 接口迁移时先做相同输入／输出回归 | 每类列实际条件、字段、来源、独立原生回读；完整结果与局部结果准确区分，不把空态当非空通过 |
| [ ] AI-R02 完整业务管理矩阵 | P1 | 79 个具名管理操作及 26 个目录模块×字段组合需逐项归并证据；已有常用资料更正样本不等于全矩阵 | 按下文动作组复用原服务／PG 证据，优先补常用操作；不可逆动作单列条件 | 每个键有本机、PG、生产各自状态和证据；保存后原生回读、原请求恢复、必要的基线恢复一致；未做的明确保留 |
| [ ] AI-R03 另外两档授权与长任务 | P1 | 逐项模式及明确指令已有生产证据；常规／充分模式在当前空间上限下禁用，长任务、降档、停止时序未完整生产验证 | 需要正常管理员为真实业务明确设置允许上限后再验；不得把扩大权限当隐含测试步骤 | 未获准后续按三档区分；明确指令不重复确认；降档不复活旧授权，停止后不发新动作，已提交结果如实保留，刷新不重执行 |
| [ ] AI-R04 真实身份与租户隔离 | P1 | 真实第二成员、第二工作空间／租户 OIDC 条件不足；一次 reload 短暂显示另一组织“尚未开通”，重新检查恢复，根因未明 | 与 195 的 F03 合并调查；真实账号／空间条件就绪后验证，测试 fixture 只证明本机边界 | 请求、缓存、草稿、历史与迟到响应绑定已验证身份；跨租户无串读／写、同租户板块软隔离；重载异常有可复现原因与修正证据 |
| [ ] AI-R05 广泛异常与恢复 | P1 | 局部人工改错、刷新原结果等已有样本；网络中断、丢回执、并发、停止迟到和局部成功仍需扩展；旧商机详情间歇错误根因／受控复验未全补齐 | 先本机 HTTP／真实 PG；必要生产受控样本单独限定目标、次数和清理方式 | 已成功部分可用且可续办；未知结果只查原请求；重复输入／刷新无重复写；失败可手改或重试，界面不无限等待、不出现原始诊断代码 |
| [ ] AI-R06 原创建三轮严格尾项 | P1 | 原 190 的 CT06、P06 精确效率，商机 O04／O06、详情稳定性，以及 R2-02-F01 拜访目标回填粒度等仍有缺口；严格完整轮次保持 0/3 | 逐项核对 190 原编号和修正记录；基础创建已完成的不重建，只补缺失条件 | 原六项要求逐项有实证，含缺项手补和错误可改；未补齐前不把 11/11 基本创建写成三轮严格全过 |
| [ ] AI-R07 完整效率与复杂分析 | P1 | 六类 120 次只读采样已有结果；不能代表模型 SLA。复杂分析首反馈、首个可用结果、完整耗时及 P95 尚未完整验收 | F01 前保存现有数据；F02／F04 后同条件对照；沿 189／190 原目标，不另造更宽松标准 | 分检索、模型、队列、工具、保存／回读和 UI 渲染计时；列样本数、冷／热、P50／P95及失败率。基础结果 10 秒、可编辑 3 秒、保存 5 秒等沿原要求分别核验 |
| [ ] AI-R08 历史专项递延 | P2 | AI06 真实多身份／beta，以及 189／190 已记录的旧性能、强制故障和供应商异常限制继续存在；不因 U 批次结案消失 | 对照 188／189／190 和原专项逐项挂接；不重开已结案 AI05 范围 | 每条原编号关联现状、所需环境和后续批次；本机完成不冒充 beta／生产完成，未观察到的厂商自然样本仍保留限制 |
| [ ] ENG-R01 Docker 清单差异 | P2 | v0.16.3／4 验收记录中的默认 bridge 身份变化导致严格资源清单 FAIL；原镜像／卷保持，原因未知 | 仅在需要时只读调查 Docker 生命周期；不重启引擎、不改全局网络来消除差异 | 能解释差异或继续明确未知；不改写旧 FAIL，不重复已经通过的应用容器和 PG 测试 |

责任均在 Yucer 交付侧；真实账号／管理员上限／环境是条件，不是把完成责任转交给用户。
当条件不足时标记“待条件”，并继续其他独立工作。新发现的实际阻塞可调整优先级，
不得用扩充检查清单拖慢明确的日常销售操作。

## 3. AI-R02 的固定动作范围

以下是当前注册能力的盘点，不是“79 项待实现”或“79 项生产已通过”。
同一动作可覆盖多个业务字段；目录组合另计，不将二者相加宣传为 105 项独立功能。
实现后若注册键变化，先做原键到新键的映射，再更新计数，不删除未验项。

| 动作组 | 注册键 | 下一验收重点 |
| --- | --- | --- |
| 客户 10 | `account.profile`、`account.edit`、`account.parent`、`account.assign`、`account.collaborator_add`、`account.collaborator_remove`、`account.health`、`account.plan_close`、`account.plan_reopen`、`account.delete` | 复合修改、人员／范围、周期、删除前提；已有基本资料样本沿用 |
| 联系人 3 | `contact.edit`、`contact.link`、`contact.unlink` | 人员与任职分离、原客户归属、解除关系不删人员 |
| 商机 6 | `opportunity.edit`、`opportunity.category`、`opportunity.stage`、`opportunity.abandon`、`buying_role.set`、`buying_role.remove` | 基础修改与阶段／输单后果分开，必需理由和买方角色正确 |
| 证据与跟进 6 | `evidence.record`、`competition.record`、`criterion.save`、`interaction.record`、`commitment.arrange`、`commitment.outcome` | 原文依据、真实跟进、约定与兑现分开，不编造事实 |
| 拜访 5 | `visit.edit`、`visit.confirm`、`visit.feedback`、`visit.action`、`visit.action_result` | 草稿、计划确认、反馈和行动结果各自的状态前提 |
| 报价 2 | `quote.line`、`quote.approve` | 明细修改与签批权限、价格和币种 |
| 合同 4 | `contract.edit`、`contract.line`、`contract.line_remove`、`contract.delete` | 元资料与合同效力分离，明细与删除的原约束 |
| 交付与回款 6 | `project.edit`、`project.cancel`、`milestone.edit`、`milestone.delete`、`instalment.transition`、`instalment.delete` | 原归属、节点更正理由、计划／实收区分；已有名称更正沿用 |
| 续约 3 | `renewal.prepare`、`contract.renew`、`contract.renewal_outcome` | 准备、正式续约、结果认定分别验证 |
| 活动 5 | `campaign.edit`、`campaign.transition`、`campaign.analyse`、`execution.edit`、`execution.delete` | 活动状态与执行项父对象；分析与业务写入区分 |
| 信号 6 | `signal.register`、`signal.score`、`signal.dismiss`、`signal.duplicate`、`signal.match`、`signal.promote` | 来源、去重、关联、转化不重复，评分不冒充事实 |
| 线索 6 | `lead.edit`、`lead.assign`、`lead.advance`、`lead.convert`、`lead.close`、`lead.delete` | 分配、推进、转化和关闭的不同后果与条件 |
| 部署与目标 10 | `sales_plan.draft`、`sales_plan.edit`、`sales_plan.target`、`sales_plan.publish`、`target.create`、`target.edit`、`target.delete`、`account.designate`、`forecast.prepare`、`forecast.submit` | 年度／周期／团队范围，草稿与发布／报送严格区分 |
| 复盘与战略 7 | `win_loss.record`、`strategy.create`、`strategy.edit`、`strategy.revise`、`strategy.publish`、`strategy.discard`、`strategy.analyse` | 事实认定、战略版本与发布，分析失败不伪报完成 |

目录组合范围保持：

- 产品 7：`unit`、`category`、`priceRemoval`、`price`、`remove`、`status`、`name`。
- 方案 6：`items`、`remove`、`status`、`name`、`summary`、`scenario`。
- 细分市场 13：`industries`、`regions`、`sizes`、`products`、`solutions`、`remove`、`status`、
  `name`、`needSummary`、`customerNeed`、`buyingScenario`、`expectedOutcome`、`entryBarrier`。

逐项执行记录必须带：动作键、触发原话、当前身份／模式、业务前提、对象与原值、
实际结果／局部结果、独立回读、原请求恢复、耗时、清理或不可逆历史、证据、未覆盖条件。
高后果动作先在隔离 PG 完成；生产验收使用明确非真实 QA，仍遵守原业务审批和权限。

## 4. 与底层升级融合，而非重做 AI

1. F00 完成归集；F01 先锁定运行时和依赖基线，不以补验任务作为安装 FW 的前置阻塞。
2. F02 的应用外壳／控件迁移携带 AI-R01、AI-R05 和基本创建的界面回归。
3. F03 身份／会话适配承接 AI-R04；真实多身份条件未具备时保留待办，不能关闭它。
4. F04 小聿框架适配承接 AI-R03、AI-R05、AI-R06、AI-R07 的相关实现和本机验证。
5. F05 在新底座上做必要生产验收；AI-R01／02 广泛矩阵和 AI-R08 专项按组持续补齐。
   同一个样本只登记一次，通过链接同时支持迁移验收与原待办，不重复执行生产写入。

本轮保留的业务原则：一个小聿、多个原业务工具；明确指令已授权；资料不全先给可用结果，
必填缺项交人工，未知可选项留空；短流程不追加通用长分析，不为框架适配引入重复确认。
进度展开仅展示业务步骤／工具状态／来源摘要，默认收起，不展示模型私有推理。

## 5. 证据和状态维护

- 原契约与基本交付：[193](193-yucer-xiaoyu-unification.md)，重点 §35、§36、§40、§42、§44。
- 原可用性与效率：[189](189-xiaoyu-usable-functions-and-efficiency.md)、
  [190](190-simple-creation-three-rounds.md)、[191](191-quick-business-facts.md)。
- 原历史专项边界：[188](188-xiaoyu-customer-registration-recovery.md)。
- 私有动作盘点：`/Users/stonesmoker/.codex/xiaoyu-round-complete-20261231/registered-capabilities.json`
  和 `remaining-acceptance-plan.json`；这是当时清单，内部的旧版本／待修状态须按 193 后续结案记录更新解读。
- 最近生产结案证据：`/Users/stonesmoker/.codex/xiaoyu-delivery-management-20261231/closeout-v0164/`
  及 `release-v0164/production-acceptance-results.json`。

状态使用“待办／进行中／待条件／按限定范围完成”，结案须写范围、应用版本和证据。
没有证据不新增通过数量；关闭某一组不关闭整个 AI-R02，也不声明全产品 AI 全部完成。
