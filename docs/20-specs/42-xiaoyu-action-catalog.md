# 42 - 小聿业务动作目录与接入差额

当前v0.16.0／c031fbbf已上线；基本创建11/11＋客户基线、追加2/2及U08基础生产验收保持，当前Docker延期已补齐。实现清单为79个具名管理操作和26个目录模块×字段组合；本表是业务语义目录，不按行数冒充注册工具数，逐操作生产覆盖继续见[193 §37](../70-workplan/193-yucer-xiaoyu-unification.md#37-本轮整体收尾读取业务操作授权与效率)。以下接入差额已同步已完成实现；“已接”仅说明原服务适配存在，生产验证按193真实证据计。

以下为历史检查点。

当前生产v0.15.0／3d5601f7。用户继续收尾后，已按原计划完成U03四项和U04四项真实创建及独立原生回读：商机、拜访、活动、执行项、合同草稿、筹备项目、未开始里程碑、计划回款。仅原QA客户ACC-0042下及独立QA活动新增8条非真实记录，无新客户、无对外动作或实收；八任务历史均已完成，回款刷新恢复仍仅一期。统一基本创建现为11/11＋客户基线、追加2/2。详[193 §29](../70-workplan/193-yucer-xiaoyu-unification.md#29-u03u04八项创建生产补验与基本结案)。

U00契约、U01至U04基本业务和U07本轮基础生产完成，全部计划源码已上线。U05完整读取、多身份／P95／异常、U06管理矩阵、U07另外两档长任务／停止时序、本机Docker与原严格效率缺口仍延期；原三轮严格0/3不变。此次只补验与文档，不发应用版本或再次部署，不触及跨仓／费用／DS／依赖。

以下为历史检查点；当前以上文和193末节为准。

当前U07已实施统一小聿入口、个人三模式、管理员自动化上限、任务工具归属和短请求接续。明确查询／创建／修改继续原短流程，不受手动焦点或旧技能选择挡回长分析；旧建议队列保留人工采纳，升模式不扫旧队列。当前成员／空间／本轮目标范围在服务器核定，恢复和轮询只核对原结果。本机与原CI、正式镜像的最终数字以[193 §27](../70-workplan/193-yucer-xiaoyu-unification.md#27-u07统一入口个人授权与跨板块收敛)及本PR检查为准，目标功能版本v0.15.0。U00／01／02基本生产完成，U03至U07源码交付与生产验收分开；容器／部署／生产仍按用户决定延期，最近验证生产v0.2.1／0901ce1e、统一5/11＋客户基线、追加0/2不变。部署前须按原流程应用本产品增量0151；不涉及Platform／Atlas、费用、DS或依赖升级。

以下保留前批历史检查点，当前状态以193末节和正式构建证据为准。

当前U06-A01：目录文字更正已实施并完成本机业务走查，产品名称、方案名称／简介／适用场景、细分市场名称和五项文字描述，明确“改为”直接执行；同名只选对象，缺项补后沿原授权，原字段定点修改。68相关专项、96真实PG18全DDL原svc零skip和实际中英文对话通过；全量／原PR／CI／v0.13.0功能镜像继续。
U05-05由PR996合入a5ea08b1，v0.12.1 build52504996371/1正式镜像核验完成；PR实际SonarOK88.9%dup0、精确main原15同key历史ERROR新增0，811真实PG零skip，Trivy12含3HIGH新增0。U00／01／02完成；U03／04／U05各项源码CI镜像完成，容器／部署／生产依用户延期，最近验证生产仍v0.2.1。U06其余和U07开放。详[193 §25](../70-workplan/193-yucer-xiaoyu-unification.md#25-u06-a01目录普通文字更正)。

以下为历史检查点，当前状态以上文及193末节为准。

当前U05-03：前四组10/14源码、原CI和正式镜像完成；最近PR993合入ce6f4eda，v0.10.0 build52466672364/1核验通过，786真实PG零skip，PR实际SonarOK88.5%／dup0，main历史15同keyERROR新增0。
最后一组拜访／合同／交付项目／回款计划已实施，186专项、13真实PG零skip和实际组件通过；原范围／历史来源闭包、父子选择及0／NULL保持。目标v0.11.0，原PR／CI／镜像继续，完成后14/14仅为代码／CI／镜像。容器／部署／生产继续延期；生产仍v0.2.1，U05-04／05及U06／U07开放，详[193 §22](../70-workplan/193-yucer-xiaoyu-unification.md#22-u05-03最后一组拜访合同交付项目与回款计划)。

以下为历史检查点，当前状态以上文及193末节为准。

当前U05-03：第一组产品／方案／细分市场由PR990合入8168fc46，v0.7.0正式镜像52432920812/1及回执／OCI／扫描核验完成，未部署；原CI和765真实PG通过，PR实际SonarOK89.7%、主干历史15同key新增0。
第二组线索／信号已实施并本机验证，原成员范围／信号共享规则及来源状态保留；本组完成后5/14，另外9类和U05-04／广泛性能异常／U06/U07仍待，详[193 §19](../70-workplan/193-yucer-xiaoyu-unification.md#19-u05-03第二组线索与信号)。容器／部署／生产继续延期，未将本机结果计作上线。


当前增量：U05-02侧栏补修PR989已合入f39e3c92，v0.6.1 build52313780253/1及正式镜像身份／扫描核验完成，未部署。
U05-03首组产品／方案／细分市场3/14已实施并进行本机验证；另外11类、U05-04、广泛P95／异常及U06/U07待完成。
完整对象清单与验收见[193 §18](../70-workplan/193-yucer-xiaoyu-unification.md#18-u05-03其他对象第一组目录资料)。容器／部署／生产继续延期，生产仍v0.2.1，未将本机结果计为上线。


日期：2026-12-28 America/Los_Angeles。状态：**U00已固化；U01客户／线索及U02四项基础资料已上线并取得基本生产闭环**。
授权语义唯一引用[41](41-xiaoyu-business-execution.md)，人机边界见[30 §7](30-business-rules.md)、
[ADR-047](../30-design/decisions/ADR-047-explicit-business-instructions-authorize-actions.md)。
批次统一在[193](../70-workplan/193-yucer-xiaoyu-unification.md)跟踪。

## 1. 如何使用此目录

动作键是Yucer产品语义，不是新增API、数据库权限、商业feature key或Runos技能。
目录登记不使动作自动可用。当前`account.create`、`lead.create`以及U02的`contact.create`、`product.create`、`segment.create`、`solution.create`取得基本生产闭环；
“原路径”只说明已有服务／表单／分析可复用，不代表对话已经能直接代执行。
原生能力本身尚待核对或不存在的动作明确注明，不生成虚假工具。

U01由PR975／v0.1.225交付；普通对话明确创建、线索必要续答、原生读回和原结果恢复已生产验证。
原生基础入口适配及其他语义／异常由本机和真PG覆盖，生产样本／耗时与限制见193 §11。
U02四个短动作由PR977／v0.2.0上线，739真PG通过；四项实际对话创建、必要续答和原生回读通过。
方案结果入口404已由PR980／v0.2.1修正，原任务恢复和点击原生抽屉、产品×2及唯一记录生产复验通过。
统一基本生产5/11＋客户基线另列、追加0/2，不能据此称全产品已统一；单样本耗时和其他模式／异常限制见193 §13。
U03源码／CI／v0.3.0镜像已完成，容器和生产阶段延期；U04四项履约基础创建由PR983合入a6b3d736，PR／主干检查及v0.4.0正式镜像完成，容器／部署／生产验收尚未完成，见193 §15。

类别：读＝有权查询／分析；草稿＝私人可编辑内容；常规／重要／本人＝41的业务后果分类；
禁止＝三模式均不可执行。本人类在对象、事实及后果已由本人明确时不再重复确认，独立审批保留。
动作按**具体效果**拆分；同一输入含多个效果时逐项识别，不按是否有targetId、金额或模型置信度一刀切。
产品词典／单位／分类／阶段／组织设置等维护不藏在普通建档内，归管理流程。

## 2. 全产品读取、整理与结果

| 动作键 | 对象／结果 | 类别与必要口径 | 原路径／缺口 | 批次 |
| --- | --- | --- | --- | --- |
| `business.read_basic` | 当前对象档案 | 读；仅所需字段，缺项／无权／失败分开 | [basic-lookup-service](../../portals/app/app/domains/copilot/basic-lookup-service.ts)已有客户／商机短查；其他对象按原查询适配 | U05 |
| `business.read_related` | 关联、跟进和原文 | 读；逐对象范围，摘录不能冒充全文 | [related-lookup-service](../../portals/app/app/domains/copilot/related-lookup-service.ts)复用快速查询，客户／商机五类关联资料按需零模型读取；U05-01 PR985及原PR／主干检查完成，v0.5.0正式镜像完成，生产未验 | U05 |
| `business.aggregate` | 列表、比较、漏斗与汇总 | 读；完整筛选、分页、周期／币种，禁止首屏推全量 | U05-02 PR987合入及原PR／主干检查完成；完整有权集合先筛选／汇总再分页，币种分别展示；v0.6.0正式镜像完成、生产未验，比较／其他对象未完成 | U05 |
| `business.research` | 外部资料 | 读；一个合适主来源足够即停，可选失败不挡建档 | [customer-draft-service](../../portals/app/app/domains/account/customer-draft-service.ts)等专用流程；连接器按需 | U01/U05 |
| `business.prepare` | 表单／材料草稿 | 草稿；不写正式业务，人工输入和清空优先 | [draft-extraction](../../portals/app/app/domains/shared/draft-extraction.ts)、各原生表单 | U01至U04 |
| `execution.result` | 原动作真实结果 | 读；按原请求／回执核对，未知不重建 | [execution-service](../../portals/app/app/domains/copilot/execution-service.ts)及各已有createId路径；缺身份逐项补 | U01至U04/U07 |
| `execution.stop` | 停止未提交后续 | 控制；已提交先核结果，不声称已回滚 | [task-service](../../portals/app/app/domains/copilot/task-service.ts)等；快速流程需统一停止边界 | U01/U07 |

## 3. 战略武备

原服务：[strategy/service](../../portals/app/app/domains/strategy/service.ts)、
[catalog/service](../../portals/app/app/domains/catalog/service.ts)。

| 动作键 | 业务效果 | 类别／必要事实与边界 | 原路径／接入差额 | 批次 |
| --- | --- | --- | --- | --- |
| `segment.create` | 新建细分市场 | 常规；名称、合法客群规则，行业不冒充市场 | createNativeSegment；R3-01，原任务也有segment表单 | U02 |
| `segment.update` | 改市场定义／启停 | 重要；明确规则和状态，不暗改已有客户归属 | catalogUpdate已接名称／五项文字、筛选／关联及setSegmentStatus；仅指定字段 | U06-A |
| `product.create` | 新建产品基本资料 | 常规；名称／单位等原必需项，不自动建价格 | upsertProduct；R1-03；U02短动作从原服务取真实ID，旧saveProduct不作为其结果依据 | U02 |
| `product.update` | 改产品基本资料／启停 | 常规字段更正；上下架等影响销售可用性为重要独立效果 | catalogUpdate已接名称、分类／单位及setProductStatus；不作通用覆盖 | U06-A |
| `price.change` | 新建／调整／移除价格 | 重要；产品、价目、币种、单位及明确值；原底价审批保留 | setPrice／removePrice；不由product.create顺带执行 | U06-A |
| `solution.create` | 新建明确产品组合方案 | 常规；匹配现有产品／数量，不另造产品或发报价 | createNativeSolution；R3-02，复用原方案表单 | U02 |
| `solution.update` | 改方案组成／启停 | 重要；范围及组合明确，不重写既有报价 | catalogUpdate已接名称／简介／场景、组成及setSolutionStatus；保留原条目身份 | U06-A |
| `strategy.draft` | 新建／修订战略草稿 | 常规；范围、周期、假设与事实分开 | createPlan／editPlan／reviseStrategy；原任务strategy表单 | U06-A |
| `strategy.analyse` | 市场、产品组合与战略诊断 | 读；相关证据与建议，不变组织目标 | 原诊断／analysePriceBook／analyseSolutionSet；Runos按需 | U06-A |
| `strategy.publish` | 发布战略版本 | 本人；精确版本、组织范围和原审批资格 | strategy.publish接publishStrategy；原精确版本及审批资格保留 | U06-A |
| `catalog.delete` | 删除市场／产品／方案或战略草稿 | 本人；具体种类、对象和依赖，原服务允许才执行 | removeSegment／removeProduct／removeSolution／discardStrategyDraft；不提供通用表删除 | U06-A |

## 4. 作战部署

原服务：[planning/service](../../portals/app/app/domains/planning/service.ts)、
[plan-service](../../portals/app/app/domains/planning/plan-service.ts)、
[pipeline/service](../../portals/app/app/domains/pipeline/service.ts)。

| 动作键 | 业务效果 | 类别／必要事实与边界 | 原路径／接入差额 | 批次 |
| --- | --- | --- | --- | --- |
| `sales_plan.draft` | 准备／调整销售规划草稿 | 重要；年度、范围、币种和计划数字；文字整理可先草拟 | changeSalesPlan；原任务sales_plan表单；与发布分开 | U06-B |
| `sales_plan.publish` | 发布整版规划 | 本人；精确版本及组织承诺，原审批人权限 | sales_plan.publish接原正式发布动作；原编辑版本与封存规则保留 | U06-B |
| `target.change` | 新建／调整销售目标 | 重要；周期、责任范围、数值和币种 | createTarget／updateTarget；不从分析建议直接改目标 | U06-B |
| `target.delete` | 删除目标 | 本人；依赖及具体对象 | target.delete接removeTarget；原生依赖限制保留 | U06-B |
| `key_account.arrange` | 重点客户集合／经营安排 | 重要；重点标记、客户级别和负责人分开 | designateAccount、规划支撑等原服务；逐项核对现有能力 | U06-B |
| `forecast.prepare` | 预测／承诺达成分析与草稿 | 读／草稿；周期、口径、范围、时点 | forecastHistory／scorecard等；不是客户往来承诺 | U06-B |
| `forecast.submit` | 正式报送预测／承诺快照 | 本人；具体周期、对象和预测类别，追加快照 | forecast.submit接submitForecast；原周期／范围与追加快照规则保留 | U06-B |
| `win_loss.review` | 整理／登记赢丢复盘 | 常规草稿；结论须有依据，不能顺便关单 | recordWinLossReview；正式商机结果另动作 | U06-B |

## 5. 战场侦察

原服务：[strategy/service](../../portals/app/app/domains/strategy/service.ts)、
[signal/service](../../portals/app/app/domains/signal/service.ts)。

| 动作键 | 业务效果 | 类别／必要事实与边界 | 原路径／接入差额 | 批次 |
| --- | --- | --- | --- | --- |
| `campaign.create` | 新建营销活动草稿 | 常规；概要齐即可，不启动或外部触达 | createNativeCampaign；R2-03 | U03 |
| `campaign.update` | 修改活动安排 | 重要：预算／责任／时间等；纯文字更正按常规字段效果 | editCampaign；不能从字段编辑暗改生命周期 | U06-C |
| `campaign.transition` | 启动／暂停等合法状态变化 | 重要；具体状态；正式发布／外部发送另为本人 | transitionCampaign；原状态条件保留 | U06-C |
| `campaign_item.create` | 新建活动执行项 | 常规；父活动与原必需项明确；不是小聿执行步骤 | createNativeExecution；R2-04 | U03 |
| `campaign_item.update` | 更正执行项／安排责任与日期 | 常规文字／重要安排，按效果拆分 | upsertExecution；原活动状态约束保留 | U06-C |
| `campaign_item.delete` | 删除活动执行项 | 本人；对象和依赖明确 | execution.delete接removeExecution；原生命周期限制保留 | U06-C |
| `signal.collect` | 获取／登记信号 | 常规；证据原文、来源及归因不篡改 | registerSignal／ingestSignals；采集配置不在普通授权内 | U06-C |
| `signal.score` | 评分 | 常规；规则／分数和需求事实分开 | rescoreSignal；旧批量／权益路径保留 | U06-C |
| `signal.triage` | 判重、忽略、关联客户／升线索 | 重要；对象、处置依据，原证据不可重写 | triageSignal／matchSignalAccount／promoteSignal；原合法动作逐个接入 | U06-C |
| `lead.create` | 新建需求线索 | 常规；不能从公司简介编造采购需求，可选空 | createLead；R1-01 | U01 |
| `lead.update` | 更正需求摘要 | 常规；原归因键冻结 | updateLeadDetails；冲突／归属变动按具体效果另处理 | U06-C |
| `lead.assign` | 分配／流转线索 | 重要；责任人、目标状态明确 | assignLead／advanceLead；合法路由和范围不变 | U06-C |
| `lead.convert` | 转商机 | 重要；客户／需求及原转化条件，原子完成 | convertLead／completeConversion；不能拆成伪部分成功或重复转化 | U06-C |
| `lead.close_delete` | 关闭／删除线索 | 本人；选择具体关闭原因或删除效果 | closeLead／deleteLead；两种结果须展示清楚 | U06-C |

## 6. 阵地经营

原服务：[account/service](../../portals/app/app/domains/account/service.ts)、
[visit-service](../../portals/app/app/domains/account/visit-service.ts)、
[field-service](../../portals/app/app/domains/account/field-service.ts)、
[pipeline/service](../../portals/app/app/domains/pipeline/service.ts)。

| 动作键 | 业务效果 | 类别／必要事实与边界 | 原路径／接入差额 | 批次 |
| --- | --- | --- | --- | --- |
| `account.create` | 创建基础客户 | 常规；公司主体明确，可选未知空；一个主来源 | createAccount／prepareAccountRegistration；客户基线，非原11项 | U01 |
| `account.update_basics` | 补空／按给定值改官网、说明等 | 常规；仅本次差异、人工值优先 | updateAccountBasics／fillAccountField；普通更正不因targetId升级 | U06-D |
| `account.change_identity` | 改主体、客户级别、组织关系 | 重要；身份冲突单独选择；不能自动合并 | 原updateAccountBasics／setAccountParent等允许字段；无实现的身份修改不虚构 | U06-D |
| `account.assign` | 转移负责人／协作者 | 重要；指定成员、范围和原归属规则 | reassignAccount／addAccountCollaborator／removeAccountCollaborator | U06-D |
| `account.health` | 重算健康度 | 常规；规则计算，不让模型手写分数 | account.health接recomputeHealth；按原规则计算 | U06-D |
| `account.plan_transition` | 经营计划关结／重开 | 重要；当前计划与原因，不等于客户删除 | closeAccountPlan／reopenAccountPlan | U06-D |
| `account.delete` | 删除空客户 | 本人；原服务须允许，禁止连带删历史 | deleteEmptyAccount；不宣称具备合并客户功能 | U06-D |
| `contact.create` | 新建联系人及任职 | 常规；姓名、所属主体等必需项；职务不等于采购角色 | upsertContact；R1-02；U02短动作接真实person及任职，旧长任务无contact模块 | U02 |
| `contact.update_link` | 更正人员资料／关联任职 | 常规普通资料；解除任职／组织关系为重要独立效果 | upsertContact／linkExistingContact／unlinkContact；不能改成整个人被删 | U06-D |
| `opportunity.create` | 新建基础商机 | 常规；客户、需求与原必需项，用户给出的金额可用 | createNativeOpportunity；R2-01；与仅编辑已有单的任务适配区分 | U03 |
| `opportunity.update_basics` | 改需求／说明 | 常规；只改本单，不漂移客户与原归因 | opportunity.edit接原服务；需求／名称与商业条款按实际字段分别处理 | U06-D |
| `opportunity.change_terms` | 改金额、预计日期、概率／类别等 | 重要；各字段含义独立，不相互推断 | updateCommercialTerms等原服务；每项仅开放原支持字段 | U06-D |
| `opportunity.stage` | 非终态推进／回退 | 重要；原阶段条件与阶段事件不变 | opportunity.stage接advanceStage；明确当前指令不重复问，原状态条件和本人事实保留 | U06-D |
| `opportunity.outcome` | 赢单／丢单／放弃／重开 | 本人；准确状态、必要原因和原流程 | opportunity.stage／abandon接原阶段及abandonOpportunity；重开须原阶段规则允许 | U06-D |
| `buying_role.change` | 指定／移除本单采购角色 | 重要；联系人、本单和真实角色依据 | setBuyingRole／removeBuyingRole；不能从职务猜决策人 | U06-D |
| `deal_evidence.record` | 登记本单证据 | 常规；原文、来源、事实／推断区分 | recordEvidence；正式认定或状态后果另列 | U06-D |
| `competition.update` | 竞争信息／决策标准 | 常规记录；改变商业判断为重要独立效果 | recordCompetitor／saveDecisionCriterion等；不同单分开 | U06-D |
| `interaction.record` | 保存普通跟进原文 | 常规；原话、对象、时间，不把计划说成发生 | 原field-service；追加更正，不能覆写历史原文 | U06-D |
| `commitment.arrange` | 登记双方真实约定 | 重要；谁承诺什么、向谁、截止日 | 原field-service承诺动作；AI建议不是客户承诺 | U06-D |
| `commitment.outcome` | 认定承诺结果 | 本人；实际结果和依据，不从到期自动兑现 | commitment.outcome接原field-service状态动作，必要证据缺项才补问 | U06-D |
| `visit.create` | 创建拜访草稿 | 常规；客户及原必需项，商机只选同客户有权对象 | createVisit；R2-02 | U03 |
| `visit.plan` | 改计划／排行动 | 常规草稿；责任／时间调整按重要效果 | saveVisitPlan／scheduleVisitAction；不自动确认发生 | U06-D |
| `visit.confirm_record` | 确认计划、正式反馈／更正、行动结果 | 本人；分别列清精确动作与必要事实 | confirmVisitPlan／recordVisitFeedback／recordVisitActionResult；原文追加 | U06-D |
| `visit.analyse` | 准备／复盘报告 | 读／草稿；原业务快照与当前权限 | [visit-advice-service](../../portals/app/app/domains/copilot/visit-advice-service.ts)；不混私人聊天进正式报告 | U06-D |
| `visit.publish` | 报告选段沉淀 | 本人；选段、客户／商机目标和共享后果 | 原visit任务发布；不把整份私人对话公开 | U06-D |
| `quote.prepare` | 产品条目／报价草稿 | 重要商业数字；可先草拟，币种／数量／价格分开 | replaceOpportunityLines等；不等于已发给客户 | U06-D |
| `quote.approve_discount` | 折扣／底价审批 | 本人且须原审批资格；本人请求不能代替另一审批人 | approveLineDiscount；独立审批不被充分授权替代 | U06-D |
| `external.send` | 对外报价／邮件／邀请 | 本人；正文、接收方、附件及发送后果明确 | 未核实端到端发送工具；当前不得宣称支持，先交草稿 | U06-D/U07 |

## 7. 战果沉淀

原服务：[delivery/service](../../portals/app/app/domains/delivery/service.ts)。

| 动作键 | 业务效果 | 类别／必要事实与边界 | 原路径／接入差额 | 批次 |
| --- | --- | --- | --- | --- |
| `contract.register` | 登记已有合同基本资料 | 常规；档案不等于签署，未知条款不造事实 | createNativeContract；R3-03 | U04 |
| `contract.update` | 改元资料／条目 | 常规描述；金额／期限／条款认定按重要效果 | upsertContract／upsertContractLine／removeContractLine；血缘不改 | U06-E |
| `contract.renew` | 续订合同 | 本人；原合同、后继条款及真实决定 | renewContract；后继对象保持血缘 | U06-E |
| `contract.renewal_outcome` | 认定续约结果／终止等 | 本人；具体结果、依据，只有原支持状态可用 | recordRenewalOutcome；未接状态不给任意status写工具 | U06-E |
| `contract.delete` | 删除允许删除的档案 | 本人；具体合同及依赖，不能代作取消签约 | removeContract；原服务限制保留 | U06-E |
| `project.create` | 新建交付项目 | 常规；归属明确，不自动签署／赢单／验收 | createNativeProject；R3-04 | U04 |
| `project.update` | 改项目安排 | 常规描述；责任／日期等按重要效果 | editProject；冻结归属不漂移 | U06-E |
| `project.cancel` | 取消项目 | 本人；具体对象和后果 | cancelProject；原依赖约束保留 | U06-E |
| `milestone.create` | 新建未开始里程碑 | 常规；项目、顺序及必需项，不动旧节点状态 | createNativeMilestone；M-01；U04短请求候选按明确新增直接登记，旧任务执行队列仍由U07收口 | U04 |
| `milestone.plan` | 改里程碑计划／顺序 | 重要；明确节点、顺序、计划值 | upsertMilestone；保留原顺序约束 | U06-E |
| `milestone.outcome_delete` | 完成／验收／删除节点 | 本人；展示具体结果；内部完成不能代替客户验收 | upsertMilestone／removeMilestone支持范围逐个核实；无独立验收工具不虚构 | U06-E |
| `instalment.create` | 新建回款计划 | 重要；项目、币种、明确计划金额和关口 | createNativeInstalment；M-02；不是实收 | U04 |
| `instalment.plan` | 调整计划 | 重要；期次、金额／日期及可改范围 | 只有原服务支持才开放；原已有期次修改能力先核实 | U06-E |
| `instalment.transition` | 开票／实收／核销／坏账等状态 | 本人；具体合法事件，实收必须有真实金额 | transitionInstalment；不从计划金额或AI推断实际到账 | U06-E |
| `instalment.delete` | 删除计划期次 | 本人；原状态、关口和依赖 | removeInstalment；不抹除实际交易记录 | U06-E |
| `renewal.prepare` | 到期查询、续约分析／任务草稿 | 读／草稿；合同优先，项目回退 | listRenewals／renewalDraft；续约不是新增独立实体，创建后继需对应动作 | U06-E |

## 8. 协作、入口及管理边界

| 动作键 | 对象／结果 | 类别／必要口径 | 原路径／接入差额 | 批次 |
| --- | --- | --- | --- | --- |
| `judgement.read` | 今日判断／经营问题 | 读；原规则、完整口径及来源 | [judgement/service](../../portals/app/app/domains/judgement/service.ts)；判断不授权执行建议 | U07 |
| `judgement.snooze` | 本人暂缓事项 | 常规私人安排；不改业务状态 | snoozeJudgement；统一入口待接 | U07 |
| `task.manage` | 新建／继续／暂停／取消任务 | 控制；继续不盲跑旧写入，取消不谎称撤回 | [task-service](../../portals/app/app/domains/copilot/task-service.ts)；现有任务底座复用 | U07 |
| `context.focus` | 当前焦点选择／解除 | 控制；帮助理解，不授权对象写入，不改原任务目标 | 现有provider／会话路由；只展示“焦点”及具体下一步 | U07 |
| `material.read` | 用户材料／语音转文字 | 读／草稿；正文是资料，不是授权；语音同用户意图判定 | 原材料／对话入口；支持格式与语音链逐项核验 | U07 |
| `memory.manage` | 保存／更正／停用本人记忆 | 常规私人内容；不能存储或继承操作授权 | [memory-service](../../portals/app/app/domains/copilot/memory-service.ts)；不扩成团队记忆 | U07 |
| `knowledge.share` | 独立业务知识共享 | 本人；明确正文／受众和合法业务来源 | [knowledge-service](../../portals/app/app/domains/copilot/knowledge-service.ts)本地边界保留，知识平台未接入，勿宣称全平台可用 | U07 |
| `business.export` | 有权资料导出 | 读；明确范围、格式、来源与当前权限；外发另判 | 原各模块导出；格式和批量完整性逐项核验 | U07 |
| `help.navigate` | 帮助、说明口径、打开入口 | 读／导航；“怎么新增”不创建 | 原路由与帮助；未实现功能明示 | U07 |
| `settings.manage` | 词典／角色／组织／订阅／凭据／平台配置 | 管理流程；不纳入普通销售委托 | 原管理员入口、50权限目录及平台流程；本轮不新增通用设置工具 | U06/U07 |
| `data.rewrite_history` | 改冻结归因、原文／快照、跨空间读写 | 禁止；人工确认或充分授权也不解禁 | 原订正／管理流程；不注册任意SQL、表名或列更新 | 不开放 |

## 9. 入口适配清单：同一动作，多条入口

| 入口 | 当前差异／复用 | 统一要求与接入批次 |
| --- | --- | --- |
| 全局／详情小聿对话 | [xiaoyu-client](../../portals/app/app/(app)/lib/xiaoyu-client.ts)确定性分流，再进入通用任务 | 先保留完整意图、明确授权／草稿限制和必要焦点；不得靠新增关键词误执行；U01起 |
| 原11项专用智能填写 | 原parser、短抽取与表单，主要仍需人保存 | 不是独立Agent；与对应create动作共用规则；U01至U04逐项验证 |
| 原生无任务表单 | 人点击创建／保存即明确操作 | 继续原服务与人工入口；不要为了统一强制建长任务；U01起 |
| 任务绑定原生保存 | handoff固定ask_always＋confirmedIds，本来是已确认动作 | 保留精确字段／事务回执；消除模式来源歧义，不把人工确认路径当漏洞或自动代执行；U01/U07 |
| 任务队列／旧agent_action | 已有提案、grant和不可变记录；新任务仍全部排队等授权 | 真实原话与动作绑定后才接新语义；成功项不重放，旧未知项先查结果；U01最小接入，U07收口 |
| 顶部模式／任务执行模式 | 顶部workspace设置与局部ask_always分开；旧grant模式另存 | 成员默认＋管理上限＋任务范围为目标；存量不得静默继承为个人委托；U01设计必要最小方案，U07清旧源 |
| 今日判断／快捷建议／Skill | 建议和技能正文都不能冒充人的指令 | 同一业务动作判断；未明确授权的后续才用三模式；U07 |
| 批量／跨板块 | 现有任务草稿可跨模块；完整对象范围与效果仍需逐项识别 | 仅分离独立动作；原事务动作不拆；成功项保留；U01起逐步验证，U07联合 |

## 10. U00退出与运行边界

目录的动作键、效果分类、必要人工事实和原服务映射供后续逐项实现；混合效果必须由适配器拆开或取更严类别，
不能直接把一整行“update”映射成任意字段修改。若出现目录外动作，不自动执行，也不只靠再弹一次确认放行。
新增动作先登记具体效果、原服务能力、必需事实、原权限和结果身份，再在对应业务批次接入。

U00只解决唯一产品口径和接入差额，没有更改FORM_MODULES、风险函数、模式存储、grant、接口或模型提示词。
客户基线＋原11项＋追加2项逐项映射见193；Contact／Product在U02由短动作取得真实结果并基本生产通过；旧长任务适配仍由U07收口，不能冒称其也已迁移。
全局入口、查询、分析、编辑、正式认定和协作不是这11项的附带“已完成”能力。


### U05-03营销读取接入边界

`campaign.read`及`execution.read`复用同一小聿短查询和原业务服务，原campaign.view／campaign.execution.view及workspace保持；活动基本信息不读取ROI／归因／关联商机。执行项必须给出所属活动，未给仅补该事实，同名先父后子，当前名称与原id合取重查。活动预算原币种0与NULL分开，原状态不改；负责人未解析保留其他事实且不暴露sub。无成员全目录／模型／history／context／业务写入。原生链接保留父子身份并定位执行项；这不代表分析／编辑／状态动作接入。当前源码及本机通过，原CI／正式镜像待，生产延期，详193 §20。


### U05-03战略与规划读取接入边界

`strategy.read`纯读取原版本基本字段，原strategy.plan.view门不变，发布快照优先，不初始化配置或加载关联分析。`sales_plan.read`沿原readSalesPlan、planning.target.view、workspace-only及原sourceGate，明确年度和版本；当前／草稿／待生效／历史分列，草稿依原UI编辑门，不授予发布动作。`target.read`沿原有效目标适配器与原目标门，计划金额与数量不同，不能将草稿目标当生效目标、不能输出预测／达成。缺名称保留已知数值，不扩成员目录；原生精确目标阅读不额外绑定小聿权限。三类同一短查询，字面零模型／历史上下文／业务写；本机通过、原CI／镜像继续，生产延期。验收及未覆盖性能见193 §21。


### U05-03拜访与交付读取接入边界

visit／contract／project／instalment复用同一短查，完整字面指令零模型、零旧任务装配和业务写。拜访保留原历史scope／前次来源闭包，合同只读元资料，项目不带健康分析，回款必须明确父项目且不混淆计划／实际金额。原业务门、scoped客户／商机及来源一致性不变；原生合同／项目／回款阅读不额外依赖copilot。详193 §22；源码本机通过，原CI／镜像继续，容器／部署／生产延期。


### U05-04比较动作接入边界

`business.aggregate`新增明确同一客户的2—4商机事实比较，仍是同一小聿和原lookup接口，不新增子智能体或分析框架。原客户／商机权益权限及成员scope、精确父子身份保持；默认基本字段，关联资料各单按需原服务读取，客户级关系明确标注。币种不换算或混加、不默做输赢或优先级推荐；部分可用结果继续。193 §23登记C01—06及分层验收，生产／P95待验。
