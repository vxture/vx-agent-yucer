export const COMPARE_LOOKUP_TEXT = {
  "remove": "移除",
  "title": "商机比较",
  "customer": "所属客户",
  "customerHint": "输入客户完整名称或编号",
  "ready": "先输入客户，选择 2—4 个商机即可比较。",
  "hint": "只并排展示已登记事实，金额保留原币种；各单资料按需读取，客户关系会单独标注。",
  "select": "选择 2—4 个商机",
  "selected": "已选",
  "total": "有权商机",
  "compare": "开始比较",
  "reselect": "重新选择商机",
  "empty": "该客户下尚无可查看的商机。",
  "details": "本单关联资料",
  "notLoaded": "按需选择，不预先加载",
  "reload": "重新查询",
  "more": "同名结果较多，请改用商机编号。",
  "states": {
    "choose_parent": "找到同名客户，请选择所属客户。",
    "parent_missing": "当前找不到该客户或无法查看，请核对名称或编号。",
    "changed": "商机清单已变化，请重新查询后再选择。"
  },
  "itemStates": {
    "choose": "找到同名商机，请选择一条。",
    "missing": "当前客户下找不到这条商机或无法查看；其他商机结果已保留。",
    "unavailable": "这条商机暂时无法读取；其他商机结果已保留。",
    "duplicate": "这条商机已选入比较，请选择另一条。"
  }
} as const;
export const LIST_LOOKUP_TEXT = {
  "mode": "列表与汇总",
  "keyword": "名称或编号包含",
  "keywordHint": "可留空，查看筛选范围内全部记录",
  "status": "状态",
  "owner": "负责人",
  "anyOwner": "全部负责人",
  "me": "我负责",
  "tier": "客户级别",
  "anyTier": "全部级别",
  "account": "所属客户",
  "accountHint": "完整客户名称或 ACC 编号，可留空",
  "stage": "商机阶段",
  "stageHint": "完整阶段名称，可留空",
  "accounts": "客户列表",
  "opportunities": "商机列表",
  "total": "完整结果",
  "order": "编号升序",
  "amounts": "按币种汇总",
  "amount": "商机金额",
  "complete": "金额覆盖当前筛选的全部有权商机，与当前显示页无关；币种分别统计，不作汇率换算。",
  "known": "已登记金额",
  "missingAmount": "金额未登记",
  "sumUnavailable": "汇总超出可精确计算范围，请查看原记录",
  "notRecorded": "未登记",
  "notReadable": "暂不可读",
  "closeDate": "预计成交",
  "showing": "当前显示",
  "previous": "上一页",
  "more": "下一页",
  "refresh": "重新查询",
  "moreCandidates": "同名结果较多，请输入客户编号。",
  "stagesUnavailable": "阶段名称暂时无法读取，已保留商机及金额。",
  "ready": "可直接查询；未知筛选可留空。",
  "statuses": {
    "all": "全部状态",
    "prospect": "潜在",
    "active": "活跃",
    "dormant": "休眠",
    "churned": "流失",
    "open": "进行中",
    "won": "已赢单",
    "lost": "已丢单",
    "abandoned": "已放弃"
  },
  "tiers": {
    "strategic": "战略级",
    "key": "关键级",
    "standard": "普通级"
  },
  "states": {
    "empty": "没有符合当前筛选的记录。",
    "changed": "筛选结果已变化，请重新查询后继续翻页。",
    "choose_parent": "找到同名客户，请选择所属客户。",
    "parent_missing": "当前找不到该客户或无法查看，请检查完整名称或编号。",
    "filter_unavailable": "当前无法使用所选客户或阶段筛选，请重试或清除该筛选。",
    "stage_missing": "没有找到该阶段，请填写系统中的完整阶段名称。"
  }
} as const;
export const RELATED_LOOKUP_TEXT = {
  "fitMet": "已满足",
  "namesUnavailable": "部分对手名称暂时无法读取，已保留可读的竞争登记与采购标准。",
  "basic": "基础资料",
  "section": "查询内容",
  "sections": {
    "contacts": "联系人",
    "interactions": "跟进原文",
    "commitments": "承诺与约定",
    "buying_roles": "采购角色与关系",
    "competition": "竞争记录"
  },
  "empty": "尚未登记这类记录。",
  "denied": "当前无权读取这部分资料。",
  "unavailable": "这部分资料暂时无法读取，请重试。",
  "changed": "资料已变化，请重新查询，避免混用不同版本。",
  "missing": "这条原记录当前无法读取，请返回列表重新查询。",
  "roster": "以下是所属客户的联系人名册，不代表这些人已参与本商机。",
  "recordsHint": "只展示已登记记录。采购角色按商机区分，客户关系与商机角色分别标示；竞争条目保留登记时间，不代表系统已确认当前竞争结论。",
  "customerSource": "客户级记录",
  "source": "原记录",
  "more": "下一页",
  "previous": "上一页",
  "back": "返回列表",
  "original": "查看原文",
  "nextText": "继续原文",
  "excerpt": "原文摘录",
  "textPart": "原文片段",
  "notRecorded": "未登记",
  "yes": "是",
  "no": "否",
  "sourceTypes": {
    "contact": "联系人",
    "interaction": "跟进原文",
    "commitment": "承诺原文",
    "buying_role": "商机采购角色",
    "relation": "客户联系人关系",
    "competitor": "竞争登记",
    "criterion": "采购标准"
  },
  "fields": {
    "correction": "更正记录",
    "onlyUs": "登记为仅我方",
    "title": "职务",
    "department": "部门",
    "email": "邮箱",
    "mobile": "电话",
    "wechat": "微信",
    "status": "状态",
    "occurredAt": "登记／发生时间",
    "channel": "沟通方式",
    "direction": "方向",
    "dueAt": "到期日",
    "buyingRole": "采购角色",
    "stance": "态度",
    "influence": "影响力",
    "isPrimary": "主要联系人",
    "relationType": "关系",
    "present": "登记时仍在竞争",
    "isIncumbent": "在位供应商",
    "shapedBy": "标准来源",
    "fit": "满足程度",
    "fitNote": "说明"
  },
  "values": {
    "economic": "经济决策人",
    "technical": "技术决策人",
    "blocker": "阻碍者",
    "antagonist": "反对",
    "we_owe": "我方承诺",
    "they_owe": "对方承诺",
    "phone": "电话",
    "video": "视频",
    "visit": "拜访",
    "onlyUs": "登记为仅我方",

    "active": "在职",
    "inactive": "已离职",
    "unknown": "未知",
    "open": "待兑现",
    "met": "已兑现",
    "missed": "未兑现",
    "waived": "已免除",
    "ours": "我方承诺",
    "theirs": "对方承诺",
    "outbound": "我方发起",
    "inbound": "对方发起",
    "meeting": "会议",
    "call": "电话",
    "email": "邮件",
    "chat": "即时沟通",
    "im": "即时沟通",
    "event": "活动",
    "onsite": "现场",
    "other": "其他",
    "economic_buyer": "经济决策人",
    "technical_buyer": "技术决策人",
    "user": "使用者",
    "coach": "支持者",
    "gatekeeper": "把关者",
    "champion": "倡导者",
    "supporter": "支持",
    "neutral": "中立",
    "opponent": "反对",
    "reports_to": "汇报给",
    "peer_of": "同级",
    "allied_with": "协作",
    "opposed_to": "对立",
    "referred_by": "由其引荐",
    "us": "我方",
    "buyer": "采购方",
    "rfp": "招标要求",
    "partial": "部分满足",
    "unmet": "未满足"
  }
} as const;

export const PLANNING_LOOKUP_TEXT = {
  strategy: "战略", sales_plan: "销售规划", sales_target: "销售目标",
  year: "规划年度", yearHint: "例如 2027", targetTerm: "目标周期", targetHint: "例如 Y2027 或 2027Q1",
  versions: "规划版本", draft: "草稿", version: (n: number) => `V${n}`,
  states: { current: "当前生效", scheduled: "待生效", historical: "历史发布", draft: "未发布草稿" },
  publication: { published: "已发布版本", draft: "未发布草稿" },
  closure: { closed: "已结束", open: "未结束" },
  scope: { workspace: "全工作区", territory: "销售区域", owner: "个人" },
  source: { published: "已生效销售规划", registered: "独立登记目标" },
  planned: "计划目标", planHint: "计划值不代表已达成。草稿、待生效与当前生效版本分别展示。",
  targets: "本版已登记目标", noTargets: "本版未登记目标", targetValue: "目标值", count: (n: string | number) => `${n} 家`,
  moreLines: (shown: number, total: number) => `显示 ${shown} / ${total} 项，完整内容请打开原版本。`,
  choice: (n: number) => `选项 ${n}`, moreTargets: "还有其他目标，请打开销售规划查看完整内容。", recordId: "记录标识", back: "返回销售规划",
} as const;

export const DELIVERY_LOOKUP_TEXT = {
  visit: "拜访", contract: "合同", project: "交付项目", instalment: "回款计划",
  parent: "所属项目", parentHint: "输入项目完整名称或编号", parentRequired: "请补充所属项目，即可读取这期回款计划。",
  parentMissing: "未找到当前可访问的所属项目", chooseParent: "找到同名项目，请先选择所属项目",
  term: "期次或记录标识", termHint: "例如 1，或已知记录标识", sequence: (n: string | number) => `第${n}期`,
  more: "还有其他同名记录，可按原编号或已知记录标识精确查询。",
  visitStatus: { draft: "草稿", scheduled: "已安排", occurred: "已发生", closed: "已结束", cancelled: "已取消" },
  contractStatus: { draft: "草稿", active: "生效", terminated: "已终止" },
  planState: { draft: "未确认草稿", confirmed: "已确认准备" }, recorded: "已登记",
  contractOrigin: { renewal: "续约档案", registered: "独立登记" },
  engagement: { one_off: "一次性交付", subscription: "订阅交付" },
  contractHint: "这里只展示系统已登记的合同资料，不代表系统完成了法律签署。",
  revenueHint: "计划金额与实收分别显示；登记状态、到期和到账日期均沿原记录，不推断已经付款。",
  back: "返回客户资料", record: "原记录资料",
} as const;

export const BASIC_LOOKUP_TEXT = {
  loginRequired: "登录已过期，请恢复登录后重新查询。", signIn: "恢复登录",
  title: "快速查询", help: "直接查看已登记的客户、商机、产品、方案、细分市场、线索、信号、营销活动、销售规划和交付资料。未知资料留空，可打开原记录补充。",
  kind: "查询对象", account: "客户", opportunity: "商机", product: "产品", solution: "方案", segment: "细分市场", lead: "线索", signal: "信号", campaign: "营销活动", execution: "活动执行项", term: "名称或编号", placeholder: "输入完整名称或业务编号",
  search: "查询", working: "正在读取已登记资料…", stop: "停止", retry: "重新查询", empty: "输入名称或编号，查看当前基础资料。",
  missing: "未找到当前可访问的记录", missingHint: "请核对完整名称、编号或查询对象。", choose: "找到同名记录，请选择一条", more: "还有其他同名记录，可使用完整编号精确查询。",
  unavailable: "暂时无法读取，输入已保留，请重试。", denied: "当前无法查看这类资料，请检查登录和访问权限。", open: "打开详情",
  readAt: "查询时间", notRecorded: "未登记", notReadable: "暂时无法读取", unsupported: "当前尚无独立细分行业字段",
  sourceRetained: "来源已保留，可打开原始信号查看。",
  fields: { tier: "客户级别", industry: "主行业", subindustry: "细分行业", employeeCount: "员工数", website: "官网", province: "省份", region: "区域", stage: "当前阶段", status: "状态", amount: "商机金额", expectedCloseAt: "预计成交", requirement: "需求", probability: "成交概率", productType: "产品类型", unit: "计价单位", catalogStatus: "产品状态", novelty: "新旧分类", firstPublishedAt: "首次发布", summary: "方案概述", scenario: "适用场景", priority: "优先级", industries: "目标行业", regions: "目标区域", sizes: "客户规模", needSummary: "需求概述", customerNeed: "客户需求", buyingScenario: "购买场景", expectedOutcome: "预期改善", entryBarrier: "进入门槛", companyName: "公司名称（原记录）", leadSubject: "线索主题", contactName: "联系人", leadStatus: "线索状态", leadSummary: "线索摘要", leadOrigin: "原始来源类型", storedScore: "已登记评分", nextFollowUpOn: "下次跟进", createdAt: "登记时间", signalStatus: "信号状态", signalType: "信号类型", signalSource: "原始来源", sourceRef: "来源引用", detectedAt: "发现时间", evidenceSummary: "原始摘要", campaignStatus: "活动状态", channel: "渠道", startsAt: "开始日期", endsAt: "结束日期", budgetAmount: "登记预算", campaignOwner: "活动负责人", executionStatus: "执行状态", actionType: "行动类型", dueAt: "到期日期", assignee: "执行负责人", strategyStatus: "战略状态", strategyTypeName: "战略类型", period: "周期", objective: "战略目标", versionNo: "版本", publication: "发布状态", approvedAt: "批准时间", planningState: "所选版本", planningClosed: "年度状态", effectiveAt: "生效时间", assumptions: "规划假设", customerPrerequisites: "客户前提", productPrerequisites: "产品前提", peoplePrerequisites: "人员前提", servicePrerequisites: "服务前提", targetMetric: "目标指标", targetStatus: "目标状态", targetScope: "责任范围", targetScopeName: "责任对象", targetMoney: "计划金额", targetCount: "计划客户数", targetSource: "目标来源", visitStatus: "拜访状态", visitRevision: "记录修订", visitPlanState: "准备版本", visitPlannedAt: "计划拜访时间", visitLocation: "地点", durationMinutes: "计划时长（分钟）", visitGoals: "本版拜访目标", visitFeedback: "反馈登记", visitSource: "前次拜访来源", registeredAccount: "所属客户", linkedOpportunity: "关联商机", contractStatus: "档案状态", registeredContractAmount: "登记合同金额", signedAt: "登记签署日期", termStart: "起始日期", termEnd: "到期日期", noticeDays: "提前通知天数", contractOrigin: "档案来源", projectStatus: "项目状态", registeredProjectAmount: "登记合同金额", engagementType: "交付类型", projectManager: "项目负责人", instalmentSequence: "期次", revenueStatus: "登记回款状态", plannedRevenue: "计划回款金额", actualRevenue: "已登记实收金额", settledAt: "登记到账日期" },
  tiers: { strategic: "战略级", key: "关键级", standard: "普通级" }, statuses: { open: "进行中", won: "已赢单", lost: "已输单", abandoned: "已放弃", active: "启用", paused: "暂停", retired: "已停用" },
  parentCampaign: "所属活动", parentHint: "输入活动完整名称或编号", parentRequired: "请补充所属活动，即可读取这个执行项。", parentMissing: "未找到当前可访问的所属活动", chooseParent: "找到同名活动，请先选择所属活动", moreExecutions: "还有同名执行项，可按已知记录标识查询或打开所属活动。",
  leadOrigins: { manual: "直接登记", signal: "信号转入", campaign: "营销活动", signal_campaign: "信号／营销活动" },
  moreSignals: "还有其他同名信号，可按已知记录标识查询或打开信号清单。", excerpt: "仅显示摘要前段，完整内容请打开原记录。",
  novelties: { new: "新增", existing: "存量" },
  composition: "方案组成", quantity: "数量", required: "标准项", optional: "可选项", noItems: "未登记组成产品", moreItems: (shown: number, total: number) => `显示 ${shown} / ${total} 项，完整组成请打开详情。`,
};

import type { SignalType } from "../../domains/signal/lib/scoring";
export const XIAOYU_ACCOUNT_FACT_TEXT = {
  subindustry: "细分行业", industry: "主行业", tier: "客户级别", employeeCount: "员工数",
  website: "官网", province: "所在省份", region: "区域",
  unsupportedSubindustry: "当前客户资料尚无独立细分行业字段",
  tiers: { standard: "普通级", key: "关键级", strategic: "战略级" },
  unconfirmed: "暂时无法确认", unreadableIndustry: "已登记，名称暂时无法读取", missing: "未登记",
  incomplete: "暂时无法完整读取", headcount: (count: number) => `${count} 人`,
  missingCustomer: (name: string) => `未找到当前可访问的客户“${name}”。请核对客户名称或编号。`,
  selectCustomer: (limited: boolean) => `请先确认要查询的客户${limited ? "，当前结果尚未完整列出" : ""}：`,
  unreadableCustomer: (name: string) => `暂时无法读取客户“${name}”的基础资料。`,
  identity: (name: string, accountNo: string) => `${name}（${accountNo}）`,
  customerHeader: (name: string, accountNo: string) => `客户“${name}”（${accountNo}）：`,
  factLine: (label: string, value: string) => `- ${label}：${value}`,
  open: "打开客户资料", list: "查看客户清单",
};

export const WINLOSS_WORKSPACE_TEXT = {
  owner: "\u8d1f\u8d23\u4eba",
  leave: "\u590d\u76d8\u6709\u672a\u4fdd\u5b58\u4fee\u6539\uff0c\u786e\u5b9a\u79bb\u5f00\uff1f",
  "list": "\u590d\u76d8\u6e05\u5355",
  "analysis": "\u539f\u56e0\u5206\u6790",
  "help": "\u6309\u5b9e\u9645\u5173\u95ed\u65e5\u671f\u5f52\u671f\uff1b\u8d62\u5355\u7387\u4e3a\u8d62\u5355\u00f7\uff08\u8d62\u5355\uff0b\u4e22\u5355\uff09\uff0c\u4e3b\u52a8\u653e\u5f03\u72ec\u5217\u3002\u539f\u56e0\u5206\u6790\u4ec5\u7edf\u8ba1\u5df2\u767b\u8bb0\u4e14\u7ed3\u679c\u4e00\u81f4\u7684\u590d\u76d8\u3002\u5173\u8054\u5bf9\u8c61\u4f7f\u7528\u5f53\u524d\u5f15\u7528\uff0c\u4e0d\u4ee3\u8868\u5386\u53f2\u5feb\u7167\uff1b\u91d1\u989d\u6309\u539f\u5e01\u79cd\u5206\u522b\u5c55\u793a\uff0c\u4e0d\u91cd\u590d\u5206\u644a\u5230\u5e02\u573a\u6216\u4ea7\u54c1\u3002",
  "sample": "\u5173\u95ed\u6837\u672c",
  "coverage": "\u590d\u76d8\u8986\u76d6",
  "pending": "\u5f85\u590d\u76d8",
  "reviewed": "\u5df2\u590d\u76d8",
  "all": "\u5168\u90e8\u8bb0\u5f55",
  "unclassified": "\u539f\u56e0\u672a\u586b",
  "stale": "\u7ed3\u679c\u5f85\u6838",
  "undated": "\u65e5\u671f\u5f85\u8865",
  "period": "\u5468\u671f\u6837\u672c",
  "outcomes": "\u5168\u90e8\u7ed3\u679c",
  "region": "\u5168\u90e8\u533a\u57df",
  "reason": "\u5168\u90e8\u539f\u56e0",
  "unknownReason": "\u539f\u56e0\u4e0d\u53ef\u7528",
  "reasonHelp": "\u539f\u56e0\u5b57\u5178\u5f15\u7528\u4e0d\u53ef\u7528\u65f6\u4fdd\u7559\u539f\u5f15\u7528\uff1b\u7ed3\u679c\u53d8\u5316\u7684\u65e7\u590d\u76d8\u4e0d\u53c2\u4e0e\u539f\u56e0\u5206\u5e03\uff0c\u8bf7\u91cd\u65b0\u6838\u5bf9\u3002",
  "winRate": "\u8d62\u5355\u7387",
  "won": "\u8d62\u5355",
  "lost": "\u4e22\u5355",
  "abandoned": "\u653e\u5f03",
  "sampleUnit": "\u7b14",
  "money": "\u6837\u672c\u91d1\u989d",
  "missing": "\u91d1\u989d\u5f85\u8865",
  "detail": "\u67e5\u770b\u590d\u76d8",
  "edit": "\u4fee\u6539\u590d\u76d8",
  "evidence": "\u67e5\u770b\u5e95\u7a3f",
  "record": "\u767b\u8bb0\u590d\u76d8",
  "source": "\u76f8\u5173\u5bf9\u8c61",
  "sourceHelp": "\u4ee5\u4e0b\u8df3\u8f6c\u6253\u5f00\u5f53\u524d\u5173\u8054\u5bf9\u8c61\uff0c\u4fee\u6539\u9700\u5728\u6240\u5c5e\u6a21\u5757\u4fdd\u5b58\uff1b\u672c\u9875\u4e0d\u4f1a\u6539\u5199\u5546\u673a\u7ed3\u679c\u6216\u5386\u53f2\u5f52\u56e0\u3002",
  "account": "\u5ba2\u6237\u6863\u6848",
  "strategy": "\u6218\u7565\u8be6\u60c5",
  "campaign": "\u5e02\u573a\u884c\u52a8",
  "planning": "\u9500\u552e\u89c4\u5212",
  "noSample": "\u672c\u671f\u6682\u65e0\u5173\u95ed\u6837\u672c",
  "noSampleHint": "\u53ef\u5207\u6362\u5468\u671f\u3001\u533a\u57df\u6216\u67e5\u770b\u65e5\u671f\u5f85\u8865\uff1b\u7edf\u8ba1\u4ec5\u5305\u542b\u5f53\u524d\u6709\u6743\u67e5\u770b\u7684\u5546\u673a\u3002",
  "search": "\u641c\u7d22\u5546\u673a\u3001\u7f16\u53f7\u6216\u5ba2\u6237",
  "reviewer": "\u590d\u76d8\u4eba\u5458",
  "loading": "\u6b63\u5728\u8bfb\u53d6\u590d\u76d8\u2026",
  "failed": "\u6682\u65f6\u65e0\u6cd5\u8bfb\u53d6\uff0c\u8bf7\u91cd\u8bd5",
  "retry": "\u91cd\u65b0\u8bfb\u53d6",
  "noDraft": "\u5e95\u7a3f\u90e8\u5206\u6765\u6e90\u65e0\u6cd5\u8bfb\u53d6\uff0c\u8bf7\u5728\u5546\u673a\u8be6\u60c5\u6838\u5bf9\uff1b\u7a7a\u7f3a\u4e0d\u4ee3\u8868\u6ca1\u6709\u95ee\u9898\u3002",
  "closed": "\u5173\u95ed\u65e5\u671f",
  "status": "\u590d\u76d8\u72b6\u6001",
  "summary": "\u7ecf\u9a8c\u603b\u7ed3",
  "dateHelp": "\u65e5\u671f\u5f85\u8865\u4e0d\u7eb3\u5165\u6240\u9009\u5468\u671f\u7edf\u8ba1\u3002",
  "clear": "\u6e05\u9664\u7b5b\u9009",
  "reasonCount": "\u539f\u56e0\u5206\u5e03",
  "readonly": "\u5546\u673a\u7ed3\u679c",
  "saved": "\u5df2\u4fdd\u5b58\u590d\u76d8",
  "evidenceHelp": "\u5e95\u7a3f\u6574\u7406\u6ed1\u5355\u3001\u627f\u8bfa\u3001\u5173\u7cfb\u4e0e\u8ba9\u4ef7\u4e8b\u5b9e\uff1b\u4e0d\u7b49\u4e8e\u4eba\u5de5\u539f\u56e0\u7ed3\u8bba\uff0c\u5efa\u8bae\u987b\u663e\u5f0f\u91c7\u7eb3\u3002",
  "staleHelp": "\u73b0\u6709\u590d\u76d8\u7ed3\u679c\u4e0e\u5f53\u524d\u5546\u673a\u7ed3\u679c\u4e0d\u540c\uff0c\u9700\u6838\u5bf9\u540e\u91cd\u65b0\u4fdd\u5b58\u3002",
  "limit": "\u6700\u591a 4000 \u5b57",
  "competitorHint": "\u4f8b\u5982\uff1a\u5ba2\u6237\u6700\u7ec8\u9009\u62e9\u7684\u4f9b\u5e94\u5546",
  "lessonsHint": "\u4f8b\u5982\uff1a\u65e9\u671f\u7f3a\u5c11\u6280\u672f\u8d1f\u8d23\u4eba\u652f\u6301\uff1b\u4e0b\u6b21\u5728\u65b9\u6848\u9a8c\u8bc1\u524d\u8865\u9f50\u5173\u952e\u4eba\u6c9f\u901a\u3002",
  "moneyHelp": "\u91d1\u989d\u4e3a\u5f53\u524d\u5546\u673a\u8bb0\u5f55\uff1b\u672a\u77e5\u91d1\u989d\u5355\u5217\uff0c\u591a\u4e2a\u5e01\u79cd\u5206\u522b\u6c47\u603b\uff0c\u4e0d\u6362\u6c47\u3002"
};

/* eslint-disable */
// User-facing strings for the product surfaces.
//
// DELIBERATE, CONTAINED DEVIATION FROM THE ASCII-ONLY SOURCE RULE.
//
// CLAUDE.md requires source files to be ASCII-only. yucer's primary market is
// Chinese enterprise sales organisations (brand.ts sets defaultLocale zh-CN and
// the whole product spec is authored in Chinese), so its interface text cannot
// be ASCII and remain the product it is meant to be.
//
// Rather than spreading that conflict across every component, every user-facing
// string in the product UI lives HERE. The consequence is precise and reviewable:
//   - exactly ONE source file under app/ contains non-ASCII characters;
//   - every other file - rules, gates, clients, view mapping, components -
//     stays ASCII and can be checked mechanically;
//   - swapping this for a real i18n catalog later is a change of import, not a
//     rewrite of the components.
//
// If the owner rules that source must be ASCII without exception, this file is
// the single thing to replace, and nothing else moves. Registered as the reason
// a deviation exists rather than left silent - see the deviation discipline in
// CLAUDE.md.

import type { Stage } from "../../domains/pipeline/lib/stage";
import type { GapBasis } from "../../domains/account/lib/completeness";
import type { ForecastCategory } from "../../domains/pipeline/lib/forecast";
import type { ActionStatus } from "../../domains/copilot/lib/action";
import type { MilestoneStatus, RevenueStatus } from "../../domains/delivery/lib/revenue";
import type { PeerBenchmark } from "../../domains/account/lib/benchmark";
import type { IcpDimension, IcpFeatureStatus } from "../../domains/strategy/lib/icp";
import type { FindingSource, RiskFinding, RiskLevel } from "../../domains/account/lib/risk-types";
import type { RenewalRiskBasis, RenewalRiskLevel } from "../../domains/delivery/lib/renewal-risk";

export const STAGE_LABEL: Record<Stage, string> = {
  qualify: "合格判定",
  discover: "需求挖掘",
  validate: "方案验证",
  propose: "方案报价",
  negotiate: "谈判签约",
  won: "赢单",
  lost: "丢单",
};

export const FORECAST_LABEL: Record<ForecastCategory, string> = {
  pipeline: "管道",
  best_case: "乐观",
  commit: "承诺",
  closed: "已成交",
};

export const ACTION_STATUS_LABEL: Record<ActionStatus, string> = {
  proposed: "待裁决",
  accepted: "已采纳",
  rejected: "已拒绝",
  executed: "已执行",
  failed: "执行失败",
  expired: "已过期",
};

export const REVENUE_STATUS_LABEL: Record<RevenueStatus, string> = {
  planned: "计划中",
  invoiced: "已开票",
  settled: "已回款",
  overdue: "逾期",
  written_off: "坏账",
};

export const MILESTONE_STATUS_LABEL: Record<MilestoneStatus, string> = {
  pending: "待开始",
  in_progress: "进行中",
  done: "已完成",
  missed: "已错过",
};

/**
 * The one line under each page title (owner, 2026-10-02: 面向租户用户，极其简要).
 * Written for the tenant's own user: what the page is for, nothing about how
 * it was decided. header-standard.test.ts holds the length and the wording.
 */
export const PAGE_BRIEF: Record<string, string> = {
  forecast: "规则把每笔商机归到哪一档，与你的判断放在一起看。",
  pipeline: "按阶段看全部在谈的商机。",
  collection: "已承诺、还没到账的钱，逾期的最先看到。",
  attainment: "目标完成到哪了，还差多少。",
  winloss: "赢单与输单的原因，用来复盘。",
  copilot: "助手给出的建议，由你决定是否采纳。",
  quote: "商机的报价与审批进度。",
  catalog: "公司在售的产品与服务。",
  segment: "把要打的市场切成块，按优先级排。",
  planning: "各区域、各负责人的目标与分配。",
  solution: "由多个产品组合成的成套方案。",
  pricebook: "产品的标价与底价。",
  renewal: "订阅项目到期前的续约提醒。",
  lead: "新进线索的分派与跟进。",
  campaign: "\u8425\u9500\u6d3b\u52a8\uff0c\u4ee5\u53ca\u5b83\u5e26\u6765\u7684\u7ebf\u7d22\u3002",
  named: "\u5168\u5c40\u91cd\u70b9\u5ba2\u6237\uff0c\u5173\u8054\u5404\u5e74\u5ea6\u76ee\u6807\u4e0e\u884c\u52a8\u3002",
  delivery: "合同签下之后，项目交付得怎么样。",
  account: "全部客户，一处查看。",
  signal: "客户身上值得跟进的变化。",
  funnel: "从线索到赢单，每一步还剩多少。",
  strategy: "本周期打哪个市场、要达成什么。",
  adminOpportunity: "商机的阶段、原因与类型设置。",
  adminDivision: "销售区域的划分。",
  adminOrg: "公司的组织架构。",
  adminReminder: "多久没跟进、多久到期时开始提醒。",
  adminRoles: "角色，以及各自拥有的权限。",
  adminRoleGroups: "把角色归成组，便于管理。",
  adminScope: "成员能看到哪些数据。",
  adminProduct: "公司可售产品的维护。",
  adminAudit: "谁在什么时候做了什么。",
  adminPermissions: "每一项权限归哪些角色。",
  adminDiagnostics: "系统连接与运行状态。",
  adminIndustry: "行业、客户类型与规模的可选项。",
  adminMembers: "团队成员及其角色。",
};

/** The tag after the title on pages whose count is not already a roster's. */
export const PAGE_TAG = {
  checksOk: (ok: number, total: number) => `${ok}/${total} 项连通`,
  options: (n: number) => `${n} 项可选`,
  stages: (n: number) => `${n} 个阶段`,
  products: (n: number) => `${n} 个产品`,
  rules: (n: number) => `${n} 条规则`,
  attained: (pct: number) => `目标已完成 ${pct}%`,
};

/** Domain navigation labels, keyed by the nav entry key. */
export const DOMAIN_LABEL: Record<string, string> = {
  national: "销售大屏",
  strategy: "市场战略",
  segment: "细分市场",
  solution: "解决方案",
  pricebook: "产品定价",
  // 销售区域 is a SECTION of 销售规划 since 2026-09-08, not a module of its
  // own; the label stays because the section still needs a name.
  territory: "销售区域",
  division: "区域设置",
  namedAccount: "\u91cd\u70b9\u5ba2\u6237",
  quote: "报价管理",
  routing: "线索分派",
  renewal: "合同续约",
  // 权限策略 (owner, 2026-09-11): 战果沉淀域新增的占位模块，尚无页面/权限点/
  // 数据表 - 见 PLACEHOLDER_MODULES.
  contract: "合同管理",
  forecastRule: "预测检视",
  attainment: "承诺达成",
  winLossReview: "赢丢复盘",
  collection: "回款管理",
  planning: "销售规划",
  campaign: "营销活动",
  account: "客户管理",
  signal: "商机智探",
  lead: "线索管理",
  funnel: "漏斗全景",
  pipeline: "商机管理",
  delivery: "项目交付",
  copilot: "\u667a\u80fd\u5de5\u4f5c\u53f0",
  catalog: "产品目录",
  home: "\u9996\u9875",
  queue: "待我裁决",
  // 配置管理平面的条目 (2026-09-08). 四字为准 (owner)，每个条目一件事。
  // 组织管理（owner 2026-09-10：成员管理改为组织管理，含菜单和页面）。
  members: "组织管理",
  roles: "角色管理",
  // 权限策略（owner 2026-09-10：参考平台治理平面的权限策略页布局改名 -
  // 这页从不新建/编辑权限，"管理" 名不副实；权限的判断权归属和授权在
  // 角色管理里做，这里只读地说明策略本身长什么样）。
  permissions: "权限策略",
  scope: "数据范围",
  orgUnit: "组织架构",
  strategyConfig: "\u6218\u7565\u914d\u7f6e",
  product: "产品配置",
  winLossReason: "赢丢原因",
  opportunityConfig: "业务配置",
  stage: "商机阶段",
  contracttype: "签约类型",
  businessform: "业务形态",
  // 客户分类 (incr/0040, grown to four vocabularies by incr/0071-0072; renamed
  // from 行业分类, owner 2026-09-16): 行业/客户类型/客户规模/客户性质, four ways
  // of answering "who is this customer", bundled on one page.
  industry: "客户分类",
  reminderThreshold: "提醒阈值",
  forecastThreshold: "预测阈值",
  ageingPolicy: "账龄分档",
  pricingPolicy: "计价规则",
  // 安全审计 (owner, 2026-09-17): 从占位条目变为真实页面 - 记录对配置的操作
  // (成员/角色相关的写操作)，不涉及业务数据。改名自旧的"操作审计"占位标签。
  audit: "安全审计",
  // 赋能分析 (owner, 2026-09-17): 大屏风格的 AI 使用分析 - 每个人执行了多少
  // 任务、采纳/拒绝了多少建议。取代被否决的"使用分析"页 ("这些是分析吗，
  // 这是统计一下")。
  enablement: "赋能分析",
  // 系统验证 (owner, 2026-09-17): 是否与平台的连接本身是健康的 - 不是配置
  // 改没改（安全审计），也不是业务数据。
  diagnostics: "系统验证",
  strategyDiag: "战略诊断",
};

/**
 * The five functional domains - see functional-domains.ts for why these five
 * and why they speak in this register.
 *
 * THE 域 SUFFIX IS BACK (2026-09-04), and the reason it left is worth keeping,
 * because it was a measurement error rather than a judgement.
 *
 * It came off on the argument that these names are read once, in the launcher,
 * where five parallel columns already say "these are a set". That was checked
 * with a DOM query that filtered for elements with no child nodes - and the
 * label carries an Icon, so the query stepped over the one place the name is
 * actually read constantly. The name renders in THREE places:
 *
 *   the board rail   every page, 12px, muted, above the module cards
 *   the domain home  the h1
 *   the launcher     on open
 *
 * In the rail the suffix earns its two pixels. nav-board.tsx already worried
 * about exactly this - "Not a card: it labels the cards under it, and giving it
 * one would make the domain look like a sixth module" - and solved it visually
 * while the NAME stayed the same four-character shape as 承诺达成 and 客户管理
 * sitting underneath it. 域 is the other half of that fix. On the domain home
 * the page body already says 「这个域此刻」and 「这个域里有什么」, so the h1 was
 * the one line on the page not admitting what it was.
 *
 * Against, honestly: in the launcher the trigger already reads 切换功能域, so
 * five more 域 there are mild redundancy. Two contexts to one, and the cost is
 * nothing - measured in the rail at 68px of text becoming 80px, no wrap, same
 * 28px row, in a 280px column.
 *
 * The uniform four-character grid this breaks was the weakest of the original
 * arguments, and it pointed the wrong way: identical length made a domain and a
 * module look like peers when one contains the other. Five against four is the
 * level difference, spelled.
 *
 * ENGLISH DOES NOT FOLLOW, and that asymmetry is the point rather than an
 * oversight - see messages.en.ts.
 */
export const DOMAIN_GROUP_LABEL: Record<string, string> = {
  armory: "战略武备域",
  deployment: "作战部署域",
  recon: "战场侦察域",
  position: "阵地经营域",
  settlement: "战果沉淀域",
};

/**
 * One line under each domain name, phrased as the QUESTION it answers rather
 * than a summary of its contents. The contents are already listed underneath;
 * a second list of them in prose would be the same information twice, and it
 * is not what a reader hovering over a new word needs.
 */
/** 域首页：跨模块事实的名字。每一条都是两个模块页各持一半、谁都说不全的那件事。 */
export const NAMED_ACCOUNT_TEXT = {
  create: "新建客户",
  link: "关联客户",
  linkTitle: "关联战略客户",
  linkWhy: "检索并选择已有客户，补齐经营信息后设为战略级。",
  search: "检索客户",
  searchPlaceholder: "客户名称或客户编号",
  noMatches: "没有匹配的客户",
  selected: "已选择",
  change: "更换客户",
  select: "选择",
  included: "已纳入",
  confirm: "确认关联",
  linked: "已纳入战略客户",
  planLoadFailed: "经营信息加载失败，请重试",
  loading: "正在加载经营信息…",
  retry: "重试",
  customer: "客户",
  owner: "负责人",

  // 模块叫「战略客户」，收的却是战略级 + 关键级两档（page.tsx 的过滤是
  // tier !== "standard"）。所以这里的文案一律说「已分级」而不是复述模块名：
  // 名册里躺着两档，只报最高那一档的名字会让计数与内容对不上。
  why: "已分级的客户名单。这份名单决定信号定向盯谁，也决定跟进节奏对谁更严。",
  tagNamed: (n: number) => `${n} 家已分级`,
  none: "还没有分级过的客户",
  noneWhy:
    "新建客户，或从已有客户中选择并纳入战略经营。战略级与关键级客户将在这里集中展示。",
} as const;

export const ACCOUNT_OPERATING_TEXT = {
  title: "经营信息",
  tier: "客户级别",
  required: "战略级客户必须填写经营周期、目标金额和两项跟进间隔。",
  optional: "普通级与关键级客户可暂不填写，也可提前完善经营信息。",
  enable: "填写经营信息",
  save: "保存级别与经营信息",
} as const;

export const ROUTING_TEXT = {
  singleLead: "\u5f53\u524d\u7ebf\u7d22",
  queue: "\u5f85\u5904\u7406\u961f\u5217",
  applyOwner: "\u786e\u8ba4\u5206\u6d3e",
  analysing: "\u5206\u6790\u4e2d",

  title: "线索分派",
  why: "先按区域，再按负载：区域决定谁有资格接，负载决定这几个人里该谁接。",
  none: "没有待分派的线索",
  noneWhy: "已转化和已判负的线索不在此列——它们的归属已经定了。",
  colLead: "线索",
  colCurrent: "当前归属",
  colSuggested: "规则建议",
  colBasis: "依据",
  colApply: "应用",
  unowned: "无人",
  alreadyThere: "已在规则位置",
  apply: "指给他",
  applied: "已指派",
  denied: "你没有分派线索的权限。",
  unroutable: {
    no_region: "线索未匹配客户，无区域",
    no_territory: "该区域无区域覆盖",
    no_owner: "覆盖区域无负责人",
  } as Record<string, string>,
  basisSole: (region: string, territory: string) => `${region} 由「${territory}」覆盖，这片地只有一个负责人`,
  basisTie: (region: string, n: number, territory: string, load: number) =>
    `${region} 有 ${n} 个负责人覆盖，「${territory}」手上最少（${load} 条）`,
  openAccount: "打开客户档案",
  colRegion: "区域",
  noRegion: "无区域",
  // 智能分配 (owner, 2026-09-06). The strip, the analysis block and their
  // vocabulary were removed with them: the page is a list, the thinking is
  // something you ask for, and its result lives in the assistant.
  // 标题行的标签 (owner, 2026-09-06). The page DOES route on load - the owner
  // was asked and chose it - so these are the router's own counts: how many
  // would move, and how many nothing can place.
  tagOpen: (n: number) => `${n} 条待分派`,
  tagPending: (n: number) => `${n} 条可指派`,
  tagBlocked: (n: number) => `${n} 条分不出去`,
  assignTitle: "智能分配",
  // WHAT THE ANALYSIS COULD NOT PROPOSE, in the same result. A lead nobody can
  // place is not a move to accept - it is a hole somewhere else, and each of
  // the three is a different person's job.
  adviceNoRegion: (n: number) => `${n} 条没有区域：客户还没匹配上，或者档案里区域是空的。规则连第一步都走不了。`,
  adviceNoTerritory: (n: number) => `${n} 条所在的区域没有任何在用的销售区域覆盖——地图缺了一块。`,
  adviceNoOwner: (n: number) => `${n} 条有区域覆盖，但那个区域没有负责人。图是全的，人没定。`,
  adviceImbalance: (who: string, n: number, share: number) =>
    `全部采纳之后，${who} 会拿到 ${n} 条，占 ${share}%。这片地只有他一个人管就没问题，不止一个就值得再看一眼。`,
  blockedTitle: "分不出去的",
  assignIdle: "按区域和负载算一遍，看看哪些线索该换人。算完只是建议，采不采纳你定。",
  assignRun: "智能分配",
  assignAgain: "重新分析",
  assignDiscard: "放弃",
  assignAccept: "采纳",
  assignFound: (n: number) => `${n} 条建议`,
  assignNone: "没有需要换人的线索——现有归属和规则一致。",
  assignAllDone: "建议都处理完了。",
  assignMove: (from: string, to: string) => `${from} → ${to}`,
} as const;

export const RENEWAL_TEXT = {
  title: "合同续约",
  // 提前多少天不再是写死的 90——incr/0066 把它挪进「提醒阈值」页，工作区自己设。
  none: "没有临近到期的订阅项目",
  noneWhy: "一次性项目不产生续约；订阅项目要进入到期前的提醒窗口才出现在这里，窗口天数在「提醒阈值」页配置。",
  colProject: "项目",
  colEnds: "到期",
  colAmount: "上期金额",
  colAnalysis: "商机分析",
  colVerdict: "结论",
  colOpen: "动作",
  open: "开商机",
  opened: "已创建",
  denied: "你没有创建商机的权限。",
  // 已过期的排在最前，说法也不一样：那不是「还有 -12 天」。
  lapsed: (days: number) => `已过期 ${days} 天`,
  // L4 批二 (§9.1): 这个日期从哪来 - 合同的是「到期日减通知期」, 项目的是结束日。
  anchorContract: (no: string) => `按合同 ${no} 通知期`,
  anchorProject: "按项目结束日",
  // 合同锚点的日期是通知截止日, 不是到期日: 过了它合同仍在期内。
  noticePassed: (days: number) => `通知期已过 ${days} 天`,
  noticeIn: (days: number) => `距通知截止 ${days} 天`,
  tagNoticeMissed: (n: number) => `${n} 个已过通知期`,
  dueIn: (days: number) => `还有 ${days} 天`,
  noEndDate: "未填到期日",
  risk: {
    low: "交付正常",
    // 用的是事实推出来的健康度，不是交付团队自己报的那个。
    watch: "交付有风险，谨慎接触",
  } as Record<string, string>,
  rowCount: (n: number) => `${n} 个待续`,
  searchHint: "项目名、项目号",
  filterAllRisk: "全部续约风险",
  riskLow: "交付正常",
  riskWatch: "交付有风险",
  /** A renewal nobody has assessed - a real answer, and the one somebody
   *  auditing coverage is looking for. */
  riskNone: "无评级",
  narrowedNote: "已按检索条件收窄",
  notDue: {
    not_subscription: "一次性项目，交付即结束",
    no_end_date: "订阅项目缺到期日——续约会悄悄漏掉",
    too_far_out: "还没进入提醒窗口",
    not_delivering: "尚未开始或已终止，没有可续的期限",
    already_renewed: "已有续约商机在跑",
  } as Record<string, string>,

  // --- the module page (2026-09-06) -----------------------------------------
  rosterDue: "待续约",
  rosterDueWhy:
    "订阅项目的合同期快到了。这里只列到期在即的，开启续约是一次对客户的商业接触，一行一行地做。",
  rosterNotDue: "暂不到期",
  rosterNotDueWhy:
    "还没到窗口、已经开过续约、或者不是订阅制的项目。留在这里是因为其中一种原因是缺陷：订阅项目没有结束日期，它的续约永远不会浮出来。",
  tagRenewalDue: (n: number) => `${n} 个待续约`,
  tagRenewalLapsed: (n: number) => `${n} 个已过期`,
  tagRenewalWatch: (n: number) => `${n} 个交付有隐忧`,
  renewalStatDays: (days: number) => `${days} 天后到期`,
  renewalStatLapsed: (days: number) => `已过期 ${days} 天`,
  renewalStatNoDate: "没有结束日期",
  renewalStatEmpty: "当前没有待续约的项目，头部不做拆解。",

  // --- 续约检查 (the dock) ---------------------------------------------------
  renewalAdviceTitle: "续约检查",
  renewalAdviceClear: "这批项目没有需要处理的地方。",
  viewDelivery: "查看交付",
  renewalAdviceOpenAccounts: "查看客户",
  renewalAdviceAct: "开启续约",
  renewalAdviceActed: "已开启续约商机",
  renewalAdviceLapsed: (name: string, days: number) =>
    `「${name}」的合同期已经过去 ${days} 天，还没有开续约。`,
  renewalAdviceWatch: (name: string) =>
    `\u300c${name}\u300d\u5df2\u8fdb\u5165\u7eed\u7ea6\u7a97\u53e3\uff0c\u4f46\u4ea4\u4ed8\u672c\u8eab\u6709\u9690\u5fe7\uff0c\u5148\u67e5\u770b\u4ea4\u4ed8\u60c5\u51b5\u3002`,
  renewalAdviceNoEndDate: (name: string) =>
    `「${name}」是订阅项目却没有结束日期，它的续约永远不会自己浮出来。`,
  renewalAdviceNoAmount: (name: string) =>
    `\u300c${name}\u300d\u5df2\u8fdb\u5165\u7eed\u7ea6\u7a97\u53e3\uff0c\u4f46\u6ca1\u6709\u53ef\u4ee5\u5e26\u8fc7\u53bb\u7684\u5408\u540c\u91d1\u989d\u3002`,
  renewalAdviceDueSoon: (name: string, days: number) =>
    `「${name}」还有 ${days} 天到期，可以开续约了。`,
  renewalAdviceNoticeSoon: (name: string, days: number) =>
    `\u300c${name}\u300d\u8ddd\u5408\u540c\u901a\u77e5\u622a\u6b62\u8fd8\u6709 ${days} \u5929\uff0c\u53ef\u4ee5\u5b89\u6392\u7eed\u7ea6\u4e86\u3002`,
  renewalAdviceNoticeMissed: (name: string, days: number) =>
    `\u300c${name}\u300d\u5408\u540c\u901a\u77e5\u671f\u5df2\u8fc7 ${days} \u5929\uff0c\u8bf7\u6838\u5bf9\u7eed\u7ea6\u5b89\u6392\u3002`,
} as const;

export const FORECAST_RULE_TEXT = {
  title: "预测口径",
  none: "没有开放中的生意",
  noneWhy:
    "已成交与已判负的生意，档位由阶段定死，不是判断，也就没有第二种意见。",
  colDeal: "生意",
  colFiled: "人归的",
  colSuggested: "规则归的",
  colBasis: "依据",
  colStage: "停留",
  colApply: "应用",
  agrees: "一致",
  apply: "改成这档",
  applied: "已改",
  denied:
    "你可以看见分歧，但没有调整预测档位的权限——这是产品有意的分工：生意归你，预测承诺不归你。",
  // 赢率是谁写的，要说清楚。否则「规则说管道」读起来像规则在凭空反对，
  // 而实际上它引用的正是这位销售自己填的那个数。
  basisHuman: (p: number) => `赢率 ${p}%（本人填的）`,
  basisDefault: (p: number) => `赢率 ${p}%（阶段默认）`,
  stalledFor: (days: number) => `${days} 天没动`,
  neverMoved: "无阶段记录",
  cap: {
    no_close_date: "没写预计成交日——没写哪个周期，就没有可承诺的东西",
    close_date_passed: "预计成交日已过，生意还开着",
    stalled: "停在本阶段过久，降一档",
  } as Record<string, string>,

  // --- the module page (2026-09-06) -----------------------------------------
  rosterDisputed: "有分歧的商机",
  rosterDisputedWhy:
    "口径规则和填报人给出了不同答案的商机。分歧本身就是预测评审要看的东西——先看它偏向哪一边。",
  rosterAgreed: "无分歧",
  rosterAgreedWhy:
    "规则与填报一致，或者已经成交、没有可争的判断。留在这里是因为一份全是分歧的清单读起来像「这些都是问题商机」，而不是「这是我们的预测」。",
  noneDisputed: "口径没有分歧",
  noneDisputedWhy: "规则与每一笔的填报都一致。",
  filedOptimistic: "填报更乐观",
  filedConservative: "填报更保守",
  tagForecastDisputed: (n: number) => `${n} 笔有分歧`,
  tagForecastOptimistic: (n: number) => `${n} 笔偏乐观`,
  forecastStatCount: (n: number) => `${n} 笔`,
  forecastStatEmpty: "还没有可预测的商机，头部不做拆解。",

  // --- 口径分析 (the statistics block) ---------------------------------------
  analysisTitle: "口径分析",
  analysisWhy: "先看整体：预测压在哪一档、分歧偏向哪一边、涉及多少钱。下面的清单是逐笔明细。",
  chartPeak: "峰值",
  analysisEmpty: "还没有可统计的商机。",
  agreementRate: "口径一致率",
  agreementOf: (n: number, total: number) => `${n} / ${total} 笔一致`,
  agreementWhy: (n: number) =>
    `${n} 笔存在分歧。分歧多少要放在总量里看：两百笔里十二笔是几处边角，二十笔里十二笔是一份没人信的预测。`,
  agreementClear: "规则与填报完全一致。",
  byCategoryTitle: "口径分布",
  byCategoryWhy: "按填报口径分档，顺序从最不确定到最确定。",
  directionTitle: "分歧方向",
  directionWhy:
    "填报比规则更乐观，会抬高一个有人要为之负责的数字；更保守，则会藏住正在变好的生意。这是两种不同的对话。",
  directionNone: "没有分歧，这一块暂时不用看。",
  dirOptimistic: "填报更乐观",
  dirConservative: "填报更保守",

  // --- 口径检查 (the dock) ---------------------------------------------------
  adviceTitle: "口径检查",
  adviceClear: "这批商机的口径没有分歧。",
  adviceOpenDeal: "打开商机",
  adviceOptimistic: (name: string, filed: string, suggested: string) =>
    `「${name}」填的是${filed}，按规则只到${suggested}——这一笔在抬高承诺。`,
  adviceConservative: (name: string, filed: string, suggested: string) =>
    `「${name}」填的是${filed}，按规则可以到${suggested}——这一笔的进展被低估了。`,
  rowCount: (n: number) => `${n} 条分歧`,
  searchHint: "商机名、商机号",
  /** 归口 as FILED, not as suggested: this page reviews what people have
   *  committed to, and the machine's opinion is what it is being reviewed
   *  against. */
  filterAllFiled: "全部归口",
  narrowedNote: "已按检索条件收窄",
} as const;

export const ATTAINMENT_TEXT = {
  workspace: {
    views: "承诺达成工作视图",
    progress: "达成进展",
    review: "预测检视",
    history: "历史复盘",
    scope: "统计范围",
    team: "团队",
    mine: "我的",
    wholeTeam: "整个工作区团队",
    scopeUnavailable: "所选范围暂无可用资料",
    why: "\u627f\u63a5\u9500\u552e\u89c4\u5212\uff0c\u8ddf\u8fdb\u6210\u4ea4\u4e0e\u9884\u6d4b\u3002",
    period: "周期",
    target: "销售目标",
    publishedClosed: "已发布成交",
    targetRate: "目标达成率",
    publishedGap: "已发布缺口",
    publishedTitle: "目标进度",
    publishedHint: "依据同范围、同周期最近一次已提交预测计算；当前商机变化在下方单独展示。",
    noPublished: "尚未提交预测",
    noTarget: "尚未设置本期销售目标",
    noTargetHint: "可先检视商机并提交预测；设定目标后再计算目标达成率。",
    noRatio: "目标为零，达成率不适用",
    planning: "查看销售规划",
    reviewNext: "检视预测并提交",
    progressNext: "查看支撑商机",
    historyNext: "查看历史复盘",
    allTitle: "各周期目标进度",
    allHint: "逐周期查看，年度与季度存在包含关系，不合计金额或平均达成率。选择周期后可检视预测、提交或复盘。",
    choosePeriod: "先选择一个预测周期",
    choosePeriodHint: "「全部」用于跨周期浏览；提交预测和评估偏差需要明确年度或季度。",
    noPeriods: "当前范围还没有已承诺的收入目标",
    noPeriodsHint: "可选择上方年度或季度，先检视预测；目标在销售规划中设置。",
    liveTitle: "当前商机与缺口覆盖",
    liveHint: "\u5f00\u653e\u5546\u673a\u6309\u9884\u8ba1\u6210\u4ea4\u65e5\u5f52\u5165\u672c\u671f\uff0c\u5df2\u6210\u4ea4\u6309\u5b9e\u9645\u6210\u4ea4\u65e5\u7edf\u8ba1\u3002",
    liveClosed: "当前已成交",
    commit: "承诺商机",
    bestCase: "乐观商机",
    pipeline: "早期管道",
    liveGap: "当前剩余缺口",
    openPool: "开放商机总额",
    coverage: "缺口覆盖倍数",
    coverageFloor: "参考覆盖倍数",
    targetMet: "当前成交已覆盖目标",
    noCoverage: "缺少同币种销售目标，暂不计算缺口覆盖",
    currencyMismatch: "目标与商机汇总币种不同，暂不计算缺口覆盖。",
    undated: "未填写成交日期的商机未计入本期，请在商机管理中补齐。",
    dealsTitle: "本期支撑商机",
    dealsHint: "按承诺、乐观、早期管道排序；进入工作台推进具体商机。",
    deal: "商机 / 客户",
    amount: "金额",
    category: "预测分类",
    expectedClose: "预计成交日",
    action: "操作",
    noDeals: "本期没有开放的支撑商机",
    composition: "支撑商机的产品构成",
    compositionHint: "来自同一批开放商机的产品行项；未录入行项的商机不参与产品拆分。",
    reviewHint: "先核对填报与规则的差异及原始依据，再决定是否调整分类，最后提交本期预测。规则建议不会自动改动商机。",
    historyHint: "历史记录保留提交时的预测；期初承诺兑现率与销售目标达成率分别计算，准确率在周期结束后评估。",
    historyTitle: "已提交预测记录",
    snapshotAt: "提交时间",
    managerCall: "负责人预估",
    callNote: "预估说明",
    noHistory: "本期尚无已提交预测",
    noHistoryHint: "先检视商机，再提交第一次预测。提交后保留历史记录。",
    asOf: "最近提交",
    snapshotHint: "提交预测会更新本期已发布进度，并追加一条历史记录。",
    submit: "提交预测",
    submitPending: "提交中…",
    submitDone: "预测已提交",
    submitTitle: "提交本期预测",
    submitUnconfirmed: "未能确认提交结果，填写内容仍保留。请先查看历史复盘，再决定是否重试。",
    submitConfirm: "确认提交",
    unknownRead: "部分资料暂时无法读取",
    periodUnsupported: "该目标周期暂不支持计算，请选择年度或季度。",
  },
  team: "\u56e2\u961f\u627f\u8bfa",
  personal: "\u4e2a\u4eba\u627f\u8bfa\u8fbe\u6210",
  teamWhy: "\u5de5\u4f5c\u533a\u56e2\u961f\u9500\u552e\u76ee\u6807\u3001\u8fbe\u6210\u8fdb\u5c55\u4e0e\u652f\u6491\u5546\u673a\u3002",
  personalWhy: "\u6211\u7684\u9500\u552e\u76ee\u6807\u3001\u8fbe\u6210\u8fdb\u5c55\u4e0e\u672c\u4eba\u8d1f\u8d23\u7684\u5546\u673a\u3002",
  gap: "\u5269\u4f59\u7f3a\u53e3",
  noMeasurement: "\u6682\u65e0\u6cd5\u8ba1\u7b97\u8fbe\u6210\u8fdb\u5c55",
  noMeasurementWhy: "\u5df2\u6709\u76ee\u6807\uff0c\u5c1a\u7f3a\u53ef\u7528\u4e8e\u8ba1\u7b97\u7684\u540c\u8303\u56f4\u3001\u540c\u5468\u671f\u9884\u6d4b\u5feb\u7167\u3002",
  toAttainment: "\u67e5\u770b\u627f\u8bfa\u8fbe\u6210",
  progress: "\u8fdb\u5c55\u6682\u4e0d\u53ef\u7528",
  title: "承诺达成",
  why: "本期承诺了多少、已经落了多少、后面还有多少接得住——三件事放在一起才是一句话。它们此前分散在导航板上，各自是一张不属于任何模块的卡。",
  attained: "达成",
  won: "已成交",
  target: "目标",
  noTarget: "当前视角与周期没有已承诺的销售目标",
  noTargetWhy:
    "没有目标就没有分母。达成率不是零，是算不出来——把它显示成 0% 会把「还没定目标」说成「一件没做成」。",
  pool: (period: string) => `${period} 资源池`,
  poolWhy:
    "承诺要有东西接得住。这里是缺口后面还压着多少，按信心从高到低拆开——承诺的 881 万和早期管道的 881 万不是同一个 881 万。",
  thin: "接不住当前缺口",
  composition: "承诺的构成",
  compositionWhy:
    "这笔钱是由哪些产品线组成的。总额一样而构成不同，要打的仗就不同。",
  noComposition: "开放商机还没有行项，所以拆不出构成",
} as const;

export const ASSISTANT_PANEL_TEXT = {
  continuesWhenClosed: "\u4efb\u52a1\u4ecd\u5728\u5904\u7406\uff0c\u91cd\u65b0\u6253\u5f00\u52a9\u624b\u53ef\u67e5\u770b\u7ed3\u679c\u3002",
  contextActions: "\u4e1a\u52a1\u5efa\u8bae",
  conversation: "\u4e0e\u667a\u80fd\u52a9\u624b\u5bf9\u8bdd",
  newMessages: "\u6709\u65b0\u6d88\u606f",
  send: "\u53d1\u9001\u6d88\u606f",
  recommendations: "\u63a8\u8350\u64cd\u4f5c",
  showDetails: "\u67e5\u770b\u8be6\u60c5",
  closeDetails: "\u6536\u8d77\u8be6\u60c5",
  recordNote: "\u8bb0\u4e3a\u8ddf\u8fdb",
  scopeHint: "\u7ed3\u5408\u5f53\u524d\u4e1a\u52a1\u5904\u7406",
  controls: "\u52a9\u624b\u9762\u677f\u64cd\u4f5c",
  narrow: "\u5207\u6362\u7a84\u680f",
  wide: "\u5207\u6362\u5bbd\u680f",
  close: "\u5173\u95ed\u52a9\u624b",
} as const;

export const AUTONOMY_TEXT = {
  title: "\u5de5\u4f5c\u7a7a\u95f4\u81ea\u52a8\u5316\u4e0a\u9650",
  why: "\u7ba1\u7406\u5458\u8bbe\u7f6e\u672c\u7a7a\u95f4\u5141\u8bb8\u7684\u6700\u9ad8\u4ee3\u529e\u8303\u56f4\uff1b\u6bcf\u4f4d\u6210\u5458\u4ecd\u9700\u9009\u62e9\u81ea\u5df1\u7684\u5c0f\u807f\u64cd\u4f5c\u6388\u6743\u3002",
  overwriteConsequence: "\u5c06\u6309\u4ee5\u4e0a\u63d0\u6848\u4fee\u6539\u5ba2\u6237\u8d44\u6599\u6216\u89d2\u8272\uff0c\u53ef\u80fd\u66ff\u6362\u539f\u6709\u5185\u5bb9\u3002\u8bf7\u6838\u5bf9\u5bf9\u8c61\u548c\u53d8\u66f4\u8be6\u60c5\u3002",
  dangerHint: "\u660e\u786e\u4ea4\u4ee3\u7684\u52a8\u4f5c\u4e0d\u91cd\u590d\u786e\u8ba4\u3002\u6b63\u5f0f\u53d1\u5e03\u3001\u7ed3\u679c\u8ba4\u5b9a\u548c\u72ec\u7acb\u5ba1\u6279\u4ecd\u6309\u4e1a\u52a1\u8981\u6c42\u5904\u7406\u3002",
  saving: "\u6b63\u5728\u4fdd\u5b58\u4f60\u7684\u64cd\u4f5c\u6388\u6743\u2026",
  modeLabel: "\u5c0f\u807f\u64cd\u4f5c\u6388\u6743",
  personalHint: "\u4ec5\u9002\u7528\u4e8e\u4f60\u672c\u4eba\u3001\u5f53\u524d\u5de5\u4f5c\u7a7a\u95f4\u548c\u672c\u6b21\u4efb\u52a1\u8303\u56f4\u3002\u4e0d\u4f1a\u6267\u884c\u65e7\u961f\u5217\uff0c\u4e5f\u4e0d\u9650\u5236\u666e\u901a\u5bf9\u8bdd\u3002",
  ceilingHint: "\u81ea\u4e3b\u4ee3\u529e\u672a\u5f00\u653e\u6216\u53d7\u7a7a\u95f4\u4e0a\u9650\u9650\u5236\u3002\u4f60\u660e\u786e\u8981\u6c42\u7684\u64cd\u4f5c\u4ecd\u53ef\u6309\u539f\u6743\u9650\u6267\u884c\u3002",
  modes: {
    ask_high_risk: "\u5e38\u89c4\u6388\u6743",
    ask_always: "\u9010\u9879\u786e\u8ba4",
    autonomous: "\u5145\u5206\u6388\u6743",
  } as Record<string, string>,
  modeSummary: {
    autonomous: "\u672c\u4efb\u52a1\u5185\u5e38\u89c4\u548c\u91cd\u8981\u4e8b\u9879\u76f4\u63a5\u529e\u7406\uff1b\u672c\u4eba\u8ba4\u5b9a\u53e6\u95ee\u3002",
    ask_high_risk: "\u672c\u4efb\u52a1\u5185\u5e38\u89c4\u4e8b\u9879\u76f4\u63a5\u529e\u7406\uff0c\u91cd\u8981\u4e8b\u9879\u786e\u8ba4\u3002",
    ask_always: "\u5c1a\u672a\u83b7\u51c6\u7684\u4e1a\u52a1\u52a8\u4f5c\u5148\u786e\u8ba4\uff1b\u5df2\u660e\u786e\u4ea4\u4ee3\u7684\u4e0d\u91cd\u95ee\u3002",
  } as Record<string, string>,
  modeWhy: {
    ask_always: "\u4e0d\u5f00\u653e\u672a\u9010\u9879\u786e\u8ba4\u7684\u81ea\u52a8\u4ee3\u529e\uff1b\u6210\u5458\u660e\u786e\u4ea4\u4ee3\u7684\u64cd\u4f5c\u4ecd\u53ef\u6267\u884c\u3002",
    ask_high_risk: "\u5141\u8bb8\u6210\u5458\u81ea\u9009\u5e38\u89c4\u6388\u6743\uff1b\u91cd\u8981\u4e8b\u9879\u4ecd\u9700\u660e\u786e\u6307\u4ee4\u6216\u786e\u8ba4\u3002",
    autonomous: "\u5141\u8bb8\u6210\u5458\u81ea\u9009\u5145\u5206\u6388\u6743\uff1b\u672c\u4eba\u4e8b\u5b9e\u8ba4\u5b9a\u548c\u72ec\u7acb\u5ba1\u6279\u4ecd\u4fdd\u7559\u3002",
  } as Record<string, string>,
  risk: {
    irreversible: "\u8986\u76d6\u6216\u9ad8\u5371\u64cd\u4f5c",
    important: "\u91cd\u8981\u4e1a\u52a1\u64cd\u4f5c",
    low_confidence: "置信度不足",
  } as Record<string, string>,
  /** 当前真正会自动执行的动作，由 EXECUTABLE_ACTIONS 现算，不手写。 */
  modeCanDo: (actions: string) => `现在会自己做的：${actions}。`,
  modeCanDoNone: "现在没有任何一种动作会自己做。",
  riskWhy: (_floor: number) => "\u8fd9\u662f\u7a7a\u95f4\u4e0a\u9650\uff0c\u4e0d\u4ee3\u8868\u6210\u5458\u540c\u610f\u3002\u6bcf\u4f4d\u6210\u5458\u9009\u62e9\u81ea\u5df1\u7684\u64cd\u4f5c\u6388\u6743\uff1b\u65e7\u5efa\u8bae\u961f\u5217\u4ecd\u987b\u660e\u786e\u91c7\u7eb3\uff0c\u4e0d\u56e0\u63d0\u9ad8\u4e0a\u9650\u81ea\u52a8\u6267\u884c\u3002",
  unset: "尚未设置",
  setBy: (who: string) => `由 ${who} 设置`,
  save: "改成这一档",
  saved: "已生效",
  denied:
    "你没有调整助手授权的权限——裁决一条提案，和决定提案不再需要裁决，是两件事。",
} as const;

export const QUOTE_TEXT = {
  tagCount: (n: number) => `${n} 份报价`,
  title: "报价",
  why: "每笔商机当前报出去的是什么。行项、审批价和签字本来就都在，只是从没有一处把它们放在一起——「我们给这家报过什么价」以前只能一单一单翻。",
  none: "还没有报价",
  noneWhy: "给商机加上行项，这里就会出现它当前的报价。",
  colDeal: "商机",
  colAccount: "客户",
  colStage: "阶段",
  colLines: "行项",
  colAmount: "报价金额",
  // Stage FIRST: in a narrow column the tail truncates, and the stage is the
  // fact a reader scans for; the number is how they would search.
  dealMeta: (no: string, stage: string) => `${stage} · ${no}`,
  colList: "原价",
  colDiscount: "折扣",
  colSignature: "待签字",
  awaiting: (n: number) => `${n} 行待签`,
  // 折扣: 12% off reads "-12%"; quoted above list reads "+3%"; exactly list "0%".
  discount: (d: number) => {
    const pct = Math.round(d * 1000) / 10;
    return pct === 0 ? "0%" : pct > 0 ? `-${pct}%` : `+${-pct}%`;
  },
  unpricedHint: (n: number) => `${n} 行在价目表里没有价格，原价与折扣只算有价格的行`,
  noList: "无价目",
  listShort: (list: string) => `原价 ${list}`,
  levelOf: (name: string) => `客户级别：${name}`,
  importanceOf: (name: string) => `商机重要度：${name}`,
  rowCount: (n: number) => `共 ${n} 份`,
  filteredCount: (shown: number, total: number) => `${shown} / ${total} 份`,
  searchLabel: "搜索报价",
  searchHint: "商机、编号或客户",
  filterAllStages: "全部阶段",
  filterSignature: "签字状态",
  filterAllSignature: "全部签字状态",
  filterAwaiting: "有待签",
  filterClear: "无待签",
  resetFilters: "重置筛选",
  noMatch: "没有符合条件的报价",
  noMatchWhy: "换个关键词，或重置筛选。",
  openDeal: "打开商机",
  openAccount: "查看客户",
} as const;

export const DEPLOYMENT_HOME_TEXT = {
  modulesTitle: "\u6a21\u5757\u5165\u53e3",
  overview: "\u90e8\u7f72\u603b\u89c8",
  help: "\u6309\u6240\u9009\u5e74\u5ea6\u5f53\u524d\u751f\u6548\u7684\u5df2\u53d1\u5e03\u89c4\u5212\u6c47\u603b\uff0c\u4e0d\u8ba1\u5165\u8349\u7a3f\u6216\u5c1a\u672a\u751f\u6548\u7248\u672c\u3002\u516c\u53f8\u4fee\u8ba2\u4fdd\u7559\u7684\u533a\u57df\u5b89\u6392\u6807\u660e\u539f\u53d1\u5e03\u7248\u672c\uff1b\u5ba2\u6237\u6309\u552f\u4e00\u6807\u8bc6\u53bb\u91cd\uff0c\u5305\u542b\u9884\u7b97\u548c\u884c\u52a8\u4e2d\u660e\u786e\u5173\u8054\u7684\u5ba2\u6237\u3002\u5f85\u5b9a\u8d23\u53ea\u7edf\u8ba1\u7eb3\u5165\u533a\u57df\uff1b\u5f85\u6392\u884c\u52a8\u6307\u5df2\u6709\u9884\u7b97\u6216\u5b89\u6392\u3001\u5c1a\u65e0\u5ba2\u6237\u884c\u52a8\u7684\u5ba2\u6237\uff0c\u4e0d\u4ee3\u8868\u5ba2\u6237\u672a\u5f00\u5c55\u7ecf\u8425\u3002\u8fd9\u91cc\u4e0d\u4ee5\u5ba2\u6237\u7ea7\u522b\u4ee3\u66ff\u672c\u671f\u90e8\u7f72\uff0c\u4e5f\u4e0d\u5c06\u65e7\u76ee\u6807\u6e05\u5355\u63a8\u65ad\u4e3a\u672a\u8986\u76d6\u533a\u57df\u3002",
  year: "\u89c4\u5212\u5e74\u5ea6",
  applyYear: "\u67e5\u770b\u5e74\u5ea6",
  invalidYear: "\u8bf7\u9009\u62e9 2000\u20132200 \u5e74\u4e4b\u95f4\u7684\u89c4\u5212\u5e74\u5ea6",
  version: (n: number) => `\u5f53\u524d\u89c4\u5212 V${n}`,
  regionalVersion: (n: number) => `\u533a\u57df\u90e8\u7f72 V${n}`,
  closed: "\u5df2\u7ed3\u671f",
  attainment: "\u67e5\u770b\u8fbe\u6210",
  openPlanning: "\u67e5\u770b\u89c4\u5212",
  retry: "\u91cd\u65b0\u52a0\u8f7d",
  regionsPending: "\u516c\u53f8\u76ee\u6807\u5df2\u53d1\u5e03\uff0c\u5f85\u62c6\u89e3\u533a\u57df",
  regionsPendingHint: "\u5728\u9500\u552e\u89c4\u5212\u4e2d\u57fa\u4e8e\u516c\u53f8\u53d1\u5e03\u7248\u672c\u5b89\u6392\u533a\u57df\u3001\u5ba2\u6237\u4e0e\u8d23\u4efb\u4eba\u3002",
  units: { deployedRegions: "\u4e2a\u533a\u57df", plannedCustomers: "\u5bb6\u5ba2\u6237", regionsWithoutOwner: "\u4e2a\u533a\u57df", customersWithoutAction: "\u5bb6\u5ba2\u6237" } as Record<string, string>,
  states: {
    unpublished: { title: "\u672c\u5e74\u5ea6\u5c1a\u65e0\u751f\u6548\u89c4\u5212", description: "\u5148\u5728\u9500\u552e\u89c4\u5212\u4e2d\u5236\u5b9a\u5e76\u53d1\u5e03\u516c\u53f8\u76ee\u6807\uff0c\u518d\u7ee7\u7eed\u533a\u57df\u90e8\u7f72\u3002\u5df2\u6709\u8349\u7a3f\u53ef\u5728\u539f\u9875\u9762\u7ee7\u7eed\u7f16\u8f91\u3002" },
    denied: { title: "\u5f53\u524d\u8303\u56f4\u4e0d\u63d0\u4f9b\u516c\u53f8\u90e8\u7f72\u6c47\u603b", description: "\u53ef\u4ece\u4e0b\u65b9\u5165\u53e3\u67e5\u770b\u6743\u9650\u8303\u56f4\u5185\u7684\u4e1a\u52a1\u3002" },
    failed: { title: "\u90e8\u7f72\u6c47\u603b\u6682\u65f6\u65e0\u6cd5\u52a0\u8f7d", description: "\u8bf7\u7a0d\u540e\u91cd\u8bd5\uff0c\u6216\u4ece\u4e0b\u65b9\u5165\u53e3\u7ee7\u7eed\u67e5\u770b\u4e1a\u52a1\u3002" },
  },
  modules: {
    planning: "\u5236\u5b9a\u516c\u53f8\u76ee\u6807\uff0c\u6309\u5b63\u5ea6\u548c\u533a\u57df\u62c6\u89e3\uff0c\u5b89\u6392\u5ba2\u6237\u3001\u56e2\u961f\u4e0e\u884c\u52a8\u3002",
    namedAccount: "\u7edf\u4e00\u7ef4\u62a4\u91cd\u70b9\u5ba2\u6237\uff0c\u6309\u5e74\u5ea6\u67e5\u770b\u76ee\u6807\u4e0e\u884c\u52a8\u3002",
    attainment: "\u6838\u5bf9\u6b63\u5f0f\u76ee\u6807\u4e0e\u6210\u4ea4\uff0c\u68c0\u67e5\u5546\u673a\u652f\u6491\u53ca\u9884\u6d4b\u7f3a\u53e3\u3002",
  } as Record<string, string>,
} as const;

export const DOMAIN_FACT_LABEL: Record<string, string> = {
  // armory
  activePlans: "进行中的战略计划",
  segments: "细分市场",
  emptySegments: "无人匹配的细分",
  products: "在售产品",
  solutions: "解决方案",
  unpricedProducts: "未定价的产品",
  // deployment
  deployedRegions: "\u7eb3\u5165\u533a\u57df",
  plannedCustomers: "\u90e8\u7f72\u5ba2\u6237",
  regionsWithoutOwner: "\u533a\u57df\u5f85\u5b9a\u8d23",
  customersWithoutAction: "\u5ba2\u6237\u5f85\u6392\u884c\u52a8",
  // recon
  runningCampaigns: "\u8fdb\u884c\u4e2d\u7684\u8425\u9500\u6d3b\u52a8",
  untriagedSignals: "待分诊的信号",
  stalledLeads: "已合格未转化的线索",
  // position
  activeAccounts: "活跃客户",
  openDeals: "开放商机",
  overdueCommitments: "逾期未兑现的承诺",
  pendingReviews: "待复盘的商机",
  // settlement
  liveProjects: "进行中的交付项目",
  overdueInstalments: "逾期未收的款项",
  downgradedProjects: "健康度下降的项目",
};

export const DOMAIN_HOME_TEXT = {
  factsTitle: "这个域此刻",
  factsWhy:
    "只列跨模块的事实——每一条都要把两个模块页对着读才看得见，而那正是没人会做的阅读。",
  factsDeniedTitle: "你无权查看这个域的汇总",
  factsDeniedWhy:
    "这里的每一项都走各自模块页同一道门；一项也没通过，所以什么都不显示。",
  needsAttention: "待处理",
  modulesTitle: "这个域里有什么",
  modulesWhy: "域内的模块。已建的可以进去，未建的照实说未建。",
} as const;

export const DOMAIN_GROUP_QUESTION: Record<string, string> = {
  armory: "打什么仗，拿什么打",
  deployment: "\u5b9a\u76ee\u6807\u3001\u914d\u5ba2\u6237\u3001\u843d\u8d23\u4efb\u3001\u770b\u5151\u73b0",
  recon: "怎么把火力变成线索",
  position: "这一仗怎么拿下",
  settlement: "赢了之后钱怎么到账",
};

/**
 * Labels for modules that have no page yet.
 *
 * EMPTY, AND THAT IS THE CORRECT STATE TODAY: every module in the launcher is
 * built. The `planned` kind itself stays - a greyed row answers "does this
 * product do quoting" with "yes, not yet", where an absent row answers it with
 * "no" - and this is where a future planned module's label goes.
 *
 * The invariant is the sentence this comment used to carry: a built module
 * never appears in both tables. It was TRUE AS A CLAIM and false as data. Ten
 * entries sat here naming modules that had all since shipped, and because a
 * label that can never render is a label nobody reads, four had quietly drifted
 * away from the live ones - 价目折扣 against 产品定价, 战略客户 against the
 * then-live 重点客户 (the module is called 战略客户 again since 2026-09-17,
 * which is a rename, not a reversal - the tier labels moved to 战略级 /
 * 关键级 / 普通级 to keep the word from meaning two things), 线索分配 against
 * 线索分派, and 回款计划 against 回款管理, that last
 * one opened by the rename one commit ago. A third copy of the module names,
 * rotting in the dark.
 *
 * functional-domains.test.ts now checks the invariant instead of stating it.
 */
export const PLANNED_MODULE_LABEL: Record<string, string> = {};

export const LAUNCHER_TEXT = {
  unavailable: "\u6570\u636e\u6682\u4e0d\u53ef\u7528",
  buttonLabel: "切换功能域",
  panelLabel: "功能域",
  featured: "推荐功能",
  crosscutting: "贯穿全局",
  /** On a module whose page is not built yet. */
  planned: "开发中",
  // A module that IS built but lives inside another page. Not "开发中" - that
  // said a shipped feature did not exist - and not silent either, because the
  // reader needs to know the click leaves for another page.
  section: "在其他页面",
  /**
   * On a built module the workspace has not bought.
   *
   * NAMES THE TIER. "需升级" alone tells a reader they cannot have it and not
   * what would change that - an upsell nobody can act on. The tier is already
   * in the capability matrix (`minTierFor`); it was simply never handed to
   * anything that renders.
   */
  locked: (tier: string) => `需 ${tier}`,
  /** When no tier grants it at all - nothing to upgrade to. */
  lockedNoTier: "不可用",
};

/**
 * Tier names as a buyer sees them on the price list, not as the enum spells
 * them. `pro` is a key; PRO is what somebody bought.
 */
// Shortened (owner, 2026-09-17): business -> BIZ, enterprise -> ENT. The five
// tier identifiers themselves are the platform's own (40-capability-matrix.md
// - "档位五值来自平台... 产品不得新增或改名"); this is only the on-screen
// abbreviation of that same five, not a renamed tier.
export const TIER_LABEL: Record<string, string> = {
  free: "FREE",
  starter: "STARTER",
  pro: "PRO",
  business: "BIZ",
  enterprise: "ENT",
};

/**
 * The copy this product hands to the design system.
 *
 * IT LIVES IN THE DICTIONARY, and was moved here on 2026-08-26 from its own
 * module of `as const` objects. That module had the same defect the sixteen
 * detail-page components had - a module constant is evaluated on import, so it
 * freezes whichever locale loaded first. Five components pass these to
 * DataTable, ActionMenu and BulkActionBar, so an English reader was getting
 * Chinese confirm dialogs and row menus regardless of the rest of the page.
 *
 * WHY A SHARED GROUP AND NOT A STRING AT EACH CALL SITE. As of design-ui 5.0
 * every DS copy outlet falls back to ENGLISH, and its changelog is explicit
 * about what that means: the fallback exists so a missed prop renders
 * something legible instead of `undefined`, not so anyone can rely on it. An
 * English default reaching a production screen means someone forgot to pass
 * one. The DS ships no locale context and does not intend to, so passing is
 * the product's job - and the compiler cannot help, because every one of these
 * props is optional. That leaves two failure modes, and one group answers
 * both: the same 「取消」 growing three different spellings across three pages,
 * and nobody being able to say which outlets are still unpassed.
 *
 * VERIFIED AGAINST THE SHIPPED BUNDLE, not against the .d.ts. The type's own
 * doc comment still claims titleTemplate defaults to the Chinese
 * `"{verb}{target}？"`; the compiled default is `"{verb} {target}?"`. The
 * comment is stale and a product that trusted it would ship
 * 「判定不合格 线索？」 with a half-width question mark and a stray space.
 */
export const DS_LABELS = {
  /**
   * Confirmation dialogs for destructive actions.
   *
   * Chinese word order and full-width punctuation, passed explicitly. The DS
   * used to compose `${verb}${target}？` itself and 4.1 opened this prop
   * precisely to hand word order back to the caller. 5.0 finished the job by
   * making the fallback neutral, which means a Chinese product must now say so.
   */
  confirmTitleTemplate: "{verb}{target}？",
  confirmCancel: "取消",
  confirmPending: "处理中…",
  /** DialogForm's submit fallback (its default is "Save"). */
  dialogSave: "保存",

  /** The row-level action trigger. Its default accessible name is English. */
  actionMenu: "更多操作",

  /** The list toolbar. */
  filterReset: "重置筛选",
  filterViewMode: "视图模式",

  /**
   * Bulk selection. The template and the noun MUST move together - the
   * changelog calls this out by name, because passing only one yields
   * 「已选择 3 items」.
   */
  bulkToolbar: "批量操作",
  bulkSelectionTemplate: "已选择 {count} {noun}",

  /** Toasts. Both outlets are accessible names a reader never sees but hears. */
  toastRegion: "通知",
  toastDismiss: "关闭通知",

  /** Pagination footer (owner, 表格列宽新一轮规则: 规则 5). Its defaults are
   *  English ("15 records"/"Previous page") - every table's `<Pagination>`
   *  needs these passed explicitly, the same reason `actionMenu` above does. */
  paginationCount: (n: number) => `共 ${n} 条记录`,
  paginationFilteredCount: (shown: number, total: number) => `共 ${total} 条记录，当前筛选 ${shown} 条`,
  paginationPrevious: "上一页",
  paginationNext: "下一页",
  paginationPageSizeLabel: "每页条数",
  paginationPageSizeOptionTemplate: "每页 {size} 条",
} as const;

/**
 * 表单页旁的助手 - owner 裁定 2026-09-05：新建/编辑是独立页面，页面旁边站着助手。
 *
 * 每条建议都带理由（label 说建议什么，reason 说凭什么），一键应用、从不默认应用——
 * ADR-003 的边界在表单尺度上的复述：助手提议，人裁决。
 */
export const ASSIST_TEXT = {
  title: "智能填写",
  description: "根据工作区里已有的数据给出建议。每条都写明依据，点了才生效。",
  nothing: "暂时没有可建议的内容。",
  apply: "采用",
  newEntry: "新建",
  titleKnown: (t: string) => `已有职务写法:${t}`,
  departmentKnown: (d: string) => `已有部门:${d}`,
  vocabularyWhy: "沿用这家客户名册里已有的写法,按职务/部门汇总时不会分家。",
  codeNext: (code: string) => `编码建议：${code}`,
  codeNextWhy: "延续你们现有编码序列的下一个号。",
  categoryKnown: (c: string) => `已有类目：${c}`,
  categoryKnownWhy: "沿用已有类目，报表按类目汇总时不会因写法不同而分家。",
  unitKnown: (u: string) => `常用单位：${u}`,
  unitKnownWhy: "目录里最常用的单位。",
  bundleAdd: (name: string) => `加入 ${name}`,
  bundleAddWhy: "在售且尚未加入本方案的产品。",
  unpriced: (name: string) => `${name} 还没有定价`,
  unpricedWhy: "没有价格的产品无法报价——这正是本页要补的缺口。",
  floorRatio: (floor: string) => `审批价建议：${floor}`,
  floorRatioWhy: (pct: number) =>
    `按你们已有定价的中位审批价率（约列表价的 ${pct}%）推算。审批价是商业决定，这里只是填上数字，签字的仍是你。`,
  // 战略域（#185 批次）
  periodKnown: (p: string) => `期间沿用：${p}`,
  periodKnownWhy: "沿用已有期间的写法。同一期间两种写法，按期间汇总的报表就会分家。",
  industryKnown: (v: string) => `客户里有的行业：${v}`,
  regionKnown: (v: string) => `客户里有的地区：${v}`,
  criteriaWhy: "细分是对真实市场的切分——条件用客户实际携带的值，切出来的才不是空集。",
  // 部署域（#185 批次）
  metricUnset: (label: string) => `本期还没有「${label}」的全工作区目标`,
  metricUnsetWhy: "没有目标的口径，承诺达成页无从判断——分母缺席。",
  territoryUnset: (name: string) => `${name} 本期还没有任何目标`,
  territoryUnsetWhy: "没有目标的区域在达成页上是「未设定」，不是零——先把空格点出来，数字由你定。",
  // 战场侦察域 / 战果沉淀域 / 阵地经营域（#186 批次）
  campaignEmpty: (name: string) => `${name} 还没有任何执行项`,
  campaignEmptyWhy: "\u6267\u884c\u9879\u662f\u8425\u9500\u6d3b\u52a8\u7684\u8840\u8089\uff1a\u5b8c\u6210\u8981\u9760\u5b83\u4eec\u6e05\u96f6\uff0c\u56de\u62a5\u4e5f\u6309\u5b83\u4eec\u8ba1\u3002\u8fdb\u884c\u4e2d\u5374\u6ca1\u6709\u4e00\u9879\uff0c\u662f\u8fd8\u6ca1\u62c6\u6210\u6d3b\u7684\u52a8\u4f5c\u3002",
  assigneeKnown: (v: string) => `常用负责人：${v}`,
  assigneeKnownWhy: "沿用已有写法，按人汇总时不会分家。",
  projectUnchecked: (name: string) => `${name} 还没有里程碑`,
  projectUncheckedWhy: "没有里程碑的项目，健康度只剩自报——没有任何事实能反驳它。",
  sequenceNext: (n: number) => `序号建议：${n}`,
  sequenceNextWhy: "该项目现有里程碑的下一个号。空洞不补——跳过的序号通常是故意的。",
  accountNoDeal: (name: string) => `${name} 没有在办商机`,
  accountNoDealWhy: "在经营、没在卖——走廊里听来的单子往往先发生在这样的客户身上。",
  territoryCovers: (name: string, region: string) => `${name} 覆盖 ${region}`,
  territoryCoversWhy: "与线索路由同一套区域匹配——按此归档，商机落在它的线索本会去的地方。",
} as const;

/**
 * The assistant surface's own words - the frame, not the content.
 *
 * Every page supplies its own sentences; these are the three words the frame
 * itself says, and they live in one place so 忽略 means the same thing in the
 * price book as in the solution check.
 */
export const ASSISTANT_TEXT = {
  // Used only when an act carries no dictionary of its own - a refusal is
  // still said, just without a module's vocabulary to say it in.
  actFailed: "这一步没有执行成功。",
  ignore: "忽略",
  ignored: (n: number) => `已忽略 ${n} 条`,
  accept: "采纳",
} as const;

export const CATALOG_TEXT = {
  quantityHint: "\u6b63\u6570\uff0c\u6700\u591a\u4e24\u4f4d\u5c0f\u6570\u3002",
  retiredReference: "\u5df2\u9000\u5f79",
  textTooLong: (limit: number) => `\u8bf7\u7cbe\u7b80\u81f3${limit}\u5b57\u4ee5\u5185\u3002`,
  catalogAssistApplied: (count: number) => count ? `\u5df2\u66f4\u65b0 ${count} \u9879\uff0c\u8bf7\u590d\u6838\u540e\u4fdd\u5b58\u3002` : "\u672c\u8f6e\u672a\u6539\u52a8\u8868\u5355\uff0c\u5df2\u586b\u5185\u5bb9\u4fdd\u7559\u3002",
  productAssistTask: "\u4ea7\u54c1\u8d44\u6599\u586b\u5199",
  productAssistExample: "\u4f8b\u5982\uff1a\u65b0\u589e\u4f01\u4e1a\u77e5\u8bc6\u5e93\u8f6f\u4ef6\uff0c\u6309\u7528\u6237\u8ba2\u9605\uff0c\u5f52\u5165\u8f6f\u4ef6\u4ea7\u54c1\uff1b\u5e2e\u6211\u5b8c\u5584\u540d\u79f0\u548c\u5206\u7c7b",
  solutionAssistTask: "\u65b9\u6848\u7ec4\u5408\u586b\u5199",
  solutionAssistExample: "\u4f8b\u5982\uff1a\u4e3a\u4e2d\u578b\u96f6\u552e\u5ba2\u6237\u51c6\u5907\u95e8\u5e97\u6570\u5b57\u5316\u65b9\u6848\uff0c\u9009\u62e9\u5408\u9002\u4ea7\u54c1\u548c\u6570\u91cf\uff0c\u542b\u53ef\u9009\u670d\u52a1",
  catalogAssistWelcome: "\u8bf4\u51fa\u4ea7\u54c1\u6216\u65b9\u6848\u7684\u7528\u9014\uff0c\u6211\u4f1a\u7ed3\u5408\u73b0\u6709\u76ee\u5f55\u51c6\u5907\u8349\u7a3f\u3002\u8bf7\u590d\u6838\u540e\u4fdd\u5b58\u3002",

  productNameExample: "\u4f8b\u5982 \u95e8\u5e97\u7ba1\u7406\u8f6f\u4ef6",
  productNumber: "\u4ea7\u54c1\u7f16\u53f7",
  productNumberHint: "\u7cfb\u7edf\u81ea\u52a8\u9884\u586b\uff1b\u4e5f\u53ef\u586b\u5199\u6216\u4fee\u6539\u4e3a\u4f01\u4e1a\u81ea\u5df1\u7684\u4ea7\u54c1\u7f16\u53f7\u3002",
  cancelProductEdit: "\u53d6\u6d88",
  // 三个新建页 - owner 裁定 2026-09-05：新建从列表页拆出，独立成页。
  newProduct: "新建产品",
  newProductWhy: "产品是目录的最小单位：报价的行项、方案的组成都指向它。",
  newSolution: "新建方案",
  newSolutionWhy: "方案是一组产品的打包卖法。空方案只是个名字，至少放进一个产品。",
  newPrice: "设定价格",
  newPriceWhy: "列表价是对外的说法，审批价是内部的纪律——低于审批价的行项会被标记待批。",
  newEntry: "新建",
  description:
    "目录是被所有域引用的维度：商机、合同、交付、信号匹配都读它，而它谁都不写。",
  lead: (n: number) => `${n} 个在售产品`,
  leadWhy:
    "不知道自己卖什么，就没法卖任何东西——所以目录不按档位售卖，全档可读。",

  products: "产品",
  productsWhy:
    "单品或服务。单位不是装饰：每条行项都是数量乘单价，没有单位的「10 × 1000」是十个坐席、十天还是十个站点，那是三笔不同的生意。",
  colCode: "编码",
  colName: "名称",
  colCategory: "类别",
  colUnit: "单位",
  colStatus: "状态",
  statusActive: "在售",
  statusRetired: "已退役",
  statusDev: "在研",
  noCategory: "未分类",
  addProduct: "新增/更新产品",
  saveProduct: "保存产品",
  productSaved: "已保存",
  codeHint: "按编码更新：同一个编码再保存一次是修改，不是新增一条",

  // 模块页（owner 裁定 2026-09-05）：展示为主，行操作靠右锁定，配置独立成页。
  tagActive: (n: number) => `${n} 产品在售`,
  tagDev: (n: number) => `${n} 在研产品`,
  settingsLink: "产品配置",
  byTypeCollapse: "收起分类统计",
  byTypeExpand: "展开分类统计",
  byTypeEmpty: "还没有产品，分类统计从第一个产品开始",
  typeStat: (active: number, dev: number) =>
    dev > 0 ? `${active} 在售 · ${dev} 研发` : `${active} 在售`,
  productRoster: "\u4ea7\u54c1\u6e05\u5355",
  noCurrentProducts: "暂无当前产品",
  rosterLiveWhy: "包括在售、在研及其他未退役状态的产品。",
  rosterRetired: "退役产品",
  noRetiredProducts: "暂无退役产品",
  rosterRetiredWhy:
    "退役是搁置，不是删除：被报价行或方案引用过的产品不能删，退到这里历史仍然可读。",
  colType: "产品类型",
  colUnitPrice: "计价单位",
  colOps: "操作",
  opEdit: "修改",
  // 行菜单的 XX（ROW_OPS）：产品配置 / 删除产品，方案配置 / 删除方案。
  productNoun: "产品",
  solutionNoun: "方案",
  statusNoun: "状态",
  typeNoun: "类型",
  unitNoun: "单位",
  opLaunch: "上线",
  opRetire: "退役",
  opReinstate: "恢复在售",
  opDelete: "删除",
  opUp: "上移",
  opDown: "下移",
  deleteConsequence: "删除不可恢复，价目历史一并清除。被引用的产品会被拒绝——那种情况请改用退役。",
  editProduct: "修改产品",
  editHint: "编码是身份，不可修改；状态变更走清单页的行操作，不在这里改",
  newStatus: "初始状态",
  newStatusWhy: "在研的产品真实存在但不可报价；上线之后才进入可售清单",
  sortTitle: "当前目录顺序",
  sortWhy: "新产品排在末位。用上移/下移把它放到该在的位置——这里的顺序就是客户看到的顺序。",

  // 配置页（owner 裁定 2026-09-05 第二轮）：次级配置页，不摆模块页头——
  // 返回 + 面包屑一行，小标题一行，不带描述。
  settingsTitle: "产品配置",
  // 计价单位 (0037) - 产品配置的第三段
  unitsTitle: "计价单位",
  unitsWhy: "产品按什么卖：套、人天、年。报价行按它计量。",
  addUnit: "新建单位",
  renameUnit: "重命名",
  saveUnit: "保存单位",
  unitCode: "单位代码",
  unitCodeHint: "创建后不可更改，作为这个单位的锚。用英文小写，如 set / month。",
  colUnitName: "单位名称",
  unitDeleteConsequence: "还有产品按这个单位计价时会被拒绝——先把它们改成别的单位。",
  back: "返回",
  typesTitle: "产品类型",
  typesWhy: "产品是哪一类。被引用时不可删除，可停用。",
  typeCode: "类型编码",
  typeName: "类型名称",
  typeCodeHint: "代码是英文，导入按它匹配，可以修改；产品按内部 uuid 关联，改代码不影响已有产品",
  addType: "新增类型",
  // 两级产品类型 (incr/0100)
  typeLevel1: "一级类",
  typeLevel2: "二级类",
  typeLevel2None: "（不细分）",
  typeNewLevel1: "新建一级类",
  typeNoLabel: "编号",
  typeNameLabel: "名称",
  typeCodeLabel: "代码",
  typePreview: "预览",
  colTypeParent: "父级",
  colTypeCustomizable: "支持定制",
  typeCustomizableYes: "支持定制",
  typeCustomizableLabel: "支持定制",
  typeCustomizableHint: "先作为标识，不限制报价。",
  typeLevel2Hint: "二级类留空，就只保存一级类。代码属于这个类别：有二级类时是二级类的代码。",
  typeDialogEdit: "编辑产品类型",
  typeDialogWhy: "编号是两位数字，二级类显示为 一级-二级；一个类别一个代码，英文，可以修改。",
  renameType: "重命名",
  saveType: "保存类型",
  typeDeleteConsequence: "删除不可恢复。仍有产品挂在这个类型时会被拒绝——那种情况请改用停用。",
  // 两张配置表同构（owner 定列 2026-09-05）：
  // 序号｜类型名称｜关联产品｜类型状态｜操作 / 序号｜状态名称｜关联产品｜状态描述｜操作
  colTypeName: "类型名称",
  colTypeStatus: "类型状态",
  colStatusName: "状态名称",
  colStatusDesc: "状态描述",
  colLinkedProducts: "关联产品",
  linkedCount: (n: number) => `${n} 个`,
  typeEffectiveBadge: "生效中",
  typeRetire: "停用",
  typeReinstate: "启用",
  typeRetiredBadge: "已停用",
  typeInUse: (n: number) => `${n} 个产品`,
  statusesTitle: "产品状态",
  statusesWhy: "产品处于什么阶段：在研、在售、已退役。",
  addStatus: "新增状态",
  renameStatus: "重命名",
  saveStatus: "保存状态",
  statusCode: "状态编码",
  statusCodeHint: "编码是本工作区的业务锚点，创建后不可改；内部关联走 uuid，从不显示",
  moveToStatus: (label: string) => `转入「${label}」`,
  statusDeleteConsequence: "删除不可恢复。内置三个状态不可删；仍有产品处于该状态时会被拒绝。",

  // 方案模块页（owner 裁定 2026-09-05）：解决方案 = 产品组合 + 业务定制。
  tagSolutionActive: (n: number) => `${n} 个在售方案`,
  tagSolutionRetired: (n: number) => `${n} 个已停用`,
  solutionStat: (inSolution: number, outside: number) =>
    outside > 0 ? `${inSolution} 已入方案 · ${outside} 未入` : `${inSolution} 已入方案`,
  solutionStatEmpty: "还没有在售产品，方案覆盖统计从第一个产品开始",
  solutionRoster: "\u65b9\u6848\u6e05\u5355",
  rosterSolutionWhy:
    "可用于报价的产品组合与业务定制方案。",
  rosterSolutionRetired: "停用方案",
  noRetiredSolutions: "暂无停用方案",
  rosterSolutionRetiredWhy: "停用的方案不再用于报价，但它记录着过去是怎么卖的，所以保留。",
  colSolutionName: "方案名称",
  solutionContents: "方案内容",
  solutionUnit: "套",
  solutionPriceBasis: "\u57fa\u51c6\u4ef7\u683c",
  standardProductCount: (count: number) => `\u6807\u914d\u4ea7\u54c1 ${count}`,
  optionalProductCount: (count: number) => `\u53ef\u9009\u4ea7\u54c1 ${count}`,
  productListPrice: "\u6e05\u5355\u4ef7\u683c",
  publishedDate: "\u53d1\u5e03\u65e5\u671f",
  publishedDateUnknown: "\u672a\u8bb0\u5f55",
  publishedDateUnknownHint: "\u5c1a\u672a\u8bb0\u5f55\u72ec\u7acb\u7684\u53d1\u5e03\u65e5\u671f\uff0c\u4e0d\u4ee5\u521b\u5efa\u3001\u66f4\u65b0\u6216\u4ef7\u683c\u751f\u6548\u65f6\u95f4\u4ee3\u66ff\u3002",
  solutionUnitHint: "每份完整标配组合的参考价格，不含可选项；各产品保留原计价单位。",
  solutionDetailsHint: "查看适用场景与产品组合",
  solutionPrices: "标配价格合计",
  solutionPricesHint: "按当前产品单价与数量汇总，不含可选项；缺价时仅合计已定价项。",
  solutionUnitPrices: "当前产品单价",
  manageProductPrices: "维护产品价格",
  colComposition: "产品组合",
  colScenario: "适用场景",
  compositionCount: (standard: number, optional: number) =>
    optional > 0 ? `${standard} 标配 · ${optional} 可选` : `${standard} 标配`,
  noScenario: "未填写",
  solutionRetire: "停用",
  solutionReinstate: "启用",
  solutionDeleteConsequence:
    "删除不可恢复，组合与定制一并删除。有战略引用时无法删除，可改为停用。已生成的报价不受影响。",
  newSolutionEntry: "新建方案",
  editSolution: "修改方案",
  colOptional: "标配/可选",
  optionalYes: "可选",
  optionalNo: "标配",
  colItemNote: "定制说明",
  scenarioHint: "这个方案是为什么样的客户与场景准备的",
  summaryHint: "一句话说明这个方案解决什么问题",
  itemNoteHint: "这一项按什么定制：数量怎么算、含不含二次开发",
  standardCoreHint: "至少留一项标配——全是可选的不是方案，是菜单",
  // 侧栏：方案检查
  solutionAdviceTitle: "方案检查",
  solutionAdviceClear: "在售方案没有需要处理的地方。",
  solutionAdviceRetired: (s: string, p: string) => `「${s}」里的「${p}」已不再在售，报价会报到一个下架品。`,
  solutionAdviceUnquotable: (s: string, p: string) => `「${s}」里的「${p}」目前不可报价，按此方案报价会缺一行。`,
  solutionAdviceUnpriced: (s: string, p: string) => `「${s}」里的「${p}」还没有价格，按此方案报价会缺一行。`,
  solutionAdviceNoScenario: (s: string) => `「${s}」没有写适用场景——没有场景的组合是打包，不是方案。`,
  solutionAdviceUncovered: (p: string) => `「${p}」在售，但没有任何方案带它出去卖。`,
  solutionAdviceOpen: "打开方案",
  solutionAdviceOpenCatalogue: "前往产品目录",
  solutions: "解决方案",
  solutionItems: (n: number) => `${n} 个产品`,
  noSolutions: "还没有解决方案",
  emptyBundle: "一个不装产品的方案只是个名字",

  pricebookLink: "前往产品目录",
  pricebookWhy:
    "审批价是这张表存在的理由：低于它的报价需要签字。价格只追加不改写——被取代的那一行解释了今天这个数字是怎么来的。",
  // 定价模块页（owner 裁定 2026-09-05：全面按产品目录的模式与布局）
  tagPriced: (n: number) => `${n} 已定价`,
  tagUnpriced: (n: number) => `${n} 未定价`,
  priceStat: (priced: number, unpriced: number) =>
    unpriced > 0 ? `${priced} 已定价 · ${unpriced} 未定价` : `${priced} 已定价`,
  priceStatEmpty: "还没有产品，定价统计从第一个产品开始",
  priceCurrent: "现行基准价目",
  priceCurrentWhy: "每个产品此刻生效的那一行。低于审批价的报价需要签字，低于保底价的报价直接拒绝。",
  priceHistory: "价格记录",
  priceHistoryWhy: "查看当前生效、待生效及历史价格。",
  reprice: "重新定价",
  repriceWhy: "价格只追加不改写：保存后成为该产品的当前价目，旧价目转入历史。",
  colProduct: "产品",
  // 智能定价评估（owner 裁定 2026-09-05）：评估在侧栏，每条建议自带采纳/忽略。
  adviceTitle: "智能定价评估",
  adviceScopeAll: "全部在售价目",
  adviceScopeSelection: "已选行",
  adviceClear: "这批价目没有需要处理的地方。",
  adviceRunAll: "评估全部价目",
  adviceAccept: "采纳",
  adviceIgnore: "忽略",
  adviceIgnored: (n: number) => `已忽略 ${n} 条`,
  adviceApplied: "已按建议追加新价目",
  adviceUnpriced: (name: string) => `「${name}」在售但没有价格，无法进入报价。`,
  adviceOverridden: (name: string, n: number) =>
    `「${name}」已有 ${n} 次低于审批价的签字——审批价可能定高了。`,
  adviceOutlier: (name: string, actualPct: number, medianPct: number) =>
    `「${name}」审批价是标准价的 ${actualPct}%，工作区其余产品的中位是 ${medianPct}%。`,
  adviceEqual: (name: string) => `「${name}」审批价等于标准价，即不打折——确认这是立场而非漏填。`,
  adviceApplyFloor: (floor: string) => `按中位比例，审批价 ${floor}`,
  adviceNoNumber: "这条没有可直接采纳的数字",
  adviceNoNumberWhy: "需要人来定标准价与审批价，分析只能指出缺口",
  adviceNeedsMinPrice: "这条价目还没有保底价，先在价目里重新定价补上，才能一键采纳",
  adviceOpenCatalogue: "前往产品目录",
  adviceOpenHistory: "查看价格记录",
  // 两件不同的事，名字分开（owner 裁定 2026-09-05）：
  // 「智能定价评估」按规则给出建议并可一键采纳；
  // 「定价变化分析」看价格随时间怎么走，开发中——incr/0030 的继承链就是它的数据基础。
  assessSelected: "智能定价评估",
  analyzeSelectedHint: "评估左侧勾选的价目；未勾选时评估全部生效价目",
  priceTrend: "定价变化分析",
  priceTrendSoon: "定价变化分析开发中：继承链数据已在记录，界面还没有接通",
  priceInForceHint: "当前生效的价格不能删除——请用「重新定价」追加一条新的",
  priceDeleteConsequence: "删除不可恢复。被折扣签字引用过的价格会被拒绝——那条记录是签字的依据。",
  listHint: "对外报出的价格",
  floorHint: "报价低于它需要签字审批。审批价等于标准价表示此产品不打折。",
  minHint: "报价的硬下限：低于它的报价直接拒绝，谁签字都不行。必填，且不能高于审批价。",
  productPrices: "价格",
  priceStateCurrent: "生效中",
  priceStateScheduled: "待生效",
  priceStateHistorical: "历史价格",
  defaultPriceDiscounts: "审批价默认 -30%　保底价默认 -50%　四舍五入取整，可手动修改",
  resetPriceDiscounts: "恢复默认折扣",
  priceOrderHint: "请满足：0 ≤ 保底价 ≤ 审批价 ≤ 标准价。",
  colList: "标准价",
  colFloor: "审批价",
  colMin: "保底价",
  colCurrency: "币种",
  colEffective: "生效时间",
  colSuperseded: "退役时间",
  noPrices: "还没有价目",
  setPrice: "保存价格",
  priceSaved: "已记入",
  floorEqualsList: "审批价等于标准价 = 此产品不打折，这是一个立场，不是笔误",
  priceDenied: "你没有定价权限——能移动审批价的人等于能批准每一笔折扣",
  writeDenied: "你没有维护目录的权限",
  solutionSummary: "一句话说明",
  solutionProduct: "产品",
  solutionQuantity: "数量",
  pickProduct: "选择产品",
  addItem: "加一行",
  removeItem: "移除",
  saveSolution: "保存方案",
  solutionSaved: "已保存",
  productCount: (n: number) => `${n} 个产品`,
  productSearchHint: "产品名、产品编码",
  solutionCount: (n: number) => `${n} 个方案`,
  /** 适用场景 is in the search, and that is the point of the box: the scenario
   *  is a sentence somebody says to a customer, not something a name column
   *  can be scanned for. */
  solutionSearchHint: "方案名、编码、适用场景",
  filterAllTypes: "全部分类",
  narrowedNote: "已按检索条件收窄",
  priceCount: (n: number) => `${n} 条价格`,
  unpricedShort: "未定价",
  colCoveredTypes: "涵盖产品类型",
  colListTotal: "标准价合计",
  listTotalPartial: (n: number) => `${n} 项未定价`,
} as const;

/**
 * The three codes that come from the GATE rather than from any domain.
 *
 * `can()` produces exactly these, so every domain dictionary carried its own
 * copy - eight, ten and five copies of one sentence each. A wording change had
 * to be made in every one of them, and SonarCloud flagged the block as
 * duplication once a twelfth dictionary arrived.
 *
 * Spread FIRST in each dictionary, so a domain that has something more specific
 * to say - "you cannot record follow-ups", "you cannot edit the relationship
 * graph" - still overrides it. The shared default is the floor, not a ceiling.
 */
const GATE_ERROR = {
  save_failed: "\u4fdd\u5b58\u672a\u5b8c\u6210\uff0c\u8bf7\u68c0\u67e5\u7f51\u7edc\u540e\u91cd\u8bd5\u3002",
  product_roster_unavailable: "\u6682\u65f6\u65e0\u6cd5\u83b7\u53d6\u5df2\u6388\u6743\u6210\u5458\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5",
  not_authenticated: "登录状态已失效，请重新登录",
  permission_denied: "你没有执行这个操作的权限",
  feature_not_in_tier: "当前档位不含这个能力",
  // 通用兜底。一个没登记的 code 显示这句，而不是把裸 code 摆给用户——
  // 少一句翻译是缺陷，泄露内部代号是同一个缺陷换个样子（TD-010）。
  denied: "操作被拒绝",
} as const;

/**
 * 读取失败时页面显示什么。
 *
 * 页面此前把 `violation.message` 直接渲染出来，那是规则层写给自己看的英文散文，
 * 而它所在的文件必须 ASCII-only —— 所以它永远不可能是产品文案（TD-010）。
 * 被拒的加载因此会显示 `missing permission strategy.read`：英文，还把内部权限码
 * 摆给了终端用户。
 *
 * `unknown` 是刻意的兜底：一个没有登记的 code 显示一句通用的话，而不是退回散文。
 * 少一句翻译是缺陷，泄露一句英文规则自述是同一个缺陷换个样子。
 */
export const LOAD_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  unknown: "数据加载失败，请稍后重试",
};

export const INSTALMENT_FORM_ERROR: Record<string, string> = {
  creation_changed: "原请求已登记且内容不同，请打开原回款计划核对。",
  invalid_form_fields: "请核对项目、里程碑、计划金额和币种。",
  instalment_sequence_full: "当前项目期次数已满，请联系管理员。",
  ...GATE_ERROR,
  project_closed: "已关闭或已取消的项目不再收新的款",
  instalment_amount_invalid: "金额要大于零",
  instalment_currency_required: "请填写币种",
  instalment_gate_not_found: "选的里程碑不在这个项目的计划里，刷新后再选",
  instalment_conflict: "刚好有人也加了一期，再点一次",
  invalid_date: "日期格式不对",
  not_found: "项目不存在，刷新后再试",
};

export const REVENUE_ERROR: Record<string, string> = {
  instalment_not_planned: "只有还是计划状态的期次能删除；开过票、回过款或已核销的要留着",
  ...GATE_ERROR,
  actual_amount_required: "标记为已回款必须写明实际收到多少",
  amount_negative: "金额不能为负",
  currency_mismatch: "币种与计划不一致",
  illegal_transition: "当前状态不能这样变更",
  unknown_status: "未知状态",
  not_found: "记录不存在，或不属于当前工作区",
  denied: "操作被拒绝",
};

/**
 * 合同 (incr/0076, L4 批一) 的违规码。planContract / planContractLine /
 * service.ts 合同段能发出的每一个码都在这里 (reachable-codes.test.ts 静态核对)。
 */
export const CONTRACT_ERROR: Record<string, string> = {
  creation_changed: "原请求已创建且资料不同，请先查看原合同再修改。",
  account_unavailable: "请选择当前可用的客户。",
  opportunity_unavailable: "请选择当前客户的可用商机，或留空。",
  invalid_form_fields: "请检查合同必填项与金额、币种、日期格式。",

  ...GATE_ERROR,
  contract_no_required: "合同必须有编号",
  contract_no_too_long: "合同编号过长（最多 64 个字符）",
  contract_no_taken: "这个合同编号已经登记过了",
  name_required: "合同必须有名称",
  name_too_long: "合同名称过长",
  unknown_status: "未知的合同状态",
  notice_out_of_range: "通知期必须是 0 到 365 之间的整天数",
  amount_negative: "金额不能为负",
  term_inverted: "到期日早于起始日",
  term_required: "生效中的合同必须写明起止日期——没有到期日，续约窗口永远扫不到它",
  frozen_field: "合同编号、客户、来源商机和明细的产品在登记后不能改",
  illegal_transition: "已终止的合同不能重新打开，生效中的合同不能退回草稿",
  currency_mismatch: "合同已有明细，不能再改币种",
  contract_closed: "已终止的合同不再接受修改",
  contract_not_draft: "只有草稿合同能删除——生效过或已终止的合同是客户签过的，不删",
  contract_has_history: "这份合同在续约链上（续约过或由续约而来），不能删除",
  product_required: "明细必须选择产品",
  quantity_not_positive: "数量必须大于零",
  line_outside_term: "明细的到期日必须落在合同期限之内",
  // L4 批二 (incr/0078)
  already_renewed: "这份合同已经续约过了——一份合同只能续约一次",
  contract_not_renewable: "只有生效中的合同能续约；草稿合同没有续约结果可记",
  renewal_before_original: "续约合同的起始日不能早于原合同",
  unknown_event_type: "未知的续约结果",
  reason_required: "请写明原因——没有原因的结果记录审计不了任何事",
  reason_too_long: "原因过长（最多 255 个字符）",
  invalid_date: "日期格式不对",
  not_found: "记录不存在，或不属于当前工作区",
  unknown: "合同读取失败，请稍后重试",
};

export const ACCOUNT_ERROR: Record<string, string> = {
  snapshot_session_denied: "\u5206\u6790\u9700\u8981\u57fa\u4e8e\u5f53\u524d\u8d44\u6599\u91cd\u65b0\u5f00\u59cb\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  member_token_required: "\u767b\u5f55\u72b6\u6001\u9700\u8981\u66f4\u65b0\uff0c\u8bf7\u91cd\u65b0\u767b\u5f55\u540e\u7ee7\u7eed\u3002",
  hierarchy_invalid: "\u8bf7\u91cd\u65b0\u9009\u62e9\u4e0a\u4e0b\u7ea7\u5ba2\u6237",
  child_not_found: "\u6240\u9009\u4e0b\u7ea7\u5ba2\u6237\u4e0d\u5b58\u5728\u6216\u5f53\u524d\u4e0d\u53ef\u67e5\u770b",
  hierarchy_changed: "\u5ba2\u6237\u5f52\u5c5e\u5df2\u53d8\u5316\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u65b0\u786e\u8ba4",

  code_required: "\u5ba2\u6237\u7f16\u53f7\u4e0d\u80fd\u4e3a\u7a7a",
  empty_question: "\u8bf7\u5148\u586b\u5199\u5ba2\u6237\u540d\u79f0\u4e0e\u5b9a\u4f4d",
  invalid_retry: "\u8865\u5145\u5185\u5bb9\u5df2\u53d8\u5316\uff0c\u8bf7\u91cd\u65b0\u63d0\u4ea4",
  quota_exceeded: "\u672c\u6b21\u6574\u7406\u6682\u4e0d\u53ef\u7528\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5",
  tenant_required: "\u667a\u80fd\u52a9\u624b\u6682\u4e0d\u53ef\u7528\uff0c\u53ef\u5148\u624b\u52a8\u586b\u5199",
  turn_failed: "\u6574\u7406\u5931\u8d25\uff0c\u8d44\u6599\u5df2\u4fdd\u7559\uff0c\u8bf7\u91cd\u8bd5",
  turn_in_progress: "\u6b63\u5728\u6574\u7406\uff0c\u8bf7\u7a0d\u5019",

  plan_none: "这家客户还没有计划",
  plan_already_closed: "这份计划已经关闭了",
  plan_already_active: "这家客户已经有进行中的计划",
  plan_conflict: "\u8ba1\u5212\u5df2\u53d8\u5316\u6216\u540c\u5468\u671f\u8bb0\u5f55\u5b58\u5728\u51b2\u7a81\uff0c\u8bf7\u5237\u65b0\u540e\u9009\u62e9\u5177\u4f53\u8ba1\u5212\u518d\u64cd\u4f5c",
  plan_period_invalid: "\u8bf7\u586b\u5199\u53ef\u8bc6\u522b\u7684\u5e74\u5ea6\u3001\u5b63\u5ea6\u6216\u6708\u4efd\uff0c\u5982 Y2026\u30012026Q4 \u6216 2026-11",
  plan_reason_too_long: "原因最多 500 个字",
  ...GATE_ERROR,
  plan_target_required: "战略级客户必须填写目标金额",
  plan_target_invalid: "目标金额必须是有效的非负数",
  plan_required:
    "战略客户必须配计划——节奏规则读的是它，没有计划这次定级什么都不改变",
  period_required: "请填写不超过16个字符的经营周期",
  cadence_positive: "跟进间隔必须是有效的正整数天数",
  unknown_tier: "未知的客户分级",
  not_found: "客户不存在，或不属于当前工作区",
  parent_self: "上级公司不能是它自己",
  parent_not_found: "选的上级公司不存在，或不属于当前工作区",
  parent_cycle: "这样设置会形成循环归属——比如两家公司互为对方的上级",
  // 联系人排序四元组 (incr/0073) - 跟其他可排序词表共用同一对措辞。
  move_at_edge: "已经在这一端了",
  not_movable: "这一条不能移动",
  // 基础信息表单 (owner, 2026-09-20)。
  name_required: "客户名称不能为空",
  segment_unknown: "\u627e\u4e0d\u5230\u6240\u9009\u7ec6\u5206\u5e02\u573a\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  region_unknown: "请选择「区域设置」中的销售区域。",
  province_unknown: "不是有效的省级行政区划",
  employee_count_invalid: "员工数必须是不小于 0 的整数",
  account_not_empty: "这家客户已经有业务记录了，只能删除建错、还没用过的空壳客户",
  credit_code_taken: "这个统一社会信用代码已经是另一家客户的——同一家企业不建两份档案，先在客户列表里搜一下",
  // 关联联系人 / 关联协作人 (owner, 2026-09-20)。
  already_linked: "这个人不存在，或已经是这个客户的联系人",
  member_required: "请先选一位同事",
};

export const ACCOUNT_PARENT_TEXT = {
  label: "上级公司",
  none: "无上级公司",
  change: "应用",
  // 只读的单位信息卡片上不再有"+关联上级公司"这个空态 CTA (owner, 2026-09-20:
  // 死死记住设计文件 - mockup 原话在 scratchpad/account-detail-v2-wrapped.html
  // 里说得很清楚: "the whole row (and its own change-button) is absent...a
  // dossier card states facts, it does not carry an empty-state CTA for every
  // fact that could exist"). 之前留了一个"轻量的关联入口"是没查 mockup 文件
  // 凭印象判断的结果 - 真实的编辑入口一直都在, 就是"编辑单位信息"抽屉
  // (account-basics-form.tsx), 这里的 sectionTitle/field/change 现在是
  // org-relations-editor.tsx 里那张内嵌"上下级关联"卡的文案。
  sectionTitle: "上下级关联",
  dialogWhy: "选一个上级公司；不能选它自己或它的下级。",
  field: "上级公司",
  submit: "确定",
  cancel: "取消",
  done: (name: string) => `已设置上级公司为「${name}」`,
  doneNone: "已清除上级公司",
  // 下级单位增删 (owner, 2026-09-20: mockup 编辑单位信息 - "+关联下级单位").
  // 同一条 setAccountParent 动词, 只是这次改的是"另一家公司自己的上级公司"
  // 这一格, 不是这家公司自己的 - 从"编辑单位信息"抽屉发起, 落到那一行。
  // 计数文案复用 ACCOUNT_TEXT.orgUnitChildren, 不在这里重复一份。
  addChild: "+ 关联下级单位",
  addChildTitle: "关联下级单位",
  addChildWhy: "选一家公司，把它的上级公司设为这家客户；不能选它自己或它的上级。",
  addChildField: "下级单位",
  addChildPick: "选择一家公司",
  removeChild: "移除",
  removeChildVerb: "移除",
  removeChildConsequence: "只是解除这条上下级关系，两家客户各自的记录都不会被删除。",
};

/**
 * 信号与线索的行操作。
 *
 * `signal-queue` 与 `lead-list` 此前对失败**毫无反应**——`.then` 只处理成功分支，
 * 用户点了「转商机」失败，界面一动不动。比裸码更糟的一类（TD-010 巡检发现）。
 */
export const RENEWAL_ERROR: Record<string, string> = {
  // incr/0034 - the deal entry gate. Both are refused by planNewOpportunity
  // and by the database, so both can reach a person.
  owner_required: "商机必须有负责人",
  requirement_required: "商机必须写清客户要什么",
  ...GATE_ERROR,
  renewal_not_due: "这个项目现在不该续约——页面可能已经过时，刷新后再看",
  name_required: "商机需要名称",
  account_required: "商机必须挂在客户下",
  amount_negative: "金额不能为负",
  not_found: "项目不存在，或不属于当前工作区",
};

export const FORECAST_RULE_ERROR: Record<string, string> = {
  name_required: "\u5546\u673a\u9700\u8981\u4e00\u4e2a\u540d\u79f0",
  requirement_required: "\u5546\u673a\u5fc5\u987b\u5199\u6e05\u5ba2\u6237\u8981\u4ec0\u4e48",
  details_too_long: "\u5546\u673a\u540d\u79f0\u6700\u591a255\u5b57\uff0c\u8bf7\u7cbe\u7b80\u540e\u4fdd\u5b58\u3002",

  ...GATE_ERROR,
  category_reason_required: "把类别调得比规则建议更乐观，需要写一句理由",
  // Shares updateCommercialTerms with the deal page, so its codes are
  // reachable in principle; this surface never sends a budget.
  customer_budget_negative: "客户项目总投入不能为负",
  category_settled: "已成交或已判负的生意，档位由阶段定死，改不了",
  category_already_agrees: "这单已经就在规则建议的档位上",
  closed_requires_terminal_stage: "生意还没结束，不能归到已成交",
  terminal_requires_closed: "已结束的生意只能归在已成交",
  unknown_forecast_category: "未知的预测档位",
  empty_patch: "没有任何改动",
  not_found: "生意不存在，或不属于当前工作区",
  // 这三条本页的按钮送不出来——它只送 forecastCategory。但守卫按动词算可达性，
  // 而 updateCommercialTerms 确实会吐它们：哪天有人往这次调用里加一个字段，
  // 缺的就是句子而不是防线。这正是那道守卫存在的理由，所以照它说的补。
  probability_range: "赢率必须是 0 到 100 之间的整数",
  terminal_probability_fixed: "已关闭的商机赢率固定，不能修改",
  amount_negative: "金额不能为负",
};

export const AUTONOMY_ERROR: Record<string, string> = {
  delegation_changed: "\u6388\u6743\u8bbe\u7f6e\u5df2\u53d8\u5316\uff0c\u8bf7\u6838\u5bf9\u5f53\u524d\u9009\u62e9\u3002",
  not_executable: "\u8fd9\u6761\u63d0\u6848\u5f53\u524d\u65e0\u6cd5\u6267\u884c\uff0c\u8bf7\u6838\u5bf9\u6700\u65b0\u72b6\u6001\u3002",
  ...GATE_ERROR,
  unknown_autonomy_mode: "未知的授权档位",
};

export const SIGNAL_ACTION_ERROR: Record<string, string> = {
  official_event_already_promoted: "\u6b64\u516c\u544a\u7684\u53e6\u4e00\u6765\u6e90\u5df2\u8f6c\u4e3a\u7ebf\u7d22\uff0c\u8bf7\u5237\u65b0\u67e5\u770b\u3002",
  account_unavailable: "\u5ba2\u6237\u5df2\u4e0d\u53ef\u7528\uff0c\u8bf7\u91cd\u65b0\u9009\u62e9\u3002",
  contact_unavailable: "\u8054\u7cfb\u4eba\u5df2\u4e0d\u53ef\u7528\uff0c\u8bf7\u91cd\u65b0\u6838\u5bf9\u3002",
  lead_final: "\u7ebf\u7d22\u5df2\u7ed3\u675f\uff0c\u65e0\u6cd5\u7ee7\u7eed\u4fee\u6539\u3002",

  conversion_transaction_unavailable: "\u6682\u65f6\u65e0\u6cd5\u5b89\u5168\u63d0\u4ea4\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5\u3002",
  requirement_required: "\u8bf7\u8865\u5145\u5ba2\u6237\u9700\u6c42\u3002",
  member_unavailable: "\u8be5\u6210\u5458\u5f53\u524d\u4e0d\u53ef\u5206\u6d3e\uff0c\u8bf7\u91cd\u65b0\u9009\u62e9\u3002",

  signal_input_invalid: "\u8bf7\u68c0\u67e5\u5fc5\u586b\u9879\u3001\u5b57\u6570\u3001\u65e5\u671f\u3001\u91d1\u989d\u53ca\u6765\u6e90\u94fe\u63a5\u3002",
  signal_changed: "\u4fe1\u53f7\u5df2\u88ab\u5904\u7406\u6216\u53d1\u751f\u53d8\u5316\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  signal_feed_disabled: "\u5c1a\u672a\u63a5\u5165\u5916\u90e8\u4fe1\u53f7\u6e90\uff0c\u53ef\u5148\u767b\u8bb0\u4e1a\u52a1\u4fe1\u53f7\u3002",
  signal_sync_failed: "\u83b7\u53d6\u4fe1\u53f7\u5931\u8d25\uff0c\u5df2\u6709\u7ed3\u679c\u4fdd\u7559\uff0c\u53ef\u7a0d\u540e\u91cd\u8bd5\u3002",
  details_too_long: "\u516c\u53f8\u548c\u8054\u7cfb\u4eba\u540d\u79f0\u6700\u591a255\u5b57\uff0c\u8bf7\u7cbe\u7b80\u540e\u4fdd\u5b58\u3002",
  ...GATE_ERROR,
  not_found: "记录不存在，或不属于当前工作区",
  illegal_transition: "当前状态不能这样变更",
  unknown_status: "未知状态",
  signal_closed: "信号已关闭，不能再操作",
  score_required: "先评分，才能推进",
  company_required: "信号必须先关联公司",
  unknown_signal_type: "未知的信号类型",
  account_required: "转商机必须先匹配客户",
  conversion_incomplete: "转化信息不完整",
  lead_converted: "这条线索已经转成商机了",
  lead_not_qualified: "线索还没有通过资格判定",
  owner_required: "分派必须指到具体的人",
  signal_resolved: "这条信号已经判过了，不能再改匹配的客户",
  unknown_stage: "未知的漏斗环节",
  outcome_not_of_stage: "这个结局不属于该环节",
  unknown_reason: "未知的结束原因",
  note_required: "选了「其他」就必须写清楚发生了什么",
  decider_required: "结束记录需要写明是谁决定的",
  lead_unowned: "这条线索还没有归属，先分派给人再判定",
};

/** 参谋提案的裁决。`proposal-queue` 此前对失败毫无反应。 */
export const PROPOSAL_ERROR: Record<string, string> = {
  execution_transaction_conflict: "\u672c\u6b21\u6267\u884c\u6682\u672a\u5f00\u59cb\uff0c\u8bf7\u9000\u51fa\u5f53\u524d\u64cd\u4f5c\u540e\u91cd\u8bd5\u3002",
  exit_unmet_reason_required: "本阶段还有推进标准未满足，请在商机页推进并写明理由",
  // Accepting a 证据抽取 proposal writes an evidence version (deal batch 4b).
  evidence_citation_foreign: "这条提案引用的不是本单的跟进，不予写入",
  evidence_slot_unknown: "提案给出的证据项不存在",
  evidence_too_long: "提案内容超过 2000 字，不予写入",
  // 4c: a role / stance or a promise from 证据抽取.
  contact_not_on_account: "提案里的人不在这家客户的联系人里，不予写入",
  unknown_decision_role: "提案给出的角色不存在",
  unknown_stance: "提案给出的立场不存在",
  influence_range: "影响力要在 0 到 100 之间",
  statement_required: "提案没有说清承诺了什么",
  unknown_direction: "提案没有说清是谁的承诺",
  // A proposal that moves a deal runs the stage machine (YC-065 R6).
  abandoned_closed: "这一单已放弃,提案不能推进它;请先重开",
  exit_reason_required: "把商机改成丢单需要原因,提案里没有,请在商机页操作",
  exit_reason_invalid: "提案给出的丢单原因不适用",
  exit_note_required: "选「其他」时请写一句具体原因",
  ...GATE_ERROR,
  /* incr/0035 CHECK-constrains this column, so an unknown province fails at
     the database with an error nobody can act on. Said in the product's own
     terms instead, naming what the value has to be. */
  province_unknown: "省份必须是全国 34 个省级行政区之一，请从列表中选择",
  /* incr/0040 的同一件事：行业也是词表了，写进来的值必须是本工作区已有的一条。
     code_required / name_required 跟着行业词表的规则一起到达这条路径。 */
  industry_unknown: "这不是本工作区的行业，先在行业分类里加上",
  code_required: "行业代码不能为空",
  name_required: "行业名称不能为空",
  not_found: "提案不存在，或不属于当前工作区",
  not_pending: "这条提案已经被裁决过了",
  decider_required: "接受提案必须落到一个具体的人",

  // 自 2026-09-01 起，采纳会真实执行业务动作，于是商机域的拒绝理由也会走到这里来。
  // 这些句子不是复制过来的装饰：读到它们的人刚刚点了「采纳」，需要知道自己签了字
  // 而事情没有发生，以及为什么。
  task_authorization_required:"\u8bf7\u5148\u5bf9\u5177\u4f53\u4efb\u52a1\u548c\u8868\u5355\u6388\u6743\uff1b\u5de5\u4f5c\u7a7a\u95f4\u6a21\u5f0f\u4e0d\u80fd\u4ee3\u66ff\u4efb\u52a1\u6388\u6743",
  proposal_expired:"\u63d0\u6848\u6388\u6743\u5df2\u8fc7\u671f\uff0c\u8bf7\u91cd\u65b0\u6838\u5bf9\u5e76\u751f\u6210\u63d0\u6848",
  human_decision_required: "这条提案需要人来决定，当前授权不允许自动执行",
  already_decided: "这条提案已被别人处理，你的操作没有生效",
  not_executable: "这条提案的状态无法执行（已执行、已失败或已过期）",
  accepted_without_decider: "这条提案没有签字人，拒绝执行一份没人负责的批准",
  not_executable_type: "系统还不会执行这种类型的动作，已标记为失败",
  subject_mismatch: "提案的动作与对象对不上，不予执行",
  payload_invalid: "提案没有说清楚要改成什么，不予执行",

  // 商机阶段机的拒绝，原样转达而不改写——同一条规则在商机页说的是同一句话。
  note_required: "跟进记录必须写清楚发生了什么",
  occurred_in_future: "跟进不能发生在未来",
  unknown_channel: "未知的跟进方式",
  stage_unchanged: "商机已经在这个阶段了，重复推进不会记入轨迹",
  reason_required: "回退或重开商机必须写明原因",
  terminal_probability_fixed: "已关闭的商机不再调整赢率",
  probability_range: "赢率是 0 到 100 之间的整数",
  closed_requires_terminal_stage: "预测归入「已结案」必须配已关闭的阶段",
  terminal_requires_closed: "赢单/丢单必须同时落下结案时间",
  terminal_stage: "商机已经关闭，重开会改写已上报的结果，需要明确的重开意图",
  unknown_stage: "提案给出的阶段不存在",
  unknown_forecast_category: "提案给出的预测分类不存在",
  // 助手补齐客户信息时的拒绝理由（2026-09-01）。payload 是模型写的 JSON，
  // 所以字段名和值都要在这一层被挡住，而不是让列锁在数据库上抛 500。
  field_not_fillable: "这个字段不在助手可填写的范围内",
  value_required: "填写需要一个值——空白不是填写",
  nothing_to_ask: "这条记录没有需要问助手的缺口",
  // 模型面的三种拒绝。它们第一次能走到客户页上，是因为这一页现在会花一次 turn。
  no_active_tenant: "当前会话没有租户，模型面无法调用",
  tenant_required: "当前会话没有租户，模型面无法调用",
  empty_question: "没有可问的内容",
  turn_failed: "助手这次没能答上来——可以稍后再试；这条记录没有任何改动",
  quota_exceeded: "本工作区的参谋对话轮次配额已用完",
};

/** 复盘记录。`pending-reviews` 此前把裸 code 当句子显示。 */
export const REVIEW_ERROR: Record<string, string> = {
  member_token_required: "\u767b\u5f55\u72b6\u6001\u9700\u8981\u66f4\u65b0\uff0c\u8bf7\u91cd\u65b0\u767b\u5f55\u540e\u7ee7\u7eed\u3002",
  snapshot_session_denied: "\u5206\u6790\u9700\u8981\u57fa\u4e8e\u5f53\u524d\u8d44\u6599\u91cd\u65b0\u5f00\u59cb\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  review_too_long: "\u590d\u76d8\u8bf4\u660e\u6700\u591a 4000 \u5b57\uff0c\u7ade\u4e89\u5bf9\u624b\u6700\u591a 200 \u5b57",
  invalid_retry: "\u8be5\u95ee\u9898\u5df2\u56de\u7b54\u6216\u4f1a\u8bdd\u5df2\u53d8\u5316\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  turn_in_progress: "\u5f53\u524d\u4f1a\u8bdd\u4ecd\u5728\u5904\u7406\uff0c\u8bf7\u7b49\u5f85\u5b8c\u6210\u3002",

  // 0039: the reason is a vocabulary row now, so a review can fail on the row
  // rather than on the deal.
  reason_not_found: "找不到这个原因，可能刚被删掉，刷新后重选",
  reason_in_use: "已有复盘引用这条原因，不能删除——复盘记录的是当时的结论",
  move_at_edge: "已经在这一端了",
  not_movable: "这一条不能移动",
  reason_wrong_outcome: "这个原因不适用于当前结果（赢/丢）",
  code_required: "原因代码不能为空",
  name_required: "原因名称不能为空",
  outcome_required: "至少要选一种适用结果：赢、丢，或两者",

  ...GATE_ERROR,
  not_found: "商机不存在，或不属于当前工作区",
  not_closed: "只有已关闭的商机才能复盘——过程未定，结论还不存在",
  // 复盘叙述 (deal batch 12b) - the same card, one dictionary.
  no_active_tenant: "当前工作区没有接入平台租户，暂时不能调用模型",
  tenant_required: "当前工作区没有接入平台租户，暂时不能调用模型",
  advisor_not_admitted: "平台暂未放行本工作区的参谋调用",
  review_narrative_empty: "参谋这次写的都没通过核对，没有可显示的",
  empty_question: "请求为空",
  quota_exceeded: "本工作区的参谋调用额度已用完",
  turn_failed: "这次没完成（模型暂不可用），稍后再试",
  unknown: "这次没完成，稍后再试",
  // incr/0094: the rival is matched to - or added to - the workspace's list.
  competitor_name_required: "请填写对手名称",
  competitor_name_too_long: "对手名称最多 128 个字",
  competitor_taken: "这个名称已是另一个对手的别名",
};

/** 行业分类的写入回执 (0040)。与目录词表同一套说法。 */
export const INDUSTRY_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  code_required: "行业代码不能为空",
  name_required: "行业名称不能为空",
  industry_in_use: "还有客户归在这个行业下，先把他们改到别处",
  industry_unknown: "这不是本工作区的行业，先在行业分类里加上",
  move_at_edge: "已经在这一端了",
  not_movable: "这一条不能移动",
  not_found: "找不到这个行业，可能刚被删掉，刷新后重试",
};

/** 商机阶段目录的写入回执 (incr/0057-0059)。 */
export const STAGE_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  code_required: "阶段代码不能为空",
  name_required: "阶段名称不能为空",
  probability_range: "默认赢率必须是 0-100 之间的整数",
  won_must_be_terminal: "赢单阶段必须是终态",
  won_probability_fixed: "赢单阶段的默认赢率固定为 100%",
  lost_probability_fixed: "终态、非赢单阶段的默认赢率固定为 0%",
  stage_in_use: "还有商机停在这个阶段，先把它们移到别处",
  last_open_stage: "工作区至少要保留一个过程阶段——它是商机的起点",
  last_won_stage: "工作区至少要保留一个赢单阶段",
  last_lost_stage: "工作区至少要保留一个非赢单的终态阶段",
  move_at_edge: "已经在这一端了",
  not_movable: "这一条不能移动",
  not_found: "找不到这个阶段，可能刚被删掉，刷新后重试",
};

/** 签约类型目录的写入回执 (incr/0067)。 */
export const CONTRACT_TYPE_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  code_required: "类型代码不能为空",
  name_required: "类型名称不能为空",
  contract_type_in_use: "还有商机归在这个签约类型下，先把它们改到别处",
  move_at_edge: "已经在这一端了",
  not_movable: "这一条不能移动",
  not_found: "找不到这个签约类型，可能刚被删掉，刷新后重试",
};

/** 业务形态目录的写入回执 (incr/0067)。 */
export const BUSINESS_FORM_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  code_required: "形态代码不能为空",
  name_required: "形态名称不能为空",
  business_form_in_use: "还有商机归在这个业务形态下，先把它们改到别处",
  move_at_edge: "已经在这一端了",
  not_movable: "这一条不能移动",
  not_found: "找不到这个业务形态，可能刚被删掉，刷新后重试",
  stall_override_out_of_range: "停滞天数要在 1 到 365 天之间",
};

/** 预测阈值的回执 (0041)。 */
export const FORECAST_PARAM_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  commit_out_of_range: "承诺阈值要在 1 到 100 之间",
  best_case_out_of_range: "最好情况阈值要在 1 到 100 之间",
  bands_cross: "最好情况要低于承诺，否则两档分不开",
  stall_out_of_range: "停滞天数要在 1 到 365 天之间",
};

export const FORECAST_PARAM_TEXT = {
  title: "预测阈值",
  why: "概率到多少算承诺、算最好情况，以及停多久算停滞。",
  ladder: (best: number, commit: number) => `最好情况 ${best}% · 承诺 ${commit}%`,
  save: "保存",
  discard: "放弃",
  saved: "已保存，预测口径页立即按新阈值给建议",
  percent: "%",
  days: "天",
  thresholdsLabel: "最好情况 / 承诺起算（概率）",
  thresholdsHint: "最好情况必须低于承诺，两个都是 1 到 100 之间的整数百分比。",
  commitLabel: "承诺起算",
  bestCaseLabel: "最好情况起算",
  stallLabel: "停滞天数",
  stallHint: "在同一阶段停这么久，建议下调一档。这不是「多久没联系客户」——那是另一把尺子，在「提醒阈值」页单独配置。业务形态也可以单独设置停滞天数，覆盖这里的默认值。",
};

/** `SUPPORTED_CURRENCIES` (catalog/lib/pricing-policy.ts) 的显示名，同一组
 *  代码作 key - 域层只认代码，名字是这里的事。 */
export const CURRENCY_LABEL: Record<string, string> = {
  CNY: "人民币",
  USD: "美元",
  HKD: "港币",
  TWD: "新台币",
};

/** 同一组代码的符号 - 不是中文，en 字典原样复用这份值。 */
export const CURRENCY_SYMBOL: Record<string, string> = {
  CNY: "¥",
  USD: "$",
  HKD: "HK$",
  TWD: "NT$",
};

/** 计价规则的回执 (0044)。 */
export const PRICING_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  currency_invalid: "币种只能是人民币、美元、港币、新台币之一",
};

export const PRICING_TEXT = {
  title: "计价货币",
  why: "报价、价目与汇总默认按哪个币种。行上另有币种时以行为准。",
  save: "保存",
  discard: "放弃",
  saved: "已保存，之后新建的商机与报价行按新币种计",
  currencyLabel: "默认币种",
  currencyHint: "已有的价目与商机不改，只影响之后新写的。",
};

/** 账龄分档的回执 (0042)。 */
export const AGEING_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  cutoff_count: "分档点要有 1 到 5 个",
  cutoff_range: "分档点是整天数，1 到 3650 之间",
  cutoffs_unordered: "分档点必须从小到大，否则两档会抢同一天",
};

export const AGEING_TEXT = {
  title: "账龄分档",
  why: "逾期多少天切一档。未到期和未填到期日永远单独成档。",
  bandCount: (n: number) => `${n} 个逾期档`,
  save: "保存",
  discard: "放弃",
  saved: "已保存，回款页的账龄图立即按新分档来切",
  cutoffsLabel: "分档点（天）",
  cutoffsHint: "从小到大的整数天数，1 到 3650 之间，最多 5 个。",
  cutoffAdd: "加一档",
  cutoffRemove: "删除",
  bandPlaceholder: "—",
  confirmAdd: (days: number) => `添加 ${days} 天的分档点？`,
  confirmRemove: (days: string) => `删除 ${days} 天的分档点？`,
  confirmYes: "确认",
  confirmNo: "取消",
};

/** 联系提醒阈值的回执 (0065)。 */
export const CONTACT_RECENCY_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  quiet_out_of_range: "多久算轻度沉默是 1 到 365 之间的整数天",
  stale_out_of_range: "多久算严重停滞是 1 到 365 之间的整数天",
  recency_bands_cross: "严重停滞的天数必须大于轻度沉默，否则轻度沉默永远升不了级",
  chain_warm_out_of_range: "决策链温度窗口是 1 到 365 之间的整数天",
};

export const CONTACT_RECENCY_TEXT = {
  title: "联系提醒阈值",
  why: "多久算轻度沉默、多久算严重停滞，以及决策链联系人多久没接触算冷。",
  save: "保存",
  discard: "放弃",
  saved: "已保存，首页判断流与决策链温度立即按新阈值来算",
  days: "天",
  quietLabel: "轻度沉默",
  quietHint: "开放商机超过这么久没跟进记录，首页出现一张较轻的提醒卡。",
  staleLabel: "严重停滞",
  staleHint: "超过这么久，轻度沉默卡升级；叠加对方逾期承诺时单独出现一张更重的卡。必须大于轻度沉默天数。",
  chainWarmLabel: "决策链温度窗口",
  chainWarmHint: "决策链联系人超过这么久没有记录跟进，判定为冷。",
};

/** 续约提醒窗口的回执 (0066)。 */
export const RENEWAL_POLICY_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  window_out_of_range: "提前预警天数是 1 到 365 之间的整数天",
};

export const RENEWAL_POLICY_TEXT = {
  title: "续约提醒窗口",
  why: "合同到期前提前多少天，续约候选开始出现在续约页。",
  save: "保存",
  discard: "放弃",
  saved: "已保存，续约页立即按新窗口来算",
  days: "天",
  windowLabel: "提前预警天数",
  windowHint: "合同到期日往前数这么多天，开始出现在续约候选里。已到期的合同永远算数，不受这个窗口限制。",
};

export const INDUSTRY_TEXT = {
  // 行业分类的配置面 (0040)。
  configTitle: "行业分类",
  noun: "行业",
  configWhy: "客户归档用的行业。有客户在用时不能删。",
  count: (n: number) => `${n} 个行业`,
  add: "新建行业",
  edit: "编辑",
  save: "保存",
  code: "行业代码",
  codeHint: "创建后不可更改。已存在的代码表示改名。",
  name: "行业名称",
  colName: "行业",
  colFiled: "客户数",
  deleteConsequence: "该行业将从客户归档中移除。归在它下面的客户不受影响——有人在用就删不掉。",
  opUp: "上移",
  opDown: "下移",
  opDelete: "删除",
};

/** 客户类型目录的写入回执 (incr/0071)。 */
export const CUSTOMER_TYPE_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  code_required: "客户类型代码不能为空",
  name_required: "客户类型名称不能为空",
  customer_type_in_use: "还有客户归在这个类型下，先把他们改到别处",
  move_at_edge: "已经在这一端了",
  not_movable: "这一条不能移动",
  not_found: "找不到这个客户类型，可能刚被删掉，刷新后重试",
};

export const CUSTOMER_TYPE_TEXT = {
  // 客户类型的配置面 (0071) - 客户分类的第二个 section。
  configTitle: "客户类型",
  noun: "类型",
  configWhy: "客户归档用的类型——直销、渠道、代理商等。有客户在用时不能删。",
  add: "新建类型",
  edit: "编辑",
  save: "保存",
  code: "类型代码",
  codeHint: "创建后不可更改。已存在的代码表示改名。",
  name: "类型名称",
  colName: "类型",
  colFiled: "客户数",
  deleteConsequence: "该类型将从客户归档中移除。归在它下面的客户不受影响——有人在用就删不掉。",
  opUp: "上移",
  opDown: "下移",
  opDelete: "删除",
};

/** 客户规模目录的写入回执 (incr/0071)。 */
export const CUSTOMER_SIZE_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  code_required: "客户规模代码不能为空",
  name_required: "客户规模名称不能为空",
  customer_size_in_use: "还有客户归在这个规模下，先把他们改到别处",
  move_at_edge: "已经在这一端了",
  not_movable: "这一条不能移动",
  not_found: "找不到这个客户规模，可能刚被删掉，刷新后重试",
};

export const CUSTOMER_SIZE_TEXT = {
  // 客户规模的配置面 (0071) - 客户分类的第三个 section。不是员工数：员工数是
  // 客户自己报的头数，规模是工作区自己拿来定打法、定审批人的档位。
  configTitle: "客户规模",
  noun: "规模",
  configWhy: "客户归档用的规模档位——集团、大型、中型等。有客户在用时不能删。",
  add: "新建规模",
  edit: "编辑",
  save: "保存",
  code: "规模代码",
  codeHint: "创建后不可更改。已存在的代码表示改名。",
  name: "规模名称",
  colName: "规模",
  colFiled: "客户数",
  deleteConsequence: "该规模将从客户归档中移除。归在它下面的客户不受影响——有人在用就删不掉。",
  opUp: "上移",
  opDown: "下移",
  opDelete: "删除",
};

/** 客户性质目录的写入回执 (incr/0072)。 */
export const CUSTOMER_NATURE_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  code_required: "客户性质代码不能为空",
  name_required: "客户性质名称不能为空",
  customer_nature_in_use: "还有客户归在这个性质下，先把他们改到别处",
  move_at_edge: "已经在这一端了",
  not_movable: "这一条不能移动",
  not_found: "找不到这个客户性质，可能刚被删掉，刷新后重试",
};

export const CUSTOMER_NATURE_TEXT = {
  // 客户性质的配置面 (0072) - 客户分类的第四个 section。跟客户类型（怎么卖给
  // 它）、行业（它是干什么的）都不是一回事：政府机构的采购流程、预算周期、
  // 资质要求，跟其他两个维度无关。
  configTitle: "客户性质",
  noun: "性质",
  configWhy: "客户归档用的性质——政府机构、国企、民营企业等。有客户在用时不能删。",
  add: "新建性质",
  edit: "编辑",
  save: "保存",
  code: "性质代码",
  codeHint: "创建后不可更改。已存在的代码表示改名。",
  name: "性质名称",
  colName: "性质",
  colFiled: "客户数",
  deleteConsequence: "该性质将从客户归档中移除。归在它下面的客户不受影响——有人在用就删不掉。",
  opUp: "上移",
  opDown: "下移",
  opDelete: "删除",
};

export const CATALOG_ERROR: Record<string, string> = {
  creation_changed: "原请求已创建且资料不同，请先查看原方案再继续编辑。",
  snapshot_session_denied: "\u5206\u6790\u9700\u8981\u57fa\u4e8e\u5f53\u524d\u8d44\u6599\u91cd\u65b0\u5f00\u59cb\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  quantity_precision: "\u6570\u91cf\u6700\u591a\u4e24\u4f4d\u5c0f\u6570\uff0c\u4e14\u4e0d\u8d85\u8fc79,999,999,999.99\u3002",
  product_unavailable: "\u6b64\u4ea7\u54c1\u5df2\u9000\u5f79\uff0c\u8bf7\u5237\u65b0\u5e76\u9009\u62e9\u53ef\u7528\u4ea7\u54c1\u3002",
  type_unavailable: "\u6b64\u4ea7\u54c1\u7c7b\u578b\u5df2\u505c\u7528\uff0c\u8bf7\u9009\u62e9\u542f\u7528\u7684\u7c7b\u578b\u3002",
  catalog_text_too_long: "\u6587\u5b57\u8d85\u51fa\u4e0a\u9650\uff0c\u8bf7\u6309\u5b57\u6bb5\u5b57\u6570\u63d0\u793a\u7cbe\u7b80\u540e\u4fdd\u5b58\u3002",
  invalid_input: "\u8bf7\u586b\u5199\u6709\u6548\u7684\u4e1a\u52a1\u8981\u6c42\uff0c\u6700\u591a 4000 \u5b57\u3002",
  no_active_tenant: "\u8bf7\u5148\u9009\u62e9\u7ec4\u7ec7\u548c\u5de5\u4f5c\u7a7a\u95f4\u3002",
  invalid_draft: "\u672c\u6b21\u672a\u80fd\u6574\u7406\u51fa\u53ef\u9760\u5b57\u6bb5\uff0c\u8868\u5355\u5df2\u4fdd\u7559\uff0c\u8bf7\u91cd\u8bd5\u3002",
  empty_question: "\u8bf7\u5148\u63cf\u8ff0\u4ea7\u54c1\u6216\u65b9\u6848\u7684\u7528\u9014\u3002",
  invalid_retry: "\u5bf9\u8bdd\u5df2\u6709\u65b0\u8fdb\u5c55\uff0c\u8bf7\u91cd\u65b0\u53d1\u9001\u8981\u6c42\u3002",
  quota_exceeded: "\u5f53\u524d\u5de5\u4f5c\u7a7a\u95f4\u7684\u52a9\u624b\u989d\u5ea6\u5df2\u7528\u5b8c\u3002",
  tenant_required: "\u8bf7\u5148\u9009\u62e9\u7ec4\u7ec7\u548c\u5de5\u4f5c\u7a7a\u95f4\u3002",
  turn_failed: "\u6682\u672a\u5b8c\u6210\u586b\u5199\uff0c\u8868\u5355\u5185\u5bb9\u5df2\u4fdd\u7559\uff0c\u8bf7\u91cd\u8bd5\u3002",
  turn_in_progress: "\u52a9\u624b\u6b63\u5728\u5904\u7406\uff0c\u8bf7\u7b49\u5f85\u672c\u8f6e\u5b8c\u6210\u3002",
  product_novelty_invalid: "\u8bf7\u9009\u62e9\u6709\u6548\u7684\u4ea7\u54c1\u5c5e\u6027",
  number_taken: "\u8fd9\u4e2a\u7f16\u53f7\u5df2\u7ecf\u5728\u4f7f\u7528\uff0c\u8bf7\u6362\u4e00\u4e2a\u3002",
  number_busy: "\u5f53\u524d\u7f16\u53f7\u5206\u914d\u7e41\u5fd9\uff0c\u8bf7\u518d\u4fdd\u5b58\u4e00\u6b21\u3002",
  number_too_long: "\u4ea7\u54c1\u7f16\u53f7\u6700\u591a 64 \u4e2a\u5b57\u7b26\u3002",
  solution_in_use: "\u6b64\u65b9\u6848\u4ecd\u88ab\u5e02\u573a\u6218\u7565\u5f15\u7528\u3002\u53ef\u505c\u7528\uff0c\u6216\u5148\u89e3\u9664\u5173\u8054\u518d\u5220\u9664\u3002",
  ...GATE_ERROR,
  code_required: "需要填写编码",
  name_required: "需要填写名称",
  unit_required: "需要填写单位——没有单位的数量说不出卖的是什么",
  items_required: "一个不装产品的方案只是个名字",
  all_optional: "至少留一项标配——全是可选的不是方案，是菜单",
  product_not_found: "找不到这个产品，页面可能已过期，请刷新",
  quantity_positive: "数量必须大于零",
  duplicate_product: "同一个产品出现了两次，请合并成一行",
  product_required: "需要选择产品",
  currency_required: "需要币种",
  amount_negative: "价格不能为负",
  floor_above_list: "审批价高于标准价会让每一笔都需要签字，等于没有审批价",
  min_price_required: "需要填写保底价",
  min_above_floor: "保底价不能高于审批价——否则审批人能签的价格都会被拒绝",
  // 生命周期与排序（incr/0028）
  status_unchanged: "已经是这个状态了",
  development_is_birth_state: "在研是出生行为：只能创建时进入，之后回不去",
  product_in_use: "\u5ba2\u6237\u62a5\u4ef7\u3001\u4ea7\u54c1\u65b9\u6848\u6216\u5e02\u573a\u6218\u7565\u6b63\u5728\u5f15\u7528\u8fd9\u4e2a\u4ea7\u54c1\uff0c\u8bf7\u6539\u7528\u9000\u5f79\u3002",
  move_at_edge: "已经在清单的这一端了",
  not_found: "找不到这条记录，页面可能已过期，请刷新",
  not_movable: "这一行不在可排序的清单里",
  price_in_force: "这是产品当前报价所依据的价格，不能删除——请改用重新定价",
  price_signed: "有折扣签字引用了这条价格的审批价，删掉会让签字失去依据",
  // 词表（incr/0029）
  type_in_use: "还有产品挂在这个类型上，不能删除——请改用停用",
  type_no_invalid: "编号是两位数字，01–99",
  type_no_taken: "这个编号在同一级里已经用过了",
  type_code_taken: "这个代码已经用过了",
  type_parent_invalid: "上级必须是一级类",
  type_has_children: "它下面还有二级类，请先处理二级类",
  type_not_found: "找不到这个产品类型，页面可能已过期，请刷新",
  status_not_found: "找不到这个状态，页面可能已过期，请刷新",
  born_shelved: "产品不能一出生就是已退役",
  system_status: "内置三个状态不可删除——可以改名、改描述、排序",
  status_in_use: "还有产品处于这个状态，先把它们转走",
  // 0037 计价单位
  unit_not_found: "找不到这个计价单位，页面可能已过期，请刷新",
  unit_in_use: "还有产品按这个单位计价，先把它们改成别的单位",
};

export const ROLE_LABEL: Record<string, string> = {
  sales_leader: "销售负责人",
  marketing_manager: "高级市场经理",
  sales_rep: "销售代表",
  presales: "售前顾问",
  delivery_manager: "交付经理",
  sales_ops: "高级运营经理",
  viewer: "只读成员",
  // 0021 的两级（owner 2026-09-01 裁定）。
  //
  // 「总经理」没有单独的角色码——`sales_leader` 已经持有它会持有的一切
  // （admin.manage / copilot.autopilot / strategy.approve）。两个码一套权限，
  // 是一份假装自己做了区分的目录。要org 头衔上屏，那是改这里的标签，不是加角色。
  sales_manager: "销售经理",
  regional_director: "大区销售总监",
  // 0047 - the group-scale presets. Display names come from the workspace's
  // own row since 0046; these are the fallback for a code with no row.
  executive: "高管",
  finance: "财务管理员",
  workspace_admin: "系统管理员",
  senior_sales_manager: "高级销售经理",
  regional_general_manager: "大区总经理",
  channel_manager: "渠道经理",
  senior_channel_manager: "高级渠道经理",
  senior_delivery_manager: "高级交付经理",
  senior_presales: "高级售前顾问",
  marketing_specialist: "市场专员",
  sales_ops_specialist: "运营专员",
  key_account_manager: "大客户经理",
  sdr: "商机开发代表",
  deal_desk: "商务专员",
  customer_success: "客户成功经理",
  // 0049.
  branch_general_manager: "分公司总经理",
  sales_director: "销售总监",
  channel_head: "渠道负责人",
  delivery_head: "交付负责人",
  presales_head: "售前负责人",
  marketing_head: "市场负责人",
  ops_head: "运营负责人",
};

/** 权限的中文说明。25 条，与 authz/catalog.ts 的 PERM_CODES 一一对应；
 *  catalog.test.ts 比对种子与镜像，permission-label.test.ts 比对镜像与这里。 */
export const PERMISSION_LABEL: Record<string, string> = {
  "strategy.read": "查看战略与细分市场",
  "strategy.write": "编辑战略与细分市场",
  "strategy.approve": "批准战略计划——计划由此变成承诺",
  "planning.read": "查看销售规划",
  "planning.write": "编辑销售区域与目标",
  "campaign.read": "查看营销活动",
  "campaign.write": "编辑活动与执行项",
  "account.read": "查看客户",
  "account.write": "编辑客户、联系人与关系图",
  "account.record": "记录互动与承诺——记发生了什么，不是改客户主档",
  "signal.read": "查看信号",
  "signal.triage": "信号分诊——评分、匹配、升级、判重",
  "pipeline.read": "查看商机",
  "pipeline.write": "编辑商机与推进阶段",
  "pipeline.forecast": "提交预测快照",
  "pipeline.discount": "批准低于审批价的报价",
  "pipeline.opportunityConfig": "维护业务配置——签约类型、业务形态、商机阶段、赢丢原因、预测阈值、账龄分档、计价货币",
  "delivery.read": "查看交付项目",
  "delivery.write": "编辑里程碑、任务与回款计划",
  "copilot.use": "使用销售助手——发起会话与提问",
  "copilot.decide": "裁决助手提出的动作",
  "copilot.autopilot": "授权助手自主执行",
  "catalog.read": "查看产品目录、方案与价目表",
  "catalog.write": "维护产品与解决方案",
  "catalog.price": "设定标准价与审批价——审批价决定哪些折扣需要签字",
  "admin.manage": "配置管理——成员角色与各类目录",
};

/** 数据范围的四档 (incr/0022, unit 见 incr/0052)。 */
export const SCOPE_LABEL: Record<string, string> = {
  workspace: "整个工作区",
  territory: "所辖区域",
  own: "仅自己",
  unit: "本单位",
};

export const ADMIN_PAGE_TEXT = {
  rolesTitle: "角色管理",
  rolesWhy: "九个角色，各自能做什么。只读。",
  rolesColumnRole: "角色",
  rolesColumnPerms: "权限数",
  rolesColumnMembers: "成员数",
  rolesColumnList: "持有的权限",
  rolesMembers: (n: number) => `${n} 人`,
  rolesNoMember: "暂无成员",
  permissionsTitle: "权限管理",
  permissionsWhy: "二十五条权限，各自被哪些角色持有。只读。",
  permissionsColumnCode: "权限码",
  permissionsColumnName: "说明",
  permissionsColumnRoles: "持有的角色",
  permissionsNoRole: "无角色持有",
  permissionsCount: (perms: number, roles: number, grants: number) =>
    `${perms} 条权限 · ${roles} 个角色 · ${grants} 条授权`,
  scopeTitle: "数据范围",
  scopeWhy: "谁能看到哪些数据。范围在成员管理里改。",
  scopeColumnMember: "成员",
  scopeColumnScope: "范围",
  scopeColumnDetail: "覆盖",
  scopeTerritories: (n: number) => `${n} 个区域`,
  // 精简 (owner, 表格列宽新一轮规则: 零值/警示文案要简化，大面积重复文字要
  // 弱化 - 这条本来是整句塞进一个醒目 warning 徽章; tone="warning" 的强调
  // 保留，只是文字本身缩到跟徽章配的短语)。
  scopeNoTerritory: "未指定区域",
  scopeCount: (n: number) => `${n} 位成员`,
} as const;

export const MEMBER_TEXT = {
  title: "组织管理",
  description: "谁在哪个单位，各自的关联区域、数据范围与角色。",
  columnMember: "成员",
  columnRoles: "角色",
  columnActions: "",
  noRoles: "无角色",
  noRolesHint: "该成员当前看不到任何模块",
  assign: "分配",
  revoke: "移除",
  assignPlaceholder: "选择角色",
  emptyTitle: "还没有成员",
  emptyDescription: "\u5f53\u524d\u5de5\u4f5c\u7a7a\u95f4\u8fd8\u6ca1\u6709\u83b7\u6388\u6743\u4f7f\u7528\u672c\u4ea7\u54c1\u7684\u6210\u5458\u3002",
  readOnly: "你没有管理成员角色的权限。",
  adminBadge: "可管理成员",
  lastAdminHint: "这是工作区最后一位管理员，移除后将无人能再分配角色",
  // 人员更替（2026-09-01 裁定）。平台决定谁能用、有多少席位；产品决定启用/停用，
  // 以及历史怎么留。
  columnLifecycle: "在岗状态",
  inactive: "已停用",
  inactiveHint:
    "已离岗。这一行永久保留——审计记录里的签字人靠它才认得出是谁，删掉不会破外键，只会让签名变成一串没人认识的 id。",
  deactivate: "停用",
  deactivateHint: "收回全部角色并标记为已停用。这一行不会被删除。",
  reactivate: "恢复在岗",
  reactivateHint: "只恢复在岗状态，不恢复任何角色——角色需要重新授予一次。",
  /** 邀请是平台的事：席位和谁能登录都由平台决定，这里只能跳出去。 */
  invite: "邀请成员",
  // 转交。只对已停用的成员出现——在岗成员的记录换负责人，是在各自页面上一条条做的
  // 决定，不该被批量扫过去。
  handoverTo: "转交给",
  handover: "转交",
  handoverHint:
    "把在办的客户、商机、线索转给这个人。已成交/已丢单的商机不动（那是谁打赢的，属于历史），销售目标和预测快照也不动（目标是给具体人定的，快照是当天说过的话）。",
  handoverDone: (accounts: number, deals: number, leads: number) =>
    `已转交：客户 ${accounts}、商机 ${deals}、线索 ${leads}。`,
  handoverPartial: (skipped: number) =>
    `其中 ${skipped} 条未能转交，规则拒绝了它们。`,
  // 数据范围（incr/0022，owner 2026-09-01 裁定）。决定权在主管理员，不在角色。
  // 所属单位（incr/0051；0053 起一人可在多个单位）。组织架构页维护单位本身。
  columnUnit: "所属单位",
  unitNone: "未归属",
  // 两个视图（owner 2026-09-10：清单视图、组织视图；组织视图只显示主名称）。
  viewAria: "视图",
  viewList: "清单视图",
  viewOrg: "组织视图",
  orgHeadcount: (n: number) => `${n} 人`,
  orgNoMembers: "暂无成员",
  orgUnplaced: "未归属单位",
  orgUnplacedWhy: "还没有归入任何单位的成员。到成员配置里勾选单位。",
  // 组织视图是树状表，各单位行内可添加、移出成员（owner 2026-09-10）。
  // 展开到 Ln (owner, 2026-09-12: 参考权限策略的展开到【模块】【页面】模式) -
  // 全部展开/全部收起两个按钮换成按层级展开，深度不是固定几档，所以是函数
  // 不是词表，见 org-unit-icon.ts 同一批改动的 ORG_TEXT.levelLabel。
  orgExpandTo: "展开到",
  orgLevelLabel: (depth: number) => `L${depth}`,
  orgCollapseAll: "全部收起",
  orgColUnit: "单位",
  orgColMembers: "成员",
  orgAdd: "添加成员",
  orgAddTitle: (unit: string) => `把成员加入「${unit}」`,
  orgAddWhy: "勾选要加入本单位的在岗成员。一人可同时在多个单位。",
  orgAddNone: "在岗成员都已在本单位里。",
  orgRemove: "移出成员",
  orgRemoveTitle: (unit: string) => `从「${unit}」移出成员`,
  orgRemoveWhy: "勾选要移出本单位的成员。只解除与本单位的归属，其他单位不受影响。",
  orgConfirm: "确认",
  // 人各一行（owner 2026-09-10）：成员行的操作，与工具行右侧的添加成员。
  orgColName: "名称",
  // 列（owner 2026-09-10）：选择｜序号｜名称｜关联区域｜数据范围｜角色｜操作。
  orgColTerritories: "关联区域",
  orgColScope: "数据范围",
  orgTerritoriesNone: "无区域",
  // 多选后的表头操作行：移除原单位、移动到单位、复用到单位。
  // 已停用人员单独一表，在组织之下，默认收起（owner 2026-09-10）。
  orgInactiveTitle: (n: number) => `已停用人员 · ${n} 人`,
  orgInactiveWhy: "已离岗的人不再出现在组织树里。行永久保留；恢复在岗后角色需重新授予。",
  orgSelectionNoun: "人",
  orgClearSelection: "取消选择",
  orgBulkRemove: "移除原单位",
  orgBulkRemoveTarget: (n: number) => `选中的 ${n} 人（各自所在单位）`,
  orgBulkRemoveWhy: "只解除这些人与所选行所在单位的归属；其他单位和角色不受影响。",
  orgBulkMove: "移动到单位",
  orgBulkMoveTitle: (n: number) => `把选中的 ${n} 人移动到`,
  orgBulkMoveWhy: "各自从所选行所在的单位移到目标单位；其他单位不变。",
  orgBulkCopy: "复用到单位",
  orgBulkCopyTitle: (n: number) => `把选中的 ${n} 人复用到`,
  orgBulkCopyWhy: "在保留现有归属的前提下，再加入目标单位（一人多单位）。",
  orgBulkDone: (n: number, unit: string) => `已处理 ${n} 人：${unit}。`,
  orgBulkRemoved: (n: number) => `已把 ${n} 人移出原单位。`,
  orgExpand: (name: string) => `展开 ${name}`,
  orgCollapse: (name: string) => `收起 ${name}`,
  orgTargetUnit: "目标单位",
  orgPickUnit: "选择单位",
  orgMoveTo: "移动到单位",
  orgMoveTitle: (name: string, from: string) => `把 ${name} 从「${from}」移到`,
  orgMoveWhy: "只改这一条归属；此人在其他单位的归属不变。",
  orgAddTo: "添加到单位",
  orgAddToTitle: (name: string) => `把 ${name} 添加到更多单位`,
  orgAddToWhy: "勾选要加入的单位，可多选；此人已在的单位保持不变。也可同时授予新角色。",
  orgAddToRoles: "同时授予角色",
  orgAddToNoUnit: "已在所有单位里。",
  orgRemoveOne: "移出本单位",
  orgRemoveOneTarget: (name: string, unit: string) => `「${name}」从「${unit}」`,
  orgRemoveOneWhy: "只解除与本单位的归属，其他单位和角色不受影响。",
  orgMoved: (name: string, unit: string) => `已把 ${name} 移到「${unit}」。`,
  orgAddedTo: (name: string, units: number, roles: number) => `已把 ${name} 添加到 ${units} 个单位${roles > 0 ? `，授予 ${roles} 个角色` : ""}。`,
  orgRemovedOne: (name: string, unit: string) => `已把 ${name} 从「${unit}」移出。`,
  orgPlaced: (n: number, unit: string) => `已把 ${n} 人加入「${unit}」。`,
  orgRemoved: (n: number, unit: string) => `已从「${unit}」移出 ${n} 人。`,
  columnScope: "可见范围",
  scopeTerritory: "选择销售区域",
  scopeLabels: {
    workspace: "全工作区",
    territory: "本区域",
    own: "仅本人",
    // 按组织（incr/0052）：本单位子树成员持有的，加子树区域覆盖的客户。
    unit: "本单位",
  } as Record<string, string>,
  // 精简 (owner, 表格列宽新一轮规则)：warning 语气（text-warning）保留，
  // 文字缩短，不带后半句的推论。
  scopeUnitUnplaced: "未归属单位",
  // 展示页 / 配置页分离（owner, 2026-09-10：展示信息和编辑、新建混合在一个页面，大bug）。
  noun: "成员",
  count: (active: number, inactive: number) => `${active} 人在岗${inactive > 0 ? ` · ${inactive} 人已停用` : ""}`,
  active: "在岗",
  detailsTitle: (name: string) => `${name} · 成员详情`,
  detailsDone: "关闭",
  detailsEdit: "编辑成员",
  territoriesNone: "还没有勾选销售区域。",
  deactivateMenu: "停用成员",
  deactivateTarget: (name: string) => `「${name}」`,
  handoverMenu: "转交客户",
  handoverTitle: (name: string) => `转交 ${name} 的客户`,
  handoverConfirm: "确认转交",
  handoverNoHeir: "没有其他在岗成员可以接收。",
  destructiveTitle: "{verb}{target}？",
  cancel: "取消",
  formTitle: "成员设置",
  formWhy: "角色、所属单位与可见范围。",
  rolesField: "角色",
  rolesHint: "勾选这个成员持有的角色；权限随角色而来。",
  rolesNone: "工作区还没有角色。先到角色管理里建一个。",
  unitField: "所属单位",
  unitConfigure: "配置",
  unitsHint: "可勾选多个单位；一人可同时归入多个单位，本单位范围按各单位的子树合并。",
  unitsNone: "组织架构里还没有单位。先到组织架构里建一个。",
  scopeField: "可见范围",
  territoriesField: "销售区域",
  territoriesHint: "本区域范围：勾选能看到的区域，含其下级区域。",
  save: "保存成员",
  discard: "放弃",
  saveFailed: "保存失败",
} as const;

export const MEMBER_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  last_admin: "这是工作区最后一位管理员；移除后将无人能再分配角色",
  unknown_role: "角色不在目录中",
  sub_required: "请选择成员",
  not_found: "该成员不属于当前工作区",
  permission_denied: "你没有管理成员角色的权限",
  no_data_access: "当前工作区无权访问",
  // 所属单位（incr/0051）。
  unit_unknown: "这个单位不存在，可能刚被删掉，刷新后重试",

  // 转交带来的拒绝理由。域规则会逐条拒，这些句子是它们在成员页上的读法——
  // 而不是把裸 code 丢给读的人（TD-010）。
  same_owner: "转出和转入是同一个人",
  owner_required: "转交需要指定一个接收人",
  recipient_not_a_member: "接收人不是这个工作区的成员",
  recipient_inactive:
    "接收人自己也已停用——转过去只会让这些工作对第二个人也不可见",
  lead_converted: "这条线索已经转成商机，商机上已经有负责人了",
  empty_patch: "没有需要改动的内容",
  amount_negative: "金额不能小于零",
  probability_range: "赢率是 0 到 100 之间的整数",
  terminal_probability_fixed: "已关闭的商机不再调整赢率",
  terminal_requires_closed: "赢单/丢单必须同时落下结案时间",
  closed_requires_terminal_stage: "预测归入「已结案」必须配已关闭的阶段",
  unknown_forecast_category: "这条商机的预测分类不在目录中",
  unknown_scope: "未知的可见范围",
  territory_required: "本区域范围至少要勾选一个销售区域",
};

// 客户信息补齐（2026-09-01 owner 提出）。分两组，因为它们的代价不同：
// 数据已经知道的（免费、确定、一键），和只有模型能答的（一次 turn，走提案队列）。
export const COMPLETENESS_ERROR: Record<string, string> = {
  snapshot_session_denied: "\u5206\u6790\u9700\u8981\u57fa\u4e8e\u5f53\u524d\u8d44\u6599\u91cd\u65b0\u5f00\u59cb\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  member_token_required: "\u767b\u5f55\u72b6\u6001\u9700\u8981\u66f4\u65b0\uff0c\u8bf7\u91cd\u65b0\u767b\u5f55\u540e\u7ee7\u7eed\u3002",
  region_unknown: "\u8bf7\u9009\u62e9\u533a\u57df\u8bbe\u7f6e\u4e2d\u7684\u9500\u552e\u533a\u57df\u3002",
  segment_unknown: "\u627e\u4e0d\u5230\u6240\u9009\u7ec6\u5206\u5e02\u573a\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  invalid_retry: "\u8be5\u95ee\u9898\u5df2\u56de\u7b54\u6216\u4f1a\u8bdd\u5df2\u53d8\u5316\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  turn_in_progress: "\u5f53\u524d\u4f1a\u8bdd\u4ecd\u5728\u5904\u7406\uff0c\u8bf7\u7b49\u5f85\u5b8c\u6210\u3002",

  ...GATE_ERROR,
  /* incr/0035 CHECK-constrains this column, so an unknown province fails at
     the database with an error nobody can act on. Said in the product's own
     terms instead, naming what the value has to be. */
  province_unknown: "省份必须是全国 34 个省级行政区之一，请从列表中选择",
  /* incr/0040 的同一件事：行业也是词表了，写进来的值必须是本工作区已有的一条。
     code_required / name_required 跟着行业词表的规则一起到达这条路径。 */
  industry_unknown: "这不是本工作区的行业，先在行业分类里加上",
  code_required: "行业代码不能为空",
  name_required: "行业名称不能为空",
  not_found: "这条客户记录不存在，或不属于当前工作区",
  field_not_fillable: "这个字段不在助手可填写的范围内",
  value_required: "填写需要一个值——空白不是填写",
  nothing_to_ask: "这条记录没有需要问助手的缺口",
  // 模型面的三种拒绝。它们第一次能走到客户页上，是因为这一页现在会花一次 turn。
  no_active_tenant: "当前会话没有租户，模型面无法调用",
  tenant_required: "当前会话没有租户，模型面无法调用",
  empty_question: "没有可问的内容",
  turn_failed: "助手这次没能答上来——可以稍后再试；这条记录没有任何改动",
  quota_exceeded: "本工作区的参谋对话轮次配额已用完",
};

export const COMPLETENESS_TEXT = {
  /** Why a suggestion - the rule gives a code and its facts (GapBasis). */
  basis: (b: GapBasis): string => {
    switch (b.code) {
      case "province_region":
        return `${b.province}属于${b.region}`;
      case "territory_region":
        return `本客户的商机所在的销售区域只覆盖${b.region}`;
      case "region_uncovered":
        return `${b.region}没有被任何销售区域覆盖`;
      case "industry_segment":
        return `${b.industry}只匹配细分市场 ${b.segment}`;
      case "sole_deal_owner":
        return "这家客户的商机只有这一位负责人";
    }
  },
  title: "这份客户资料还缺什么",
  description:
    "缺的信息分两种：本工作区的数据已经能推出来的，和需要问助手的。推出来的会写明依据——一次说不出来路的填写，等于机器替你在客户档案上签字。",
  fill: "填入",
  fields: {
    province: "所在省份",
    region: "所在区域",
    industry: "行业",
    segmentId: "细分市场",
    ownerSub: "负责人",
  } as Record<string, string>,
  askable: (fields: string) =>
    `${fields} 数据里推不出来——这类是关于这家公司本身的事实，交给助手去查，它会作为提案进入待裁决队列，采纳后才写入。`,
  ask: "让助手去查",
  askedNote:
    "已经问了助手。它的答案会作为提案进入待裁决队列——采纳之后才写进这条记录。",
  /** 字段名的连接符。标点也是文案，中英文不同，所以不留在组件里（TD-002）。 */
  joinFields: (fields: readonly string[]) => fields.join("、"),
  notFilled: (field: string) => `${field} 未填写`,
  goFill: "去填写",
  structuralFix: "去区域规划 →",
  structuralFixHref: { regionUnplaced: "/planning" } as Record<string, string>,
  structural: {
    regionUnplaced:
      "这个区域没有被任何销售区域覆盖（未分区）。资料本身是填好的，但因为没人认领这块地，这家客户对所有区域成员都可见——修的是区域划分，不是这条记录。",
  } as Record<string, string>,
} as const;

export const BATCH_COMPLETE_ERROR: Record<string, string> = {
  region_unknown: "\u8bf7\u9009\u62e9\u533a\u57df\u8bbe\u7f6e\u4e2d\u7684\u9500\u552e\u533a\u57df\u3002",
  segment_unknown: "\u627e\u4e0d\u5230\u6240\u9009\u7ec6\u5206\u5e02\u573a\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  ...GATE_ERROR,
  /* incr/0035 CHECK-constrains this column, so an unknown province fails at
     the database with an error nobody can act on. Said in the product's own
     terms instead, naming what the value has to be. */
  province_unknown: "省份必须是全国 34 个省级行政区之一，请从列表中选择",
  /* incr/0040 的同一件事：行业也是词表了，写进来的值必须是本工作区已有的一条。
     code_required / name_required 跟着行业词表的规则一起到达这条路径。 */
  industry_unknown: "这不是本工作区的行业，先在行业分类里加上",
  code_required: "行业代码不能为空",
  name_required: "行业名称不能为空",
  not_found: "这条客户记录不存在，或不属于当前工作区",
  field_not_fillable: "这个字段不在批量补齐的范围内",
  value_required: "这一条建议是空的，跳过",
};

export const BATCH_COMPLETE_TEXT = {
  title: "批量补齐",
  description:
    "把「这份客户资料还缺什么」的规则跑一遍全部客户——只是数据已经能推出来的那半，不问助手，不花模型。逐条勾选、批量应用，写入时仍按各条记录单独判断权限。",
  columnAccount: "客户",
  columnField: "字段",
  columnSuggestion: "建议值",
  columnBasis: "依据",
  selectionNoun: "条建议",
  applyOne: "应用这一条",
  applyDenied: "你没有修改客户资料的权限",
  openAccount: "打开客户",
  apply: "批量应用",
  applying: "应用中",
  clearSelection: "取消选择",
  emptyTitle: "没有能推出来的缺口",
  emptyDescription: "本工作区可见的客户资料，数据已能推出的字段都已经填好。",
  /** applied, failed */
  result: (applied: number, failed: number) =>
    failed > 0
      ? `已应用 ${applied} 条，${failed} 条失败——多半是别人已经先填了，或范围变了`
      : `已应用 ${applied} 条`,
} as const;

export const SHELL_TEXT = {
  sessionUpdating: "\u6b63\u5728\u66f4\u65b0\u8d26\u53f7",
  sessionUnavailable: "\u6682\u65f6\u65e0\u6cd5\u786e\u8ba4\u767b\u5f55\u72b6\u6001",
  sessionRetryDescription: "\u8bf7\u7a0d\u540e\u91cd\u8bd5\u3002\u82e5\u4ecd\u65e0\u6cd5\u6062\u590d\uff0c\u53ef\u91cd\u65b0\u8fde\u63a5\u8d26\u53f7\u3002",
  sessionRetry: "\u91cd\u65b0\u68c0\u67e5",
  sessionReconnect: "\u91cd\u65b0\u8fde\u63a5",
  // Full spoken form, for contexts that need one string (the tab title, its
  // aria-label, the meta description) - see metadata.ts.
  brandName: "聿策销售智能体",
  // The two-segment lockup used everywhere the name is actually DRAWN (the
  // header brand mark, the gate screens' product identity): the name itself,
  // and the descriptive tagline after it, in that visual order. Split so the
  // caller can weight and separate them (owner, 2026-09-17: 聿策 ｜ 销售智能体，
  // 两段颜色区分) instead of one flat string with no seam to style.
  brandMark: "聿策",
  brandTagline: "销售智能体",
  website: "官网",
  workspaceFallback: "当前工作区",
  signedOutTitle: "尚未登录",
  signedOutDescription: "请通过 Vxture 账号登录后使用本产品。",
  noAccessTitle: "当前工作区未订阅",
  subscribeCta: "前往订阅",
  noRolesTitle: "\u5f53\u524d\u6682\u65e0\u53ef\u7528\u6743\u9650",
  noRolesDescription: "\u8bf7\u8054\u7cfb\u5de5\u4f5c\u533a\u7ba1\u7406\u5458\u68c0\u67e5\u4f60\u7684\u89d2\u8272\u4e0e\u6743\u9650\u3002",
  loadFailed: "数据加载失败",
  /** 面包屑前的返回按钮：纯图标，可访问名在这里。 */
  backUp: "返回上一级",
  /* DS 侧栏导航（ShellSidebarNav）四个控件的无障碍名。件的默认值是英文，
     双语产品必须自己传，否则中文档下读屏念的是英文。 */
  expandNav: "展开导航",
  collapseNav: "收起导航",
  expandAllGroups: "展开全部分组",
  collapseAllGroups: "收起全部分组",
} as const;

/**
 * The signed-out landing page.
 *
 * Separate from SHELL_TEXT's signedOutTitle/Description, which stay for any
 * caller that still wants the terse inline version. This page is the product's
 * front door - opened by typing the domain - so it introduces the product
 * rather than only reporting a missing session.
 */
export const SIGNIN_TEXT = {
  welcome: "WELCOME TO YUCER",
  productTitle: "聿策 · 销售智能体",
  accountTitle: "全局统一账号",
  accountDescription: "账号、单位与工作空间，一处连接",
  continueLabel: "继续登录",
  security: "使用平台账号安全登录",
  eyebrow: "SALES INTELLIGENCE",
  tagline: "从战略到回款　每一步皆可追溯",
  taglineEnglish: "FROM STRATEGY TO CASH. EVERY STEP TRACEABLE.",
  terms: "服务条款",
  privacy: "隐私政策",
  copyright: "版权声明",
  cta: "登录",
  /** Said while the door is quietly trying the IdP's existing session. */
  resuming: "正在恢复登录……",
  ariaLabel: "登录",
  // Every gate screen is a title and a line under it; the door had only the
  // line, which left its middle band looking unfinished (owner, 2026-09-15).
  // A greeting rather than an instruction: the button says what to do.
  title: "欢迎使用",
  // ONE LINE, under the product name. It was the headline until 2026-09-15,
  // when the owner cut the door back to what a door is: the product's name,
  // what it does in a sentence, and the way in. The eyebrow, the paragraph and
  // the three proposition cards are gone - this address exists to let somebody
  // sign in, not to sell to them. The sentence is still the spec's own
  // (docs/20-specs/10-product-definition.md), not written for the page.
  description: "把战略到回款，串成一条可追溯的链路",

  // THE CHAIN, in the order the product moves through it, shown rather than
  // described. Every stop is four characters (owner, 2026-09-15) so the row
  // reads as one measure instead of eight ragged ones; 商机管理 and 回款到账
  // are the long forms of the two that were short. Labels track the domain
  // vocabulary in 20-capability-domains.md - renaming a domain renames a stop.
  chainLabel: "全链路",
  chain: ["\u5e02\u573a\u6218\u7565", "\u9500\u552e\u89c4\u5212", "\u8425\u9500\u6d3b\u52a8", "\u5546\u673a\u4fe1\u53f7", "\u9500\u552e\u7ebf\u7d22", "\u5546\u673a\u7ba1\u7406", "\u4ea4\u4ed8\u9879\u76ee", "\u56de\u6b3e\u5230\u8d26"],
} as const;

/**
 * The workspace that has not subscribed.
 *
 * A DIFFERENT PAGE FROM THE FRONT DOOR, because the reader is different: they
 * are signed in, the product knows who they are, and the one thing they cannot
 * do is the one thing the page asks for - subscribing happens in the console
 * and needs an administrator. So the page names who is signed in, says where
 * the purchase happens, and offers a way out. A reader who can neither buy nor
 * leave is stranded, which is what a bare EmptyState left them.
 */
export const NO_SUBSCRIPTION_TEXT = {
  badge: "未订阅",
  // The one line under the title. Both halves are load-bearing: subscribing is
  // the way forward, and it happens in the console under an administrator's
  // rights - so a reader who does not have them learns it here rather than
  // after a round trip.
  description: "请先完成订阅，或联系工作区管理员订阅。",
  ariaLabel: "当前工作区尚未订阅",
  identityLabel: "登录身份",
  workspaceLabel: "当前工作区",
  signOut: "退出登录",
} as const;

/**
 * After signing out.
 *
 * Reached by the IdP's post-logout redirect, which lands on the product root -
 * the same address as the front door. Without this the product answered a
 * deliberate sign-out with "登录", which reads as if the sign-out failed.
 */
export const SIGNED_OUT_TEXT = {
  ariaLabel: "已退出登录",
  title: "已退出登录",
  // The product ended its own session and can do nothing about the browser's.
  // One line, and an instruction rather than a reassurance.
  description: "公用电脑上，请一并退出浏览器账号。",
  signInAgain: "重新登录",
  toConsole: "前往账号中心",
} as const;

/** Fallback for restricted access after default role initialization. */
export const NO_ROLES_TEXT = {
  // Short, because it hangs off the corner of the title as a label - the same
  // shape and the same length as the sibling screen's, which is what "the same
  // format" means here.
  badge: "\u8bbf\u95ee\u53d7\u9650",
  ariaLabel: "\u5f53\u524d\u6682\u65e0\u53ef\u7528\u6743\u9650",
  identityLabel: "登录身份",
  workspaceLabel: "当前工作区",
  recheck: "重新检查",
  signOut: "退出登录",
} as const;

/**
 * The gate-screen preview (demo route only).
 *
 * Its own constant rather than strings in the page: the docs and the message
 * dictionary are the two places copy is allowed to live, and a preview route
 * is still a route somebody reads.
 */
export const GATE_PREVIEW_TEXT = {
  ariaLabel: "选择要预览的页面",
  signIn: "未登录引导页",
  resuming: "恢复登录",
  noSubscription: "未订阅",
  noRoles: "无角色",
  signedOut: "已退出",
  // Obviously a sample, so nobody mistakes the preview for a real session.
  sampleUser: "示例成员",
  sampleWorkspace: "示例工作区",
  sampleOrg: "示例组织",
  samplePhone: "138 0000 0000",
} as const;

/**
 * The navigation board.
 *
 * Section titles and the LABEL beside each number. The unit belongs to the
 * value, not to the label - "240 万" is one fact and splitting it across two
 * elements makes the reader reassemble it.
 */
export const BOARD_TEXT = {
  runningCampaigns: "\u8fdb\u884c\u4e2d / \u5168\u90e8\u8425\u9500\u6d3b\u52a8",
  openLeadsRatio: "\u5728\u8ddf / \u5168\u90e8\u7ebf\u7d22",
  openDealsRatio: "\u5f00\u653e / \u5168\u90e8\u5546\u673a",
  unreviewedRatio: "\u5f85\u590d\u76d8 / \u5df2\u7ed3\u675f\u5546\u673a",
  activeProjectsRatio: "\u672a\u7ed3\u675f / \u5168\u90e8\u9879\u76ee",
  openCollectionsRatio: "\u5f85\u56de\u6b3e / \u5168\u90e8\u6709\u6548\u671f\u6b21",
  noRevenueTarget: "\u5f53\u524d\u53ef\u89c1\u8303\u56f4\u5c1a\u672a\u53d1\u5e03\u8425\u6536\u76ee\u6807",
  leadConversion: "\u7d2f\u8ba1\u7ebf\u7d22\u8f6c\u5316\u7387",
  noLeadSample: "\u5c1a\u65e0\u7ebf\u7d22\u6837\u672c\uff0c\u6682\u4e0d\u8ba1\u7b97\u8f6c\u5316\u7387",

  pendingSignals: "\u5f85\u5224\u65ad\u4fe1\u53f7",
  focusAccounts: "\u91cd\u70b9\u5ba2\u6237",
  revenueTarget: "\u8425\u6536\u76ee\u6807",
  openLeads: "\u8ddf\u8fdb\u4e2d\u7ebf\u7d22",
  activeProjects: "\u5728\u4ea4\u4ed8\u9879\u76ee",
  openCollections: "\u5f85\u56de\u6b3e\u7b14\u6570",
  overdueCollections: "\u903e\u671f\u7b14\u6570",

  // ONE queue, because it is one question: what is waiting on me right now.
  // "今日判断" and "待我裁决" were two cards restating two panels already on
  // screen - the centre's own tier filter and the agent deck's pending list.
  //
  // "待你裁决" since 2026-08-31, by the owner. It drops the verb echo the
  // previous wording had with the centre's headline ("今天有 N 件要你定"),
  // which was deliberate and is worth stating rather than quietly losing:
  // 裁决 is the heavier word, and this card is the one place that says what
  // the whole left flank is for. If the echo is wanted back it is the
  // HEADLINE that moves - the card is the standing label and the headline is
  // the sentence.
  queue: "待你裁决",
  ledeToday: "今天要定的",
  proposals: "待签提案",
  // The two cards this replaced, kept so the archive rows and the copilot page
  // can still name them.
  today: "今日判断",
  adjudicate: "待我裁决",
  mydeals: "我的商机",
  strategy: "市场战略",
  campaign: "营销活动",
  catalog: "产品目录",
  pipelineArchive: "商机管理",
  deals: "商机",
  catalogProducts: "产品",
  planning: "销售规划",
  account: "客户管理",
  signal: "商机智探",
  delivery: "项目交付",

  tierToday: "今天",
  tierWeek: "本周",
  tierWatch: "留意",
  pending: "待裁决",
  /** What the agent is proposing. Split by KIND rather than by confidence: a
   *  confidence threshold would be a number this repo invented, while the
   *  action type is a fact already in the row. */
  actAdvance: "推进阶段",
  actOutreach: "起草外联",
  actPromote: "提升线索",
  actOther: "其他",
  capUnlabelled: "未标注",
  /**
   * Capability labels, keyed by the stored key (ADR-015).
   *
   * Here rather than in the domain module: display text belongs to the UI, and
   * TD-002 contains every non-ASCII string in this file.
   */
  capabilityLabels: {
    "deal.stall_risk": "停滞风险",
    "deal.competition": "竞争态势",
    "account.chain_map": "决策链测绘",
    "account.cadence": "战略客户节奏",
    "account.visit.prepare": "\u62dc\u8bbf\u51c6\u5907",
    "account.visit.review": "\u62dc\u8bbf\u6210\u6548\u590d\u76d8",
    "signal.triage": "信号分拣",
    "pricing.discount_approval": "折扣审批",
    "delivery.payment_risk": "回款风险",
    "campaign.return": "\u8425\u9500\u6d3b\u52a8\u56de\u62a5",
    "account.upsell": "增购机会",
    "account.consistency": "说法核对",
    "deal.evidence": "证据抽取",
    "deal.plan": "推进计划生成",
    "deal.price": "价格参谋",
    "forecast.brief": "预测会简报",
    "deal.meeting": "商机会前包",
    "deal.review": "复盘叙述",
    "deal.brief": "局势简报",
    "deal.next_action": "下一步最佳动作",
    "strategy.segment_coverage": "细分市场覆盖趋势",
    "strategy.territory_attainment": "区域达成趋势",
  } as Record<string, string>,
  dealsOpen: "在办",
  dealsWorth: "金额",
  plans: "计划",
  campaigns: "\u8425\u9500\u6d3b\u52a8",
  targets: "目标",
  territories: "区域",
  accounts: "客户",
  signals: "信号",
  leads: "线索",
  projects: "项目",
  // Per-module figures for the navigation cards. Each is the number that gives
  // a reason to open that module, not a row count for its own sake - "3 待分派"
  // is why you click 线索分派; "12 条线索" is trivia.
  segments: "细分",
  solutions: "方案",
  pricedProducts: "已定价",
  namedAccounts: "已分级",
  forecastDisagreements: "有分歧",
  unrouted: "待分派",
  quoteApprovals: "\u5f85\u5ba1\u6279\u62a5\u4ef7\u5546\u673a",
  unreviewed: "待复盘",
  renewalsDue: "临近到期",
  contractValue: "在交付合同额",
  openDeals: "开放",

  /** Ten-thousands, the unit Chinese enterprise sales actually quotes in. */
  wan: (amount: number) => `${Math.round(amount / 10_000)} 万`,
  expand: (title: string) => `展开${title}`,
  collapse: (title: string) => `收起${title}`,
  boardLabel: "板块概览",
  resource: "我的资源",
  productLines: "产品线 · 在办",
  needsApproval: "待批折扣",
  allies: "友军 · 决策链",
  alliesCoaches: "已建内线",
  alliesUnreachable: "决策人未触达",
  alliesBlockers: "有阻力",
  playbooks: "可用剧本",
  quota: (period: string) => `${period} 目标`,
  quotaWon: "已签",
  quotaTarget: "目标",
  quotaOf: "已完成",
  quotaLeft: (pct: number) => `${pct}%`,
  // Pipeline coverage: the open pool against what still has to be closed.
  coverage: "覆盖缺口",
  // Named after the TARGET's period, like `quota` above. It said "本季" while
  // the figure follows whichever period the committed target is for - which
  // is the same period the card's own title names, and is not always this one.
  poolRow: (period: string) => `${period} 资源储备`,
  coverageOf: (pct: number) => `${pct}%`,
  coverageGap: (v: string) => `缺口 ${v}`,
  coverageThin: (floor: number) => `低于 ${floor}% 警戒线`,
  coverageMet: "目标已达成",
  agent: "智能助手",
  agentScope: (n: number) => `正看着 ${n} 位客户`,
  capture: "记一笔",
  ask: "问参谋",
  // Icon-only, so this is the whole label. It names the destination rather
  // than the action ("完整对话" not "打开") because the button sits beside a
  // box you can already type into - the question it answers is what is over
  // there, not what will happen.
  openThread: "完整对话",
  attach: "添加附件",
  notWired: "该能力尚未接通",
  captured: "已记下",
  // 问参谋 carries the question to the copilot page, which takes at most this
  // many characters of it (lib/agent-ask.ts) - past that, say so rather than cut.
  askTooLong: (over: number) => `提问最多 500 字，还多 ${over} 字；「记一笔」不受这个限制`,
  askHint: "「问参谋」带着这句话去参谋页，由你确认后再发送",
  pendingEmpty: "此刻没有等你裁决的事。",
  // 会前准备 (L6 批五) 快捷指令。
  meetingTitle: "会前准备",
  meetingHint: "见客户前一键汇总：谁到场、答应了还没做的、悬着的钱、这次该拿什么结论。",
  reconTitle: "敌情",
  reconEmpty: "尚未侦察，还没有成型情报。",
  reconCta: "发起竞争态势分析",
  // SHARED, and named for the fact rather than for one caller. The same
  // sentence lived twice - here and on the home screen as
  // HOME_TEXT.analysisHint - stating the same rule for two different sets of
  // analysis buttons. Two keys holding one sentence is two chances to reword
  // half of it, which is the drift the GATE_ERROR consolidation exists to stop.
  analysisNote: "分析结果会作为「模型」判断入流。",
  captureSend: "存",
  capturePlaceholder: "刚跟王总通完电话……",
  captureHelp: "三句话、一段微信、一封转发的邮件都算，原文会原样保留。",
  pendingTitle: "今天要定的",
  sourceRule: "规则",
  sourceModel: "模型",
  truncate: (t: string) => `${t}……`,
} as const;

export const ASK_ABOUT_TEXT = {
  anchored: (name: string) => `本次对话已锁定客户：${name}`,
  // Says what the model can and cannot see. A grounded answer that looked
  // omniscient would get trusted past what it actually read.
  anchoredHint:
    "助手能读到这个客户下已记录的跟进原文与承诺，回答时会标注它引用了哪一条。读不到的东西它不会替你补——没记下来的事，它也不知道。",
  linkFromAccount: "就这个客户问助手",
  // 对话锚定本单 / 预演 (deal batch 11b/11c).
  anchoredDeal: (name: string) => `本次对话已锁定商机：${name}`,
  anchoredDealHint: "助手只读这一单的跟进原文与承诺，回答时会标注它引用了哪一条；读不到的它会明说。",
  rehearsal: (name: string) => `推演：${name}`,
  rehearsalHint: "助手按本单跟进里记下的人和顾虑扮演买方。推演不进任何判断、提案或预测——这里说的话不会变成记录。",
  linkFromDeal: "问参谋（本单）",
  linkRehearsal: "预演",
} as const;

/** The platform login account_status values that have a sentence (not the customer-account table below); the rest show as-is. */
const LOGIN_ACCOUNT_STATUS_LABEL: Record<string, string> = { active: "账户正常" };

export const HEADER_TEXT = {
  searchPlaceholder: "搜索客户、商机、跟进记录",
  searchEmpty: "没有匹配的",
  searchLoading: "检索中",
  searchResults: "搜索结果",
  groupAccounts: "客户",
  groupDeals: "商机",

  // THE TIER IS THE VERSION (owner, 2026-09-10: 版本需要从订阅获取，五档，使用英文
  // 显示). It comes from the entitlement, never from a build label, and it is
  // shown on every screen, production included - the earlier "hidden in
  // production" rule is withdrawn by that ruling. English on purpose, in both
  // languages: the five names are the platform's own identifiers, and a
  // translated tier would not match the one on the invoice.
  subscription: (tier: string) => TIER_LABEL[tier] ?? tier,
  subscriptionNone: "未订阅",
  subscriptionAria: "订阅档位",

  // The functional-domain control. Placed now, inert until the domains are
  // split - see the note in app-shell.tsx for why an inert control is the
  // honest shape rather than a menu of one.
  // The launcher's accessible name. Icon-only on screen, so this is the ONLY
  // place the current domain is still stated - which is why it names it rather
  // than saying "功能域" and losing the information entirely.
  scopeAria: (domain: string) => `功能域：${domain}`,
  scopeAriaUnknown: "功能域",

  // The workspace and tenant, and the panel that explains them.
  workspaceAria: "当前工作区与租户",
  workspacePanelTitle: "工作区",
  workspaceLabel: "工作区",
  tenantLabel: "租户",
  tenantUnknown: "未标识",
  close: "关闭",
  subscriptionLabel: "订阅",
  tenantConsole: "\u7ec4\u7ec7\u4fe1\u606f",
  personalScope: "\u4e2a\u4eba",
  organizationScope: "\u7ec4\u7ec7",
  applicationCentre: "\u5e94\u7528\u4e2d\u5fc3",
  applicationCentreDescription: "\u8bbf\u95ee\u5168\u90e8\u667a\u80fd\u4f53\u5e94\u7528\uff0c\u8fdb\u5165\u4e2a\u4eba\u95e8\u6237",
  organizationInfoDescription: "\u67e5\u770b\u7ec4\u7ec7\u4e0e\u7a7a\u95f4\u4fe1\u606f\uff0c\u524d\u5f80\u63a7\u5236\u53f0\u7ba1\u7406",

  // The four tools. Grouped because they are the same KIND of thing - they act
  // on the shell, not on the data - and a reader who has found one has found
  // all four.
  toolsAria: "外壳工具",
  fullscreen: "全屏",
  fullscreenExit: "退出全屏",
  help: "帮助",
  notifications: "通知",
  notificationsWithCount: (n: number) => `通知，${n} 件待处理`,
  notificationsEmpty: "没有等你处理的事",
  notificationLabel: {
    overdue: "逾期未兑现的承诺",
    reviews: "已关闭待复盘的商机",
    downgraded: "健康度被下调的项目",
  } as Record<string, string>,
  settings: "设置",

  adminAria: "管理",
  userMedalIdentity: "\u5b9e\u540d",
  userMedalSecurity: "\u5b89\u5168",
  userMedalMembership: "\u4f1a\u5458",
  userMedalContribution: "\u8d21\u732e",
  userMedalBenefits: "\u6743\u76ca",
  userLevel: "\u7528\u6237\u7b49\u7ea7",
  userLevelUnavailable: "\u6682\u65e0\u7b49\u7ea7\u4fe1\u606f",
  userMenuOpen: "打开用户菜单",
  // The user panel (DS complete panel, owner 2026-09-10).
  accountStatus: (status: string | null) =>
    status === null ? "状态未知" : (LOGIN_ACCOUNT_STATUS_LABEL[status] ?? status),
  accountCentre: "账号中心",
  switchUser: "切换用户",
  logout: "退出登录",
  // The two flank toggles. Named for what the flank IS, not for the direction it
  // moves: "收起左栏" tells you the geometry, "收起战况板" tells you what you
  // stop being able to see, and only the second is a reason to keep it open.
  boardOpen: "展开战况板",
  boardClose: "收起战况板",
  agentDock: "智能助手",
  agentDockWithCount: (n: number) => `智能助手，${n} 件待你裁决`,

  // The preference panel, inside the user menu. Language lives HERE and not in
  // the header: it is set once and then never again, and a permanent control
  // for a once-a-lifetime decision spends header width every session to serve
  // the first one.
  prefTitle: "偏好设置",
  prefLayout: "显示与布局",
  prefContentWidth: "内容宽度",
  prefWidthNarrow: "窄屏",
  prefWidthStandard: "标准",
  prefWidthWide: "宽屏",
  prefLocale: "语言",
  prefTheme: "主题",
  prefThemeLight: "浅色",
  prefThemeDark: "深色",
  prefThemeSystem: "跟随系统",
  prefDensity: "密度",
  prefDensityCompact: "紧凑",
  prefDensityDefault: "标准",
  prefDensityComfortable: "宽松",
  prefFontSize: "字号",
  prefFontSmall: "小",
  prefFontDefault: "标准",
  prefFontLarge: "大",
  logoAlt: "Vxture",
} as const;

/** 配置管理的分组名。四字，与条目同一把尺子。 */
export const ADMIN_GROUP_LABEL: Record<string, string> = {
  org: "组织架构",
  access: "成员权限",
  params: "业务参数",
  // 高级管理 (owner, 2026-09-17): merged from two separate groups (安全审计,
  // 系统验证) into one, last - both answer "is something wrong, and where do
  // I check", not day-to-day workspace setup.
  advanced: "高级管理",
};

export const ADMIN_TEXT = {
  tagMembers: (n: number) => `${n} 位成员`,
  title: "配置管理",
  description: "工作区怎么配置。设一次，各处生效。",
  emptyTitle: "你没有管理权限",
  emptyDescription:
    "这不是订阅档位的问题，加钱解决不了。需要一位管理员给你分配角色。",
  planned: "未建",
  // /admin/opportunity 合并保存栏用的通用文案（incr/0063）——预测阈值/账龄
  // 分档/计价货币三块共用一个保存栏之后，这是页面级的文案，不再借用某一块
  // 自己的 save/discard 键。
  save: "保存",
  discard: "放弃",
  entryHint: {
    members: "谁在哪个单位，各自的关联区域、数据范围与角色",
    roles: "九个角色各自能做什么",
    permissions: "权限如何分组、谁持有它",
    scope: "工作区 / 区域 / 仅自己，谁在哪一档",
    strategyConfig: "\u6218\u7565\u7c7b\u578b\u3001\u4ef7\u503c\u4e3b\u5f20\u4e0e\u5b9e\u73b0\u8def\u5f84\u9009\u9879",
    product: "产品的类型、状态与计价单位",
    winLossReason: "复盘时可选的赢丢原因",
    opportunityConfig: "签约类型、业务形态、商机阶段、赢丢原因、预测阈值、账龄分档、计价货币——跟商机推进相关的配置，都在这一页",
    stage: "商机推进经过的阶段，改名/排序/默认赢率/增删",
    contracttype: "交易性质——新签/续签/增购",
    businessform: "卖的是什么——项目定制类/标化产品类/咨询服务类",
    industry: "客户按行业、类型、规模与性质归档，一处改，处处改",
    reminderThreshold: "多久算联系冷淡、决策链温度窗口，以及续约提前多少天提醒",
    forecastThreshold: "承诺、最好情况从多少概率起算",
    ageingPolicy: "逾期多少天算一档",
    pricingPolicy: "报价默认用什么币种",
    audit: "谁在什么时候改了配置——成员、角色相关的操作记录",
    division: "全国怎么切成区域，每个区域管哪些省",
    orgUnit: "总部、大区、团队怎么搭，谁归哪个单位",
    diagnostics: "与平台的对接是否健康——身份、权益、用量三条通道",
  } as Record<string, string>,
  // What each card says about the state behind it. The cards used to print
  // their own href as body text - a URL is not something a reader wants and
  // not something they can act on.
  memberCount: (members: number, roles: number) =>
    `${members} 位成员 · ${roles} 个角色在用`,
  // Zero members is the NORMAL state of a fresh workspace, not an error and
  // not a number worth printing. A card reading "0 位成员" reads as broken; the
  // subpage's own empty state says the true thing, so the card says it too.
  memberNone: "还没有成员——首次登录后才会出现",
  memberNoRead: "没有成员读取权限",
  rolesFact: (roles: number, perms: number) => `${roles} 个角色 · ${perms} 条权限`,
  divisionCount: (divisions: number, placed: number, total: number, noun: string) =>
    placed === total
      ? `${divisions} 个区域 · ${total} 个${noun}都已归入`
      : `${divisions} 个区域 · 还有 ${total - placed} 个${noun}没有归入`,
  divisionNoRead: "没有区域读取权限",
  open: "打开",
} as const;

export const HOME_TEXT = {
  title: "今日判断",
  description: (n: number) =>
    `由 ${n} 位客户的已记录跟进推出。同时只展开一条。`,
  emptyTitle: "现在没有要处理的",
  emptyDescription:
    "没有逾期承诺、没有长时间沉默、没有决策人零接触。这不是「暂无数据」——是扫过了，确实没有。",
  emptyNoRecords:
    "还没有任何跟进记录，所以推不出任何判断。判断是从记录里长出来的，第一步是记一笔。",
  scopeMine: "我的",
  scopeAll: "全部",
  urgencyAll: "全部",
  urgencyToday: "今天",
  urgencyWeek: "本周",
  urgencyWatch: "留意",
  sourceRule: "规则",
  sourceModel: "模型",
  // Stated where a reader sees it, because it is the whole reason the two are
  // marked apart.
  sourceRuleHint: "算出来的，你可以自己复核",
  sourceModelHint: "看出来的，只能核对它引用的原文",
  secEvidence: "依据",
  secEvidenceCount: (n: number) => `依据 · ${n} 条`,
  secFacts: "关键事实",
  secSeries: "逐周走势",
  secRule: "触发条件",
  // The agent's own opening sentence. The screen used to open with the label
  // "今日判断" and a grey line of provenance, which is a filing-cabinet drawer
  // tag. This is a colleague who did the reading telling you what they found.
  lead: (n: number) => `今天有 ${n} 件要你定`,
  leadNone: "今天没有要你定的事",
  queueLabel: "待定判断队列",
  leadSub: (accounts: number, judgements: number) =>
    `扫过 ${accounts} 位客户的跟进记录，得出 ${judgements} 条判断`,
  evidenceMore: (n: number) => `还有 ${n} 条依据`,
  evidenceLess: "只看最近一条",
  /** Facts joined into the one line a collapsed card shows. */
  factInline: (label: string, value: string) => `${label} ${value}`,
  factJoin: " · ",
  expand: "展开",
  collapse: "收起",
  analysisRisk: "风险分析",
  analysisCompetition: "竞争态势",
  analysisChain: "决策链分析",
  analysisPolicy: "政策与行业",
  // The citation attribution, composed HERE rather than in the rule. The rule
  // decides what is cited; how it reads is this layer's problem, and only this
  // layer can reach CHANNEL_LABEL.
  citedBy: (days: number, channel: string) => `${days} 天前 · ${channel}`,
  /** Says what it really does. "忽略" would promise something this control
   *  deliberately does not do - the judgement returns in a week, and sooner if
   *  it gets worse. */
  actDismissHint: "暂缓 7 天；若紧急度升高会提前回到队列",
  actDismiss: "不用管",
  agentTitle: "智能助手",
  agentScope: (n: number) => `正看着：${n} 位客户`,
  agentNote: "记一笔",
  agentAsk: "问助手",
  agentPlaceholder: "刚跟王总通完电话……",
  // Was appended to the placeholder with a blank line, which rendered it as a
  // second paragraph INSIDE the input - it read as text someone had already
  // typed. Guidance about a field belongs beside the field, not in it.
  agentHelp: "三句话、一段微信、一封转发的邮件都算，原文会原样保留。",
  agentSend: "存",
  agentPending: "待我裁决",
  agentPendingCount: (n: number) => `待我裁决 · ${n} 条`,
  /** Source and time, joined. The separator lives here, not in a component. */
  agentPendingWhen: (source: string, when: string) => `${source} · ${when}`,
  /** Truncation is copy too - the ellipsis is a character, and it is Chinese. */
  truncate: (text: string) => `${text}…`,
  agentRecent: "最近记的",
  agentAvatar: "聿",
  agentComposeLabel: "记一笔或问助手",
  scopeLabel: "范围",
  urgencyLabel: "紧要程度",
  // Names the destination, not the gesture. "打开" says a page will appear;
  // "打开阵地" says which page and why - and it is the same word the account
  // detail page titles itself with, so the link and its landing agree.
  openSubject: "打开阵地",
  openTeam: "看采纳看板",
  whenToday: "今天",
  whenDaysAgo: (n: number) => `${n} 天前`,
  pendingFromScan: "今晨扫描",
  pendingFromClick: "你点了分析",
  /** Subject and claim, joined. Kept here so no separator lives in a .tsx. */
  pendingTitle: (subject: string, claim: string) => `${subject} · ${claim}`,
} as const;

export const RECENCY_TEXT = {
  title: "谁是真的联系过的",
  // The distinction this panel exists to hold, stated where a reader sees it.
  description:
    "上面那格看的是组织图——录进来的人和汇报线。这一格看的是跟进记录里真的出现过谁。两者刻意不合并：现在跟进记录的覆盖率还不满，「没记录」不等于「没联系」，把它算进「缺角色」会让记录习惯的缺口冒充关系的缺口。",
  warm: (days: number) => `${days} 天内有跟进`,
  cold: (days: number) => `超过 ${days} 天没跟进`,
  unrecorded: "没有任何跟进记录",
  unrecordedHint: "这与「很久没跟进」是两件事：可能只是没记。",
  warmPathYes: "有一条走得通的、且真的联系过的路径通向决策人",
  warmPathNo: "通向决策人的路径上，有人已经很久没联系过了",
  warmPathUnknown: "这个客户下没有任何跟进记录，无法判断",
  warmPathUnknownHint:
    "答「否」会拿我们自己的记录缺口去陈述一个关于客户关系的事实。",
} as const;

/**
 * 安全审计 (owner, 2026-09-17): a browsable, filtered log of CONFIGURATION
 * changes only - member/role writes. Explicitly NOT business data;
 * copilot.ask rides the same append-only table for an unrelated reason
 * (X-3 cost tracing) and never appears here.
 */
export const AUDIT_TEXT = {
  title: "安全审计",
  description: "记录对配置的操作——成员、角色相关的变更。不涉及业务数据。系统被改了，这里说谁改的，什么时间，改了什么。",
  colTime: "时间",
  colActor: "操作人",
  colAction: "操作",
  colObject: "对象",
  colOutcome: "结果",
  count: (n: number) => `共 ${n} 条`,
  empty: "还没有配置变更记录",
  emptyWhy: "成员、角色相关的操作会记在这里。",
  searchHint: "按操作人或对象搜索",
  filterAllActions: "全部操作",
  filterAllOutcomes: "全部结果",
  outcomeLabel: {
    success: "成功",
    denied: "被拒绝",
    error: "出错",
  } as Record<string, string>,
  actionLabel: {
    "admin.member.role.default": "\u9ed8\u8ba4\u5206\u914d\u89d2\u8272",
    "admin.member.role.assign": "分配角色",
    "admin.member.role.revoke": "撤销角色",
    "admin.member.deactivate": "停用成员",
    "admin.member.reactivate": "恢复成员",
    "admin.member.scope": "调整可见范围",
    "admin.role.upsert": "新增或修改角色",
    "admin.role.remove": "删除角色",
  } as Record<string, string>,
} as const;

/**
 * 系统验证 (owner, 2026-09-17): is the product's own end of the platform
 * connection healthy - C1 identity, C2 entitlement, C3 usage/provisioning.
 * Built as SECTIONS (diagnostics-panel.tsx) with exactly one today, 平台对接,
 * because the owner asked to reserve room for other kinds of system
 * verification without redesigning the page when the second one arrives.
 */
export const DIAGNOSTICS_TEXT = {
  acceptance: {
    title: "AI05 生产受控验收",
    note: "固定原QA身份，四个一次性请求；仅核对模型用量、重复或漏记、用量投递和幂等回执。部分用量为受控故障，不代表厂商自然部分报告。",
    sequence: "按顺序执行；未知响应只刷新本页，不重新推理。输入、输出、缓存用量分别核对，未报告的维度保留未知。",
    refresh: "只读刷新",
  },
  standaloneTitle: "\u72ec\u7acb\u8bca\u65ad\u9875\u9762",
  standaloneHint: "\u5de5\u4f5c\u53f0\u65e0\u6cd5\u52a0\u8f7d\u65f6\uff0c\u53ef\u76f4\u63a5\u6253\u5f00\uff1b\u8bbf\u95ee\u6743\u9650\u4ecd\u7531\u539f\u8bca\u65ad\u63a5\u53e3\u63a7\u5236\u3002",
  statusPage: "\u96c6\u6210\u72b6\u6001",
  platformPage: "\u5e73\u53f0\u8fde\u63a5\u68c0\u67e5",
  previewTitle: "\u5f00\u53d1\u9a8c\u8bc1\u9875\u9762",
  previewHint: "\u4ec5\u5f00\u53d1\u73af\u5883\u663e\u793a\u5165\u53e3\uff0c\u4e0d\u8fdb\u5165\u6b63\u5f0f\u4e1a\u52a1\u5bfc\u822a\u548c\u767b\u5f55\u9875\u9762\u3002",
  gatePreview: "\u767b\u5f55\u4e0e\u8bbf\u95ee\u72b6\u6001",
  productPreview: "\u6743\u9650\u4e0e\u4ea7\u54c1\u9884\u89c8",
  progressionPreview: "\u63a8\u8fdb\u4ea4\u4e92\u9884\u89c8",
  matrixPreview: "\u6743\u76ca\u77e9\u9635",

  title: "系统验证",
  description: "产品这一端与平台的对接是否健康。只读探测，会花钱的动作各自单独标出。",
  refresh: "重新探测",
  probedAt: (time: string) => `探测时间 ${time}`,
  readOnlyNote: "以下探测全部只读，不产生任何费用",
  sectionPlatform: "平台对接",
  sectionPlatformHint: "身份（C1）、权益（C2）、用量与供给（C3）三条通道",
  probe: {
    c1: "C1 - 身份发现与密钥",
    tokenMint: "C1 换票 - 工作台代持换票",
    c2: "C2 - 实时权益读取",
    c3Up: "C3 上行 - 用量上报",
    c3Down: "C3 下行 - webhook 验签与投递",
    atlas: "模型面（Atlas）",
    runos: "能力面（Runos）",
    arda: "共享数据面（arda）",
  } as Record<string, string>,
  replayTitle: "C3 重放校验（清单第 5 项）",
  replayHint:
    "会花钱的探测之一：把同一条用量记录上报两次，核实平台是否按幂等键去重而不是重复计费。每个工作区每天最多算一次。",
  replayButton: "运行重放校验",
  replayConfirmTitle: "确认运行重放校验？",
  replayConfirmBody: "这会向平台实际发送一条用量记录（今天第一次点击才会真的产生费用，重复点击命中同一个幂等键）。",
  replayConfirmAction: "确认运行",
  cancel: "取消",
  replayRunning: "运行中…",
  replayForbidden: "没有运行这项探测的权限——需要另一位管理员授权",
  // Atlas 活体探测 (owner, 2026-09-17): "连接并消耗一点 atlas 的 token，按
  // 逻辑 atlas 会上报" - 只探测可达性不够，得真的打一次通话才能验证上报链路。
  atlasProbeTitle: "Atlas 活体探测",
  atlasProbeHint:
    "会花钱的探测之一：发一条最短的对话给 Atlas，验证连接真的能走完一次完整调用。消耗由 Atlas 自行按其计量口径上报，不经过本仓的用量指标。",
  atlasProbeButton: "运行 Atlas 探测",
  atlasProbeConfirmTitle: "确认运行 Atlas 探测？",
  atlasProbeConfirmBody: "这会向 Atlas 实际发起一次模型调用，产生真实的模型用量费用。",
  atlasProbeConfirmAction: "确认运行",
  atlasProbeRunning: "运行中…",
  atlasProbeForbidden: "没有运行这项探测的权限——需要另一位管理员授权",
  badgeOk: "正常",
  badgeFail: "异常",
  badgeUnconfigured: "未配置",
} as const;

/**
 * 赋能分析 (owner, 2026-09-17): a big-screen reading of the copilot's actual
 * use, per person - tasks executed, suggestions adopted/rejected - plus one
 * workspace-wide lapsed count. Replaces the rejected 使用分析 admin page
 * ("这些是分析吗，这是统计一下，页面到处都有，还要专门分析") with rankings
 * and ratios instead of a bare per-user number table.
 */
export const ENABLEMENT_TEXT = {
  title: "赋能分析",
  subtitle: "AI Enablement Analysis",
  home: "平台首页",
  windowLabel: (days: number) => `近 ${days} 天`,
  panelExecuted: "任务执行排行",
  panelExecutedWhy: "谁在通过副驾实际执行任务",
  panelAdoption: "建议采纳情况",
  panelAdoptionWhy: "副驾提出的建议，被谁采纳、被谁拒绝",
  colUser: "成员",
  colExecuted: "执行次数",
  colAdopted: "已采纳",
  colRejected: "已拒绝",
  heroExecuted: "任务执行总数",
  heroAdopted: "已采纳建议",
  heroRejected: "已拒绝建议",
  heroExpired: "未处理即失效",
  heroExpiredHint: "工作区整体计数，不可归因到个人——agent_action 没有「给谁看过」这一列",
  donutTitle: "建议去向构成",
  donutAdopted: "已采纳",
  donutRejected: "已拒绝",
  donutExpired: "未处理",
  rankEmpty: "窗口内还没有副驾执行记录",
  noAdoption: "窗口内还没有建议被裁决",
  unit: (n: number) => `${n} 次`,
} as const;

export const STRATEGY_DIAG_TEXT = {
    helpCoverage: "\u8986\u76d6\u5ba2\u6237\u6309\u7167\u5e02\u573a\u7684\u884c\u4e1a\u3001\u533a\u57df\u548c\u89c4\u6a21\u6761\u4ef6\u5339\u914d\uff0c\u660e\u786e\u5f52\u5c5e\u5355\u72ec\u8bb0\u5f55\uff1b\u91d1\u989d\u53ea\u7edf\u8ba1\u5339\u914d\u5ba2\u6237\u3001\u4f7f\u7528\u5168\u5c40\u5e01\u79cd\u7684\u5546\u673a\uff0c\u4e0d\u8fdb\u884c\u6362\u6c47\u3002",
    helpAttainment: "\u533a\u57df\u5bf9\u6bd4\u5c55\u793a\u672c\u5b63\u5ea6\u6536\u5165\u76ee\u6807\uff0c\u4f7f\u7528\u5f53\u524d\u751f\u6548\u7684\u9500\u552e\u89c4\u5212\u53d1\u5e03\u7248\u672c\u3002\u6210\u4ea4\u989d\u6309\u5546\u673a\u533a\u57df\u548c\u6210\u4ea4\u65f6\u95f4\u7edf\u8ba1\uff1b\u5fc5\u8981\u4fe1\u606f\u7f3a\u5931\u65f6\u663e\u793a\u201c--\u201d\uff0c\u76ee\u6807\u4e3a\u96f6\u65f6\u4e0d\u8ba1\u7b97\u8fbe\u6210\u7387\u3002",
    helpHistory: "\u8d8b\u52bf\u4ec5\u4f7f\u7528\u76f8\u540c\u5e02\u573a\u6761\u4ef6\u3001\u5e01\u79cd\u548c\u76ee\u6807\u7248\u672c\u4e0b\u7684\u53ef\u6bd4\u8bb0\u5f55\u3002\u53e3\u5f84\u6539\u53d8\u540e\u91cd\u65b0\u79ef\u7d2f\uff0c\u4e0d\u8865\u9020\u5386\u53f2\uff1b\u5c1a\u65e0\u53ef\u6bd4\u8bb0\u5f55\u65f6\u4e0d\u5224\u65ad\u589e\u957f\u6216\u9884\u8b66\u3002",
    insufficientTrend: "\u53ef\u6bd4\u8bb0\u5f55\u4e0d\u8db3\uff0c\u6682\u4e0d\u5224\u65ad\u9884\u8b66",
  title: "战略诊断",
  subtitle: "Strategy Diagnostics",
  home: "平台首页",
  windowLabel: (days: number) => `近 ${days} 天快照`,
  deniedTitle: "无法显示诊断屏",
  deniedDescription: "需要战略查看权限。",
  panelSegmentCoverage: "细分市场覆盖趋势",
  panelSegmentCoverageWhy: "哪些细分市场的覆盖客户数在变化",
  panelAttainment: "区域达成对比",
  panelAttainmentWhy: "各区域当前达成率与目标对比",
  panelFalseFat: "虚胖预警",
  panelFalseFatWhy: "管道金额在涨但覆盖客户数不涨的细分市场",
  heroSegments: "\u89c2\u6d4b\u5e02\u573a",
  heroTerritories: "\u89c2\u6d4b\u533a\u57df",
  heroAvgCoverage: "平均覆盖",
  heroAvgAttainment: "平均达成",
  noSnapshots: "还没有快照数据，调度任务运行后会自动生成",
  noSegments: "\u6682\u65e0\u53ef\u6bd4\u7684\u5e02\u573a\u5feb\u7167",
  noTerritories: "\u6682\u65e0\u53ef\u6bd4\u7684\u533a\u57df\u5feb\u7167",
  noFalseFat: "没有虚胖信号",
  falseFatHint: (name: string, pipelinePct: string, countDelta: number) =>
    `${name}：管道 ${pipelinePct}，客户数 ${countDelta >= 0 ? "+" : ""}${countDelta}`,
  coverageUnit: (n: number) => `${n} 家`,
  attainmentPct: (v: number) => `${v.toFixed(1)}%`,
  deltaUp: (n: number) => `+${n}`,
  deltaDown: (n: number) => `${n}`,
  deltaFlat: "---",
  pipelineLabel: "管道额",
  countLabel: "客户数",
  targetLabel: "目标",
  attainedLabel: "达成",
  moneyYi: (v: number) => `${(v / 1e8).toFixed(1)}亿`,
  moneyWan: (v: number) => `${(v / 1e4).toFixed(1)}万`,
} as const;


export const PIPELINE_TEXT = {
    columnCloseDate: "\u9884\u8ba1\u6210\u4ea4",
    periodAll: "\u5168\u90e8",
    accountUnavailable: "\u5ba2\u6237\u4fe1\u606f\u6682\u4e0d\u53ef\u7528",

  tagOpen: (n: number) => `${n} 个在推进`,
  tagNoDate: (n: number) => `${n} 个没有预计成交日`,
  tagUnowned: (n: number) => `${n} 个无负责人`,
  title: "商机管道",
  descriptionReadOnly: "只读视图：你可以查看管道，但没有推进商机的权限。",
  description: "预测口径与快照一致，均由同一套规则计算。",
  columnOpportunity: "商机",
  // Two merged headers (2026-09-04). Stage and forecast category stack in
  // one cell, amount and win rate in another - the pair is what a reader
  // actually reads, and the opportunity cell beside them was already two
  // lines tall, so the stacking costs no row height.
  columnAccount: "客户",
  columnStageForecast: "阶段 / 预测",
  columnPriority: "优先级",
  priorityUnranked: "未定级",
  searchHint: "商机、编号或客户",
  filterStage: "阶段",
  filterAllStages: "全部阶段",
  filterForecast: "预测类别",
  filterAllForecast: "全部预测",
  filterAllPriority: "全部优先级",
  columnAmount: "金额",
  columnProbability: "赢率",
  columnStageForecastClose: "阶段 / 预测 / 成交日",
  columnAmountProbability: "金额 / 赢率",
  probabilityLine: (value: number) => `赢率 ${value}%`,
  columnExpectedClose: "预计成交",
  probabilityOverridden: (value: number) => `${value}% 人工`,
  probabilityHintOverridden: (fallback: number) =>
    `人工覆盖（阶段默认 ${fallback}%）`,
  probabilityHintDefault: "阶段默认值",
  emptyTitle: "暂无商机",
  emptyDescription: "线索合格转化后会出现在这里。",
  rollupFailedTitle: "无法汇总",
  rowCount: (n: number) => `共 ${n} 条`,
  openDeal: "打开工作台",
  // The period filter. Quarters plus the year, because a forecast is read at
  // both cadences - the quarter is what gets committed, the year is what gets
  // planned against.
  periodLabel: "统计周期",
  // The composition block, which folds away.
  splitCollapse: "收起构成",
  splitExpand: "展开构成",
  splitEmpty: "本周期没有可拆的产品线",
  /** Said only when readings were actually dropped - a window nobody hit is
   *  not worth explaining. */
  trajectoryWindow: (shown: number, total: number) =>
    `最近 ${shown} 次，共 ${total} 次`,
  // 两个数，两个问题，不能互相替代。
  //   已兑现 = 期末实际 / 期初承诺。超额会大于 100%，本该如此。
  //   准确率 = 承诺得准不准，两个方向都算错。只在周期结束后才配用这个词——
  //           季度中每份预测都「不准」，只因为季度还没过完。
  // 曾经这两件事是同一个数，标着「准确率」：承诺 1000、成交 3000 显示
  // 「准确率 300%」。少承诺就能让数字变好看，这正是按人算的预测指标绝不能有的。
  // 快照口径。三个口径领域层从批次 1 就支持，缺的一直是这个控件。
  scopeLabel: "快照口径",
  scopeWorkspace: "全工作区",
  scopeTerritory: (name: string) => `销售区域 · ${name}`,
  /** 没有通讯录，所以这里就是 sub 本身——标成机器文本，不假装是人名。 */
  scopeOwner: (sub: string) => `负责人 · ${sub}`,
  accuracySettled: (r: number) => `准确率 ${Math.round(r * 100)}%`,
  accuracySoFar: (r: number) => `已兑现期初承诺的 ${Math.round(r * 100)}%`,
  /** 没有期初快照——算不出来，不是算出来是 0。 */
  accuracyNoOpening: "无期初快照，准确率算不出",
  /** 期初承诺为零，没有分母。 */
  accuracyNoCommit: "期初未承诺，无从对照",
  trajectoryEmptyTitle: "本周期还没有预测快照",
  trajectoryEmptyDescription:
    "提交一次预测后，这里会按时间显示它的变化。轨迹只画已经存下来的快照，不回溯推算。",
  // --- Added for the redesigned page ---------------------------------------
  // The agent's opening sentence, same shape as the home screen's: what the
  // number MEANS this week, not the label "pipeline".
  lead: (commit: string) => `本季承诺 ${commit}`,
  leadDelta: (delta: string, since: number) =>
    `较 ${since} 天前的预测 ${delta}`,
  leadFlat: "与上次预测持平",
  leadNoHistory: "本期尚无预测记录",
  // The one line /pipeline keeps; everything else lives on /forecast (batch 9a).
  toForecast: "到预测检视台",
  periodOf: (p: string) => `${p} 口径`,

  // The fact that used to be a board card, now beside the deal it applies to.
  buyerUnreachable: "决策人未触达",
  trajectory: "预测轨迹",
  trajectoryWhy:
    "快照只追加、不可修改——预测准确率是期末实际对期初快照，少一个点就算不出来。",
  tCommit: "承诺",
  tBestCase: "乐观",
  tPipeline: "管道",
  tClosed: "已成交",
  // 主管预估数 (incr/0096).
  tCall: "主管预估",
  callPrevious: "（上次）",
  callAccuracySettled: (r: number) => `主管预估准确率 ${Math.round(r * 100)}%`,

  // The snapshot control. "存快照" rather than "保存": a snapshot is appended
  // and can never be edited or removed (UPDATE is revoked on the table), and
  // "保存" implies an undo this action does not have.
  snapshot: "存一次快照",
  snapshotPending: "记录中…",
  snapshotTaken: "已记入轨迹",
  snapshotFailed: "快照没有存成",
  snapshotDenied: "你没有提交预测的权限——读预测的人常常不是对它承诺的人",
  // The submit dialog (0096): the rule's four figures read-only, the call beside.
  snapshotDialogTitle: "存一次快照",
  snapshotDialogWhy: "四类金额由规则按当前商机算出，存下后不可修改；主管预估是你在预测会上报的数，可以不填。",
  snapshotComputed: "规则算出的",
  callLabel: "负责人预估（可选）",
  callNoteLabel: "预估说明（可空）",
  callNoteHint: "为什么和规则算的不一样",
  snapshotSubmit: "存下快照",
  newTitle: "新建商机",
  newWhy:
    "不是每一笔生意都从线索来。自己挖到的、别人转介的、客户直接找上门的，都从这里进。",
  newName: "商机名称",
  newAccount: "客户",
  newPickAccount: "选择客户",
  newTerritory: "销售区域",
  newNoTerritory: "不指定",
  newRequirement: "客户需求",
  newRequirementHint: "客户要解决什么问题",
  newRequirementWhy: "没坐在那场会里的人，靠这句话判断该不该投入。之后可以改。",
  newAmount: "金额（可后补）",
  newExpectedClose: "预计成交",
  newSave: "建立商机",
  newMade: (no: string) => `已建立 ${no}`,
  newSelfSourced: "本页建立的商机来源为自拓，保存后不能改为活动来源。活动带来的商机请从对应线索转化。",
  productSplit: "承诺的构成",
  productSplitWhy: "按产品行项拆开。一个总额说不出这笔钱要交付什么。",
  needsApproval: "折扣待批",
  undatedExcluded: (n: number) =>
    `${n} 笔在办商机没有预计成交时间，未计入本期任何一档——没有日期就不属于任何一个周期`,
  noLines: "尚无产品行项",
} as const;

export const LIFECYCLE_TEXT = {
  moveTo: "变更为",
  apply: "应用",
} as const;

export const LIFECYCLE_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  illegal_transition: "当前状态不能直接变更为该状态",
  unknown_status: "未知状态",
  executions_outstanding: "\u8fd8\u6709\u672a\u5b8c\u6210\u7684\u6267\u884c\u9879\uff1b\u5148\u5b8c\u6210\u6216\u8df3\u8fc7\u5b83\u4eec\u518d\u7ed3\u675f\u8425\u9500\u6d3b\u52a8",
  invalid_window: "\u8425\u9500\u6d3b\u52a8\u7684\u8d77\u6b62\u65f6\u95f4\u4e0d\u5408\u6cd5",
  window_inverted: "结束时间不能早于开始时间",
  start_required: "写了结束时间就必须写开始时间",
  not_found: "记录不存在，或不属于当前工作区",
  no_data_access: "当前工作区无权访问",
};

export const FIELD_TEXT = {
  // Capture. The wording matters as much as the form: this asks for a dump,
  // not a report, because a busy salesperson will do the first and not the
  // second.
  recordTitle: "记一笔跟进",
  recordDescription:
    "把刚才发生的事倒进来就行——三句话、一段微信、一封转发的邮件都算。原文会原样保留,不会被改写。",
  recordNote: "发生了什么",
  recordNotePlaceholder:
    "例:见了王总和陈总监。预算这条线要等 CFO 点头,王总说下周三给答复。",
  recordChannel: "方式",
  recordWho: "对方谁在场（选填）",
  recordWhoHint: "选上的人，最近接触时间会更新为这一次",
  recordWhen: "什么时候",
  recordSubmit: "记下",
  recordSaved: "已记下",
  recordEmpty: "还没有跟进记录",
  recordEmptyDescription:
    "记下第一笔之后,客户健康度和决策链就会开始用真实的接触时间,而不是靠商机阶段推算。",

  // The bounded timeline. A detail page shows the recent few and opens the
  // rest in place - the alternative was dumping every note on a page that
  // already carries seven other dimensions.
  timelineShown: (shown: number, total: number) =>
    `最近 ${shown} 条，共 ${total} 条`,
  timelineExpand: "展开全部",
  timelineCollapse: "只看最近",
  timelineTitle: "跟进时间线",
  timelineDescription:
    "谁、什么时候、通过什么方式。原文逐字保留——后续所有分析都引用它。",
  timelineBy: "记录人",
  timelineCorrects: "更正了一条更早的记录",
  timelineDelete: "删除",
  timelineDeleteConsequence: "这条跟进会被删除，不可恢复。有承诺、更正或商机证据依赖它时不能删。",
  commitDelete: "删除这条承诺",
  commitDeleteConsequence: "这条承诺会被删除，不可恢复。只有还没结案的、你自己记的承诺能删。",
  timelineToday: "今天",
  timelineDaysAgo: (n: number) => `${n} 天前`,
  timelineParticipantSep: "、",

  commitTitle: "承诺",
  commitDescription:
    "有日期的承诺,双向。完成必须有证据——指向一次真实的跟进,不能自己说完成了。错过不需要任何操作。",
  commitOverdueTitle: "逾期承诺",
  commitOverdueDescription:
    "已经过期、还没有人面对的承诺。客户连续错过承诺,是停滞最早的信号。",
  commitNew: "新增承诺",
  commitStatement: "承诺了什么",
  commitStatementPlaceholder: "例:回传盖章的技术确认书",
  commitDirection: "谁的承诺",
  commitDue: "何时之前",
  commitCreate: "记下承诺",
  // 统一录入(2026-09-05 整合):承诺行长在跟进表单里,记的是「这次谈话里谁答应了什么」。
  commitAdd: "这次有承诺?加一条",
  captureTitle: (name: string) => `记一次接触 · ${name}`,
  /** 面包屑末段：这一页本身叫什么，不带客户名——客户名已经是上一段。 */
  captureCrumb: "记一次接触",
  captureWhy:
    "发生了什么照原样倒进来;这次谈话里谁答应了什么,顺手加在下面——承诺会记住它出自哪一次接触。",
  commitRemove: "去掉",
  directionOurs: "我方承诺",
  directionTheirs: "对方承诺",
  commitClose: "标记完成",
  commitCloseNeedsEvidence: "选一条证明它完成了的跟进",
  commitWaive: "放弃",
  commitWaiveReason: "为什么放弃",
  commitHandle: "处理",
  commitHandleClose: "收起",
  commitMissed: "标记错过",
  commitEmpty: "还没有承诺",
  commitEmptyDescription:
    "从一次跟进里记下双方答应的事,它到期时系统会替你盯着。",
  commitComplianceRate: "守约率",
  commitPartyTheirs: "对方",
  commitPartyOurs: "我方",
  commitOverdueEmpty: "没有逾期承诺",
  commitOverdueEmptyDescription: "所有已记录的承诺都还在期限内。",
  commitDaysOverdue: (n: number) => `逾期 ${n} 天`,

  // The overdue row's primary verb.
  //
  // It says GO and it says WORK. "查看" would invite reading, and reading has
  // already happened - this list exists because someone looked. What it cannot
  // say is "close it": settling a promise means deciding whether it was met,
  // missed or waived, and met needs the interaction that proves it. That
  // judgement belongs on the account, beside the history it is judged against,
  // where the promise can also be amended - a date moved, an amount corrected -
  // instead of being forced into met-or-missed by a list row that knows
  // neither.
  commitCount: (n: number) => `${n} 条`,
  commitDueOn: (d: string) => `原定 ${d}`,
  commitOwner: (who: string) => `负责人 ${who}`,
  commitOwnerNone: "未指派负责人",
  commitGoSettle: "去处理",
  commitGoSettleHint: (name: string) => `打开 ${name}，处理这条承诺`,
  commitDueIn: (n: number) => `还有 ${n} 天`,

  evidenceTitle: "关系证据",
  evidenceDescription:
    "全部来自已记录的事实，不是评分。「对方答应的三件事错了两件」是能行动的句子，一个 0-100 的健康分不是。",
  evidenceDaysAgo: (n: number) => `${n} 天前`,
  evidenceLastContact: "最近接触",
  evidenceNever: "从未接触",
  evidenceInteractions: "跟进条数",
  evidenceTheyMissed: "对方错过",
  evidenceWeMissed: "我方错过",
  evidenceKeptRate: "对方守约率",
  evidenceNoHistory: "尚无记录",

  pasteNotesButton: "粘贴会议纪要",
  pasteNotesTitle: "粘贴会议/通话纪要",
  pasteNotesDescription:
    "把会议记录或通话纪要粘贴进来，助手会提取结构化的跟进记录供你确认。",
  pasteNotesPlaceholder:
    "把会议纪要、通话记录或聊天内容粘贴到这里……",
  pasteNotesSubmit: "交给助手",
  pasteNotesSubmitting: "正在分析……",
  pasteNotesCancel: "取消",
  pasteNotesDone: (n: number) =>
    `已生成 ${n} 条跟进建议，请到助手队列确认`,
  pasteNotesEmpty: "请先粘贴内容",
  pasteNotesFailed: "分析失败，请稍后重试",
} as const;

export const FIELD_ERROR: Record<string, string> = {
  record_unconfirmed: "未能确认保存结果，原文仍保留。请先检查跟进记录，再决定是否重试。",
  ...GATE_ERROR,
  // 统一录入的部分成功:笔记是证据、只追加,落了就不回滚;某条承诺被拒时如实说。
  commitment_partial: "跟进已记下,但有承诺没记上——到承诺列表补一条",
  contact_not_on_account: "选的联系人不在这家客户名下——刷新页面再选",
  // 侧栏的会前包也可能带这一条：这家客户的在办商机币种不一致，金额没法汇总。
  currency_mismatch: "这家客户的在办商机币种不一致，金额没法汇总",
  evidence_not_found: "作证据的那条跟进找不到了——刷新后重新选一条",
  not_author: "只有记录它的人能删除",
  interaction_cited: "有承诺、更正或商机证据依赖这条跟进，不能删——要改就再记一条更正",
  commitment_settled: "已达成、已错过或已豁免的承诺是结算过的记录，不能删",
  evidence_other_account: "作证据的跟进不是这家客户的——承诺只能由跟这家客户的往来来证明",
  note_required: "写一句发生了什么——只记下它发生过,没有价值",
  occurred_in_future: "跟进不能发生在未来",
  unknown_channel: "未知的跟进方式",
  evidence_required: "完成必须指向一次真实的跟进,不能自己说完成了",
  reason_required: "放弃承诺必须写明理由",
  not_yet_due: "还没到期,不能标记为错过",
  illegal_transition: "当前状态不能这样变更",
  status_unchanged: "状态没有变化",
  statement_required: "写明承诺的内容",
  unknown_evidence_kind: "未知的凭据类型",
  unknown_status: "未知状态",
  waiver_required: "放弃承诺必须写明理由",
  unknown_direction: "未知的承诺方向",
  feature_not_in_tier: "当前档位不含这个能力",
  not_found: "记录不存在,或不属于当前工作区",
  not_authenticated: "登录状态已失效,请重新登录",
  permission_denied: "你没有记录跟进的权限",
  no_data_access: "当前工作区无权访问",
};

export const CHANNEL_LABEL: Record<string, string> = {
  meeting: "会面",
  call: "电话",
  visit: "拜访",
  email: "邮件",
  im: "即时消息",
  event: "活动",
  other: "其他",
};

export const DIRECTION_LABEL: Record<string, string> = {
  we_owe: "我方承诺",
  they_owe: "对方承诺",
};

export const COMMIT_STATUS_LABEL: Record<string, string> = {
  open: "未决",
  met: "已完成",
  missed: "已错过",
  waived: "已放弃",
};

export const RELATION_TYPE_LABEL: Record<string, string> = {
  reports_to: "汇报给",
  peer_of: "平级",
  allied_with: "同盟",
  opposed_to: "对立",
  referred_by: "由其引荐",
};

// The same edge read from its OBJECT's row (placeRelations: the subject is not
// in the table). Symmetric types read the same both ways and are not listed.
export const RELATION_TYPE_LABEL_REVERSED: Record<string, string> = {
  reports_to: "下属",
  referred_by: "引荐了",
};

export const RELATION_TEXT = {
  recordCompact: "\u8bb0\u5f55\u5173\u7cfb",
  // owner, 2026-09-20: 设计图严格对齐 - mockup 原词"记录一次关系"; 这个标题
  // 之前定义了但从没真的用上 (LinkContacts 自己不带 Section, 一直是裸的
  // <div>), 这次挪进决策链详情视图, 变成自己独立的一张卡, 才第一次用到它。
  title: "记录一次关系",
  description:
    "关系图是追加写的：关系变了就补一条新的边，不会改写旧的——「上季度谁向谁汇报」是决策链分析要读的事实。",
  from: "发起方",
  to: "指向",
  type: "关系",
  submit: "记录",
  saved: "已记录",
  pick: "选择联系人",
  hintUnreachable:
    "记录一条通往决策人的路径，可以让上面的判断从「不可达」变成「可达」。",
} as const;

// 关联联系人 (owner, 2026-09-20: mockup - 把系统里已有的人接到这个客户名下,
// 不会新建一条联系人记录). "+新增" 之外的第二条路 - 新建是造一个新人,
// 这个是把已有的人接上来。
export const LINK_CONTACT_TEXT = {
  linkButton: "关联",
  title: "关联联系人",
  why: "把系统里已有的人接到这个客户名下，不会新建一条联系人记录。",
  searchLabel: "搜索姓名 / 手机 / 邮箱",
  searchPlaceholder: "输入关键字搜索已有联系人",
  empty: "没有找到匹配的联系人",
  hint: "至少输入两个字符开始搜索",
  // 已经是别的客户的联系人 - 真实事实，不是拒绝理由：一个人本来就可以同时
  // 是好几家客户的联系人（比如集团内的共用职能）。
  alsoAt: (accountName: string, title: string | null) =>
    title ? `${accountName} 的联系人 · ${title}` : `${accountName} 的联系人`,
  unaffiliated: "目前不是任何客户的联系人",
  confirm: "确认关联",
  cancel: "取消",
  linked: "已关联",
  // 取消关联 - 行菜单项，及其确认框（DS ConfirmDestructive 的三段式）。
  unlink: "取消关联",
  unlinkVerb: "取消关联",
  unlinkConsequence: "这个人和TA的所有跟进记录、决策链角色都会保留，只是不再是这个客户名下的联系人。",
} as const;

// 关联协作人 (incr/0074, owner 2026-09-20: mockup - "内部同事可以有多个协作
// 人，但主负责人始终只有一个，这里关联的都是协作人，不是替换主负责人").
// 销售负责人 (owner, 2026-09-20: 死死记住设计文件 - mockup 把这张卡叫
// "销售负责人", 不是"协作人") - 名单里主负责人和协作人同框, title 现在是
// 卡片/抽屉的标题, editButton 是 header 里那个小触发器的文案, primary/tag
// 是名单里两种角色各自的标签。
export const COLLABORATOR_TEXT = {
  title: "销售负责人",
  editButton: "编辑销售负责人",
  primary: "主负责人",
  tag: "协作人",
  linkButton: "+ 关联",
  drawerTitle: "关联协作人",
  why: "加一位内部同事参与跟进，不会替换主负责人身份。",
  searchLabel: "搜索同事姓名",
  searchPlaceholder: "输入关键字搜索内部同事",
  empty: "没有找到匹配的同事",
  hint: "至少输入两个字符开始搜索",
  confirm: "确认关联",
  cancel: "取消",
  none: "还没有协作人",
  remove: "移除",
  removeVerb: "移除",
  removeConsequence: "移除后可以随时重新关联。",
} as const;

export const RELATION_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  self_relation: "同一个人不能和自己建立关系",
  unknown_relation_type: "未知的关系类型",
  permission_denied: "你没有编辑关系图的权限",
  feature_not_in_tier: "当前档位不含关系图能力",
  no_data_access: "当前工作区无权访问",
};

export const OPPORTUNITY_TEXT = {
  notFound: "商机不存在，或不属于当前工作区",
  amount: "金额",
  probability: "赢率",
  expectedClose: "预计成交",
  owner: "负责人",
  account: "客户",
  campaign: "\u6765\u6e90\u8425\u9500\u6d3b\u52a8",
  closedAt: "成交/关闭时间",
  noAttribution: "\u65e0\u5f52\u56e0\uff08\u975e\u8425\u9500\u6d3b\u52a8\u6765\u6e90\uff09",
  attributionFrozen: "所属客户创建后不能直接更换，如需更正请联系管理员",

  journeyTitle: "阶段轨迹",
  journeyDescription:
    "每一次阶段变更都会写入事件流，速度与转化率由它计算——不从更新时间反推，因为更新时间只记得最后一次写入。",
  journeyEmptyTitle: "还没有阶段变更记录",
  journeyEmptyDescription:
    "这条商机自创建后还没有推进过。推进一次后，这里会出现完整轨迹。",
  journeyFrom: "由",
  journeyCreated: "创建",
  journeyBy: "操作人",
  journeyByAgent: "智能体",
  journeyReason: "理由",
  journeyDuration: (days: number) => `停留 ${days} 天`,
  journeyCurrent: "当前阶段",
  journeyTotal: (days: number) => `全程 ${days} 天`,

  advanceTitle: "推进阶段",
  advanceDescription: "阶段与状态、成交时间一起变更，并写入一条事件。",
  advanceTo: "推进到",
  advanceSubmit: "确认变更",
  advanceReason: "理由",
  advanceReasonRequired: "回退阶段必须写明理由",
  advanceReasonRequiredReopen: "重开已关闭的商机必须写明理由",
  advanceReasonPlaceholder: "为什么做这次变更",
  advanceReopen: "重开这条商机",
  advanceReopenHint:
    "重开会改写一个已经上报过的结果，因此需要显式确认并说明理由。",
  advanceClosedTitle: "商机已关闭",
  advanceClosedDescription:
    "已关闭的商机不能直接改阶段。若确需修正，请勾选「重开」并说明理由。",
  advanceReadOnly: "你没有推进商机的权限。",
  advanceReviewRequired: "该商机已进入终态，请补一份复盘。",
  // 丢单与放弃 (YC-065 R6): both write their reason to funnel_exit.
  advanceExitReason: "丢单原因",
  advanceExitNote: "补充说明",
  advanceExitNoteRequired: "选「其他」时请写一句具体原因",
  abandonOpen: "放弃这一单",
  abandonTitle: "放弃这一单",
  abandonHint: "放弃是我方不再追。阶段保留在当前位置,这一单不再计入任何预测与汇总;之后可以重开。",
  abandonReason: "放弃原因",
  abandonSubmit: "确认放弃",
  abandonCancel: "取消",
  abandonExempt: "放弃前必须先选原因,这一步就是确认",
  abandonedTitle: "已放弃",
  abandonedDescription: "这一单已放弃。若要继续跟进,请勾选「重开」并说明理由。",
  exitRecorded: (reason: string) => `退出原因:${reason}`,
  advanceRegressionHint: (from: string) => `这是从「${from}」回退`,
  advanceTerminalHint: "进入终态会同时写入成交时间，并要求一份复盘",
  advanceOverrideKept: "已有人工赢率，本次变更不会覆盖它",
  advanceOverrideReset: "进入终态时赢率固定为 100% / 0%，人工值不再保留",

  termsTitle: "商务条款",
  termsOpen: "调整条款",
  termsDescription:
    "金额、赢率、预计成交时间与预测类别。赢率一旦人工设定，后续阶段变更不会再覆盖它——终态除外。",
  termsAmount: "金额",
  termsProbability: "赢率（0-100）",
  termsExpectedClose: "预计成交",
  termsForecast: "预测类别",
  termsSubmit: "保存",
  // A select's empty choice (polish, 2026-09-24): a bare "-" read as broken.
  selectNone: "未选择",
  termsSaved: "已保存",
  termsUnchanged: "没有改动",
  termsTerminalLocked: "商机已关闭，赢率固定，不能再改",
  termsReadOnly: "你没有修改商务条款的权限。",

  // --- product lines (batch 6b-3, ADR-014 section 2) ------------------------
  linesTitle: "产品行项",
  linesPageTitle: (deal: string) => `行项 · ${deal}`,
  linesEdit: "编辑行项",
  linesWhy:
    "行项存在时，行项是权威——商机金额等于行项之和，由服务层在写行项的同一次调用里重算。一个总额说不出这笔钱要交付什么。",
  lineProduct: "产品",
  lineQty: "数量",
  linePrice: "单价",
  lineAmount: "小计",
  lineAdd: "加一行",
  lineRemove: "删除",
  lineSave: "保存行项并重算金额",
  lineSaved: (n: number, amount: string) => `${n} 行，金额已重算为 ${amount}`,
  lineNone: "还没有行项——金额是手填的总额",
  lineNoneWhy: "这是合法的旧形态：没有行项时，总额独立成立。",
  lineBelowFloor: "低于审批价，需要签字",
  lineFloorHint: (floor: string) => `审批价 ${floor}`,
  lineDenied: "你没有修改商机的权限",
  lineClosedHint: "已关闭的商机不能重新定价——它的行项是卖出了什么的记录",
  lineApprovalHeader: "折扣",
  lineApprove: "批准",
  lineApproved: "已批准",
  lineAwaiting: "待批",
  lineApproveTitle: "批准低于审批价的报价",
  lineApproveWhy: (product: string) =>
    `${product} 的单价低于审批价。签字记录的是这个价格，改价后签字自动失效。`,
  lineApproveReason: "为什么值得破这个审批价",
  lineApproveCancel: "取消",
  advanceExitUnmet: (n: number) => `本阶段还有 ${n} 条推进标准未满足——可以推进，但要写理由`,
  advanceReasonRequiredExit: "推进过未满足的推进标准，需要写一句理由",
  termsReason: "变更理由（可选）",
  termsReasonRequired: "变更理由（必填）",
  termsReasonWhy: (suggested: string) => `规则建议「${suggested}」，调得更乐观需要写一句理由`,
  lineNote: "本单定制说明",
  lineNotePlaceholder: "本单定制(可选),如:含 ERP 接口开发约 6 周",
} as const;

/**
 * 角色管理 (incr/0046, owner 2026-09-09)。按区域设定的思路：预置角色可改可删可
 * 重置，也可以新建；清单只给一句说明和权限数（owner：不显示所有权限名称），
 * 权限详情走抽屉，树状展开。
 */
export const ROLE_TEXT = {
  title: "角色管理",
  why: "工作区自己的角色：九个预置角色可改可重置，也可以新建；角色持有哪些权限，决定成员能做什么。",
  coverage: (roles: number, custom: number, perms: number) =>
    `${roles} 个角色${custom > 0 ? `，其中 ${custom} 个自定义` : ""} · ${perms} 条权限`,
  colRole: "角色",
  colSource: "来源",
  // 0047: the two groups, the workspace's own words for them.
  colLine: "业务线",
  colRank: "层级",
  lineField: "业务线",
  rankField: "层级",
  groupUnset: "请选择",
  ungrouped: "未分组",
  groupsButton: "分组管理",
  groupConfigure: "配置",
  colDescription: "说明",
  colPerms: "权限数",
  colMembers: "成员数",
  preset: "系统预置",
  custom: "自定义",
  members: (n: number) => `${n} 人`,
  noMember: "暂无成员",
  noDescription: "未填写说明",
  permCount: (n: number, total: number) => `${n} / ${total}`,
  // 行菜单里成对读：权限详情 ｜ 查看成员 ｜ 角色配置 ｜ 关联成员 ｜ 上移 …
  // （owner, 2026-09-09；查看成员/关联成员 2026-09-16 补上）
  edit: "角色配置",
  details: "权限详情",
  viewMembers: "查看成员",
  linkMembers: "关联成员",
  moveUp: "上移",
  moveDown: "下移",
  moveTop: "移到顶部",
  moveBottom: "移到底部",
  newRole: "新建角色",
  remove: "删除角色",
  removeWhy: "只有没有成员持有的角色才能删除。先在成员管理里移除，再删。",
  removeTarget: (name: string) => `「${name}」`,
  removeConsequence: "角色及其权限配置会被删除，不可撤销。",
  removeHeldHint: (n: number) => `还有 ${n} 人持有，先在成员管理里移除`,
  // --- 权限详情抽屉 ---
  detailsTitle: (name: string) => `${name} · 权限详情`,
  detailsWhy: (n: number, total: number) => `持有 ${n} / ${total} 条权限。打勾的操作可以执行。`,
  detailsGranted: "可执行",
  detailsNotGranted: "不可执行",
  detailsOnlyGranted: "只看可执行",
  detailsAll: "显示全部",
  detailsDone: "关闭",
  detailsEmpty: "这个角色没有任何权限，持有它的成员看不到任何模块。",
  detailsColHeld: "持有",
  detailsEdit: "编辑",
  // --- 查看成员抽屉 ---
  membersTitle: (name: string) => `${name} · 成员`,
  membersWhy: (n: number) => `共 ${n} 人持有这个角色。`,
  membersEmptyWhy: "还没有人持有这个角色。",
  membersSearchPlaceholder: "搜索成员姓名",
  membersSearchEmpty: "没有匹配的成员",
  // --- 关联成员抽屉 ---
  linkMembersTitle: (name: string) => `${name} · 关联成员`,
  linkMembersWhy: "勾选应当持有这个角色的成员，保存后立即生效。",
  linkMembersCount: (n: number) => `已选 ${n} 人`,
  linkMembersDone: (n: number) => `已更新，现在 ${n} 人持有`,
  linkMembersSave: "保存",
  // --- 表单 ---
  formTitle: "配置角色",
  formWhy: "代码、名称、一句说明，以及这个角色持有的权限。",
  code: "角色代码",
  codeHint: "小写字母、数字和下划线，字母开头，如 channel_manager。创建后不可更改。",
  codeLocked: "创建后不可更改。",
  nameLabel: "角色名称",
  descriptionLabel: "角色说明",
  descriptionHint: "一句话说明这个角色做什么。清单和成员管理里会显示。",
  permsConfig: "权限配置",
  pick: "选择权限",
  applyPreset: "应用预置",
  // 重置预置改名应用模版 (owner, 2026-09-11): 按钮做的事没变 - 按这个角色的
  // 代码恢复到预置形状 - 名字换成跟其余四处同一件事一致的说法。
  resetPreset: "应用模版",
  clear: "清空选择",
  applyPresetTitle: "应用预置",
  applyPresetWhy: (isNew: boolean): string =>
    isNew
      ? "选一个预置角色，代码、名称、说明与权限自动填好，可再改。"
      : "选一个预置角色，名称、说明与权限套用到当前角色；代码是锚，保持不变。",
  applyConfirm: "应用",
  presetOption: (name: string, n: number) => `${name} · ${n} 条权限`,
  resetHint: (name: string) => `按预置「${name}」恢复名称、说明与权限`,
  resetNone: "当前代码没有对应的预置",
  destructiveTitle: "{verb}{target}？",
  resetTarget: (name: string) => `为预置「${name}」`,
  resetConsequence: (n: number) => `当前名称、说明和已选的 ${n} 条权限会被预置覆盖；未保存前可以「放弃」。`,
  clearTarget: (n: number) => `已选的 ${n} 条权限`,
  clearConsequence: "清单会清空，需要重新选择；未保存前可以「放弃」。",
  cancel: "取消",
  // --- 右栏：持有的权限 ---
  includes: "持有的权限",
  pickEmpty: "尚未选择权限",
  pickEmptyWhy: "用左侧「选择权限」加入，或应用预置。",
  colIndex: "序号",
  colCode: "权限码",
  colName: "说明",
  colUnlocks: "解锁操作",
  colOps: "操作",
  removePerm: "移除",
  unlocks: (n: number) => `${n} 项`,
  // --- 选择权限抽屉 ---
  pickTitle: "选择权限",
  pickWhy: "按模块勾选。每条权限后面是它解锁的操作数。",
  pickDone: "完成",
  pickClear: "清空",
  search: "搜索权限码或说明",
  pickNone: "没有匹配的权限",
  chosen: (n: number) => `已选 ${n} 条权限`,
  save: "保存角色",
  discard: "放弃",
  saveFailed: "保存失败",
  // --- 清单页的应用模版：两步，第二步危险确认（与区域一致）---
  resetAllButton: "应用模版",
  resetAllTitle: "应用角色模版",
  resetAllWhy: "把九个预置角色恢复为系统配置。自定义角色不受影响。",
  resetAllDangerTitle: "这是不可撤销的覆盖",
  resetAllWarn: (changed: number, missing: number) =>
    changed + missing === 0
      ? "预置角色当前与系统配置一致，重置不会改变任何东西。"
      : `${changed > 0 ? `${changed} 个预置角色被改过，名称、说明与权限会被覆盖` : ""}${changed > 0 && missing > 0 ? "；" : ""}${missing > 0 ? `${missing} 个被删除的预置角色会恢复` : ""}。持有这些角色的成员，权限随之变化。`,
  resetAllConfirm: "确认重置",
  resetAllVerb: "重置",
  resetAllTarget: "九个预置角色",
  resetAllConsequence: (changed: number, missing: number) =>
    `${changed} 个改过的预置角色会被覆盖，${missing} 个被删除的会恢复；保存即生效，不可撤销。`,
  resetDone: (restored: number) => `已恢复 ${restored} 个预置角色`,
  emptyTitle: "还没有角色",
  emptyWhy: "工作区尚未生成预置角色。新建一个，或应用模版。",
  // --- 工具栏：count / 批量操作（与组织架构、区域设置同一套形状）---
  toolbarCount: (n: number) => `共 ${n} 个角色`,
  selectionNoun: "个角色",
  clearSelection: "取消选择",
  bulkRemove: "删除",
  bulkRemoveTarget: (n: number) => `已选的 ${n} 个角色`,
  bulkRemoveConsequence: "角色及其权限配置会被删除，不可撤销。",
  bulkRemoveDone: (removed: number) => `已删除 ${removed} 个角色`,
  bulkRemoveSkipped: (n: number) => `${n} 个仍有成员持有，未删除`,
  // 搜索/筛选 (owner: 表头操作行参照 /admin/permissions 补齐, 筛选组的补齐)。
  toolbarFilteredCount: (shown: number, total: number) => `筛选出 ${shown} / 共 ${total} 个角色`,
  searchPlaceholder: "搜索角色名称或代码",
  searchLabel: "搜索",
  resetFilters: "重置筛选",
  lineFilterLabel: "按业务线筛选",
  filterAllLines: "全部业务线",
  rankFilterLabel: "按层级筛选",
  filterAllRanks: "全部层级",
  filterEmpty: "没有匹配的角色",
} as const;

/**
 * 角色分组 (incr/0047)：业务线与层级两套词表，工作区自己的，参考区域设置——
 * 预置八条业务线、六级层级，可增删改排；有角色在用的删不掉。
 */
/**
 * 行操作面板的统一词汇 (owner, 2026-09-09: 各操作面板尽量统一，可以保留特色操作):
 *   XX详情 / XX配置 ｜ 上移 / 下移 / 移到顶部 / 移到底部 ｜ 删除XX.
 * Every configuration roster builds its menu from these; a module's own
 * verbs (生命周期、状态流转) sit between the first group and the moves.
 */
export const ROW_OPS = {
  details: (noun: string) => `${noun}详情`,
  configure: (noun: string) => `${noun}配置`,
  up: "上移",
  down: "下移",
  top: "移到顶部",
  bottom: "移到底部",
  remove: (noun: string) => `删除${noun}`,
  // 词表面板 (vocabulary-config.tsx) 共用的工具行文案 - 八张表同一套措辞，
  // 不必每张表各自造一份 (owner: 表头操作行参照 /admin/permissions 补齐)。
  toolbarCount: (n: number, noun: string) => `共 ${n} 个${noun}`,
  toolbarFilteredCount: (shown: number, total: number, noun: string) => `筛选出 ${shown} / 共 ${total} 个${noun}`,
  searchPlaceholder: "搜索名称或代码",
  searchLabel: "搜索",
} as const;

export const ROLE_GROUP_TEXT = {
  pageTitle: "分组管理",
  pageWhy: "角色按业务线和层级归类。预置的可以改名、排序，也可以新增；有角色在用的分组不能删。",
  count: (lines: number, ranks: number) => `${lines} 条业务线 · ${ranks} 级层级`,
  edit: "编辑",
  save: "保存",
  codeHint: "小写字母、数字和下划线，字母开头。创建后不可更改；已存在的代码表示改名。",
  opUp: "上移",
  opDown: "下移",
  opDelete: "删除",
  colRoles: "角色数",
  line: {
    title: "业务线",
    why: "角色服务的业务条线：销售、渠道、交付、售前、市场、运营、客户，以及集团与通用。",
    add: "新建业务线",
    code: "业务线代码",
    name: "业务线名称",
    colName: "业务线",
    deleteConsequence: "该业务线将从角色分组中移除。有角色归在它下面就删不掉。",
  },
  rank: {
    title: "层级",
    why: "角色所在的职级：专员、经理、高级经理、总监、总经理、高管。",
    add: "新建层级",
    code: "层级代码",
    name: "层级名称",
    colName: "层级",
    deleteConsequence: "该层级将从角色分组中移除。有角色归在它下面就删不掉。",
  },
} as const;

/** 组织架构（incr/0051）。 */
export const ORG_TEXT = {
  title: "组织架构",
  why: "公司怎么搭：总部、大区、团队，谁归哪个单位、谁负责。预置三套模版可选，之后随便改。",
  count: (units: number, placed: number) => `${units} 个单位 · ${placed} 人已归属`,
  noun: "单位",
  // 新建部门 (owner, 2026-09-11: 把新建单位，全面改为新建部门) - the create
  // doorway's own label; the tree's rows are still 单位 everywhere else on
  // this page (list column, detail drawer, delete copy) - only the ACTION
  // that starts one changed name.
  newUnit: "新建部门",
  // 层级设置 (owner, 2026-09-11: 头部按钮改为 层级设置/应用模版/三方接入) -
  // 单位类型就是这棵树的层级词表（总部/事业部/大区/分公司/团队），改名对齐
  // 新增的 L0/L1 层级列；页面本身（/admin/org/kinds）不动，见 ORG_KIND_TEXT.title。
  kindsButton: "层级设置",
  // 三方接入 (owner, 2026-09-11): 头部第三个按钮，先占位，禁用。
  thirdParty: "三方接入",
  thirdPartyHint: "即将推出",
  // 展开到 Ln (owner, 2026-09-12: 参考权限策略的展开到【模块】【页面】模式) -
  // 全部展开/全部收起两个按钮换成按层级展开；Ln 是 depth 不是固定四档
  // （同一条注释见上面 colTier），所以是函数不是词表。最深一档本身就相当于
  // 全部展开（再深也没有分支了），不用再留一个单独的全部展开按钮。
  expandTo: "展开到",
  levelLabel: (depth: number) => `L${depth}`,
  collapseAll: "全部收起",
  childCount: (n: number) => `${n} 个下级`,
  // 工具行 (owner, 2026-09-11: 增加表格头，list/card 模式切换，共xx个机构):
  // 与权限策略页同一个 FilterBar 位置 - count 在 count，展开/收起挪进 scope。
  toolbarCount: (n: number) => `共 ${n} 个单位`,
  colUnit: "单位",
  // 层级 / 下属单位 (owner, 2026-09-11: 增加层级展示列 L0，L1，独立下属单位
  // 列，模式参考权限策略表格) - Ln 就是 depth，不是固定四档，所以只给一个
  // 语气，不像权限树那样分四色；下属单位数从名称列的 titleSuffix 里拉出来
  // 单独成列，同一个理由：堆在标题后面太乱。
  colTier: "层级",
  colChildren: "下属单位",
  colKind: "类型",
  colLeader: "负责人",
  colMembers: "成员数",
  kindNone: "未指定类型",
  leaderNone: "未指定",
  noMember: "无成员",
  members: (n: number) => `${n} 人`,
  // 成员数汇总 (owner, 2026-09-13: 成员数统计只统计了直属人员，没有汇集下属
  // 部门人员，这个应该是递归的 - 圆圈{直属人数}, tag {icon 总人数}) - the
  // circle is direct headcount, the icon tag beside it is the whole subtree's.
  directMembersTooltip: (n: number) => `直属成员 ${n} 人`,
  totalMembersTooltip: (n: number) => `含下属部门共 ${n} 人`,
  /** A flat select showing a tree: the indent is the depth. */
  optionIndent: (depth: number, name: string) => `${"　".repeat(depth)}${depth > 0 ? "└ " : ""}${name}`,
  detailsTitle: (name: string) => `${name} · 单位详情`,
  detailsWhy: (kind: string, leader: string) => `${kind} · 负责人 ${leader}`,
  detailsMembers: (n: number) => `成员 · ${n} 人`,
  detailsNoMembers: "还没有成员归属到这个单位。到成员管理里，把成员的所属单位改到这里，或者用这个单位的「添加成员」。",
  detailsChildren: (n: number) => `下级单位 · ${n} 个`,
  detailsNoChildren: "没有下级单位。",
  detailsDone: "关闭",
  detailsEdit: "编辑单位",
  // --- 查看成员抽屉 (owner, 2026-09-16: 从单位详情拆出，纵向清单式排列) ---
  viewMembers: "查看成员",
  membersTitle: (name: string) => `${name} · 成员`,
  membersSearchPlaceholder: "搜索成员姓名",
  membersSearchEmpty: "没有匹配的成员",
  noRole: "未分配角色",
  // --- 添加成员抽屉 ---
  addMembers: "添加成员",
  addMembersTitle: (name: string) => `${name} · 添加成员`,
  addMembersWhy: "勾选应当归属这个单位的成员；保存后立即生效，不影响他们在其他单位的归属。",
  addMembersCount: (n: number) => `已选 ${n} 人`,
  addMembersDone: (n: number) => `已更新，现在 ${n} 人归属`,
  addMembersSave: "保存",
  remove: "删除单位",
  removeTarget: (name: string) => `「${name}」`,
  removeConsequence: (members: number) =>
    members > 0 ? `${members} 位成员将变为未归属。不可撤销。` : "单位将被删除，不可撤销。",
  removeChildrenHint: (n: number) => `还有 ${n} 个下级单位，先删掉它们`,
  removeDone: (unplaced: number) => `${unplaced} 位成员已变为未归属`,
  destructiveTitle: "{verb}{target}？",
  cancel: "取消",
  // 部门设置 (owner, 2026-09-11: 新建部门 - 单位设置，改名成部门设置) -
  // 跟随 newUnit 的改名，配上表单本身这一节的标题；表单里的字段名
  // （上级单位/单位类型/单位代码/单位名称）不动，改的只是这一节的标题。
  // 极简，用户视角，标题与板块各说各的 (owner, 2026-09-11: icon-title-desc
  // 全面简化) - formWhy 是页头一句"这是干什么的"，formSectionWhy 是板块
  // 标题下那句"这里填什么"；两句说同一件事就是重复，所以是两个不同的句子，
  // 不是同一句抄两遍。
  formTitle: "部门设置",
  formWhy: "配置这个部门的归属、类型与负责人。",
  formSectionWhy: "上级单位、单位类型、代码、单位名称与负责人。",
  parentField: "上级单位",
  parentNone: "无（顶层）",
  parentHint: "不能选它自己或它的下级。",
  kindField: "单位类型",
  kindUnset: "请选择",
  kindConfigure: "配置",
  code: "单位代码",
  codeHint: "小写字母、数字和下划线，字母开头，如 south_team1。创建后不可更改。",
  codeLocked: "创建后不可更改。",
  nameLabel: "单位名称",
  leaderField: "负责人",
  leaderHint: "从成员里选一位；可以先不指定。",
  save: "保存单位",
  discard: "放弃",
  saveFailed: "保存失败",
  // 关联区域 (incr/0055, owner 2026-09-11: 组织到大区应该直连，不绕销售
  // 区域一跳 - 域，与部门设置同级标题，提供icon title；按钮放在标题的区，
  // 居右显示) - 两个 mode 名是按钮文字，直接借用下面表格同一套徽标词做
  // 内容区占位（noTerritory），不用再造一套长句 - 同一件事只该有一种
  // 说法。选择区域（原手动选择改名，放第一个）合并了"切到手动"和"打开
  // 抽屉"两步。
  formDivisionTitle: "关联区域",
  divisionModeAggregate: "向下聚合",
  divisionModeInherited: "向上继承",
  divisionModeNone: "无区域",
  formDivisionChoose: "选择区域",
  formDivisionDone: "已更新关联区域。",
  // 内容区空态 (owner, 2026-09-11: 内容区空时显示请选择，选择后展示关联
  // 区域或描述) - NEW 在点过按钮之前都是这句；EDIT 永远有真实答案，用不
  // 上它。
  formDivisionUnset: "请选择",
  // 已设定/已选择 (owner, 2026-09-11: 设定向下聚合/向上继承不能一直显示为
  // 无范围 - 应该先给标签「已设定：X」，再显示结果：范围名称或无范围) -
  // 向下聚合/向上继承共用 divisionSetLabel，套上各自的模式名；无区域套上
  // noTerritory 的说法而不是 divisionModeNone，跟结果行说的是同一个词。
  // 选择区域不叫"设定"，是"选择"。
  divisionSetLabel: (mode: string) => `已设定：${mode}`,
  divisionChosenLabel: "已选择",
  formDivisionDrawerTitle: "选择关联区域",
  formDivisionDrawerWhy: "勾选这个部门直接归属的大区；一个大区可以挂多个部门。全部不选就是暂不关联，跟着组织架构自动聚合或继承。",
  formDivisionDrawerEmpty: "还没有可选的大区。先到区域设置里创建。",
  // 重置预置改名应用模版 (owner, 2026-09-11)。
  templateReset: "应用模版",
  templateTitle: "应用模版",
  templateWhy: "选一套预置组织模版作为起点，之后随便改；也可以同步把区域设置一起套上。",
  templateOption: (name: string, units: number) => `${name} · ${units} 个单位`,
  templateDefault: "默认",
  templateDangerTitle: "这是不可撤销的替换",
  templateWarn: (units: number, placed: number, divisionName: string | null, currentDivisions: number) => {
    const org = units === 0
      ? "当前没有单位，直接套用模版。"
      : `当前 ${units} 个单位将全部删除；${placed} 位成员的所属单位将清空，需要重新归属。`;
    if (!divisionName) return org;
    const division = currentDivisions === 0
      ? `同时会应用「${divisionName}」区域设置模版。`
      : `同时会用「${divisionName}」替换当前 ${currentDivisions} 个大区。`;
    return `${org}${division}`;
  },
  templateConfirm: "确认替换",
  templateVerb: "替换",
  templateTarget: (name: string, divisionName: string | null) => divisionName ? `为「${name}」+「${divisionName}」` : `为「${name}」`,
  templateDone: (units: number, unplaced: number, detached: number, divisions: number, territories: number, linkedUnits: number) => {
    const org = `已套用模版：${units} 个单位；${unplaced} 位成员待重新归属${detached > 0 ? `；${detached} 个销售区域已解除挂靠` : ""}`;
    if (divisions === 0) return org;
    return `${org}；同步套用 ${divisions} 个大区，新建 ${territories} 个销售区域${linkedUnits > 0 ? `，自动关联 ${linkedUnits} 个机构` : ""}`;
  },
  // 应用模版选择面板优化 (owner, 2026-09-11: 应用模版选择面板需要优化了 -
  // 组织架构模版三选一不变；区域设置模版可选，选了就同步在区域设置应用同一
  // 套（五分法/七分法），并按大区逐个新建同名销售区域；自动关联现在是独立
  // 的第三节（owner: 把关联选项作为第三个标题），没同步区域设置就没有新
  // 销售区域可关联，禁用并说明原因。
  templateOrgLabel: "组织架构模版",
  templateDivisionLabel: "区域设置模版",
  templateDivisionWhy: "同步选一套预置的大区划分；不选就不动区域设置。",
  templateDivisionUnavailable: "小规模简单团队没有大区这一层，选它就不能同步区域设置。",
  templateDivisionNone: "不同步",
  templateDivisionOption: (name: string, divisions: number) => `${name} · ${divisions} 个大区`,
  templateAssociateLabel: "自动关联",
  templateAutoAssociate: "按名称自动关联机构与新建的销售区域",
  templateAutoAssociateHint: "机构名字里带着销售区域的名字才会关联，例如「华北大区」机构关联「华北」销售区域。",
  templateAutoAssociateDisabled: "先在上面选一套区域设置模版，才有新建的销售区域可以关联。",
  // 关联区域（incr/0052）：单位这一侧的关系。四态名称统一改短（owner，
  // 2026-09-11）：全范围/已聚合/已继承/无范围 - 表格里显示的是第一个关联
  // 区域的实际名称（=区域设置里的名称）加圈数字，这四个词现在只出现在
  // tooltip 和详情抽屉里，标记"这是哪一种"。
  colTerritories: "区域",
  noTerritory: "无范围",
  fullTerritory: "全范围",
  fullTerritoryHint: "这个单位的下属子树覆盖了全部销售区域。",
  aggregateTerritory: "已聚合",
  // 已继承（owner，2026-09-11：下级没有设置区域，应该显示继承上级）：这个
  // 单位自己的子树没有关联任何销售区域，效力上跟着最近一个有区域的上级走 -
  // 不是真的没有权限，是这一级没单独配置。
  inheritedTerritory: "已继承",
  inheritedTerritoryHint: (ancestorName: string) => `这个单位自己没有关联区域，继承了「${ancestorName}」的区域范围。`,
  detailsTerritories: (n: number) => `关联区域 · ${n} 个`,
  detailsNoTerritories: "还没有销售区域挂在这个单位。到销售区域的表单里勾选所属单位。",
  territoryCovers: (regions: string) => `覆盖 ${regions}`,
  territoryCoversNone: "未覆盖任何大区",
  removeDetached: (n: number) => `${n} 个销售区域已解除挂靠`,
  emptyTitle: "还没有单位",
  emptyWhy: "新建一个，或应用模版。",
  // 迁到… (owner, 2026-09-11: 操作面板增加 [迁到...] - 点点也是菜单名构成) -
  // 换一个上级单位，不改代码、名称、类型或负责人；跟 /admin/org/{id} 的完整
  // 编辑表单是同一个写入路径（saveOrgUnitAction），只是这里只问"迁到哪"。
  moveTo: "迁到…",
  moveTitle: (name: string) => `迁到 - ${name}`,
  moveWhy: "选一个新的上级单位；不能选它自己或它的下级。",
  moveField: "新的上级单位",
  moveConfirm: "迁移",
  moveDone: (name: string) => `已迁移「${name}」`,
  // 批量删除 (owner, 2026-09-11: 删除（选择后红色-需二次确认）) - BulkActionBar
  // 自己的两步：点了先弹确认，onConfirm 落锤。仍有下级单位的不在这批里删,
  // 跳过并如实说跳过了几个 - 沉默地少删几个，比报一个笼统的失败更诚实。
  selectionNoun: "个单位",
  clearSelection: "取消选择",
  bulkRemove: "删除",
  bulkRemoveTarget: (n: number) => `已选的 ${n} 个单位`,
  bulkRemoveConsequence: "所选单位会被删除，归属其中的成员将变为未归属；仍有下级单位的不会被删除。不可撤销。",
  bulkRemoveDone: (removed: number, unplaced: number) =>
    `已删除 ${removed} 个单位${unplaced > 0 ? `；${unplaced} 位成员已变为未归属` : ""}`,
  bulkRemoveSkipped: (n: number) => `${n} 个仍有下级单位，未删除`,
  // 搜索/筛选 (owner: 表头操作行参照 /admin/permissions 补齐, 筛选组的补齐)。
  toolbarFilteredCount: (shown: number, total: number) => `筛选出 ${shown} / 共 ${total} 个单位`,
  searchPlaceholder: "搜索单位名称或代码",
  searchLabel: "搜索",
  resetFilters: "重置筛选",
  kindFilterLabel: "按类型筛选",
  filterAllKinds: "全部类型",
} as const;

export const ORG_KIND_TEXT = {
  // 层级设置 (owner, 2026-09-11): 页面标题跟 ORG_TEXT.kindsButton 的按钮名
  // 保持一致 - 点了"层级设置"落地页却叫"单位类型"，是同一件事两种说法。
  title: "层级设置",
  why: "组织里有哪些层级的单位：总部、事业部、大区、分公司、团队。可改名、排序、新增；有单位在用的类型不能删。",
  count: (n: number) => `${n} 种类型`,
  noun: "类型",
  add: "新建类型",
  save: "保存",
  codeLabel: "类型代码",
  codeHint: "小写字母、数字和下划线，字母开头。创建后不可更改；已存在的代码表示改名。",
  nameLabel: "类型名称",
  colName: "类型",
  colUnits: "单位数",
  deleteConsequence: "该类型将被删除。有单位属于它就删不掉。",
} as const;

export const ORG_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  code_required: "代码不能为空",
  code_shape: "代码只能是小写字母、数字和下划线，且以字母开头",
  name_required: "名称不能为空",
  kind_unknown: "请选择一个单位类型；没有合适的，先在单位类型里加上",
  parent_not_found: "上级单位不存在，可能刚被删掉，刷新后重试",
  parent_cycle: "上级不能是它自己或它的下级",
  unit_has_children: "还有下级单位，先删掉它们",
  unit_unknown: "这个单位不属于当前工作区",
  template_unknown: "找不到这套预置模版",
  kind_in_use: "还有单位属于这个类型，先把它们改到别的类型",
  move_at_edge: "已经在这一端了",
  not_movable: "这一条不能移动",
  not_found: "找不到这个单位，可能刚被删掉，刷新后重试",
};

export const ROLE_GROUP_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  code_required: "代码不能为空",
  code_shape: "代码只能是小写字母、数字和下划线，且以字母开头",
  name_required: "名称不能为空",
  line_in_use: "还有角色归在这条业务线下，先把它们改到别处",
  rank_in_use: "还有角色归在这个层级下，先把它们改到别处",
  move_at_edge: "已经在这一端了",
  not_movable: "这一条不能移动",
  not_found: "找不到这个分组，可能刚被删掉，刷新后重试",
};

/** 角色管理的拒绝理由。规则层给 code，句子在这里（TD-010）。 */
export const ROLE_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  code_required: "角色代码不能为空",
  code_shape: "角色代码只能是小写字母、数字和下划线，且以字母开头",
  name_required: "角色名称不能为空",
  description_too_long: "角色说明最多 500 个字符",
  permission_unknown: "权限不在目录中，请从列表中选择",
  line_unknown: "请选择一个业务线；没有合适的，先在角色分组里加上",
  rank_unknown: "请选择一个层级；没有合适的，先在角色分组里加上",
  role_unknown: "这个角色不属于当前工作区",
  role_in_use: "还有成员持有这个角色，先在成员管理里移除，再删",
  last_admin: "这是工作区管理员持有的唯一管理角色；去掉配置管理权限后将无人能再改回来",
  move_at_edge: "已经在这一端了",
  not_movable: "这一条不能移动",
  not_found: "这个角色不存在，或不属于当前工作区",
  // 关联成员走 assignRole/revokeRole（authz/admin.ts），错误码和上面几条角色自
  // 己的校验不是一套 - unknown_role 是那边的 role_unknown，sub_required 理论上
  // 不会触发（sub 总来自已加载的成员行），保留是不把裸码露给读者。
  unknown_role: "这个角色不属于当前工作区",
  sub_required: "缺少成员标识",
};

export const TERRITORY_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  // incr/0036 的两个：省份词表与大区归属，都由数据库约束，说人话而不是抛约束名。
  province_unknown: "省份必须是全国 34 个省级行政区之一",
  division_unknown: "这个大区不属于当前工作区",
  // incr/0043-0045：框架与代码、预置、范围本身、成员。
  template_unknown: "找不到这套预置方案，或它切的不是当前市场范围",
  scope_not_open: "这个市场范围还没开放，先用中国市场",
  scope_code_required: "省级市场要指定是哪个省",
  scope_province_not_open: "这个省还没开放省级市场",
  member_unknown: "成员必须在当前市场范围之内，请从列表中选择",
  code_prefix: "区域代码必须带当前市场范围的前缀",
  code_shape: "区域代码只能是字母、数字和下划线；省级市场下不带前缀",
  move_at_edge: "已经在这一端了",
  not_movable: "这一条不能移动",
  not_found: "这个区域不存在，或不属于当前工作区",
  code_required: "区域代码不能为空",
  name_required: "区域名称不能为空",
  unknown_status: "未知的区域状态",
  parent_not_found: "上级区域不存在",
  parent_cycle: "区域不能直接或间接地成为自己的上级",
  // 可达是 2026-08-31 才成立的：校验器一直存在，但写路径从没调用过它。
  region_too_long: "区域名最多 64 个字符——超过这个长度的多半是粘错了列",
  // incr/0052：挂靠的单位必须是当前工作区的。
  unit_unknown: "这个单位不属于当前工作区",
};

/**
 * 销售目标。
 *
 * 此前 `set-target` 把服务端动作的 `error` 直接渲染出来，既没有字典也没有兜底 ——
 * 于是屏幕上出现的是规则层的英文自述。TD-010。
 */
export const TARGET_ERROR: Record<string, string> = {
  managed_by_sales_plan: "该目标由版本规划管理，请在销售规划中创建调整草稿。",
  region_unknown: "请选择「区域设置」中当前有效的销售区域。",
  ...GATE_ERROR,
  name_required: "目标需要一个名称",
  period_required: "目标必须写明周期",
  unknown_metric: "未知的指标类型",
  unknown_status: "未知的目标状态",
  target_not_draft: "只有草稿目标能删除——已提交或已关闭的目标是被考核过的记录",
  count_not_integer: "计数类指标必须是整数——家数、个数不存在小数",
  unit_mismatch: "单位与该指标不符",
  amount_negative: "金额不能为负",
  currency_mismatch: "币种与上级目标不一致",
  scope_incomplete: "这个口径还缺必填项，无法确定它指向谁",
  scope_overspecified: "这个口径同时指定了互相排斥的对象",
  scope_immutable: "目标的口径建好后不能改——换口径等于换一个目标",
  duplicate_scope: "同一周期同一口径已经有一个目标了",
  target_closed: "这个目标已收尾，它是当期据以考核的记录",
  status_regression: "目标状态不能倒退",
  parent_not_found: "上级目标不存在",
  parent_cycle: "目标不能直接或间接地成为自己的上级",
  not_found: "目标不存在，或不属于当前工作区",
};

/**
 * 预测快照。同上：`submit-forecast` 也是直接渲染 `error`。
 */
/** 让价对照 (deal batch 10a, YC-065 R8): the approver's side-by-side. */
export const CONCESSION_TEXT = {
  product: "产品",
  quantity: "数量",
  list: "目录价",
  floor: "审批价",
  quoted: "报价",
  belowFloor: "低于审批价",
  total: (amount: string, pct: number) => `整单让价 ${amount}（${pct}%）`,
  totalUnknown: "没有目录价，整单让价算不出",
  unpriced: (n: number) => `（${n} 项无目录价，未计入）`,
  historyTitle: "本单金额变化",
};

/** 复盘底稿 (deal batch 12, YC-069 section 09)。 */
export const REVIEW_DRAFT_TEXT = {
  title: "复盘底稿",
  slipTitle: "在哪开始滑：",
  slipLine: (at: string, stage: string | null, n: number) => `${at} 起${stage ? `（${stage}阶段）` : ""}，共 ${n} 处变差`,
  slipNone: "声明日志里没有变差的记录",
  promisesTitle: "谁没兑现：",
  promisesLine: (n: number) => `${n} 条承诺没按时兑现`,
  promisesNone: "承诺都按时兑现了",
  coverageTitle: "覆盖缺谁：",
  coverageLine: (roles: string, cold: number) => [roles ? `没有${roles}` : "", cold ? `${cold} 人在关单前 30 天没出现在跟进里` : ""].filter(Boolean).join("；"),
  coverageNone: "关键角色都在，且关单前都有接触",
  concessionTitle: "让了几轮：",
  concessionLine: (rounds: number, cuts: number) => `签字让价 ${rounds} 次，金额下调 ${cuts} 次`,
  concessionNone: "没有签字让价，金额也没下调",
  field: { expected_close_at: "成交日", amount: "金额", forecast_category: "预测类别", probability: "赢率" } as Record<string, string>,
  change: (from: string, to: string) => `${from} → ${to}`,
  state: { open: "到关单时仍未兑现", missed: "未兑现", late: "兑现晚了" } as Record<string, string>,
  neverContacted: "从没出现在跟进里",
  coldDays: (days: number) => `关单前 ${days} 天最后一次出现`,
  signature: (product: string, below: number) => `${product} 低于审批价 ${below} 签字`,
  sep: "、",
  more: "看记录",
  // 复盘叙述 (12b).
  narrativeTitle: "参谋的复盘叙述",
  narrate: "写复盘叙述",
  narrating: "参谋在写…",
  suggested: (name: string) => `建议原因码：${name}`,
  adoptReason: "采用建议原因码",
  dropped: (n: number) => `另有 ${n} 条因数字不在底稿里、或原因码不在可选范围，没有显示`,
  cached: "与上次输入相同，沿用上次的叙述（未再计费）",
};


/** 商机会前包 (deal batch 11a, YC-066 S6)。 */
export const DEAL_MEETING_TEXT = {
  open: "会前包",
  title: "商机会前包",
  pickHint: "选出这次会面到场的人（本单决策流程里的人）",
  builtNote: "目标、到场的人和未兑现承诺来自本单记录；参谋部分在最下方另起一段。",
  build: "生成会前包",
  building: "生成中…",
  repick: "重新选人",
  goal: "本次会议目标",
  goalCurrent: (stage: string) => `（${stage}的推进标准，尚未满足）`,
  goalNext: (stage: string) => `（本阶段条件已满足，这是${stage}的第一条）`,
  goalLink: "看推进进程",
  goalNone: "当前没有待满足的阶段推进目标，请结合本单沟通记录确认本次目标。",
  attendees: "到场的人",
  noRole: "未标注角色",
  lastContact: (days: number) => `${days} 天前最近一次出现在跟进里`,
  neverContacted: "从没出现在跟进里",
  promises: "未兑现的承诺",
  promisesNone: "本单没有未兑现的承诺",
  overdue: (days: number) => `已逾期 ${days} 天`,
  dueIn: (days: number) => (days === 0 ? "今天到期" : `${days} 天后到期`),
  advisorTitle: "参谋准备的",
  agenda: "议程",
  tracks: "逐人话术",
  objections: "可能的异议与应对",
  questions: "要问的问题",
  dropped: (n: number) => `另有 ${n} 条因数字不是本单的、或对象不在场，没有显示`,
  cached: "与上次输入相同，沿用上次的内容（未再计费）",
  noPeople: "本单的决策流程里还没有人——先在决策流程里加人",
};

/** 商机会前包的失败回执 (deal batch 11a)。 */
export const DEAL_MEETING_ERROR: Record<string, string> = {
  snapshot_session_denied: "\u5206\u6790\u9700\u8981\u57fa\u4e8e\u5f53\u524d\u8d44\u6599\u91cd\u65b0\u5f00\u59cb\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  member_token_required: "\u767b\u5f55\u72b6\u6001\u9700\u8981\u66f4\u65b0\uff0c\u8bf7\u91cd\u65b0\u767b\u5f55\u540e\u7ee7\u7eed\u3002",
  invalid_retry: "\u8be5\u95ee\u9898\u5df2\u56de\u7b54\u6216\u4f1a\u8bdd\u5df2\u53d8\u5316\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  turn_in_progress: "\u5f53\u524d\u4f1a\u8bdd\u4ecd\u5728\u5904\u7406\uff0c\u8bf7\u7b49\u5f85\u5b8c\u6210\u3002",

  ...GATE_ERROR,
  not_found: "商机不存在，或不属于当前工作区",
  attendees_required: "至少选一个到场的人",
  no_active_tenant: "当前工作区没有接入平台租户，参谋部分暂时不能生成",
  tenant_required: "当前工作区没有接入平台租户，参谋部分暂时不能生成",
  advisor_not_admitted: "平台暂未放行本工作区的参谋调用",
  meeting_advice_empty: "参谋这次写的都没通过核对，没有可显示的",
  empty_question: "请求为空",
  quota_exceeded: "本工作区的参谋调用额度已用完",
  turn_failed: "参谋这次没完成（模型暂不可用），稍后再试",
  unknown: "这次没完成，稍后再试",
};

/** 局势简报 · 风险解读 · 卡点诊断 in 本单参谋 (deal batch 8b, YC-066 S3/S5)。 */
export const DEAL_SITUATION_TEXT = {
  title: "局势简报",
  updating: "本单数据有变化，正在更新…",
  retry: "重试",
  stallTitle: "卡点",
  byRule: "规则 · ",
  byAdvisor: "参谋 · ",
  risksTitle: "风险解读（展开看为什么是这个档、做什么能改变它；档位以态势判决为准）",
  why: "为什么：",
  change: "怎么改：",
  cite: (n: number) => `[${n}]`,
  quoted: (text: string) => `原句：「${text}」`,
  source: "智能分析 · 数字与档位来自规则",
  dropped: (n: number) => `另有 ${n} 条因数字不是本单的、或引用对不上，没有显示`,
};

/** 局势简报的失败回执 (deal batch 8b)。 */
export const DEAL_SITUATION_ERROR: Record<string, string> = {
  snapshot_session_denied: "\u5206\u6790\u9700\u8981\u57fa\u4e8e\u5f53\u524d\u8d44\u6599\u91cd\u65b0\u5f00\u59cb\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  member_token_required: "\u767b\u5f55\u72b6\u6001\u9700\u8981\u66f4\u65b0\uff0c\u8bf7\u91cd\u65b0\u767b\u5f55\u540e\u7ee7\u7eed\u3002",
  invalid_retry: "\u8be5\u95ee\u9898\u5df2\u56de\u7b54\u6216\u4f1a\u8bdd\u5df2\u53d8\u5316\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  turn_in_progress: "\u5f53\u524d\u4f1a\u8bdd\u4ecd\u5728\u5904\u7406\uff0c\u8bf7\u7b49\u5f85\u5b8c\u6210\u3002",

  ...GATE_ERROR,
  not_found: "商机不存在、已关闭，或不属于当前工作区",
  no_active_tenant: "当前工作区没有接入平台租户，局势简报暂时不能生成",
  tenant_required: "当前工作区没有接入平台租户，局势简报暂时不能生成",
  advisor_not_admitted: "平台暂未放行本工作区的参谋调用",
  situation_empty: "参谋这次写的都没通过核对，没有可显示的",
  empty_question: "请求为空",
  quota_exceeded: "本工作区的参谋调用额度已用完",
  turn_failed: "参谋这次没完成（模型暂不可用），稍后再试",
  unknown: "这次没完成，稍后再试",
};

/**
 * 高级功能升级页 (owner 2026-09-28): one template for every module the
 * workspace has not bought - 功能定位 and 【升级】, in the centre pane.
 * The tier and "同时解锁" come from the capability matrix (lib/upgrade.ts);
 * only the words are here.
 */
export const UPGRADE_TEXT = {
  badge: (tier: string) => `${tier} 功能`,
  positioning: "功能定位",
  advisorLead: "随功能开放的参谋：",
  current: "当前",
  need: "需要",
  noTier: "未订阅",
  alsoUnlocks: (tier: string) => `${tier} 同时解锁：`,
  allOf: (tier: string) => `${tier} 的全部`,
  onlyThis: (tier: string) => `${tier} 解锁的就是它`,
  upgrade: "升级",
  contactAdmin: "请联系管理员升级",
  sep: " · ",
  feature: {
    "account.manage": "客户管理",
    "pipeline.manage": "商机管理",
    "copilot.ask": "问参谋",
    "signal.inbox": "信号收件箱",
    "campaign.manage": "营销活动",
    "delivery.project": "项目交付",
    "planning.target": "销售目标",
    "planning.territory": "销售区域",
    "account.graph": "决策链图谱",
    "signal.autoscore": "信号自动评分",
    "pipeline.forecast": "预测口径",
    "copilot.suggest": "会话里让参谋动手",
    "strategy.plan": "市场战略",
    "strategy.segment": "细分市场",
    "campaign.execute": "\u8425\u9500\u6d3b\u52a8\u6267\u884c",
    "signal.external_feed": "外部信号源",
    "pipeline.winloss": "赢丢复盘",
    "delivery.revenue": "回款管理",
    "copilot.autopilot": "授权参谋自动执行",
  } as Record<string, string>,
  module: {
    namedAccount: {
      pitch: "\u7edf\u4e00\u7ef4\u62a4\u91cd\u70b9\u5ba2\u6237\uff0c\u6301\u7eed\u8ddf\u8fdb\u76ee\u6807\u4e0e\u884c\u52a8\u3002",
      points: [
        { title: "\u5168\u5c40\u540d\u5355", body: "\u8de8\u5e74\u5ea6\u7ef4\u62a4\u91cd\u70b9\u5ba2\u6237\uff0c\u65b0\u589e\u6216\u79fb\u51fa\u4e0d\u6539\u5199\u5386\u53f2\u76ee\u6807\u3002" },
        { title: "\u8d21\u732e\u4e0e\u884c\u52a8", body: "\u8fde\u63a5\u5ba2\u6237\u9884\u7b97\u3001\u533a\u57df\u8d21\u732e\u3001\u8d1f\u8d23\u4eba\u548c\u63a8\u8fdb\u4efb\u52a1\u3002" },
        { title: "\u8349\u7a3f\u534f\u540c", body: "\u4e0e\u9500\u552e\u89c4\u5212\u5171\u7528\u533a\u57df\u8349\u7a3f\uff0c\u68c0\u67e5\u540e\u7531\u4eba\u53d1\u5e03\u3002" },
      ],
      advisor: { name: "\u90e8\u7f72\u8349\u7a3f", body: "\u51c6\u5907\u5ba2\u6237\u8d21\u732e\u4e0e\u63a8\u8fdb\u884c\u52a8\uff0c\u7531\u4eba\u786e\u8ba4\u4fdd\u5b58\u3002" },
    },
    forecastRule: {
      pitch: "把团队的预测从「各自填的数」变成「规则站得住的数」：每笔承诺是否有证据撑着、较上次动了什么、谁该被追问，开预测会前一页看清。",
      points: [
        { title: "规则口径对照", body: "每笔商机按阶段、推进标准、成交日自动归档，与销售填的类别并排，分歧逐单列出。" },
        { title: "未经证实金额", body: "承诺里有多少钱缺证据：推进标准没满足、评估在风险档，按单写明缺什么。" },
        { title: "快照与变化", body: "每次提交留快照，较上次动了什么、为什么动；主管预估数单独记准确率。" },
      ],
      advisor: { name: "预测会简报", body: "数字全部来自规则，参谋写三句叙述和逐人该问的问题。" },
    },
    winLossReview: {
      pitch: "每一单关掉时都留下原因、对手和经验；攒够了，团队就知道自己输在哪、对谁赢得多。",
      points: [
        { title: "复盘底稿", body: "从阶段日志、承诺、决策链、折扣签字合成四段：在哪开始滑、谁没兑现、覆盖缺谁、让了几轮。" },
        { title: "原因与对手", body: "原因码不预选，按工作区词表记；输给谁、赢了谁逐单落到友商上。" },
        { title: "对友商胜率", body: "近 12 个月按对手算胜率，样本不足 5 单明说，不给数；回流到商机的竞争位置。" },
      ],
      advisor: { name: "复盘叙述", body: "在底稿上写一段有引用的叙述，并建议原因码，由人确认。" },
    },
    planning: {
      pitch: "把年度目标拆到区域和人，达成从商机的预测快照算，不靠手填。",
      points: [
        { title: "目标拆解", body: "按期把目标落到区域、团队和人，一处设定，各处引用。" },
        { title: "销售区域", body: "区域管哪些省、谁负责，客户与商机按区域归属。" },
        { title: "达成对照", body: "目标在这里设，达成由商机域的预测快照计算，两边不互相改数。" },
      ],
      advisor: { name: "区域达成趋势", body: "按区域看达成走势，哪里在掉队、差多少。" },
    },
    strategy: {
      pitch: "\u6218\u7565\u662f\u5168\u94fe\u8def\u7684\u8d77\u70b9\uff1a\u5199\u4e0b\u8981\u6253\u54ea\u4e9b\u5e02\u573a\u3001\u600e\u4e48\u6253\uff0c\u4e0b\u6e38\u7684\u8425\u9500\u6d3b\u52a8\u3001\u7ebf\u7d22\u3001\u5546\u673a\u90fd\u80fd\u56de\u6307\u5230\u5b83\u3002",
      points: [
        { title: "战略方案", body: "分期写清目标、重点市场与打法，版本留痕。" },
        { title: "\u7ec6\u5206\u5e02\u573a", body: "\u628a\u8981\u6253\u7684\u5e02\u573a\u5207\u6210\u6709\u540d\u5b57\u7684\u5757\u5e76\u6392\u4f18\u5148\u7ea7\uff0c\u5ba2\u6237\u4e0e\u8425\u9500\u6d3b\u52a8\u90fd\u6307\u5411\u5b83\u3002" },
        { title: "\u5168\u94fe\u56de\u6307", body: "\u8425\u9500\u6d3b\u52a8\u3001\u7ebf\u7d22\u3001\u5546\u673a\u90fd\u80fd\u8ffd\u5230\u5b83\u670d\u52a1\u7684\u662f\u54ea\u6761\u6218\u7565\u3002" },
      ],
    },
    segment: {
      pitch: "\u628a\u8981\u6253\u7684\u5e02\u573a\u5207\u6210\u6709\u540d\u5b57\u7684\u5757\uff0c\u6309\u4f18\u5148\u7ea7\u6392\uff1b\u5ba2\u6237\u8eab\u4e0a\u7684\u7ec6\u5206\u3001\u8425\u9500\u6d3b\u52a8\u7784\u51c6\u7684\u76ee\u6807\uff0c\u4ece\u6b64\u90fd\u6709\u7740\u843d\u3002",
      points: [
        { title: "命名与优先级", body: "每个细分有名字、定义和排序，工作区统一口径。" },
        { title: "客户归属", body: "客户按细分归档，哪块市场覆盖了多少客户一目了然。" },
        { title: "\u8425\u9500\u6d3b\u52a8\u7784\u51c6", body: "\u8425\u9500\u6d3b\u52a8\u53ef\u4ee5\u7784\u51c6\u5176\u4e2d\u4e00\u5757\uff0c\u6295\u5165\u4e0e\u56de\u62a5\u6309\u7ec6\u5206\u5bf9\u5f97\u4e0a\u3002" },
      ],
      advisor: { name: "细分市场覆盖趋势", body: "每块市场的覆盖在变好还是变差。" },
    },
    strategyDiag: {
      pitch: "一屏看清战略落地得怎样：细分市场覆盖了多少、各区域达成到哪，哪里在掉队。",
      points: [
        { title: "细分覆盖", body: "每块市场的客户覆盖与走势，按快照看变化。" },
        { title: "区域达成", body: "各区域对目标的达成与走势，落后的排在前面。" },
        { title: "独立大屏", body: "在自己的标签页里运行，开会投屏不打断手头的工作。" },
      ],
    },
    campaign: {
      pitch: "每场营销活动都算回报：只计赢单收入，管道额不算——没成交的钱还不是钱。",
      points: [
        { title: "活动管理", body: "目标客群、预算与周期，一场活动一处记录。" },
        { title: "来源归因", body: "活动带来的信号、线索、商机都回指这场活动。" },
        { title: "回报核算", body: "按赢单收入算回报，投入产出逐场对得上。" },
      ],
      advisor: { name: "\u8425\u9500\u6d3b\u52a8\u56de\u62a5", body: "\u54ea\u573a\u6d3b\u52a8\u5728\u51fa\u5355\u3001\u54ea\u573a\u53ea\u5728\u9020\u7ba1\u9053\u3002" },
    },
    signal: {
      pitch: "不等销售录入，主动发现商机线索；评分越高越值得先看。",
      points: [
        { title: "信号收件箱", body: "来自各渠道的购买信号集中到一处，逐条处理。" },
        { title: "按分排序", body: "每条信号有评分和理由，先看最值得看的。" },
        { title: "升级为线索", body: "值得跟的信号一键升级成线索，来源一路保留。" },
      ],
      advisor: { name: "信号分拣", body: "参谋先读一遍，建议哪些该跟、哪些可以放。" },
    },
    lead: {
      pitch: "信号升级成线索，线索合格后转成商机；每条线索都有人认领，才谈得上合格。",
      points: [
        { title: "线索台账", body: "每条线索的来源、状态和负责人，一处看清。" },
        { title: "智能分配", body: "按区域和负载建议该谁接，采纳与否由你定。" },
        { title: "\u8f6c\u5316\u5546\u673a", body: "\u5408\u683c\u5373\u8f6c\u6210\u5546\u673a\uff0c\u6765\u6e90\u8425\u9500\u6d3b\u52a8\u4e0e\u4fe1\u53f7\u4e00\u8def\u5e26\u8fc7\u53bb\u3002" },
      ],
    },
    funnel: {
      pitch: "信号 → 线索 → 商机 → 项目 → 回款：唯一一个讲整条链的页面，其余模块只讲自己那一段。",
      points: [
        { title: "整链转化", body: "每一段有多少、转到下一段的有多少。" },
        { title: "掉在哪一段", body: "流失最多的一段放在最显眼的地方。" },
        { title: "逐段下钻", body: "点进任意一段，看是哪些线索、商机、项目。" },
      ],
    },
    delivery: {
      pitch: "链路终点不是赢单，是钱到账：赢下的单转成交付项目，回款逾期的项目不会显示为健康。",
      points: [
        { title: "交付项目", body: "从赢单派生项目，里程碑与负责人一处跟踪。" },
        { title: "回款排期", body: "分期计划跟着项目走，到期、逾期一眼看清。" },
        { title: "健康度如实", body: "回款逾期的项目不允许显示为健康。" },
      ],
      advisor: { name: "回款风险", body: "参谋提示哪些项目的回款可能出问题。" },
    },
    renewal: {
      pitch: "订阅类项目到期前进入提醒窗口，续约商机从项目派生，不靠记性。",
      points: [
        { title: "到期提醒", body: "提前多少天提醒由工作区设定，到窗口就出现在这里。" },
        { title: "派生续约商机", body: "一步开出续约商机，已有在跑的不重复开。" },
        { title: "只为订阅类", body: "一次性交付不造续约义务——那是客户从没承诺过的事。" },
      ],
    },
    collection: {
      pitch: "链路终点不是赢单，是钱到账：每一笔分期、逾期、坏账逐笔看清。",
      points: [
        { title: "分期台账", body: "每个项目的回款分期、金额与到期日，一处汇总。" },
        { title: "账龄分档", body: "逾期按工作区设定的天数分档，风险一眼排序。" },
        { title: "终态可信", body: "已回款与坏账是终态，纠正靠新排期，不靠改旧行。" },
      ],
    },
  } as Record<
    string,
    {
      readonly pitch: string;
      readonly points: readonly { readonly title: string; readonly body: string }[];
      readonly advisor?: { readonly name: string; readonly body: string };
    }
  >,
};

/** 下一步最佳动作 (deal batch 8c, YC-066 S6)。 */
export const NEXT_ACTION_TEXT = {
  thinking: "参谋在深入推演这一单的下一步，约需半分钟到两分钟…",
  failed: (why: string) => `下一步最佳动作这次没生成：${why}`,
  proposal: (statement: string, dueAt: string) => `下一步：${statement}（${dueAt} 前）`,
  stallGoal: (holder: string) => `卡点：${holder}`,
  why: (goal: string, rationale: string | null) => (rationale ? `为了「${goal}」：${rationale}` : `为了「${goal}」`),
};

/** 下一步最佳动作的失败回执 (deal batch 8c)。 */
export const NEXT_ACTION_ERROR: Record<string, string> = {
  snapshot_session_denied: "\u5206\u6790\u9700\u8981\u57fa\u4e8e\u5f53\u524d\u8d44\u6599\u91cd\u65b0\u5f00\u59cb\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  member_token_required: "\u767b\u5f55\u72b6\u6001\u9700\u8981\u66f4\u65b0\uff0c\u8bf7\u91cd\u65b0\u767b\u5f55\u540e\u7ee7\u7eed\u3002",
  invalid_retry: "\u8bf7\u5237\u65b0\u5bf9\u8bdd\u540e\u91cd\u8bd5\u3002",
  turn_in_progress: "\u8bf7\u7b49\u5f85\u5f53\u524d\u5bf9\u8bdd\u5904\u7406\u5b8c\u6210\u3002",
  ...GATE_ERROR,
  not_found: "商机不存在，或不属于当前工作区",
  no_active_tenant: "当前工作区没有接入平台租户",
  tenant_required: "当前工作区没有接入平台租户",
  advisor_not_admitted: "平台暂未放行本工作区的参谋调用",
  empty_question: "请求为空",
  quota_exceeded: "本工作区的参谋调用额度已用完",
  turn_failed: "模型暂不可用，稍后再试",
  unknown: "稍后再试",
};

/** 预测会简报 (deal batch 9e, YC-069 section 11 ③). */
export const FORECAST_BRIEF_TEXT = {
  title: "预测会简报",
  why: "参谋按上面的数字写三句话：较上次动了什么、承诺里哪些站不住，再给出逐人该问的问题。数字全部来自规则。",
  run: "生成简报",
  running: "参谋在写…",
  questions: "逐人该问",
  dropped: (n: number) => `另有 ${n} 条因数字不在本页、或对象不在本期名单上，没有显示`,
  cached: "与上次输入相同，沿用上次的简报（未再计费）",
};

/** 预测会简报的失败回执 (deal batch 9e)。 */
export const FORECAST_BRIEF_ERROR: Record<string, string> = {
  member_token_required: "\u767b\u5f55\u72b6\u6001\u9700\u8981\u66f4\u65b0\uff0c\u8bf7\u91cd\u65b0\u767b\u5f55\u540e\u7ee7\u7eed\u3002",
  snapshot_session_denied: "\u5206\u6790\u9700\u8981\u57fa\u4e8e\u5f53\u524d\u8d44\u6599\u91cd\u65b0\u5f00\u59cb\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  invalid_retry: "\u8be5\u95ee\u9898\u5df2\u56de\u7b54\u6216\u4f1a\u8bdd\u5df2\u53d8\u5316\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  turn_in_progress: "\u5f53\u524d\u4f1a\u8bdd\u4ecd\u5728\u5904\u7406\uff0c\u8bf7\u7b49\u5f85\u5b8c\u6210\u3002",

  ...GATE_ERROR,
  no_active_tenant: "当前工作区没有接入平台租户，暂时不能调用模型",
  tenant_required: "当前工作区没有接入平台租户，暂时不能调用模型",
  advisor_not_admitted: "平台暂未放行本工作区的参谋调用",
  brief_empty: "参谋这次写的都没通过核对（数字或对象对不上），没有可显示的",
  not_found: "找不到这一期或这一口径的数据",
  period_unparsed: "无法识别这个周期",
  empty_question: "请求为空",
  quota_exceeded: "本工作区的参谋调用额度已用完",
  turn_failed: "这次没完成（模型暂不可用），稍后再试",
  unknown: "这次没完成，稍后再试",
};

/** 未经证实金额 (deal batch 9d, YC-069 section 11 ①). */
export const FORECAST_UNVERIFIED_TEXT = {
  title: "未经证实",
  why: "当前阶段推进标准没有全部满足、或商机评估落在风险档的单——判断方式与各自商机页一致。无法判断的也算：读不到不是证实。",
  headline: (category: string, total: string, unverified: string) => `${category} ${total}，其中 ${unverified} 未经证实`,
  exitUnmet: (names: string) => `未满足：${names}`,
  exitUnknown: (names: string) => `无法判断：${names}`,
  exitUnreadable: "退出核验读不到",
  risk: (score: number) => `商机评估 ${score}（风险）`,
  none: "都站得住",
  showDeals: (n: number) => `查看这 ${n} 单，各缺什么`,
  sep: "、",
};

/** 快照间变化 (deal batch 9c, YC-069 section 11 ②). */
export const FORECAST_CHANGE_TEXT = {
  title: "较上次快照",
  why: "这一期、这一口径最近一次快照之后，每一单怎么动的。",
  since: (date: string) => `相对 ${date} 的快照：各项之和等于总差额，对不上的单列为「未解释」。`,
  headline: (category: string, delta: string) => `${category} ${delta}`,
  kind: { added: "新进", removed: "移出", resized: "改额", pushed: "推出本期", won: "赢单" } as Record<string, string>,
  unexplained: "未解释",
  unexplainedWhy: "声明日志上线前的变化，或负责人、区域变动——这两项不记日志",
  none: "没有变化",
  emptyTitle: "本期此口径还没有快照",
  emptyDescription: "存一次快照后，这里会说明之后每一单怎么动的。",
};

export const FORECAST_ERROR: Record<string, string> = {
  confirmation_changed: "\u76ee\u6807\u6216\u5546\u673a\u91d1\u989d\u5df2\u53d8\u5316\uff0c\u8bf7\u6838\u5bf9\u66f4\u65b0\u540e\u7684\u5185\u5bb9\u5e76\u518d\u6b21\u786e\u8ba4",
  // 主管预估数 (incr/0096).
  call_note_without_amount: "写了说明就要填预估数——说明解释的是那个数",
  call_amount_invalid: "预估数须是不小于 0 的金额",
  call_note_too_long: "说明最多 500 字",
  ...GATE_ERROR,
  period_required: "快照必须写明它服务的周期",
  period_unparsed: "无法识别这个周期的写法",
  currency_mismatch: "币种与商机不一致",
  unknown_forecast_category: "未知的预测类别",
  unknown_scope_type: "未知的口径类型",
  scope_incomplete: "这个口径还缺必填项，无法确定它指向谁",
  scope_overspecified: "这个口径同时指定了互相排斥的对象",
  closed_requires_terminal_stage: "未关闭的商机不能标记为「已成交」",
  terminal_requires_closed: "已关闭的商机只能是「已成交」类别",
};

export const OPPORTUNITY_ERROR: Record<string, string> = {
  requirement_too_long: "客户需求最多4000字，请精简后保存。",
  account_unavailable: "客户不可用，请重新选择当前可见客户。",
  territory_unavailable: "销售区域不可用，请重新选择或留空。",
  invalid_date: "请填写有效的预计成交日期，未知可以留空。",
  amount_invalid: "金额请填写非负有效数字，未知可以留空。",
  details_too_long: "\u5546\u673a\u540d\u79f0\u6700\u591a255\u5b57\uff0c\u8bf7\u7cbe\u7b80\u540e\u4fdd\u5b58\u3002",
  // YC-065 R1 未满足推进须理由 (deal batch 5b).
  exit_unmet_reason_required: "本阶段还有推进标准未满足，推进需要写一句理由",
  // YC-065 R9 偏离规则须理由.
  category_reason_required: "把类别调得比规则建议更乐观，需要写一句理由",
  // incr/0082 - 本单定制说明 on a line.
  custom_note_too_long: "定制说明最多 255 个字",
  // incr/0080 - 钱包份额's denominator.
  customer_budget_negative: "客户项目总投入不能为负",
  customer_budget_invalid: "客户项目总投入要填数字",
  // incr/0034 - the deal entry gate. Both are refused by planNewOpportunity
  // and by the database, so both can reach a person.
  owner_required: "商机必须有负责人",
  requirement_required: "商机必须写清客户要什么",
  ...GATE_ERROR,
  stage_unchanged: "已经在这个阶段了，不会记录空变更",
  abandoned_closed: "这一单已放弃;要继续推进,请先勾选「重开」并说明理由",
  exit_reason_required: "请选择原因",
  exit_reason_invalid: "这个原因不适用于此处",
  exit_note_required: "选「其他」时请写一句具体原因",
  not_open: "只有进行中的商机才能放弃",
  terminal_stage: "商机已关闭；重开需要显式确认",
  reason_required: "这次变更必须写明理由",
  unknown_stage: "未知阶段",
  not_found: "商机不存在，或不属于当前工作区",
  probability_range: "赢率必须是 0 到 100 之间的整数",
  terminal_probability_fixed: "已关闭的商机赢率固定，不能修改",
  amount_negative: "金额不能为负",
  empty_patch: "没有改动",
  closed_requires_terminal_stage: "未关闭的商机不能标记为「已成交」",
  terminal_requires_closed: "已关闭的商机只能是「已成交」类别",
  name_required: "商机需要一个名称",
  account_required: "商机必须挂在一个客户下",
  unknown_forecast_category: "未知的预测类别",
  quantity_positive: "数量必须大于零",
  not_below_floor: "这一行没有低于审批价，没有需要批准的东西",
  below_min_price: "有报价低于保底价——保底价是硬下限，签字也不能放行",
  already_approved: "这个价格已经签过字了",
  not_priced: "这个产品没有价格表条目，无法说明在批准什么",
};

/**
 * Subject types, keyed off the database CHECK constraint
 * (chk_agent_action_subject). The proposal table printed the raw value.
 */
export const AGENT_SUBJECT_LABEL: Record<string, string> = {
  account: "客户",
  lead: "线索",
  opportunity: "商机",
  project: "项目",
  campaign: "\u8425\u9500\u6d3b\u52a8",
  plan: "战略",
};

/**
 * Action types are an OPEN vocabulary - agent_action.action_type is a bare
 * VARCHAR(64) with no CHECK, and the DDL comment says "e.g." - so this map
 * cannot be exhaustive by construction and every caller must fall back to the
 * raw value. Labelling what the product actually emits is still worth doing:
 * `advance_stage` in a Chinese table is not a proposal anyone reads.
 */
export const AGENT_ACTION_LABEL: Record<string, string> = {
  advance_stage: "推进阶段",
  draft_email: "起草邮件",
  draft_outreach: "起草触达",
  propose_upsell: "推荐增购",
  flag_conflict: "疑似说法不一致",
  record_evidence: "写入购买证据",
  set_buying_role: "标注本单角色 / 立场",
  add_commitment: "记下一条承诺",
  plan_step: "推进计划的一步",
  promote_signal: "信号升级为线索",
};

export const PROPOSAL_TEXT = {
  // 客户详情页 (owner, 2026-09-18): 采纳/忽略不在本页内联执行——按 ADR-003，
  // 真正的裁决只在队列页发生，这里的按钮只是把人带过去。分析仅在有理由文本
  // 时出现：没有 rationale 就没有值得深挖的东西。
  viewInQueue: "去队列裁决",
  analyze: "分析",
  analyzeQuestion: (title: string, rationale: string) =>
    `再深入分析一下这条建议：「${title}」。理由是：${rationale}`,
  tagAwaiting: (n: number) => (n === 0 ? "没有待裁决的" : `${n} 条待裁决`),
  tagLowConfidence: (n: number) => `${n} 条把握不高`,
  title: "智能助手提案",
  description:
    "智能体提出建议，由人裁决。采纳后才会执行，提案内容本身不可修改。",
  // The headline. ADR-003 is this page's whole shape - the agent proposes, a
  // human decides - and it was stated only in a section subtitle below a chat
  // box. A reader who scrolls onto a queue of confident-looking percentages
  // should already know that none of them has happened yet.
  lead: (n: number) => `${n} 条提案等你裁决`,
  leadNone: "没有待裁决的提案",
  leadLowConfidence: (n: number) =>
    `其中 ${n} 条置信度低于 60%，值得先读理由。`,
  leadRule:
    "智能体只提议，采纳由人做出。提案内容本身不可修改——要改就拒绝它，让它重提。",
  rowCount: (n: number) => `${n} 条提案`,
  columnSubject: "作用对象",
  columnAction: "建议动作",
  columnRationale: "理由",
  columnConfidence: "置信度",
  columnStatus: "状态",
  // The expanded row (DataTable's own `expandedContent`). These three are not
  // on the row at any width: payload is what the action would actually DO, and
  // capability is which capability proposed it (ADR-015) - both frozen at
  // creation and both invisible until now.
  detailRationale: "完整理由",
  detailPayload: "变更内容",
  detailCapability: "提出能力",
  detailProposedAt: "提出时间",
  detailExpand: "展开",
  detailCollapse: "收起",
  columnDecider: "裁决人",
  columnStatusDecider: "状态 / 裁决人",
  columnRationaleConfidence: "理由 / 置信度",
  openSubject: "打开对象",
  confidenceMissing: "未给出",
  autopilotMarker: "自动执行",
  selectAll: "全选待裁决提案",
  selectOne: (actionType: string) => `选择提案 ${actionType}`,
  selectedLabel: (count: number, lowConfidence: number) =>
    lowConfidence > 0
      ? `已选 ${count} 条 · 其中 ${lowConfidence} 条低置信度`
      : `已选 ${count} 条`,
  clearSelection: "取消选择",
  /** BulkActionBar counts for itself now; it needs the unit, not the sentence. */
  selectionNoun: "条提案",
  bulkReject: "批量拒绝",
  bulkAccept: "批量采纳",
  /** 采纳成功、但业务动作真的试过并被拒。说清楚「签了字，事情没发生」这一种情况。 */
  executionFailed: (count: number, reason: string) =>
    `已采纳，但其中 ${count} 条没能执行：${reason}。这些提案已标记为失败，重试需要新的提案。`,
  /** 采纳成功，但产品还不会自动做这种事——没试过，所以不算失败。 */
  acceptedForManual: (count: number) =>
    `已采纳。其中 ${count} 条产品还不能自动执行，需要人去做；这些提案保持「已采纳」，没有被判为失败。`,
  /** 行内标记：这条采纳了也不会自动发生。 */
  manualBadge: "需人工执行",
  /** 枚举标签的连接符。标点也是文案，中英文不同，所以不留在组件里（TD-002）。 */
  joinLabels: (labels: readonly string[]) => labels.join("、"),
  acceptManualNote: (manual: number, total: number) =>
    `这 ${total} 条里有 ${manual} 条产品不会自动执行（例如对外触达——发出去的消息收不回来）。采纳表示你认可这个判断，事情仍需要人去做。`,
  emptyTitle: "暂无提案",
  emptyDescription:
    "智能助手还没有给出建议动作。向它提问，或等待信号评分产出提案。",
  confirmTitle: (verb: string, count: number) =>
    `确认批量${verb} ${count} 条提案`,
  confirmDetail: (opts: {
    actionTypes: string;
    subjectTypes: string;
    meanConfidence: number | null;
    lowConfidenceCount: number;
  }) =>
    `动作类型：${opts.actionTypes}；作用对象：${opts.subjectTypes}。` +
    (opts.meanConfidence == null
      ? "这些提案未给出置信度。"
      : `平均置信度 ${Math.round(opts.meanConfidence)}%。`) +
    (opts.lowConfidenceCount > 0
      ? ` 其中 ${opts.lowConfidenceCount} 条低于 60%。`
      : ""),
  verbAccept: "采纳",
  verbReject: "拒绝",
  cancel: "取消",
  confirm: (verb: string) => `确认${verb}`,
  acceptNote: "每一条都会记录你的裁决人身份；批量不会减少留痕。",
  rejectNote: "拒绝同样需要裁决人落章，被拒绝的提案会保留完整记录。",
  /** The rationale is the only free text on a proposal row: the action type
   *  is what the filter is for, and the subject is a uuid. */
  searchHint: "判断理由",
  filterAllStatus: "全部状态",
} as const;

/**
 * Copy this product hands to the DS's DataTable.
 *
 * It lives in messages.ts rather than in ds-labels.ts because it is COPY, and
 * copy now follows the request's locale. ds-labels.ts is a plain module frozen
 * at import time - fine before there were two languages, wrong the moment
 * there were.
 *
 * The shipped default for `rowActions` is "Actions", not the 「操作」 the type's
 * doc comment claims. That one English word sat in an otherwise Chinese header
 * row - and it was NOT a DS gap, which is what it looked like at first: the
 * prop exists, this product simply was not passing it.
 */
export const DATA_TABLE_LABELS = {
  expand: "展开",
  selectAll: "全选本页",
  deselectAll: "取消本页全选",
  selectRow: "选择本行",
  rowActions: "操作",
} as const;

/**
 * 表格工具行的公共文案 - the three strings every FilterBar needs.
 *
 * `searchHint` is deliberately NOT here. It names the fields the box actually
 * searches ("公司、线索号、联系人、负责人"), which differs per table and is the
 * only thing telling a reader what a keyword will and will not match - a
 * generic "搜索" placeholder would be the same word ten times and would say
 * nothing.
 */
/** 全国销售态势屏 - the situation screen's own copy. */
export const SCREEN_TEXT = {
  title: "市场态势图",
  subtitle: "National Sales Situation Screen",
  deniedTitle: "无法显示态势屏",
  /** Says WHICH gate, without naming permissions a reader cannot act on. */
  deniedDescription:
    "态势屏汇总线索、商机、合同、副驾、交付与回款六个面，需要同时具备客户、商机、交付、线索与副驾五项查看权限。缺少其中任意一项时不做部分展示——少算的全国数字比不展示更糟。",
  home: "平台首页",
  provinceCount: "覆盖省份",
  openDeals: "在跑商机",
  unplacedNote: (n: number) => `${n} 家客户未填省份，计入全国合计但不落图`,
  // 面包屑与下钻
  nation: "全国",
  regionDefault: "默认",
  drillHint: "点击省份下钻 · 右键或点击空白返回",
  backHint: "右键 / 点击空白返回上一级",
  back: "返回上一级",
  // 指标
  metricContract: "合同额",
  metricPipeline: "商机额",
  metricInDelivery: "在交付",
  metricHealth: "健康度",
  // 漏斗
  funnelAccounts: "客户",
  funnelPipeline: "商机",
  funnelContract: "合同",
  funnelDelivery: "在交付",
  noReading: "暂无",
  /** Money units. COPY, not constants - the English locale says 100M, not 亿元. */
  unitYi: "亿元",
  unitWan: "万元",
  unitYuan: "元",
  accountsUnit: (n: number) => `${n} 家`,
  // 六个板块 (D1-D7 的态势切面). 每个板块一个主数字 + 两个副数字。
  panelLeads: "线索供给",
  panelPipeline: "商机储备",
  panelContract: "签约合同",
  panelCopilot: "智能副驾",
  panelDelivery: "交付履约",
  panelCollection: "回款兑现",
  // 线索供给. 「新线索」而非「本期新增」: 线索表的 created_at 没有出现在
  // LeadRecord 上, 按状态取 new 是数据真正支持的口径, 不假造一个时间窗。
  cellLeadsNew: "新线索",
  cellLeadsUnclaimed: "待认领",
  cellLeadConversion: "转商机率",
  // 商机储备. 「均单值」是商机额 / 在跑商机, 由现有数据直接得出。
  cellPipelineValue: "商机金额",
  cellOpenDeals: "在跑商机",
  cellAvgDeal: "均单值",
  // 签约合同
  cellContractValue: "合同额",
  cellWonDeals: "签约数",
  cellWinRate: "赢率",
  // 智能副驾
  cellAdoption: "提案采纳率",
  cellAdoptionSub: (a: number, n: number) => `${a} / ${n} 已采纳 · 近 30 天提案`,
  cellPending: "待裁决队列",
  // 交付履约
  cellInDelivery: "在交付合同额",
  cellProjectsLive: "在建项目",
  cellHealth: "健康度",
  // 回款兑现
  cellCollected: "已回款",
  cellReceivable: "应收余额",
  cellOverdue: "逾期",
  cellWeighted: "加权预测",
  cellOnTime: "里程碑准点",
  cellInfluenced: "影响金额",
  qualExpected: "预期",
  qualLate: "延期",
  adoptionSuffix: "已采纳 · 近 30 天提案",
  chartLeads: "近 12 期新增线索",
  chartSign: "近 12 期签约额",
  chartAdoption: "采纳率 · 近 30 天",
  chartCash: "近 7 期回款率",
  cashCollected: (p: string) => `已回款 ${p}`,
  cashOverdue: (p: string) => `逾期 ${p}`,
  healthLabels: ["健康", "有隐忧", "高风险"],
  healthCentre: "健康占比",
  funnelLeads: "线索",
  funnelCollected: "回款",
  leadsUnit: "条",
  enterFullscreen: "全屏显示",
  exitFullscreen: "退出全屏",
  switchLocale: (to: string): string => (to === "en-US" ? "切换到 English" : "切换到中文"),
  settingsSoon: "设置（暂未开放）",
  periodResolving: "读取时钟中…",
  periodAll: "全部",
  periodYear: (y: number) => `${y} 年度`,
  periodQuarter: (y: number, q: number) => `${y}Q${q}`,
  emptyPeriod: (p: string): string => `${p} 没有记录：换一个统计周期看看`,
  enter: "进入",
  uncovered: "未覆盖",
  viewerRole: "销售运营 · 全国",
  foldTitle: "收起标题",
  unfoldTitle: "展开标题",
  foldRails: "收起两侧",
  unfoldRails: "展开两侧",
  dealsUnit: (n: number) => `${n} 个`,
} as const;

export const TABLE_TOOLBAR_TEXT = {
  accounts: "客户清单",
  opportunities: "商机清单",
  selectedRecords: (n: number) => `已选 ${n} 项`,
  selectRecord: (name: string) => `选择 ${name}`,
  clearSelection: "清除选择",
  campaigns: "\u8425\u9500\u6d3b\u52a8\u6e05\u5355",
  leads: "线索清单",
  quotes: "报价清单",
  reviews: "复盘清单",
  audit: "审计记录",
  divisions: "区域清单",
  org: "组织清单",
  roles: "角色清单",
  permissions: "权限清单",
  members: "成员清单",
  signals: "信号清单",
  searchLabel: "检索",
  resetFilters: "清空筛选",
  /** Beside a narrowed list. Both numbers, because "6 条" alone reads as the
   *  whole list to somebody who has forgotten a filter is on. */
  filteredCount: (n: number, total: number) => `${n} / ${total} 条`,
  noMatch: "没有匹配的记录",
  noMatchWhy: "换个关键词，或把筛选条件放宽。",
} as const;

export const SIGNAL_WORKSPACE_TEXT = {
  manualPromote: "\u786e\u8ba4\u6709\u6548\u5e76\u8f6c\u7ebf\u7d22",
  manualPromotionHint: "\u4eba\u5de5\u786e\u8ba4\u6b64\u4fe1\u606f\u6709\u6548\u5e76\u503c\u5f97\u8ddf\u8fdb\uff0c\u5c06\u4fdd\u7559\u539f\u59cb\u8bc1\u636e\uff0c\u4e0d\u751f\u6210\u81ea\u52a8\u8bc4\u5206\u3002",

  "pending": "\u5f85\u5224\u65ad",
  "all": "\u5168\u90e8\u4fe1\u53f7",
  "processed": "\u5df2\u5904\u7406",
  "register": "\u767b\u8bb0\u4fe1\u53f7",
  "sync": "\u63a2\u67e5\u65b0\u4fe1\u53f7",
  originalLink: "\u539f\u6587\u94fe\u63a5",
  manualSourcePending: "\u4eba\u5de5\u767b\u8bb0\uff0c\u6765\u6e90\u4f9d\u636e\u5f85\u8865\u5145",
  sourcePending: "\u6765\u6e90\u94fe\u63a5\u5f02\u5e38\uff0c\u5f85\u6838\u5b9e",
  acquisition: {
    updated: "\u6700\u8fd1\u66f4\u65b0",
    never: "\u5c1a\u672a\u66f4\u65b0",
    timeBasis: "\u6309\u5b9e\u9645\u91c7\u96c6\u5165\u5e93\u6216\u5b8c\u6210\u68c0\u67e5\u7684\u65f6\u95f4\uff1b\u4e0d\u662f\u516c\u544a\u53d1\u5e03\u65f6\u95f4\u3002",
    states: {
      idle: "\u5df2\u66f4\u65b0", requesting: "\u6b63\u5728\u5b89\u6392\u63a2\u67e5",
      queued: "\u5df2\u5b89\u6392\u66f4\u65b0", running: "\u6b63\u5728\u63a2\u67e5",
      partial: "\u90e8\u5206\u66f4\u65b0\u4e2d", retry: "\u90e8\u5206\u6765\u6e90\u5f85\u91cd\u8bd5",
      blocked: "\u90e8\u5206\u6765\u6e90\u5df2\u6682\u505c", unavailable: "\u6765\u6e90\u72b6\u6001\u6682\u4e0d\u53ef\u8bfb",
      requestFailed: "\u63a2\u67e5\u672a\u542f\u52a8", deferred: "\u7b49\u5f85\u4e0b\u6b21\u63a2\u67e5"
    }
  },
  "search": "\u641c\u7d22\u4e3b\u9898\u3001\u516c\u53f8\u6216\u6458\u8981",
  "allTypes": "\u5168\u90e8\u7c7b\u578b",
  "allAccounts": "\u5168\u90e8\u5ba2\u6237\u72b6\u6001",
  "unmatched": "\u5f85\u5339\u914d\u5ba2\u6237",
  "matched": "\u5df2\u5339\u914d\u5ba2\u6237",
  "empty": "\u6682\u65e0\u5546\u673a\u4fe1\u53f7",
  "emptyHint": "\u53ef\u767b\u8bb0\u62dc\u8bbf\u3001\u63a8\u8350\u6216\u516c\u5f00\u91c7\u8d2d\u4e2d\u53d1\u73b0\u7684\u4fe1\u53f7\uff1b\u786e\u8ba4\u4ef7\u503c\u540e\u518d\u8f6c\u4e3a\u7ebf\u7d22\u3002",
  "filteredEmpty": "\u6ca1\u6709\u7b26\u5408\u6761\u4ef6\u7684\u4fe1\u53f7",
  "filteredEmptyHint": "\u8c03\u6574\u7b5b\u9009\u6761\u4ef6\uff0c\u6216\u67e5\u770b\u5176\u4ed6\u5904\u7406\u72b6\u6001\u3002",
  "feedOff": "\u81ea\u52a8\u91c7\u96c6\u5c1a\u672a\u63a5\u5165\uff0c\u652f\u6301\u767b\u8bb0\u4fe1\u53f7",
  "feedReady": "\u5916\u90e8\u4fe1\u53f7\u6e90\u5df2\u914d\u7f6e\uff0c\u70b9\u51fb\u83b7\u53d6\u65b0\u4fe1\u53f7",
  "feedHint": "\u9875\u9762\u53ea\u8bfb\u53d6\u5df2\u4fdd\u5b58\u7684\u4fe1\u53f7\uff0c\u4e0d\u4f1a\u56e0\u6253\u5f00\u9875\u9762\u89e6\u53d1\u5916\u90e8\u91c7\u96c6\u3002",
  "company": "\u516c\u53f8\u540d\u79f0",
  "account": "\u5339\u914d\u5ba2\u6237",
  "chooseAccount": "\u6682\u4e0d\u5173\u8054\u5ba2\u6237",
  "subject": "\u4fe1\u53f7\u4e3b\u9898",
  "summary": "\u5173\u952e\u4fe1\u606f",
  "sourceUrl": "\u6765\u6e90\u94fe\u63a5\uff08\u53ef\u9009\uff09",
  "detectedAt": "\u53d1\u73b0\u65e5\u671f",
  "deadline": "\u622a\u6b62\u65e5\u671f\uff08\u53ef\u9009\uff09",
  "amount": "\u91c7\u8d2d\u9884\u7b97 \u00b7 \u5143\uff08\u53ef\u9009\uff09",
  "registerHint": "\u767b\u8bb0\u540e\u4fdd\u5b58\u4e3a\u539f\u59cb\u8bc1\u636e\uff0c\u4e0d\u80fd\u8986\u76d6\u4fee\u6539\u3002\u8bf7\u786e\u8ba4\u516c\u53f8\u3001\u4e8b\u4ef6\u3001\u65e5\u671f\u548c\u6765\u6e90\uff1b\u540e\u7eed\u53ef\u5339\u914d\u5ba2\u6237\u3001\u8bc4\u5206\u6216\u5904\u7f6e\u3002",
  "promoteTitle": "\u786e\u8ba4\u8f6c\u4e3a\u7ebf\u7d22",
  "promoteHint": "\u786e\u8ba4\u516c\u53f8\u540d\u79f0\u540e\u751f\u6210\u7ebf\u7d22\uff0c\u4fdd\u7559\u539f\u59cb\u4fe1\u53f7\u4e0e\u8425\u9500\u5f52\u56e0\u3002\u516c\u53f8\u540d\u79f0\u4e0d\u4f1a\u4f7f\u7528\u4e8b\u4ef6\u6807\u9898\u4ee3\u66ff\u3002",
  "promoteConfirm": "\u786e\u8ba4\u751f\u6210\u7ebf\u7d22",
  "promoteNeedsScore": "\u8bf7\u5148\u8bc4\u5206\uff0c\u518d\u8f6c\u4e3a\u7ebf\u7d22",
  "promoteNoPermission": "\u6ca1\u6709\u521b\u5efa\u7ebf\u7d22\u7684\u6743\u9650",
  "promoteSuccess": "\u5df2\u751f\u6210\u7ebf\u7d22\uff0c\u53ef\u524d\u5f80\u7ebf\u7d22\u7ba1\u7406\u7ee7\u7eed\u8ddf\u8fdb\u3002",
  "openLead": "\u67e5\u770b\u7ebf\u7d22",
  "source": "\u67e5\u770b\u539f\u59cb\u6765\u6e90",
  "evidence": "\u6765\u6e90\u4e0e\u8bc4\u5206\u4f9d\u636e",
  "recordedScore": "\u4e0a\u6b21\u4fdd\u5b58\u8bc4\u5206",
  "currentScore": "\u5f53\u524d\u53c2\u8003\u8bc4\u5206",
  "manual": "\u4eba\u5de5\u767b\u8bb0",
  "evidenceMissing": "\u539f\u59cb\u6765\u6e90\u672a\u63d0\u4f9b\u6982\u8981",
  "accountUnavailable": "\u5ba2\u6237\u8d44\u6599\u4e0d\u53ef\u89c1",
  "leadUnavailable": "\u7ebf\u7d22\u8d44\u6599\u4e0d\u53ef\u89c1",
  "completed": "\u5df2\u5904\u7406\uff0c\u4fdd\u7559\u539f\u59cb\u8bc1\u636e",
  "match": "\u5339\u914d\u5ba2\u6237",
  "matchTitle": "\u786e\u8ba4\u5339\u914d\u5ba2\u6237",
  "matchHint": "\u5339\u914d\u662f\u4e1a\u52a1\u5224\u65ad\uff0c\u4e0d\u4fee\u6539\u539f\u59cb\u8bc1\u636e\uff0c\u4e5f\u4e0d\u4f1a\u81ea\u52a8\u53d8\u6210\u91cd\u70b9\u5ba2\u6237\u3002",
  "matchConfirm": "\u786e\u8ba4\u5339\u914d",
  "syncDisabled": "\u5c1a\u672a\u63a5\u5165\u5916\u90e8\u4fe1\u53f7\u6e90\uff0c\u53ef\u5148\u767b\u8bb0\u4e1a\u52a1\u4fe1\u53f7\u3002",
  "saveFailed": "\u64cd\u4f5c\u672a\u5b8c\u6210\uff0c\u8bf7\u68c0\u67e5\u8fde\u63a5\u540e\u91cd\u8bd5\u3002",
  "noneNamed": "\u672a\u6307\u5b9a\u5b9a\u5411\uff1b\u4ecd\u4fdd\u7559\u5168\u90e8\u65b0\u5ba2\u4fe1\u53f7\u3002",
  "ruleHint": "\u6309\u4fe1\u53f7\u7c7b\u578b\u3001\u65f6\u95f4\u8870\u51cf\u4e0e\u5ba2\u6237\u5339\u914d\u8ba1\u7b97\uff1b\u53c2\u8003\u5206\u4e0d\u4ee3\u8868\u4e8b\u5b9e\u5df2\u9a8c\u8bc1\u3002",
  "dataUnavailable": "\u90e8\u5206\u5173\u8054\u8d44\u6599\u8bfb\u53d6\u5931\u8d25\uff0c\u6682\u4e0d\u63d0\u4f9b\u5bf9\u5e94\u9009\u62e9\u6216\u8df3\u8f6c\u3002",
  "companyRequired": "\u8bf7\u786e\u8ba4\u516c\u53f8\u540d\u79f0\uff0c\u4e0d\u80fd\u7528\u4fe1\u53f7\u6807\u9898\u4ee3\u66ff\u3002",
  "inputInvalid": "\u8bf7\u68c0\u67e5\u5fc5\u586b\u9879\u3001\u5b57\u6570\u3001\u65e5\u671f\u3001\u91d1\u989d\u53ca\u6765\u6e90\u94fe\u63a5\u3002",
  "signalChanged": "\u4fe1\u53f7\u5df2\u88ab\u5904\u7406\u6216\u53d1\u751f\u53d8\u5316\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  "syncFailed": "\u83b7\u53d6\u4fe1\u53f7\u5931\u8d25\uff0c\u5df2\u6709\u7ed3\u679c\u4fdd\u7559\uff0c\u53ef\u7a0d\u540e\u91cd\u8bd5\u3002"
} as const;

export const SIGNAL_TEXT = {
  title: "商机信号收件箱",
  description: "不等销售录入，主动发现的商机线索。评分越高越值得先看。",
  columnSubject: "信号",
  columnType: "类型",
  columnScore: "评分",
  columnAccount: "匹配客户",
  columnDetected: "发现时间",
  columnStatus: "状态",
  unmatchedAccount: "新客户",
  unscored: "未评分",
  emptyTitle: "收件箱是空的",
  emptyDescription:
    "外部信号源接入后，发现的商机会出现在这里；也可以手工录入信号。",
  promote: "升级为线索",
  dismiss: "忽略",
  markDuplicate: "判重",
  rescore: "重新评分",
  scoreExplain: (base: number, decay: number, bonus: number) =>
    `类型权重 ${base} × 时效 ${decay.toFixed(2)} + 匹配加成 ${bonus}`,
  // --- Added for the redesigned inbox --------------------------------------
  // Opens with what came in, not with the word "inbox".
  lead: (n: number) => `${n} 条情报待判`,
  // 标题行的标签 (owner, 2026-09-06). Counts of what this page HOLDS, so a
  // badge and the queue beneath it are the same arithmetic.
  dismissWhy: "记下为什么忽略。否则同一条信号下周再进来，没人分得清是看过否掉的，还是根本没看。",
  dismissReason: "原因",
  dismissReasonPick: "选择原因",
  dismissNote: "补充说明",
  dismissNoteRequired: "选了「其他」就必须写清楚",
  dismissNoteOptional: "可留空",
  scoutTitle: "智探判断",
  scoutQuiet: "没有可提的：没有重复，没有能对上的客户，也没有扎堆的公司。",
  scoutDuplicate: (n: number) =>
    n === 0 ? "同一天还有一条同类信号，像是同一件事报了两次" : `${n} 天前还有一条同类信号，像是同一件事报了两次`,
  scoutMatch: (account: string) => `信号里提到了客户档案中的「${account}」`,
  scoutMatchAccept: "匹配到这家",
  scoutClusters: "扎堆的公司",
  scoutCluster: (subject: string, n: number, kinds: number) =>
    `${subject}：${n} 条待判信号，${kinds} 种类型——一条线，不是 ${n} 件事`,
  tagSignals: (n: number) => `${n} 条情报待判`,
  tagNamed: (n: number) => `${n} 条命名客户`,
  tagStale: (n: number) => `${n} 条已衰减`,
  tagLeads: (n: number) => `${n} 条线索`,
  leadNamed: (n: number) => `其中 ${n} 条来自命名客户`,
  leadNone: "暂无待判情报",

  // The two lines of enquiry (ADR-016). Aim decides what to read first, never
  // what is allowed in - so the untargeted group is shown, not hidden.
  groupNamed: "命名客户线",
  groupNamedWhy: "战略客户清单上的公司，持续盯招标、人事、投资。",
  groupDomain: "业务领域线",
  groupDomainWhy: "我们产品能覆盖的标的类型。名单外的新客户从这里进来。",
  groupNone: "未定向",
  groupNoneWhy: "早于定向挖掘的历史信号，保留原样、不回填。",

  // The score, taken apart. It was a bare number until now.
  breakdown: "评分构成",
  bdBase: "类型权重",
  bdDecay: "时效",
  bdBonus: "匹配加成",
  bdAge: "已过天数",
  stale: "评分已过期",
  staleCount: (n: number) => `${n} 条评分已过期，重新评分可对齐`,
  staleWhy: (stored: number, now: number) =>
    `入库时 ${stored} 分，按今天的时效重算是 ${now} 分。评分会随时间衰减，重新评分即可对齐。`,
  detectedOn: (d: string, src: string) => `发现于 ${d} · ${src}`,

  // --- The three-line row --------------------------------------------------
  // Each line reads left to right: what it is, then how it is judged.

  // L1 right - the verdict. A VERBALISATION OF THE SAME SCORE the ring draws,
  // off the same confidenceTone thresholds, so the badge and the arc cannot
  // disagree. The ring says how much, the badge says so what.
  verdictStrong: "强烈推荐",
  verdictWorth: "值得一看",
  verdictLater: "可延后",
  verdictUnknown: "待评分",

  // L2 left - why it scored what it scored. This was buried in the drawer,
  // which made the ring a number nobody could check without a click.
  // L2 right - the objective readings. Deadline and budget live in `payload`,
  // which is untyped and empty in every row today, so the fallback is the two
  // facts that always exist: how old it is, and whether it has drifted.
  fieldDeadline: (d: string) => `截止 ${d}`,
  fieldAmount: (a: string) => `额度 ${a}`,
  fieldAge: (n: number) => `${n} 天前`,
  fieldDrift: (n: number) => `已降 ${n} 分`,

  // L2 left - the project in a sentence. There is no summary field on the
  // record and `payload` is empty on every row today, so this is read
  // defensively and says so plainly when it comes up empty. An absent summary
  // that renders as a blank line teaches a reader that the row is thin; one
  // that says it could not be fetched teaches them the ingestion is.
  summaryUnavailable: "概要信息无法获取",

  // The drawer.
  scoreMethod: "评分方式",

  // L3 right.
  expand: "展开",
  collapse: "收起",
  rowMenu: "更多操作",
  groupCount: (n: number) => `${n} 条`,
  noPermission: "没有处置权限",
  noRescorePermission: "没有重新评分权限",
} as const;

/**
 * Keyed by SignalType rather than by string.
 *
 * It was a Record<string, string>, which meant adding a type without a label
 * compiled fine and rendered the raw key on screen - which is exactly what
 * happened when tender and compliance arrived (ADR-016). Now the omission is a
 * compile error.
 */
export const SIGNAL_TYPE_LABEL: Record<SignalType, string> = {
  tender: "招标公示",
  compliance: "政策合规",
  intent: "购买意向",
  hiring: "招聘扩张",
  funding: "融资",
  tech_change: "技术变更",
  engagement: "内容互动",
  referral: "转介绍",
  other: "其他",
};

export const SIGNAL_STATUS_LABEL: Record<string, string> = {
  new: "待评分",
  scored: "已评分",
  promoted: "已升级",
  dismissed: "已忽略",
  duplicate: "重复",
};

export const COPILOT_TEXT = {
  title: "\u667a\u80fd\u5de5\u4f5c\u53f0",
  description: "问它下一步该做什么。它给出的是建议动作，采纳之后才会执行。",
  placeholder: "例如：这个季度哪些商机最该盯？华东零售集团下一步该找谁？",
  submit: "发送",
  thinking: "正在思考",
  proposalsFromTurn: (n: number) => `本轮提出了 ${n} 条建议动作，待你裁决`,
  droppedProposals: (n: number) =>
    `另有 ${n} 条建议未记录：当前档位不含「助手主动建议」能力`,
  capabilitiesUsed: (names: string) => `调用了外部能力：${names}`,
  truncated: "本轮工具调用已达上限，回答基于已获取的信息",
  errorPrefix: "助手无法作答：",
  errorNotConfigured: "模型平面尚未接入（需要运营侧完成注册与授权）",
  errorNoGrant: "本产品在模型平面上还没有被授权",
  errorQuota: "模型用量配额已耗尽",
  errorTurnQuota: "本工作区的参谋对话轮次配额已用完",
  errorTooMuch: "这次要读的材料超出了模型一次能处理的量，缩小范围后再试",
  errorTimeout: "模型这次用时过长，已停止生成，请稍后重试",
  errorGeneric: "请稍后重试；持续失败请联系运营",
  errorInProgress: "\u5f53\u524d\u4f1a\u8bdd\u4ecd\u5728\u5904\u7406\uff0c\u8bf7\u7b49\u5f85\u5b8c\u6210\u540e\u518d\u8bd5\u3002",
  errorInvalidRetry: "\u8be5\u95ee\u9898\u5df2\u56de\u7b54\u6216\u4f1a\u8bdd\u5df2\u53d8\u5316\uff0c\u8bf7\u5237\u65b0\u67e5\u770b\u8bb0\u5f55\u6216\u5f00\u542f\u65b0\u5bf9\u8bdd\u3002",
  recoveryHint: "\u95ee\u9898\u5df2\u4fdd\u5b58\u3002\u539f\u6587\u91cd\u8bd5\u4f1a\u7ee7\u7eed\u5f53\u524d\u95ee\u9898\uff1b\u6a21\u578b\u91cd\u8bd5\u4ecd\u53ef\u80fd\u4ea7\u751f\u7528\u91cf\u3002",
  newSession: "新对话",
  contextUnavailable: "\u5f53\u524d\u5ba2\u6237\u6216\u5546\u673a\u4e0d\u53ef\u8bbf\u95ee\uff0c\u8bf7\u8fd4\u56de\u8be6\u60c5\u9875\u91cd\u65b0\u6253\u5f00\u52a9\u624b",
  history: "\u5386\u53f2\u5bf9\u8bdd",
  you: "\u6211",
  assistant: "\u667a\u80fd\u52a9\u624b",
  starters: ["\u6839\u636e\u5df2\u6709\u8bb0\u5f55\uff0c\u5206\u6790\u5f53\u524d\u98ce\u9669\u548c\u7f3a\u5931\u4fe1\u606f", "\u7ed9\u51fa\u6700\u503c\u5f97\u4f18\u5148\u63a8\u8fdb\u7684\u4e09\u4e2a\u884c\u52a8\uff0c\u8bf4\u660e\u4f9d\u636e", "\u5e2e\u6211\u51c6\u5907\u4e0b\u6b21\u5ba2\u6237\u6c9f\u901a\u7684\u95ee\u9898\u6e05\u5355"],
} as const;

export const PLAYBOOK_TEXT = {
  title: "作战剧本",
  description:
    "助手回答时会引用这些剧本。放在这里是为了让它们可被看见、被质疑、被修订——你不同意某个回答时，能找到产生它的那句话。",
  emptyTitle: "还没有剧本",
  emptyDescription:
    "剧本是本工作区自己写的做法。没有剧本时，助手只依据数据回答。",
  version: "版本",
  grounding: (n: number) => `每轮对话最多引用 ${n} 条与主题相关的剧本`,
} as const;

export const PLAYBOOK_SCOPE_LABEL: Record<string, string> = {
  strategy: "战略",
  planning: "目标",
  campaign: "\u8425\u9500\u6d3b\u52a8",
  account: "客户",
  signal: "信号",
  pipeline: "商机",
  delivery: "交付",
  copilot: "通用",
};

export const ACCOUNT_OVERVIEW_TEXT = {
  overdueCommitments: (n: number) => `${n} \u9879\u627f\u8bfa\u903e\u671f`,
  columnContacts: "\u8054\u7cfb\u4eba",
  columnOpportunities: "\u5546\u673a",
  columnCondition: "\u8ddf\u8fdb\u4e0e\u5173\u6ce8",
  industry: "\u884c\u4e1a",
  health: "\u5065\u5eb7\u5ea6",
  noContacts: "0 \u4eba \u00b7 \u672a\u767b\u8bb0\u8054\u7cfb\u4eba",
  contactsUnavailable: "\u8054\u7cfb\u4eba\u6682\u4e0d\u53ef\u7528",
  statusUnavailable: "\u72b6\u6001\u6682\u4e0d\u53ef\u7528",
} as const;

export const ACCOUNT_TEXT = {
  tagTotal: (n: number) => `${n} 家客户`,
  tagAtRisk: (n: number) => `${n} 家健康度告警`,
  tagOverdue: (n: number) => `${n} 家跟进逾期`,
  tagCompletable: (n: number) => `${n} 家资料可补全`,
  // The fact that used to be a board card, now beside the customer it is about.
  buyerUnreachable: "决策人未触达",
  title: "客户管理",
  // The headline. The ordering is a product decision - sickest first, never
  // alphabetical - and a claim the page has to make out loud, because a reader
  // who does not know it reads the top of the list as "most important".
  lead: (n: number) => `${n} 家客户在管`,
  leadOverdue: (n: number) => `${n} 条承诺已逾期，先处理它们`,
  leadAtRisk: (n: number) => `${n} 家健康度低于 60，已排在最前`,
  leadOrder: "按健康度升序排列，病得最重的排最前；未评估的排在最后。",
  description:
    "健康度是派生值，随源数据重算；它用于排序和预警，不作为任何业务判断的唯一依据。",
  columnName: "客户",
  // Two merged headers (2026-09-04), same reasoning as PIPELINE_TEXT:
  // industry and segment are both how this customer is FILED, health and
  // status are both what CONDITION it is in. The name cell beside them
  // already runs two lines, so stacking costs no row height.
  columnIndustrySegment: "行业 / 细分",
  columnOwner: "负责人",
  columnHealthStatus: "健康度 / 状态",
  unscored: "未评估",
  emptyTitle: "还没有客户",
  emptyDescription: "线索转化或手工录入后，客户会出现在这里。",
  rowCount: (n: number) => `${n} 家客户`,
  searchHint: "客户、编号或行业",
  filterLevel: "客户级别",
  filterAllLevels: "全部级别",
  filterHealth: "健康度",
  filterAllHealth: "全部健康度",
  healthBand: { good: "健康 (70+)", warn: "关注 (40-69)", bad: "风险 (<40)", unscored: "未评分" } as Record<"good" | "warn" | "bad" | "unscored", string>,
  levelOf: (name: string) => `客户级别：${name}`,

  // The action column. Both verbs are always listed; the one the member may not
  // use is disabled with the reason, not hidden - a menu whose contents change
  // with the viewer teaches nobody what the product can do.
  // The way back. A detail page reached from a list owes the reader the list -
  // it is the most common next action, and with the board gone the shell no
  // longer offers it.
  // The theatre command post. This page is not a record card - it is where a
  // multi-year relationship is commanded from, and its two new blocks are the
  // two things it could not previously say: what is being fought here, and
  // what to do next.
  roster: "阵地清单",
  rosterNoDeals: "没有在办商机",
  rosterNoProjects: "没有交付项目",
  // header 第二行, 跟 ACC-0001 并列 (owner, 2026-09-20: 死死记住设计文件 -
  // mockup 原话: `<span>销售负责人 王涛</span>`, 纯文本, 不是按钮, 不在
  // 单位信息卡片里). 之前把这个字段错放进了单位信息的 DetailList, 用的还是
  // "负责人"这个通用词 - mockup 自己解释了为什么要叫"销售负责人": 客户联系人
  // 里也有真人姓名, 光说"负责人"分不清是对方的人还是我方的人。
  headerOwner: (name: string) => `销售负责人 ${name}`,
  collaboratorsLine: (names: readonly string[]) => `协作人 ${names.join("、")}`,
  dossier: "战区档案",
  dossierOwner: "负责人",
  dossierIndustry: "行业",
  dossierRegion: "区域",
  dossierContacts: "联系人",
  dossierCoaches: "已建内线",
  dossierBlockers: "有阻力",
  dossierUnreachable: "决策人未触达",
  plan: "战区作战方案",
  planWhy:
    "关系层面的下一步，不是某一单怎么推——那属于阵地。智能体提议，你裁决。",
  planEmpty: "暂无待裁决的方案",
  planEmptyWhy:
    "没有提案时不是没有问题，是还没有人问。向参谋提问会产出建议动作。",
  planCounselorOverview: "参谋能力概览",
  planSilentCaps: (n: number) => `其余 ${n} 项暂无提案`,
  planCounselorCount: (n: number) => `${n} 项参谋能力`,
  planProposalSummary: (n: number) =>
    `共 ${n} 条待裁决提案，已在右侧副驾面板展示`,
  planMemo: "随手记",
  planMemoPlaceholder:
    "在这里记录对该客户的直觉、备忘、策略想法...",

  // 单位信息 (owner, 2026-09-18: 客户详情页重排): 上级 + 下级，同一张图的两半。
  // 上级/下级的编辑现在都在 org-relations-editor.tsx (挂在"编辑单位信息"
  // 抽屉里) - 这张只读卡片只用 orgUnitChildren 显示计数。从 accountRows 按
  // parentId 过滤即可，不需要新的读接口。
  orgUnitTitle: "单位信息",
  orgUnitWhy: "这家客户在集团结构里的位置——谁在它上面，谁挂在它下面。",
  orgUnitChildren: (n: number) => `下级单位（${n}）`,
  // 行业/区域从 header 搬过来 (owner, 2026-09-20: 严格按照设计实施) - 这些是
  // 客户固有属性，属于栏1的档案，不是 header 该扛的身份识别信息。
  orgUnitIndustry: "行业",
  orgUnitRegion: "区域",
  orgUnitScale: "规模",
  orgUnitNature: "性质",
  orgUnitType: "类型",
  // 更多资料 (YC-021 L1: 字段可读可改) - 设计图卡面只放五项, 其余收在这里,
  // 跟"下级单位"同一种展开方式。
  orgUnitMore: "更多资料",
  orgUnitProvince: "省份",
  orgUnitCreditCode: "信用代码",
  orgUnitWebsite: "官网",
  orgUnitEmployees: "员工数",
  orgUnitNotFilled: "未填写",

  // 决策链图谱弹窗：同一份 coverage/people 数据的图形化视图，不是新的读——
  // 缺失的角色直接来自 coverage.missing，不是编出来的「未识别」占位。
  graphTitle: "决策链图谱",
  graphWhy: (dealName: string) => `「${dealName}」的决策链——若商机未单独定义，展示客户级默认决策链`,
  graphMissingRole: "缺失，未识别到人",
  graphUnreachable: "经济决策人未触达",
  graphOpen: "查看决策链图谱",
  // 关系图例的两条 (owner, 2026-09-21: 人际及利益博弈关系) - 线的图例, 跟
  // 上面角色(点)的图例分开列。
  graphRelationConnected: "有关系记录",
  graphRelationOpposed: "对立关系",

  // 全链条内容的四个分区（商机/交付项目/回款/跟进记录），复用 AnalysisTabs。
  lifecycleDeals: "商机",
  lifecycleProjects: "交付项目",
  lifecycleRevenue: "回款",
  lifecycleInteractions: "跟进记录",
  lifecycleNoMilestones: "还没有里程碑",
  lifecycleNoInstalments: "还没有回款计划",
  lifecycleMilestonesFailed: "这个项目的里程碑没读到——不是没有，刷新再看",
  lifecycleOverdueTotal: (n: number, amount: string) => `逾期 ${n} 笔 · ${amount}`,
  // 应收总览: summarizeCollections() 早就在算 planned/collected (projectView()
  // 已经把它读出来给了页面, 只是没接到这张卡上) - 待回款 = planned - collected,
  // 两个真实 Money 相减, 不是新造的数。多个项目、货币不同时不硬加总, 宁可不
  // 显示这行, 也不把不同币种的数字加在一起充当一个总数。
  lifecycleRevenueOverview: "应收总览",
  // 商机卡跳到自己那条决策链 (owner, 2026-09-20: mockup 每张商机卡都有一个
  // "本商机的决策链"链接) - 真实数据里每个开放商机本来就有自己的一条链
  // (decisionChainsByOpportunity), 不是 mockup demo 里"没单独定义就读企业
  // 默认"那种回退, 所以措辞直接是"查看", 不用"未单独定义"这类免责声明。
  lifecycleViewChain: "查看本商机的决策链",
  lifecycleStalledDays: (n: number) => `停留 ${n} 天`,

  backToList: "客户管理",
  openAccount: "打开客户",
  recompute: "重算健康度",
  recomputeHint: "按当前源数据重新计算，结果立即写回",
  recomputeDenied: "没有重算健康度的权限",
  recomputedTitle: "健康度已重算",
  recomputedOn: (name: string, score: number | null) =>
    score === null ? `${name}:数据不足，仍为未评估` : `${name}:${score} 分`,
  recomputeFailed: "重算失败",

  batchCompleteBanner: (n: number) =>
    `${n} 家客户资料数据能推出来，可以批量补齐`,
  batchCompleteLink: "去处理",

  contactsTitle: "联系人",
  contactsWhy:
    "客户内部的人，以及每个人对这笔生意是什么角色。上面那张决策链图和首页的「决策人未触达」都是从这里的角色算出来的。",
  contactsNone: "还没有联系人",
  contactsNoneWhy: "先把见过的人记下来，决策链才有东西可算。",
  contactName: "姓名",
  contactTitle: "职务",
  contactDepartment: "部门",
  contactRole: "决策角色",
  contactInfluence: "影响力 0-100",
  // incr/0024. 手机排在最前:决策链上真正会被用到的是它。
  contactFormTitle: (name: string) => `联系人 · ${name}`,
  contactFormWhy:
    "这个人是谁、在哪个部门、怎么联系得上。他在某一单里扮演什么角色,在那一单的页面上定。",
  contactMobile: "手机",
  contactEmail: "邮箱",
  contactWechat: "微信",
  // 邮箱/微信 presence 列的表头 (owner, 2026-09-20: 设计图严格对齐).
  contactChannels: "联系方式",
  contactStatus: "状态",
  // 同类对标 (YC-021 L5): a percentile only with enough peers, else why not.
  benchmark: (b: PeerBenchmark): string =>
    b.kind === "ok"
      ? `同行业同规模 ${b.peers} 家客户中，健康度高于 ${b.percentile}% 的客户（按各自最近一次评估）`
      : b.kind === "thin"
        ? `同行业同规模只有 ${b.peers} 家有健康分，不足 ${b.needed} 家，不给分位`
        : b.kind === "unclassified"
          ? `未设置${b.missing.map((m) => (m === "industry" ? "行业" : "规模")).join("和")}，没有可对标的同类客户`
          : "还没有健康分，无法对标",
  contactStatusLabel: {
    active: "在职",
    left: "已离职",
    invalid: "信息作废",
  } as Record<string, string>,
  contactEditing: "编辑谁",
  contactNew: "新建联系人",
  // 卡头按钮, 比 contactNew 短 (owner, 2026-09-20: mockup 原话 "+ 新增").
  contactAddButton: "+ 新增",
  contactSave: "保存联系人",
  contactViewDetail: "查看详情",
  contactSaved: "已保存",
  contactsDenied: "你没有维护联系人的权限",
  // The owner is a raw subject id and is rendered as one. There is no display
  // name on the record to resolve it against; dressing a machine string as a
  // person is how a UUID ends up in front of someone who then does not chase it.
  ownerNone: "未指派",
  // 只做 aria-label/tooltip 用 (owner, 2026-09-21: 联系人数量简化为一个数字，
  // tag 放到标题后面) - 卡头的数字标签本身只显示 contacts.length 这一个
  // 数, 这句完整的话挪到无障碍朗读/hover 上, 不在屏幕上常驻。
  contactCount: (n: number) => `${n} 位联系人`,
  // 联系人截断 (owner, 2026-09-20: 联系人截断+排序四元组) - 栏1 只有 18rem
  // 宽, 一张全量表格在这里比一句"还有几位"更占地方。
  contactsShowAll: (n: number) => `查看全部（${n}）位联系人`,
  contactsCollapse: "收起",
  // 精准显示最近联系天数 (owner, 2026-09-21: "90天内有跟进"表达很差，应该
  // 精准显示（nn天）前联系，非常简短显示; 补充: tag 显示只有（nn天），不要
  // 啰嗦，全是同样的字很难看) - tag 本身只放数字+"天", 不带"前"/"联系"这类
  // 每一行都重复的字; 完整的那句话("某某在12天前联系")挪进 tooltip, 见
  // contactRecencyTooltip。
  contactRecencyDays: (days: number) => `${days} 天`,
  contactRecencyTooltip: (name: string, days: number) => `${name} 在 ${days} 天前联系`,
  contactRecencyUnrecorded: "未联系",
  contactRecencyTooltipUnrecorded: (name: string) => `${name} 还没有联系记录`,
  // header 的商机数量维度 (owner, 2026-09-20: 严格按照设计实施) - 圆圈里的
  // 数字之外，还要有一句"N 个进行中"。
  openDealsCount: (n: number) => `${n} 个进行中`,
} as const;

export const ACCOUNT_STATUS_LABEL: Record<string, string> = {
  prospect: "潜在",
  active: "活跃",
  dormant: "沉睡",
  churned: "流失",
};

/** 阵地清单「合同」tab (incr/0076, L4 批一, owner 2026-09-22: 单卡)。 */
export const CONTRACT_TEXT = {
  assetOverview: "\u5b58\u91cf\u6982\u51b5",
  renewalHistory: "\u7eed\u7ea6\u8bb0\u5f55",
  tab: "合同",
  empty: "还没有登记合同",
  // 三分法 (设计 Q2.3): 权限不足 / 读失败 / 确实没有, 各是各的话。
  readFailed: "合同读取失败，稍后刷新重试——这不代表这家没有合同",
  add: "录入合同",
  edit: "编辑",
  addLine: "添加明细",
  removeLine: "移除",
  removeContract: "删除合同",
  removeContractConsequence: "这份草稿合同和它的明细会被删除，不可恢复。",
  removeConsequence: "这条明细会从合同里删掉，已购态随之更新。",
  drawerCreate: "录入合同",
  drawerEdit: "编辑合同",
  drawerLine: "合同明细",
  save: "保存",
  saved: "已保存",
  removed: "已移除",
  fieldNo: "合同编号",
  fieldNoFrozen: "编号登记后不能改",
  fieldName: "合同名称",
  fieldStatus: "状态",
  fieldAmount: "合同金额",
  fieldCurrency: "币种",
  fieldTermStart: "起始日",
  fieldTermEnd: "到期日",
  fieldNotice: "通知期（天）",
  fieldSigned: "签署日",
  fieldDeal: "来源商机",
  fieldDealNone: "不关联",
  fieldDealFrozen: "来源商机登记后不能改",
  fieldProduct: "产品",
  fieldQty: "数量",
  fieldUnitPrice: "单价",
  fieldLineEnd: "明细到期日（留空＝随合同）",
  statusDraft: "草稿",
  statusActive: "生效",
  statusTerminated: "已终止",
  phaseDraft: "草稿",
  phasePending: "未开始",
  phaseInForce: "生效中",
  phaseLapsed: "已到期未续",
  phaseTerminated: "已终止",
  // L4 批二: 续约世系与续约事件 (incr/0078)
  phaseRenewed: "已续约",
  renew: "续约",
  drawerRenew: "续约为新合同",
  renewHint: (no: string) => `新合同记为 ${no} 的续约。一份合同只能续约一次，登记后不能改指。`,
  renewedFrom: (no: string) => `续自 ${no}`,
  renewedTo: (no: string) => `已续为 ${no}`,
  // 续约风险评分 (YC-021 L4, owner 2026-09-24: 规则分级 高/中/低).
  renewalRisk: (level: RenewalRiskLevel) => `续约风险 ${level === "high" ? "高" : level === "medium" ? "中" : "低"}`,
  renewalRiskNone: "没有命中任何风险信号",
  linesHeading: "合同明细",
  renewalRiskBasis: (b: RenewalRiskBasis): string => {
    switch (b.code) {
      case "notice_passed":
        return `通知截止已过 ${b.days} 天，没有在办的续约商机（+3）`;
      case "in_window":
        return `距通知截止还有 ${b.days} 天，已进续约窗口，没有在办的续约商机（+2）`;
      case "delivery_red":
        return `交付项目「${b.project}」红灯（+2）`;
      case "delivery_amber":
        return `交付项目「${b.project}」黄灯（+1）`;
      case "revenue_overdue":
        return `${b.count} 笔回款逾期（+1）`;
      case "quiet":
        return b.days < 0 ? "从没有接触记录（+1）" : `${b.days} 天没有接触记录（+1）`;
      case "prior_downgrade":
        return "上一份合同续约时降级（+1）";
      case "renewal_deal_open":
        return "已有在办的续约商机，通知期不计分";
    }
  },
  // 续约世系 (YC-021 L4): the whole chain, so a third-year contract reads as one.
  lineage: (position: number, total: number, chain: readonly string[]) =>
    `续约链 第 ${position}/${total} 份 · ${chain.join(" → ")}`,
  recordOutcome: "记录结果",
  drawerOutcome: "记录续约结果",
  fieldOutcome: "结果",
  outcomeLost: "流失（不再续约）",
  outcomeDowngraded: "降级续约",
  fieldReason: "原因",
  outcomeAppendOnly: "续约记录只能追加，保存后不能修改或删除；更正请再记一条。",
  eventRenewed: (no: string) => `续约为 ${no}`,
  eventDowngraded: "降级续约",
  eventLost: "流失",
  term: (start: string, end: string) => `${start} 至 ${end}`,
  termOpen: "期限未定",
  daysLeft: (n: number) => `${n} 天后到期`,
  noticeBy: (d: string) => `${d} 前须通知`,
  lineTotal: "明细合计",
  noLines: "还没有明细",
  lineUntil: (d: string) => `至 ${d}`,
  revenueTitle: "存量收入",
  revenueHint: "年化合同额按生效合同各自期限折算到一年；产品目录未区分订阅与一次性，故不称 ARR",
  revenueAnnualized: (n: number) => `年化合同额（生效中 ${n} 份）`,
  revenueLifetime: (n: number) => `历史合同总额（共 ${n} 份）`,
  revenueUnpriced: (n: number) => `另有 ${n} 份已签合同未填金额，未计入`,
  revenueNone: "还没有已签且填了金额的合同",
  ownedTitle: "已购态",
  ownedHint: "生效合同上未到期的明细",
  ownedEmpty: "当下没有在用的产品",
  // L4 批六: 白地 = 可售 − 已购态。目录读不到时说「未知」, 不说「全是白地」。
  whitespaceTitle: "白地",
  whitespaceHint: "在售、这家当下还没在用的产品；增购推荐由每日巡检按同行业已购率提出，进作战方案裁决",
  whitespaceUnknown: "产品目录读取失败或没有在售产品，白地未知——这不代表这家什么都没买，也不代表都能卖",
  whitespaceNone: "在售产品这家都在用了",
  qty: (n: string) => `× ${n}`,
  unknownProduct: "（目录中已不存在）",
} as const;

/** 每个板块自己的「⋮」菜单 (owner, 2026-09-23: 按需各板块一个, 至少查看、编辑)。
 *  没有去处的项灰显并说明原因, 不隐藏。 */
export const PANEL_MENU_TEXT = {
  view: "查看",
  edit: "编辑",
  noEditRight: "你没有编辑这块内容的权限",
  derived: "分数由规则自动算出，不能直接编辑；可以用「重新评估」按当前数据重算",
  noListPage: "这类记录还没有单独的列表页",
  noEntryHere: "这个 tab 在这里没有录入入口",
  useViewSwitch: "用标题行的「表格 / 图谱」切换查看",
  noChain: "还没有开放商机，没有决策链可看",
} as const;

/** 板块收起后的一行重点 (owner, 2026-09-23: 彻底收起 + 一行重点)。
 *  只说收起后仍需关注的事; 没有要关注的就不显示这一行。 */
export const COLLAPSE_TEXT = {
  contactsCold: (n: number) => `${n} 位联系人久未接触`,
  chainsUnreached: (n: number) => `${n} 个商机的经济决策人未触达`,
  gaps: (n: number) => `${n} 项档案待补`,
  health: (score: number) => `健康 ${score}`,
  concern: (text: string) => `首要问题：${text}`,
  dealsOpen: (n: number) => `${n} 个开放商机`,
  revenueOverdue: (n: number) => `${n} 笔回款逾期`,
  contractDue: (days: number) => `合同 ${days} 天后到期`,
  contractLapsed: "有合同已到期未续",
  planPending: (n: number) => `${n} 条待裁决提案`,
  // 规范: 没有警示时也要有一行关键信息, 不留空 (owner, 2026-09-23)。
  planNone: "暂无待裁决提案",
  contactsAllWarm: (n: number) => `${n} 位联系人，近期都有接触`,
  contactsNone: "还没有联系人",
  chainsAllReachable: (n: number) => `${n} 条决策链，经济决策人均可触达`,
  chainsNone: "没有开放商机，暂无决策链",
  chainDetail: (covered: number, total: number, reachable: boolean) =>
    `覆盖 ${covered}/${total} 个角色 · ${reachable ? "经济决策人可触达" : "经济决策人未触达"}`,
  rosterQuiet: "暂无开放商机、逾期回款或临期合同",
  conflictsPending: (n: number) => `${n} 处说法待确认`,
  separator: " · ",
  // 收起摘要行前统一挂 AI 图标 (owner, 2026-09-23), 悬停注明实际来源。
  aiHint: "智能助手按当前数据归纳；本行由规则按当前数据算出",
} as const;

/** 说法核对 (L2 批七 b, owner 2026-09-22: 手动按钮 / 复用提案 / 最近 20 条同一事实)。 */
export const CONSISTENCY_TEXT = {
  button: "核对说法",
  checking: "参谋在逐条比对说法，约需半分钟到两分钟…",
  never: "还没核对过这家的跟进说法是否一致",
  checkedOn: (d: string) => `${d} 核对过最近的跟进，没有发现说法不一致`,
  pending: (n: number) => `发现 ${n} 处疑似说法不一致，待你确认`,
  found: (n: number) => `发现 ${n} 处疑似说法不一致，已进裁决队列`,
  clean: (n: number) => `核对了最近 ${n} 条跟进，没有发现说法不一致`,
  tooFew: "跟进记录少于两条，没有可比的说法",
  // Same notes as last time: the earlier answer, no new model call (incr/0083).
  unchanged: (n: number) =>
    n > 0 ? `跟进没有变化，沿用上次核对：${n} 处疑似不一致已在裁决队列` : "跟进没有变化，沿用上次核对：没有发现说法不一致",
  modelMark: "模型推断 · 疑似冲突",
  modelHint: "模型比较两条跟进原文得出，原文摘句已逐字核验；是否真的冲突由你确认。",
  decide: "去裁决队列确认",
  quote: (q: string) => `「${q}」`,
} as const;

export const CONSISTENCY_ERROR: Record<string, string> = {
  snapshot_session_denied: "\u5206\u6790\u9700\u8981\u57fa\u4e8e\u5f53\u524d\u8d44\u6599\u91cd\u65b0\u5f00\u59cb\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  member_token_required: "\u767b\u5f55\u72b6\u6001\u9700\u8981\u66f4\u65b0\uff0c\u8bf7\u91cd\u65b0\u767b\u5f55\u540e\u7ee7\u7eed\u3002",
  invalid_retry: "\u8be5\u95ee\u9898\u5df2\u56de\u7b54\u6216\u4f1a\u8bdd\u5df2\u53d8\u5316\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  turn_in_progress: "\u5f53\u524d\u4f1a\u8bdd\u4ecd\u5728\u5904\u7406\uff0c\u8bf7\u7b49\u5f85\u5b8c\u6210\u3002",

  ...GATE_ERROR,
  no_active_tenant: "当前工作区没有接入平台租户，暂时不能调用模型",
  not_found: "客户不存在，或不属于当前工作区",
  quota_exceeded: "本工作区的副驾调用额度已用完",
  empty_question: "核对请求为空",
  tenant_required: "当前工作区没有接入平台租户，暂时不能调用模型",
  turn_failed: "这次核对没完成（模型暂不可用），稍后再试——这不代表没有冲突",
  advisor_not_admitted: "平台暂未放行本工作区的参谋调用，这次没有核对",
  unknown: "这次核对没完成，稍后再试——这不代表没有冲突",
};

/** 证据新鲜度 (L2 批七, owner 2026-09-22: 所有判断都标)。 */
export const EVIDENCE_TEXT = {
  stale: (days: number) => `这条判断依据的是 ${days} 天前的事实`,
  staleHint: "规则算出：这条判断引用的最新证据已超过时效阈值（跟进 60 天、承诺 90 天）。",
} as const;

/** 会前准备 (L6 批五): 与会人由人勾选, 不读日历。 */
export const MEETING_TEXT = {
  open: "会前准备",
  title: "会前准备",
  pickHint: "勾选这次会到场的人。系统不读你的日历，与会人由你选。",
  pickedNote: "与会人是你刚才勾选的，不是系统识别的。",
  build: "生成准备包",
  repick: "重新选人",
  noContacts: "这家客户还没有联系人，先去联系人卡片里加。",
  attendees: "谁会到场",
  noRole: "未在任何开放商机的决策链里",
  commitments: "答应了还没做的",
  commitmentsNone: "没有逾期、错过或 14 天内到期的承诺。",
  missed: "已错过",
  overdue: (n: number) => `逾期 ${n} 天`,
  dueIn: (n: number) => `${n} 天后到期`,
  money: "悬着的钱",
  moneyNone: "没有逾期或 30 天内到期的回款。",
  moneyOverdue: "逾期",
  conclusion: "这次该拿什么结论",
  health: (score: number) => `健康分 ${score}`,
  healthUnavailable: "健康分当前不可用。",
  proposalsNone: "没有待裁决的提案。",
  partRefused: "你没有查看这部分的权限，或当前档位不含。",
  partFailed: "这部分读取失败，稍后重试——这不代表没有内容。",
} as const;

export const MEETING_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  attendees_required: "至少勾选一位与会人",
  currency_mismatch: "回款币种与计划不一致",
  not_found: "客户不存在，或不属于当前工作区",
};

/** 采纳后成效回看 (L6 批四, owner 2026-09-22: 只列事实不显示分数)。 */
export const OUTCOME_TEXT = {
  title: "采纳后回看",
  // 列的是"之后发生了什么", 不是"因此发生了什么"。
  notCausation: "采纳之后 14 天内这家客户发生的事实。是时间上的先后，不代表因果。",
  acceptedOn: (d: string) => `${d} 采纳`,
  windowOpen: (end: string) => `观察中，至 ${end}`,
  nothingFollowed: "14 天内暂无后续动作：没有阶段推进、没有跟进记录、没有承诺到期。",
  readFailed: "后续记录读取失败，稍后刷新重试——这不代表没有后续。",
  deal: "商机",
  stageMove: (from: string, to: string) => (from ? `${from} → ${to}` : `进入 ${to}`),
  met: "承诺兑现",
  missed: "承诺错过",
  // incr/0079: the RECORDED score either side of the decision.
  health: (before: number | null, after: number | null) =>
    before === null
      ? after === null
        ? "健康分：这段时间还没有记录"
        : `健康分：采纳时还没有记录，现在 ${after}`
      : after === null || after === before
        ? `健康分：${before}，没有变化`
        : `健康分：采纳时 ${before} → ${after}（${after > before ? "+" : ""}${after - before}）`,
} as const;

export const DELIVERY_TEXT = {
  newProject: "新建项目",
  newInstalment: "新增回款期次",
  instalmentWhy: "把一笔要收的钱排进项目的回款计划：哪个项目、由哪个里程碑放行、多少钱、哪天到期。新增的一期先是计划状态。",
  instalmentHint: "每一期都要挂一个里程碑——里程碑完成才放行这笔钱。里程碑在项目的计划里加。",
  instalmentProject: "项目",
  instalmentPickProject: "选择项目",
  instalmentGate: "放行的里程碑",
  instalmentPickGate: "选择里程碑",
  instalmentAmount: "计划金额",
  instalmentDue: "到期日",
  instalmentCreate: "加入回款计划",
  instalmentDelete: "删除这一期",
  instalmentDeleteConsequence: "这一期会从回款计划里删掉，不可恢复。只有还是计划状态的能删；要作废一期已开票的，用“核销”。",
  milestoneDelete: "删除这个里程碑",
  milestoneDeleteConsequence: "这个里程碑会从计划里删掉，不可恢复。只有没完成、没改过日期、没有回款期次依赖它的才能删。",
  newProjectTitle: "新建项目",
  newProjectWhy: "项目是合同签下之后的交付单元。新建的项目先在筹备中；里程碑、回款计划随后在各自的页面里加。",
  editProjectTitle: "编辑项目",
  editProjectWhy: "改名称、项目经理、合同额、到期日和续约类型。编号、客户和关联商机不在这里改。",
  editProject: "编辑项目",
  cancelProject: "取消项目",
  cancelProjectConsequence: "项目会标记为已取消，留在结题清单里。已开票或已回款的项目不能取消。",
  projectCancelled: "项目已取消",
  formProjectNo: "项目编号",
  formProjectNoFixed: "编号登记后不能改",
  formProjectName: "项目名称",
  formAccount: "客户",
  formPickAccount: "选择客户",
  formDeal: "关联商机",
  formNone: "不关联",
  formManager: "项目经理",
  formAmount: "合同额",
  formCurrency: "币种",
  formEnds: "到期日",
  formEngagement: "交付类型",
  engagementOneOff: "一次性交付",
  engagementSubscription: "订阅制（到期要续约）",
  projectAnchor: "编号是项目的锚点，登记后不能再改，请先想好。",
  projectCreate: "创建项目",
  projectSave: "保存修改",
  title: "项目交付",
  description: "链路终点不是赢单，是钱到账。逾期回款的项目不允许显示为健康。",
  // The headline. This page's central claim is the DOWNGRADE RULE, and it lived
  // only in the section subtitle - so a reader could read a green row without
  // ever learning that green here is derived, not reported.
  lead: (n: number) => `${n} 个交付项目`,
  leadContract: (total: string) => `合同额合计 ${total}`,
  leadDowngraded: (n: number) =>
    `${n} 个项目的健康度已被下调——交付说没问题，但钱没到。`,
  leadRule:
    "健康度显示的是派生值，不是交付团队报的值。逾期回款不允许显示为健康。",
  rowCount: (n: number) => `${n} 个项目`,
  /** Names the fields, not the act. A reader who types a manager's name and
   *  gets nothing should be able to see from the placeholder that manager was
   *  never one of the fields. */
  searchHint: "项目名、项目号、客户",
  filterAllHealth: "全部健康度",
  narrowedNote: "已按检索条件收窄",
  managerNone: "未指派",
  columnNameAccount: "项目 / 客户",
  columnManager: "项目经理",
  // Merged (2026-09-04), the third table to take this shape: a delivery
  // health signal and the project status are one reading, not two columns.
  columnHealthStatus: "健康度 / 状态",
  columnContract: "合同额",
  healthOverridden: "已下调",
  // The tooltip states the RULE in the product's language, and shows the rule
  // layer's own sentence underneath as the machine's evidence. That sentence is
  // English because deriveProjectHealth lives in a source file the repo requires
  // to be ASCII-only, so it cannot be product copy - see TD-010.
  healthOverriddenWhy:
    "交付团队报的是「健康」。规则不接受：有逾期未收的款项时，项目不允许显示为健康。",
  healthOverriddenEvidence: "判定依据",
  emptyTitle: "还没有交付项目",
  emptyDescription: "商机赢单后建立交付项目，会出现在这里。",

  // --- reconciling reported health (batch 6a-3a) ----------------------------
  reconcile: "重算健康度",
  reconcileHint: "按这个项目自己的里程碑与分期重新推导，覆盖人工填报的值",
  // Three outcomes, three sentences. "已重算" for all of them would hide the
  // one that matters: the report and the rows AGREED, which is a different
  // fact from having just corrected a lie.
  reconcileAgreed: "填报与推导一致，未改动",
  reconcileChanged: (health: string) => `已改为 ${health}`,
  reconcileWhy: (because: string) => `原因：${because}`,
  reconcileDenied: "你没有修改交付项目的权限",

  // --- collections (batch 6a-3b) --------------------------------------------
  collections: "回款管理",
  collectionsWhy:
    "链路终点不是赢单，是钱到账。分期只能按迁移表走，已回款与坏账是终态——钱到了就是到了，坏账要靠新排期纠正，不靠改这一行。",
  colProject: "项目",
  colSeq: "期次",
  colPlanned: "计划金额",
  colActual: "实收",
  colDue: "到期",
  colRevStatus: "状态",
  noInstalments: "还没有回款计划",
  overdueCount: (n: number) => `${n} 笔逾期`,
  settleAsk: "实际收到多少？短收是常态，写实收才有意义",
  moveTo: "变更为",
  moved: (s: string) => `已变更为 ${s}`,
  milestonesTitle: "交付计划",
  milestonesWhy:
    "项目按什么节点交付。里程碑一直被读出来却没有地方显示，也没有地方写——所以交付计划此前只能是 db-init 放进去的样子。",
  milestonesNone: "还没有里程碑",
  milestonesNoneWhy: "先把节点排出来，上面那张表的健康度才有据可依。",
  milestoneProject: "项目",
  milestonePickProject: "选择项目",
  milestoneSequence: "序号",
  milestoneName: "节点名称",
  milestoneDue: "计划完成",
  milestoneCompleted: "实际完成",
  newMilestoneEntry: "新建里程碑",
  milestoneNoDate: "未排期",
  milestoneStatus: "状态",
  milestoneStatusLabel: {
    pending: "未开始",
    in_progress: "进行中",
    done: "已完成",
    missed: "已错过",
  } as Record<string, string>,
  milestoneSave: "保存里程碑",
  milestoneSaved: "已保存",
  milestonesDenied: "你没有维护交付计划的权限",
  milestoneSlippedLate: (n: number) => `晚于承诺 ${n} 天`,
  milestoneSlippedEarly: (n: number) => `早于承诺 ${n} 天`,
  milestoneAcceptedByName: (who: string) => `客户已验收 · ${who}`,
  milestoneChanged: (n: number) => `变更记录 ${n} 条`,
  milestoneAwaitingAcceptance: "待客户验收",
  milestoneAcceptedBy: "客户验收人",
  milestoneAcceptedByHint: "客户方签字确认的人",
  milestoneAcceptedAt: "验收日期",
  milestoneChangeReason: "变更原因",
  milestoneChangeReasonHint: "为什么要改这个关口",
  milestoneChangeWhy:
    "修改节点名称或计划日期时，需要填写原因并保留变更记录；原承诺日期不变。",
  milestoneAffectsHealth:
    "序号在一个项目内唯一且不可改，它就是这个节点的身份——同一序号再存一次是修改那一条。一个「已错过」的里程碑会推翻上面表里项目经理上报的绿色。",
  moveDenied: "你没有修改回款的权限",

  // --- the collections module page (2026-09-06) -----------------------------
  instalmentSeq: (n: number) => `第 ${n} 期`,
  instalmentCount: (n: number) => `${n} 期`,
  /** The collections table searches the project name only - an instalment has
   *  no name of its own, it is 第 N 期 of a project. */
  collectionSearchHint: "项目名",
  filterAllRevenueStatus: "全部回款状态",
  rosterOpen: "待回款",
  rosterOpenWhy:
    "已经承诺、还没到账的钱。到期日过了而状态还没跟上，是这张表最该被看见的一种。",
  rosterClosed: "已了结",
  rosterClosedWhy:
    "已回款和坏账都留在这里。到账的就是到账了；坏账的翻案靠新的回款计划，不靠改这一行。",
  settleShort: "登记",
  colDueStatus: "到期与状态",
  noDueDate: "未填到期日",
  overdueBy: (n: number) => `已逾期 ${n} 天`,
  dueIn: (n: number) => `还有 ${n} 天`,
  settleTitle: "登记回款",
  settleAmount: "实际收到",
  settleConfirm: "确认已回款",
  tagCollectDue: (n: number) => `${n} 笔待回款`,
  tagCollectOverdue: (n: number) => `${n} 笔逾期`,
  tagCollectShort: (n: number) => `${n} 笔短收`,
  collectStatCount: (n: number) => `${n} 期`,

  // --- 回款概览 (the statistics block, 2026-09-06) ---------------------------
  overviewTitle: "回款分析",
  overviewWhy: "先看整体：钱压在哪一段账龄、集中在谁身上。下面的清单是逐笔明细。",
  overviewEmpty: "没有未收的钱，这一块暂时不用看。",
  collectedRate: "回款达成",
  collectedOf: (got: string, promised: string) => `已收 ${got} / 承诺 ${promised}`,
  byStatusTitle: "回款状态",
  byStatusWhy: "钱现在停在哪一步：已到账、已开票、计划中、逾期。已到账按实收，其余按计划。",
  ageingTitle: "账龄分布",
  ageingWhy: "按逾期天数分档。未到期是健康的那一档，留着才看得出尾巴是例外还是常态。",
  byProjectTitle: "未收集中度",
  byProjectWhy: "未收金额最高的前八个项目。",
  /* 只剩两头 (incr/0042)：中间几档由工作区自己定的天数拼出来，见下面两个函数。 */
  ageingBand: {
    not_due: "未到期",
    no_due_date: "未填到期日",
  } as Record<string, string>,
  ageingBetween: (from: number, to: number) => `逾期 ${from}-${to} 天`,
  ageingOver: (days: number) => `逾期 ${days} 天以上`,
  collectOnlyAccount: (name: string) => `只看「${name}」的回款计划。`,
  collectShowAll: "看全部 →",
  collectStatEmpty: "当前没有待回款的项目，头部不做拆解。",

  // --- 回款检查 (the dock) ---------------------------------------------------
  collectAdviceTitle: "回款检查",
  collectAdviceClear: "这批回款没有需要处理的地方。",
  collectAdviceOpenDelivery: "查看交付",
  collectAdviceFlag: "标记为逾期",
  collectAdviceFlagged: "已标记逾期",
  collectAdviceOverdue: (name: string, days: number) =>
    `「${name}」有一笔回款逾期 ${days} 天了。`,
  collectAdviceDueNotFlagged: (name: string, days: number) =>
    `「${name}」有一笔回款到期日已经过去 ${days} 天，状态还停在开票前后。`,
  collectAdviceShort: (name: string, gap: string) =>
    `「${name}」有一笔回款短收 ${gap}，差额没有人跟。`,
  collectAdviceNoDueDate: (name: string) =>
    `「${name}」有一笔回款没有到期日，它永远不会出现在逾期统计里。`,
  collectAdviceNothing: (name: string) => `「${name}」的回款一期都还没到账。`,
  // --- the delivery module page (2026-09-06) --------------------------------
  rosterRunning: "在建项目",
  rosterRunningWhy:
    "筹备、进行中、已暂停的项目。健康度显示的是事实推出来的那一个；交付团队自己报的更好看时，这里会说出来。",
  rosterFinished: "结题项目",
  rosterFinishedWhy: "已交付、已关闭、已取消的项目留在这里，它们没有计划可以晚，也没有健康度需要纠正。",
  columnProgress: "项目进展",
  progressNoPlan: "未排计划",
  progressPlanDone: "计划已走完",
  progressPlanOpen: "里程碑未记完",
  noProjects: "还没有交付项目",
  reportedAs: (h: string) => `自报「${h}」`,
  reconciledChanged: "已按事实重算健康度",
  reconciledSame: "自报与事实一致，无需更正",
  tagDeliveryRunning: (n: number) => `${n} 个在建`,
  tagDeliveryDowngraded: (n: number) => `${n} 个自报偏好`,
  tagDeliveryRed: (n: number) => `${n} 个高风险`,
  deliveryStatCount: (n: number) => `${n} 个项目`,
  deliveryStatEmpty: "当前没有在建项目，头部不做拆解。",

  // --- 交付分析 (the statistics block) ---------------------------------------
  analysisTitle: "交付分析",
  analysisWhy: "先看整体：工作压在哪一段、风险集中在哪里、合同额落在谁身上。下面的清单是逐个明细。",
  chartPeak: "峰值",
  analysisEmpty: "没有在建项目，这一块暂时不用看。",
  downgradeScope: (n: number, total: number) => `自报偏好 ${n}/${total}`,
  downgradeRate: "自报偏好比例",
  downgradeOf: (n: number, total: number) => `${n} / ${total} 个在建项目`,
  downgradeWhy: "「我们没事」挨着「他们还没付款」，是一个失败的交付一直保持绿色直到成为危机的最常见方式。",
  byStageTitle: "阶段分布",
  byStageWhy: "按项目状态分档，顺序就是工作推进的顺序。",
  byHealthTitle: "健康度分布",
  byHealthWhy: "按事实推出的健康度，只看在建项目。已交付的健康度是历史，不是现况。",
  byProjectTitleDelivery: "合同额集中度",
  byProjectWhyDelivery: "在建项目中合同额最高的前八个。",
  contractTotal: (amount: string, currency: string) => `合同总额 ${amount} ${currency}`,

  // --- 交付检查 (the dock) ---------------------------------------------------
  adviceTitle: "交付检查",
  adviceClear: "这批项目没有需要处理的地方。",
  adviceOpenCollection: "查看回款",
  adviceDowngraded: (name: string) =>
    `「${name}」自报的健康度比事实好——先重算，再决定要不要跟交付团队对一次。`,
  adviceMilestoneLate: (name: string, n: number) => `「${name}」有 ${n} 个里程碑已经过期未完成。`,
  adviceNoManager: (name: string) => `「${name}」在建，但没有指派负责人。`,
  adviceNoMilestones: (name: string) => `「${name}」在建，却一个里程碑都没有——没有计划就无所谓延误。`,
  adviceNoContract: (name: string) => `「${name}」在建，但没有合同金额，交付没有可衡量的标的。`,
} as const;

/**
 * Keyed off the database's own CHECK constraint (00_baseline.sql
 * chk_project_status), not off what the demo fixtures happen to contain - the
 * fixtures only ever produce "active", so a map built from them would have
 * shipped four holes. The delivery table was rendering the raw enum: `active`,
 * `planning`, `delivered` in English, the one table in the product not
 * labelling its own status column.
 */
export const HEALTH_LABEL: Record<string, string> = {
  green: "健康",
  amber: "有隐忧",
  red: "高风险",
};

export const PROJECT_STATUS_LABEL: Record<string, string> = {
  planning: "筹备",
  active: "进行中",
  on_hold: "已暂停",
  delivered: "已交付",
  closed: "已关闭",
  cancelled: "已取消",
};

export const PROJECT_HEALTH_LABEL: Record<string, string> = {
  green: "健康",
  amber: "关注",
  red: "风险",
};

export const PLANNING_TEXT = {
  tagPeriod: (period: string) => `${period}`,
  tagScopes: (n: number) => `${n} 个口径`,
  tagUnforecast: (n: number) => `${n} 个未预测`,
  tagTerritories: (n: number) => `${n} 个区域`,
  tagNoOwner: (n: number) => `${n} 个没有负责人`,
  targetRoster: "销售目标",
  title: "销售规划",
  description:
    "目标由本域设定，达成由商机域的预测快照计算——两个域不互相写对方的数据。",
  // The headline. The workspace row is the one number this page exists for, so
  // it is stated rather than left to be found in row one of a table.
  lead: (period: string) => `${period} 销售规划`,
  leadAttained: (closed: string, target: string, pct: string) =>
    `全工作区 ${closed} / ${target} · 达成 ${pct}`,
  leadNoWorkspaceTarget: "本期未设全工作区目标。",
  // The target exists but has no measurement yet - the gap's own reason, never
  // a 0%.
  leadNotMeasured: (target: string, reason: string) =>
    `全工作区目标 ${target} · ${reason || "尚无达成数据"}`,
  leadUnforecast: (n: number) =>
    `${n} 个作用域本期还没有提交预测快照——那不是达成 0%。`,
  leadRule:
    "目标由本域设定，达成由商机域的预测快照计算。两个域不互相写对方的数据。",
  rowCount: (n: number) => `${n} 个作用域`,
  ownerScope: (sub: string) => sub,
  scopeUnnamed: "未命名",
  columnScope: "作用域",
  columnMetric: "指标",
  columnTarget: "目标",
  columnClosed: "已成交",
  columnAttainment: "达成度",
  columnStatus: "状态",
  noSnapshot: "尚无快照",
  noSnapshotHint:
    "该作用域本期还没有提交过预测快照，这与「达成 0%」不是一回事。",
  emptyTitle: "本期没有目标",
  emptyDescription: "销售运营设定区域与配额后，会出现在这里。",
  scopeWorkspace: "全工作区",

  // --- setting a quota (batch 6a-2) -----------------------------------------
  // A FORM, not a row menu. A target needs a period, a scope, a metric and an
  // amount, and none of them exist until someone types them - see the note in
  // planning-table.tsx for why a three-dot menu is the wrong doorway.
  setTarget: "设定目标",
  setTargetWhy:
    "目标的作用域元组就是它的身份：同一周期、同一作用域、同一指标只能有一个目标。要改数字，调整已有的那一条，不要再加一条。",
  setScope: "作用域",
  // Their own keys. Reusing columnScope ("作用域", a COLUMN HEADER) as the
  // territory option rendered the word "作用域" inside a scope picker, and
  // ownerScope is `(sub) => sub` so it rendered an empty option. Borrowing a
  // key because the word looks right is how a label ends up describing the
  // wrong thing.
  scopeTerritory: "销售区域",
  scopeOwner: "我自己",
  setMetric: "指标",
  // --- 大区 (incr/0036; 成员随市场范围而定, incr/0045) ---
  /* 区域装的是什么，由市场范围决定：全国市场装省，省级市场装市。文案里那个
     名词跟着范围走，所以下面凡是提到「省份」的句子都拿名词做参数。 */
  memberNoun: {
    global: "国家",
    china: "省份",
    province: "市",
  } as Record<string, string>,
  /* 省级市场里一个区域装的是什么：省装市，直辖市装区。 */
  unitNoun: {
    city: "市",
    district: "区",
  } as Record<string, string>,
  divisionName: "区域",
  divisionMemberCount: (noun: string) => `${noun}数`,
  divisionScope: (noun: string) => `覆盖${noun}`,
  divisionFormTitle: "配置区域",
  divisionFormWhy: (noun: string) => `选择这个区域覆盖的${noun}。一个${noun}只属于一个区域。`,
  divisionCode: "区域代码",
  divisionCodeHint: "创建后不可更改。已存在的代码表示改名。",
  divisionNameLabel: "区域名称",
  /* 辖区配置 (owner, 2026-09-09): 手动选择只是一种方式，不能当 label。四个动作
     并排：选择辖区（抽屉）、应用预置（任选一个预置区域套上来）、应用模版
     （按当前代码对应的预置恢复，owner 2026-09-11 由"重置预置"改名）、清空
     选择。 */
  divisionMembersConfig: "辖区配置",
  divisionPickMembers: "选择辖区",
  divisionApplyPreset: "应用预置",
  divisionResetPreset: "应用模版",
  divisionClearMembers: "清空选择",
  divisionApplyPresetTitle: "应用预置",
  divisionApplyPresetWhy: (isNew: boolean): string =>
    isNew
      ? "选一个预置区域，代码、名称与辖区自动填好，可再改。"
      : "选一个预置区域，名称与辖区套用到当前区域；代码是锚，保持不变。",
  divisionApplyConfirm: "应用",
  divisionResetPresetHint: (from: string, name: string) => `按「${from}-${name}」恢复名称与辖区`,
  /* 两个危险动作的确认框（owner）：动词、对象、后果，DS 的契约。标题句式由产品
     定：「应用模版 陕西三分法-关中？」 */
  destructiveTitle: "{verb}{target}？",
  divisionResetTarget: (from: string, name: string) => `为「${from}-${name}」`,
  divisionResetConsequence: (n: number, noun: string) =>
    `当前名称和已选的 ${n} 个${noun}会被预置覆盖；未保存前可以「放弃」。`,
  divisionClearTarget: (n: number, noun: string) => `已选的 ${n} 个${noun}`,
  divisionClearConsequence: "清单会清空，逐个勾选的辖区需要重新选；未保存前可以「放弃」。",
  divisionResetPresetNone: "当前代码没有对应的预置",
  divisionResetPresetAmbiguous: (n: number) => `这个代码在 ${n} 套预置里都有，点击后选一套`,
  // --- 成员选择抽屉 ---
  divisionPick: (noun: string) => `选择${noun}`,
  divisionPickTitle: (noun: string) => `选择${noun}`,
  divisionPickWhy: (noun: string) => `勾选${noun}。后缀是内置切法的归属，供参考。`,
  divisionPickDone: "完成",
  divisionPickClear: "清空",
  divisionPickEmpty: (noun: string) => `尚未选择${noun}`,
  divisionPickNone: (noun: string) => `没有匹配的${noun}`,
  divisionSearch: (noun: string) => `搜索${noun}、代码或简称`,
  divisionChosen: (n: number, noun: string) => `已选 ${n} 个${noun}`,
  divisionHintPreset: (from: string, name: string) => `${from} ${name}`,
  divisionTakenFrom: (p: string, from: string) => `${p} 原属 ${from}，将移入当前区域`,
  divisionSave: "保存区域",
  divisionDiscard: "放弃",
  divisionSource: "来源",
  divisionSystem: "系统配置",
  divisionCustom: "自定义",
  divisionEdit: "配置",
  // 行菜单里的四个排序操作（owner, 2026-09-09）。顺序是全局的：菜单、态势屏、
  // 汇总都按它来。
  divisionMoveUp: "上移",
  divisionMoveDown: "下移",
  divisionMoveTop: "移到顶部",
  divisionMoveBottom: "移到底部",
  divisionNew: "新建区域",
  divisionRemove: "删除区域",
  divisionRemoveWhy: (noun: string) => `只有不含任何${noun}的区域才能删除。先把${noun}移走，再删。`,
  // 行菜单的 删除区域（owner, 2026-09-09: 统一面板）: 确认框与灰掉的理由。
  divisionRemoveTarget: (name: string) => `「${name}」`,
  divisionRemoveConsequence: "区域会被删除，不可撤销。它覆盖的范围需要先移到别的区域。",
  divisionRemoveHeldHint: (n: number, noun: string) => `还覆盖 ${n} 个${noun}，先移走再删`,
  // 区域详情抽屉：这个区域覆盖的范围，按清单四列。
  divisionDetailsTitle: (name: string) => `${name} · 区域详情`,
  divisionDetailsWhy: (n: number, noun: string) => `覆盖 ${n} 个${noun}。`,
  divisionDetailsDone: "关闭",
  // 谁在干这块地（incr/0052）：区域详情列出覆盖它的销售区域与单位。
  divisionCoveredBy: (n: number) => `覆盖它的销售区域 · ${n} 个`,
  divisionCoveredNone: "还没有销售区域覆盖这个大区。到销售区域的表单里勾选它。",
  divisionCoveredUnits: (units: string) => `单位：${units}`,
  divisionCoveredNoUnits: "未挂单位",
  divisionRemoveCoverage: (n: number) => `${n} 个销售区域将失去这块覆盖。`,
  // 表格工具行 (owner, 2026-09-11: 添加表操作行，模式按照组织架构，包括按钮
  // 调整) - 新建区域从页头移进面板自己的工具行，跟组织架构同一个规范：
  // FilterBar 的 count/view/actions，勾选后单独出现 BulkActionBar。
  divisionToolbarCount: (n: number) => `共 ${n} 个区域`,
  divisionSelectionNoun: "个区域",
  divisionClearSelection: "取消选择",
  divisionBulkRemove: "删除",
  divisionBulkRemoveTarget: (n: number) => `已选的 ${n} 个区域`,
  divisionBulkRemoveConsequence: (noun: string) =>
    `所选区域会被删除，不可撤销。仍覆盖${noun}的区域不会被删除。`,
  divisionBulkRemoveDone: (removed: number) => `已删除 ${removed} 个区域`,
  divisionBulkRemoveSkipped: (n: number, noun: string) => `${n} 个仍覆盖${noun}，未删除`,
  // 搜索/筛选 (owner: 表头操作行参照 /admin/permissions 补齐, 筛选组的补齐)。
  divisionToolbarFilteredCount: (shown: number, total: number) => `筛选出 ${shown} / 共 ${total} 个区域`,
  divisionSearchPlaceholder: "搜索区域名称或代码",
  divisionSearchLabel: "搜索",
  divisionResetFilters: "重置筛选",
  divisionSourceFilterLabel: "按来源筛选",
  divisionFilterAllSources: "全部来源",
  divisionFilterEmpty: "没有匹配的区域",
  // 重置预置改名应用模版 (owner, 2026-09-11)。
  templateTitle: "应用划分模版",
  templateWhy: "选一套预置切法作为起点，之后随便改。",
  templateReset: "应用模版",
  templateConfirm: "确认替换",
  templateCancel: "取消",
  /* 两步：对话框里选方案并用 danger Banner 说明代价；「确认替换」再弹危险确认
     （owner, 2026-09-09），落锤在确认框里。 */
  templateDangerTitle: "这是不可撤销的替换",
  templateConfirmVerb: "替换",
  templateConfirmTarget: (carve: string) => `为「${carve}」`,
  templateConsequence: (current: number, custom: number) =>
    `当前 ${current} 个区域及其辖区归属全部按预置重排${custom > 0 ? `，其中 ${custom} 个自定义区域会被丢弃` : ""}；保存即生效，不可撤销。`,
  templateReplaceWarn: (current: number, custom: number) =>
    custom > 0
      ? `会替换当前 ${current} 个大区，其中 ${custom} 个是你自己配置的，将被丢弃。`
      : `会替换当前 ${current} 个大区。`,
  /* 预置的名字只是名字（owner, 2026-09-09）：下拉里读「五分法-中部」，不再拖着
     一串「东南西北中」。这一串在重置对话框里才有意义，那里单独列。 */
  /* A carve's NAME is a column of yucer_ref.market_carve (incr/0045), not
     copy: 五分法 / 陕西三分法 / 北京各区独立 print as the table has them. */
  presetOption: (from: string, name: string) => `${from}-${name}`,
  templateRef: "引用系统配置",
  templateRefNone: "不引用，自己填",
  templateRefWhy: "选一个预置区域，代码、名称与成员自动填好，可再改。",
  // 市场范围 (incr/0043)：区域在哪个框架里切。
  scopeLabel: {
    global: "全球市场",
    china: "中国市场",
    province: "省级市场",
  } as Record<string, string>,
  scopeIncludes: {
    global: "全球市场 · 包括为国家级",
    china: "全国市场 · 包括为省级",
    province: "省级市场 · 包括为市级",
  } as Record<string, string>,
  scopePlanned: "未建",
  scopeLabelTitle: "市场范围",
  scopeButton: (current: string) => `市场范围 · ${current}`,
  /* 省级市场 · 陕西 —— 按钮和「包括范围」都要连省一起说，范围才算定了。 */
  scopeProvinceFrame: (label: string, province: string) => `${label} · ${province}`,
  scopeIncludesProvince: (province: string, noun: string) => `${province} · 包括为${noun}级`,
  scopeProvinceLabel: "哪个省",
  scopeProvinceOpen: (n: number) => `${n} 个省级行政区可选；台湾、香港、澳门暂无下级区划数据。`,
  scopeConfirm: "确认",
  scopeCancel: "取消",
  scopeWhy: "区域在哪个框架里切：全球按国家，全国按省，一省按市。范围定了，区域能装什么才有基础。",
  scopeSaved: "市场范围已更新",
  divisionIncludes: "包括范围",
  // 右栏清单的五列（owner, 2026-09-09）。简称代号是国标的两个字母，省有市无。
  colIndex: "序号",
  colAbbr: "简称代号",
  colName: "名称",
  colAdcode: "行政区划代码",
  colOps: "操作",
  divisionRemoveMember: "移除",
  divisionPickEmptyWhy: (noun: string) => `用左侧「选择${noun}」加入，或引用系统配置。`,
  divisionCodePrefixHint: "前缀由市场范围决定，只填后半段，如 EAST。",
  // 省级市场下不带前缀：行政区划代码按国标裸用，或自定义一个词。
  divisionCodeUnitHint: "填行政区划代码（如 610100）或自定义代码（如 GUANZHONG），不带省份前缀。",
  divisionMovedTitle: (n: number, noun: string) => `${n} 个${noun}将从其他区域迁入`,
  divisionMovedWhy: "保存后它们会离开原区域。原区域的汇总口径随之变化。",
  divisionSaveFailed: "保存失败",
  // 这页不再和销售区域同屏，所以不能再说「上面的销售区域……」。两个维度的
  // 区别要在这里自己说清楚。范围是什么就说什么：全国 / 陕西省。
  divisionWhy: (frame: string, noun: string) => `${frame}怎么切成区域，每个区域管哪些${noun}。`,
  divisionEmptyTitle: "这个工作区还没有区域",
  divisionEmptyWhy: "新建一个，或引用系统内置的划分。",
  divisionNone: "未归入",
  divisionHoldsNothing: (noun: string) => `这个区域目前不含任何${noun}`,
  moveProvince: (p: string) => `把 ${p} 改到其他大区`,
  provinceCount: (n: number) => `${n} 个省`,
  /* 页头徽标的一句话（owner, 2026-09-09）：「34 个省份已归入 5 个区域」，有未
     归入的才接一句「，3 个省份未归入任何区域」。 */
  divisionCoverage: (placed: number, divisions: number, unplaced: number, noun: string) =>
    `${placed} 个${noun}已归入 ${divisions} 个区域`
    + (unplaced > 0 ? `，${unplaced} 个${noun}未归入任何区域` : ""),
  // 表格底部的结论：全部归入一句话；有未归入的，点名，后面跟标签。
  divisionAllPlaced: (noun: string) => `全部${noun}都已归入区域。`,
  divisionUnplacedLead: (n: number, noun: string) => `${n} 个${noun}未归入任何区域：`,
  // 名册页读的那句：区域是什么、为什么先有它。
  territoryWhy:
    "按配置中的地理区域分解销售目标；负责部门可跨区域、多部门协作。",
  territoryNone: "还没有销售区域",
  territoryNoneWhy: "到「配置管理 → 区域设置」新建区域或应用模板。",
  // 两个入口同处一页（区域名册 + 指标表），所以各自说清楚建的是什么。
  territoryNewEntry: "新建区域",
  targetNew: "新建目标",
  territoryRegions: "地域范围",
  // 所属单位（incr/0052）：一个区域可挂多个单位。
  territoryUnits: "负责部门",
  territoryNoUnit: "未关联部门",
  territoryName: "名称",
  territoryParent: "上级区域",
  territoryOwner: "负责人",
  territoryNoOwner: "未指派",
  territoryStatus: "状态",
  territoryRetired: "已停用",
  setAmount: "目标金额",
  setCount: "目标客户数",
  // The unit a count target is measured in. Money gets a currency symbol from
  // formatMoney; a count needs the noun instead, or "10" says nothing.
  countUnit: (n: string) => `${n} 家`,
  // Why a target has no attainment number. Three different situations, three
  // different things for the reader to do about them.
  gapLabel: {
    no_snapshot: "尚无快照",
    no_cost_data: "需补充成本",
    not_counted: "未统计",
  } as Record<string, string>,
  gapHint: {
    no_snapshot: "这个作用域本期还没有提交预测快照——那不是达成 0%",
    no_cost_data:
      "毛利需要成本，而成本目前还没有进入模型。这不是本期没达成，也不是这个指标算不了——补上成本它就能算",
    not_counted:
      "这条快照没有新客计数——它早于该字段，或者它的周期标签无法解析成日期",
  } as Record<string, string>,
  setSubmit: "建立目标",
  setSaved: "已建立",
  setDenied: "你没有设定目标的权限",
  // Row-level adjustment. This one IS a row gesture: the number is on screen.
  adjust: "调整金额",
  adjustConfirm: "保存",
  adjustWhich: (scope: string) => `调整的是「${scope}」的目标；已提交的目标也可调整，已关闭的不可。`,
  adjustSaved: "已调整",
  commit: "提交为承诺",
  commitWhy: "提交后不能退回草稿——已经报上去的数字撤不回来",
  deleteTarget: "删除目标",
  deleteWhy: "只有草稿能删。目标的范围建好就不能改，建错了只能删掉重建。",
  closeTarget: "关闭本期",
  closeWhy:
    "关闭后冻结。它记录的是一个已结束周期上承诺过什么，改它等于把没达成的季度改成达成",
  rowDenied: "你没有调整目标的权限",
  metricRevenue: "收入",
  metricNewLogo: "新客",
  metricPipeline: "管道",
  metricMargin: "毛利",
  statusDraft: "草稿",
  statusCommitted: "已承诺",
  statusClosed: "已关闭",
} as const;

/**
 * Keyed off the database's CHECK constraint (chk_sales_target_metric), not off
 * what the fixtures produce. The planning table printed `row.target.metric`
 * raw, so every row read `revenue` in English.
 */
export const TARGET_METRIC_LABEL: Record<string, string> = {
  revenue: "收入",
  new_logo: "新客户数",
  pipeline: "管道额",
  margin: "毛利",
};

export const TARGET_STATUS_LABEL: Record<string, string> = {
  draft: "草稿",
  committed: "已承诺",
  closed: "已关闭",
};

export const STRATEGY_TEXT = {
  // 行菜单的 XX（ROW_OPS）。
  segmentNoun: "细分市场",
  planNoun: "战略方案",
  // 细分模块页（按产品模式重建 2026-09-05）
  tagSegmentActive: (n: number) => `${n} 个在用细分`,
  tagSegmentShelved: (n: number) => `${n} 个已停用`,
  segmentStatCovered: (assigned: number, matched: number) =>
    assigned === matched ? `${assigned} 家在册` : `${assigned} 在册 · ${matched} 命中`,
  segmentStatEmpty: "还没有细分，统计从第一个细分开始",
  rosterSegment: "细分清单",
  rosterSegmentWhy:
    "一个细分 = 定义 + 在册客户。两个数字不一致，就是有人按定义之外发了码，或定义找到了没人认领的客户。",
  rosterSegmentShelved: "已停用细分",
  rosterSegmentShelvedWhy: "暂停或退役的细分不再驱动活动，但历史归属仍然可读，所以保留。",
  colSegmentName: "细分名称",
  colSegmentPlan: "所属计划",
  colSegmentCriteria: "定义",
  colSegmentCriteriaPlan: "定义 · 所属计划",
  colSegmentCounts: "在册 / 命中",
  segmentNoCriteriaYet: "未定义",
  segmentPause: "暂停",
  segmentResume: "启用",
  segmentRetire: "退役",
  segmentDeleteConsequence:
    "删除不可恢复。已有战略、活动或客户引用时，请改用退役。",
  newSegmentEntry: "新建细分",
  editSegment: "修改细分",
  // 侧栏：细分检查
  segmentAdviceTitle: "细分检查",
  segmentAdviceClear: "在用的细分没有需要处理的地方。",
  segmentAdviceAssigned: (name: string, n: number) =>
    `「${name}」有 ${n} 家客户挂着这个码，却不符合它的定义。`,
  segmentAdviceMatching: (name: string, n: number) =>
    `「${name}」的定义命中了 ${n} 家客户，但没人给他们挂码。`,
  segmentAdviceStale: (name: string, n: number) =>
    `「${name}」已停用，却仍有 ${n} 家客户挂着它的码。`,
  segmentAdviceNoCriteria: (name: string) => `「${name}」没有定义，谁都不会被它命中。`,
  segmentAdviceOpen: "打开细分",
  segmentAdviceOpenAccounts: "去客户管理",
  segmentsTitle: "细分市场",
  segmentsWhy:
    "\u628a\u8981\u6253\u7684\u5e02\u573a\u5207\u6210\u6709\u540d\u5b57\u7684\u5757\uff0c\u6309\u4f18\u5148\u7ea7\u6392\u3002\u5ba2\u6237\u8eab\u4e0a\u7684\u7ec6\u5206\u4ee3\u7801\u6307\u5411\u8fd9\u91cc\uff0c\u8425\u9500\u6d3b\u52a8\u4e5f\u53ef\u4ee5\u7784\u51c6\u5176\u4e2d\u4e00\u5757\u2014\u2014\u5728\u6b64\u4e4b\u524d\u8fd9\u4e9b\u6307\u5411\u90fd\u662f\u60ac\u7a7a\u7684\u3002",
  segmentsNone: "还没有细分市场",
  segmentsNoneWhy:
    "客户档案里已经在用细分代码了，但它们还没有对应的定义。在下面建一个，代码对上就能连起来。",
  segmentsDenied: "你没有编辑细分市场的权限。",
  segmentFormTitle: "新建 / 编辑细分",
  segmentEditing: "编辑哪一块",
  segmentNew: "新建细分市场",
  segmentCodeHeader: "细分代码",
  segmentNameHeader: "名称",
  segmentPriorityHeader: "优先级",
  segmentAccountsHeader: "在册客户",
  segmentMatchedHeader: "条件命中",
  segmentCriteriaHeader: "条件",
  segmentIndustries: "行业条件",
  segmentRegions: "地域条件",
  // 规模 joined the criteria for ICP 拟合度 (owner, 2026-09-24).
  segmentSizes: "规模条件",
  segmentListHint: "逗号分隔，可留空",
  segmentStatusHeader: "状态",
  segmentSave: "\u4fdd\u5b58\u5e02\u573a",
  segmentSaved: "已保存",
  segmentStatusLabel: {
    active: "进行中",
    paused: "已暂停",
    retired: "已停用",
  },
  newPlanTitle: "新建战略计划",
  newPlanWhy:
    "明确战略方向和周期，可从目录选择主推解决方案。",
  newPlanNo: "计划编号",
  newPlanName: "名称",
  newPlanPeriod: "周期",
  newPlanOwner: "负责人",
  newPlanObjective: "目标陈述",
  newPlanSave: "建立计划",
  newPlanSaved: "已建立",
  newPlanAnchor:
    "\u7f16\u53f7\u5728\u5de5\u4f5c\u7a7a\u95f4\u5185\u552f\u4e00\u4e14\u521b\u5efa\u540e\u56fa\u5b9a\uff1b\u5148\u4fdd\u5b58\u8349\u7a3f\uff0c\u518d\u6279\u51c6\u542f\u7528\u3002",
  title: "市场战略",
  description: "\u6218\u7565\u662f\u5168\u94fe\u8def\u7684\u8d77\u70b9\uff1a\u4e0b\u6e38\u7684\u8425\u9500\u6d3b\u52a8\u3001\u7ebf\u7d22\u3001\u5546\u673a\u90fd\u80fd\u56de\u6307\u5230\u5b83\u3002",
  leadNoCampaignRead: "\u6ca1\u6709\u8425\u9500\u6d3b\u52a8\u8bfb\u53d6\u6743\u9650\uff0c\u65e0\u6cd5\u7edf\u8ba1\u4e0b\u6e38\u5f52\u5c5e\u3002",
  columnCampaigns: "\u4e0b\u6e38\u8425\u9500\u6d3b\u52a8",
  ownerNone: "未指派",
  columnName: "战略",
  columnPeriod: "周期",
  columnOwner: "负责人",
  emptyTitle: "还没有战略规划",
  emptyDescription: "定义本周期打哪个市场、达成什么目标。",

  // --- the module page (2026-09-05) -----------------------------------------
  tagPlanRunning: (n: number) => `${n} 个执行中`,
  tagPlanSettled: (n: number) => `${n} 个已收口`,
  tagPlanOrphan: (n: number) => `${n} \u573a\u8425\u9500\u6d3b\u52a8\u65e0\u5f52\u5c5e`,
  planStatCampaigns: (period: string) => `${period} \u00b7 \u4e0b\u6e38\u8425\u9500\u6d3b\u52a8`,
  planStatEmpty: "当前没有执行中的计划，头部不做拆解。",
  rosterPlan: "战略计划",
  rosterPlanWhy:
    "本周期打哪个市场、要达成什么。计划按周期排列，不做人工排序——周期本身就是顺序。",
  rosterPlanSettled: "已收口的计划",
  rosterPlanSettledWhy:
    "已结束和已归档的计划留在这里。它们不再接受修改，下游数据仍然指向它们。",
  newPlanEntry: "新建计划",
  planMoveTo: { draft: "\u8f6c\u4e3a\u8349\u7a3f", active: "\u5f00\u59cb\u6267\u884c", closed: "\u7ed3\u675f\u6218\u7565", archived: "\u5f52\u6863\u6218\u7565" },
  planSave: "保存修改",
  planNoFixed: "编号是这个计划的身份，创建后不可修改。",
  editPlanTitle: "修改战略计划",
  editPlanWhy:
    "调整战略方向、周期、负责人和主推解决方案。计划编号保留。",

  // --- 计划检查 (the dock) ---------------------------------------------------
  planAdviceTitle: "计划检查",
  planAdviceClear: "这批计划没有需要处理的地方。",
  planAdviceOpen: "打开计划",
  planAdviceOpenCampaigns: "\u67e5\u770b\u6d3b\u52a8",
  planAdviceOpenSegments: "查看细分",
  planAdviceApprove: "批准",
  planAdviceApproved: "已批准",
  planAdviceOverdue: (name: string) => `「${name}」的周期已经结束，但它还在执行中。`,
  planAdviceDraftStarted: (name: string) => `「${name}」的周期已经开始，它还是草稿。`,
  planAdviceNotActive: (name: string) => `「${name}」已批准，周期也开始了，但一直没有启用。`,
  planAdviceEarlyWork: (name: string, n: number) =>
    `\u300c${name}\u300d\u8fd8\u6ca1\u6709\u542f\u7528\uff0c\u5e95\u4e0b\u5df2\u7ecf\u6302\u4e86 ${n} \u573a\u8425\u9500\u6d3b\u52a8\u3002`,
  planAdviceNoCampaign: (name: string) => `\u300c${name}\u300d\u5728\u6267\u884c\u4e2d\uff0c\u5e95\u4e0b\u4e00\u573a\u8425\u9500\u6d3b\u52a8\u90fd\u6ca1\u6709\u3002`,
  planAdviceNoSegment: (name: string) => `「${name}」在执行中，但没有任何细分市场指向它。`,
  planAdviceNoObjective: (name: string) => `「${name}」没有写目标陈述。`,
  segmentCount: (n: number) => `${n} 个分层`,
} as const;

export const PLAN_STATUS_LABEL: Record<string, string> = {
  draft: "草稿",
  approved: "\u5df2\u53d1\u5e03",
  active: "执行中",
  closed: "已结束",
  archived: "已归档",
};

export const RECON_TEXT = {
  runStatus: "\u6700\u8fd1\u540c\u6b65",
  lastRun: "\u540c\u6b65\u65f6\u95f4",
  runUpdated: "\u5df2\u83b7\u53d6\u66f4\u65b0",
  runEmpty: "\u6ca1\u6709\u65b0\u589e",
  runFailed: "\u540c\u6b65\u5931\u8d25\uff0c\u53ef\u91cd\u8bd5",
  runIncomplete: "\u540c\u6b65\u672a\u5b8c\u6210\uff0c\u672c\u6279\u672a\u5199\u5165",
  runUnknown: "\u65e0\u8fd1\u671f\u540c\u6b65\u8bb0\u5f55",
  runUnavailable: "\u540c\u6b65\u72b6\u6001\u6682\u4e0d\u53ef\u7528",
  runCounts: "\u65b0\u589e / \u91cd\u590d",
  runUnmapped: "\u5f85\u9002\u914d\u6761\u76ee",
  runNote: "\u4ec5\u5c55\u793a\u8fd17\u5929\u8fd0\u884c\uff1b\u4e8b\u5b9e\u65e5\u671f\u4e0e\u540c\u6b65\u65f6\u95f4\u5206\u522b\u8bb0\u5f55\u3002",

  "saved": "\u5904\u7406\u5df2\u4fdd\u5b58",
  "activityList": "\u6d3b\u52a8\u6e05\u5355",
  "confirmPromote": "\u786e\u8ba4\u8f6c\u5165",
  "discuss": "\u4e0e\u5c0f\u807f\u8ba8\u8bba",
  "discussCampaign": "\u8bf7\u5206\u6790\u8fd9\u573a\u6d3b\u52a8\u7684\u6267\u884c\u8fdb\u5c55\u3001\u83b7\u5ba2\u6210\u679c\u548c\u4e0b\u4e00\u6b65\u884c\u52a8\uff1a",
  "discussSignal": "\u8bf7\u6838\u5bf9\u8fd9\u6761\u4fe1\u53f7\u7684\u4f9d\u636e\u3001\u8ddf\u8fdb\u4ef7\u503c\u548c\u4e0b\u4e00\u6b65\u884c\u52a8\uff1a",
  "all": "\u5171\u8ba1",
  "active": "\u8fdb\u884c\u4e2d",
  "upcoming": "\u5f85\u542f\u52a8",
  "attention": "\u5f85\u529e\u6d3b\u52a8",
  "paused": "\u5df2\u6682\u505c",
  "closed": "\u5df2\u7ed3\u675f",
  "searchCampaign": "\u641c\u7d22\u6d3b\u52a8\u3001\u6218\u7565\u3001\u5e02\u573a",
  "filterStatus": "\u6d3b\u52a8\u72b6\u6001",
  "allStatus": "\u5168\u90e8\u72b6\u6001",
  "activitySummary": "\u6d3b\u52a8\u9884\u7b97",
  "results": "\u6d3b\u52a8\u6210\u679c",
  "execution": "\u6267\u884c\u5b89\u6392",
  "related": "\u5173\u8054\u9700\u6c42",
  "overview": "\u76ee\u6807\u4e0e\u5b89\u6392",
  "plan": "\u5173\u8054\u6218\u7565",
  "market": "\u76ee\u6807\u5e02\u573a",
  "noPlan": "\u672a\u5173\u8054\u6218\u7565",
  "noMarket": "\u672a\u6307\u5b9a\u5e02\u573a",
  "owner": "\u8d1f\u8d23\u4eba",
  "schedule": "\u6d3b\u52a8\u65f6\u95f4",
  "notScheduled": "\u5c1a\u672a\u6392\u671f",
  "noOwner": "\u5f85\u5206\u6d3e",
  "noBudget": "\u672a\u8bbe\u9884\u7b97",
  "leads": "\u6d3b\u52a8\u7ebf\u7d22",
  "deals": "\u5f52\u56e0\u5546\u673a",
  "won": "\u8d62\u5355\u5546\u673a",
  "revenue": "\u8d62\u5355\u8425\u6536",
  "noLeads": "\u5c1a\u672a\u767b\u8bb0\u6d3b\u52a8\u7ebf\u7d22",
  "noDeals": "\u5c1a\u672a\u5f62\u6210\u5f52\u56e0\u5546\u673a",
  "readUnavailable": "\u5173\u8054\u6570\u636e\u6682\u4e0d\u53ef\u8bfb\u53d6",
  "outcomeMissing": "\u90e8\u5206\u6210\u4ea4\u91d1\u989d\u672a\u660e\u786e",
  "viewActivity": "\u67e5\u770b\u6d3b\u52a8",
  "details": "\u6267\u884c\u4e0e\u6210\u679c",
  "start": "\u5f00\u59cb\u6d3b\u52a8",
  "scheduleAction": "\u5b89\u6392\u6392\u671f",
  "pause": "\u6682\u505c\u6d3b\u52a8",
  "resume": "\u6062\u590d\u6d3b\u52a8",
  "complete": "\u5b8c\u6210\u6d3b\u52a8",
  "cancel": "\u53d6\u6d88\u6d3b\u52a8",
  "edit": "\u7f16\u8f91\u6d3b\u52a8",
  "addExecution": "\u65b0\u589e\u6267\u884c\u9879",
  "editExecution": "\u7f16\u8f91\u6267\u884c\u9879",
  "registerLead": "\u767b\u8bb0\u7ebf\u7d22",
  "executionNone": "\u5c1a\u672a\u5b89\u6392\u6267\u884c\u9879",
  "pendingTasks": "\u5f85\u529e",
  "completedTasks": "\u5b8c\u6210",
  "skippedTasks": "\u8df3\u8fc7",
  "noResults": "\u6210\u679c\u5c1a\u672a\u4ea7\u751f",
  "budget": "\u6d3b\u52a8\u9884\u7b97",
  "budgetBasis": "\u9884\u7b97\u4e3a\u8ba1\u5212\u91d1\u989d\uff1b\u5f52\u56e0\u8d62\u5355\u8425\u6536\u4e0d\u7b49\u4e8e\u5229\u6da6\u3002",
  "returnRatio": "\u8425\u6536\uff0f\u9884\u7b97",
  "remaining": "\u5f85\u5b8c\u6210",
  "overdue": "\u5df2\u903e\u671f",
  "due": "\u8ba1\u5212\u5b8c\u6210",
  "unspecified": "\u672a\u660e\u786e",
  "viewLead": "\u67e5\u770b\u7ebf\u7d22",
  "viewDeal": "\u67e5\u770b\u5546\u673a",
  "sourceScope": "\u6765\u6e90\u4e0e\u5173\u6ce8",
  "sourcePanel": "\u6765\u6e90\u60c5\u51b5",
  "sourceRecord": "\u539f\u59cb\u8bb0\u5f55",
  "sourceManual": "\u4eba\u5de5\u767b\u8bb0",
  "sourceFeed": "\u5916\u90e8\u4fe1\u53f7",
  "feedConfigured": "\u5916\u90e8\u6e90\u5df2\u914d\u7f6e",
  "feedOff": "\u5916\u90e8\u6e90\u672a\u63a5\u5165",
  "feedNotVerified": "\u5c1a\u65e0\u6210\u529f\u91c7\u96c6\u8bb0\u5f55",
  "latestEvidence": "\u6700\u8fd1\u4fe1\u53f7\u65e5\u671f",
  "notSyncTime": "\u4fe1\u53f7\u65e5\u671f\u4e0d\u662f\u540c\u6b65\u6210\u529f\u65f6\u95f4\u3002",
  "sourceHint": "\u4ec5\u70b9\u51fb\u83b7\u53d6\u66f4\u65b0\u65f6\u53d1\u8d77\u91c7\u96c6\uff1b\u6253\u5f00\u9875\u9762\u4e0d\u89e6\u53d1\u91c7\u96c6\u6216\u6a21\u578b\u8c03\u7528\u3002",
  "focusScope": "\u5173\u6ce8\u8303\u56f4",
  "focusAll": "\u5168\u90e8\u8303\u56f4",
  "focusNamed": "\u91cd\u70b9\u5ba2\u6237",
  "focusMarket": "\u5e02\u573a\u5173\u6ce8",
  "focusGeneral": "\u5176\u4ed6\u4fe1\u53f7",
  "focusUnavailable": "\u5173\u6ce8\u8303\u56f4\u6570\u636e\u6682\u4e0d\u53ef\u8bfb\u53d6",
  "focusBasis": "\u91cd\u70b9\u5ba2\u6237\u6309\u5168\u5c40\u540d\u5355\u5173\u8054\uff1b\u5e02\u573a\u5173\u6ce8\u6309\u5df2\u5339\u914d\u5ba2\u6237\u7684\u7ec6\u5206\u5e02\u573a\u5173\u8054\u3002\u4ec5\u5f71\u54cd\u7b5b\u9009\uff0c\u4e0d\u6539\u53d8\u8bc4\u5206\u6216\u6765\u6e90\u3002",
  "focusNamedBasis": "\u5df2\u5339\u914d\u5168\u5c40\u91cd\u70b9\u5ba2\u6237\u540d\u5355",
  "focusMarketBasis": "\u5df2\u5339\u914d\u5ba2\u6237\u7684\u7ec6\u5206\u5e02\u573a",
  "focusOriginal": "\u539f\u5b9a\u5411\u6765\u6e90",
  "focusNoRelation": "\u5c1a\u672a\u5173\u8054\u5173\u6ce8\u8303\u56f4",
  "pending": "\u5f85\u5224\u65ad",
  "processed": "\u5df2\u5904\u7406",
  "allSignals": "\u5168\u90e8\u4fe1\u53f7",
  "summaryPending": "\u7b49\u5f85\u5224\u65ad",
  "summaryUnmatched": "\u5c1a\u672a\u5339\u914d\u5ba2\u6237",
  "summaryRecent": "\u8fd1\u4e03\u5929\u65b0\u589e",
  "evidenceTitle": "\u4fe1\u53f7\u4f9d\u636e",
  "scoreBasis": "\u4f18\u5148\u53c2\u8003",
  "scoreHint": "\u7c7b\u578b\u6743\u91cd\u3001\u65f6\u6548\u8870\u51cf\u4e0e\u5ba2\u6237\u5339\u914d\u5171\u540c\u8ba1\u7b97\uff1b\u4e0d\u4ee3\u8868\u771f\u5b9e\u6027\u5df2\u7ecf\u6838\u9a8c\u3002",
  "evidenceDate": "\u4fe1\u53f7\u65e5\u671f",
  "evidenceSource": "\u8bb0\u5f55\u6765\u6e90",
  "evidenceBrief": "\u539f\u59cb\u6458\u8981",
  "noSourceLink": "\u672a\u63d0\u4f9b\u539f\u59cb\u94fe\u63a5",
  "currentScore": "\u5f53\u524d\u53c2\u8003\u5206",
  "savedScore": "\u5df2\u5b58\u8bc4\u5206",
  "evidenceAge": "\u8ddd\u4eca\u5929\u6570",
  "matchCustomer": "\u5339\u914d\u5ba2\u6237",
  "noVerified": "\u5f85\u4eba\u5de5\u6838\u5b9e",
  "decide": "\u8f6c\u4e3a\u7ebf\u7d22",
  "ignore": "\u5ffd\u7565\u4fe1\u53f7",
  "signalSearch": "\u641c\u7d22\u4e3b\u9898\u3001\u5ba2\u6237\u6216\u6458\u8981",
  "unscored": "\u672a\u4fdd\u5b58\u8bc4\u5206",
  "referenceOnly": "\u53c2\u8003",
  "signalTotal": "\u4fe1\u53f7\u603b\u6570",
  "sourceCount": "\u73b0\u6709\u8bb0\u5f55",
  "queryEmpty": "\u6ca1\u6709\u7b26\u5408\u6761\u4ef6\u7684\u8bb0\u5f55",
  "reset": "\u67e5\u770b\u5168\u90e8",
  "activityUnavailable": "\u6d3b\u52a8\u4e0d\u5b58\u5728\u3001\u4e0d\u53ef\u7f16\u8f91\u6216\u65e0\u6743\u67e5\u770b",
  "executionUnavailable": "\u6267\u884c\u9879\u4e0d\u5b58\u5728\u3001\u4e0d\u53ef\u7f16\u8f91\u6216\u65e0\u6743\u67e5\u770b",
  "newExecution": "\u65b0\u589e\u6267\u884c\u9879",
  "editExecutionTitle": "\u7f16\u8f91\u6267\u884c\u9879",
  "scopeCount": "\u5173\u8054\u5173\u6ce8",
  "sourceHistory": "\u539f\u59cb\u6765\u6e90\u4e0e\u5173\u8054\u8303\u56f4\u5206\u522b\u5c55\u793a\uff0c\u5173\u8054\u53d8\u5316\u4e0d\u4f1a\u6539\u5199\u539f\u59cb\u8bc1\u636e\u3002",
  "timing": "\u65f6\u95f4\u4e0e\u6765\u6e90",
  "executionBasis": "\u5df2\u5b8c\u6210\u4e0e\u5df2\u8df3\u8fc7\u5747\u89c6\u4e3a\u7ed3\u6e05\uff1b\u4ecd\u6709\u5f85\u529e\u65f6\u4e0d\u80fd\u5b8c\u6210\u6d3b\u52a8\u3002",
  "noExecutionTarget": "\u8bf7\u5148\u9009\u62e9\u6d3b\u52a8",
  "allActivities": "\u5168\u90e8\u6d3b\u52a8",
  "unitActivities": "\u573a\u6d3b\u52a8",
  "unitSignals": "\u6761\u4fe1\u53f7",
  "unitLeads": "\u6761",
  "unitDeals": "\u4e2a",
  "unitTasks": "\u9879",
  "unavailable": "\u6682\u4e0d\u53ef\u7528",
  "syncedNone": "\u6ca1\u6709\u53ef\u786e\u8ba4\u7684\u540c\u6b65\u8bb0\u5f55",
  "dismissDuplicate": "\u6807\u8bb0\u91cd\u590d",
  "duplicateHint": "\u4ec5\u5f53\u540c\u4e00\u4e8b\u4ef6\u91cd\u590d\u51fa\u73b0\u65f6\u6807\u8bb0\uff1b\u540c\u4e00\u5ba2\u6237\u7684\u4e0d\u540c\u9879\u76ee\u5206\u522b\u4fdd\u7559\u3002",
  "readOnly": "\u5f53\u524d\u6d3b\u52a8\u5df2\u7ed3\u675f\uff0c\u4ec5\u53ef\u56de\u67e5\u6210\u679c",
  "dateUnknown": "\u65e5\u671f\u672a\u8bb0\u5f55",
  "feedStatus": "\u63a5\u5165\u72b6\u6001",
  "ingestCount": "\u5916\u90e8\u8bb0\u5f55",
  "manualCount": "\u4eba\u5de5\u8bb0\u5f55",
  "namedLink": "\u91cd\u70b9\u540d\u5355",
  "marketLink": "\u7ec6\u5206\u5e02\u573a",
  "channel": "\u6d3b\u52a8\u6e20\u9053",
  "outcomeHint": "\u7ebf\u7d22\u548c\u5546\u673a\u53ef\u80fd\u5c5e\u4e8e\u540c\u4e00\u9700\u6c42\uff0c\u6570\u91cf\u4e0d\u76f8\u52a0\u3002"
} as const;

export const CAMPAIGN_TEXT = {
  returnBasis: "\u5f52\u56e0\u8d62\u5355\u8425\u6536 \u00f7 \u6d3b\u52a8\u9884\u7b97\uff0c\u975e\u5229\u6da6\u56de\u62a5\u7387",
  wonRevenue: "\u5f52\u56e0\u8d62\u5355\u8425\u6536",
  returnUnknown: "\u672a\u8bbe\u9884\u7b97\u6216\u5e01\u79cd\u4e0d\u4e00\u81f4\u65f6\u4e0d\u8ba1\u7b97\u500d\u6570",

  registerLead: "\u767b\u8bb0\u7ebf\u7d22",
  executionUnavailable: "\u6267\u884c\u6570\u636e\u672a\u53d6\u5f97",
  executionUpgrade: "\u6267\u884c\u7ba1\u7406\u9700\u5546\u52a1\u7248",
  executionDenied: "\u65e0\u6267\u884c\u6570\u636e\u6743\u9650",

  newCampaign: "\u65b0\u5efa\u6d3b\u52a8",
  newExecution: "新增执行项",
  editCampaign: "\u7f16\u8f91\u6d3b\u52a8",
  newCampaignTitle: "\u65b0\u5efa\u6d3b\u52a8",
  newCampaignWhy: "\u8425\u9500\u6d3b\u52a8\u662f\u7ebf\u7d22\u548c\u5546\u673a\u5f52\u56e0\u7684\u951a\u70b9\uff1a\u7ebf\u7d22\u6765\u81ea\u54ea\u573a\u8425\u9500\u6d3b\u52a8\uff0c\u8fd9\u91cc\u8bf4\u4e86\u7b97\u3002\u65b0\u5efa\u7684\u8425\u9500\u6d3b\u52a8\u5148\u662f\u8349\u7a3f\uff0c\u4e4b\u540e\u5728\u5217\u8868\u91cc\u6392\u671f\u3001\u5f00\u59cb\u6216\u53d6\u6d88\u3002",
  editCampaignWhy: "改名称、归属计划和细分、渠道、预算、负责人、起止日。编号和状态不在这里改。",
  formNo: "\u6d3b\u52a8\u7f16\u53f7",
  formNoFixed: "编号登记后不能改",
  formName: "\u6d3b\u52a8\u540d\u79f0",
  formPlan: "所属战略计划",
  formNoTargetMarkets: "\u8fd9\u4efd\u6218\u7565\u5c1a\u672a\u9009\u62e9\u76ee\u6807\u5e02\u573a\uff0c\u4ecd\u53ef\u5b89\u6392\u6218\u7565\u7ea7\u6d3b\u52a8\u3002",
  formSegment: "目标细分市场",
  formChannel: "渠道",
  formOwner: "负责人",
  formBudget: "预算",
  formCurrency: "币种",
  formStarts: "开始日",
  formEnds: "结束日",
  formNone: "不指定",
  formAnchor: "编号是线索和商机归因引用的锚点，登记后不能再改，请先想好。",
  formCreate: "\u521b\u5efa\u6d3b\u52a8",
  formSave: "保存修改",
  tagCount: (n: number) => `${n} \u4e2a\u8425\u9500\u6d3b\u52a8`,
  tagSpend: (budget: string, won: string) => `\u9884\u7b97 ${budget} \u00b7 \u5f52\u56e0\u8d62\u5355\u8425\u6536 ${won}`,
  executionsTitle: "\u8425\u9500\u6d3b\u52a8\u6267\u884c\u9879",
  executionsWhy:
    "\u4e00\u573a\u8425\u9500\u6d3b\u52a8\u7531\u54ea\u4e9b\u52a8\u4f5c\u6784\u6210\u3002\u4e0a\u9762\u90a3\u5217\u300cN/M \u5b8c\u6210\u300d\u5c31\u662f\u4ece\u8fd9\u91cc\u6570\u51fa\u6765\u7684\u2014\u2014\u800c\u4e14\u8fd8\u6709\u672a\u5b8c\u6210\u9879\u65f6\uff0c\u8425\u9500\u6d3b\u52a8\u65e0\u6cd5\u6807\u8bb0\u5b8c\u6210\u3002",
  executionsNone: "还没有执行项",
  executionsNoneWhy: "\u5148\u628a\u8981\u505a\u7684\u52a8\u4f5c\u5217\u51fa\u6765\uff0c\u8425\u9500\u6d3b\u52a8\u624d\u80fd\u88ab\u63a8\u8fdb\u548c\u6536\u5c3e\u3002",
  executionCampaign: "\u8425\u9500\u6d3b\u52a8",
  executionPickCampaign: "\u9009\u62e9\u6d3b\u52a8",
  executionTitle: "动作",
  executionEdit: "编辑执行项",
  executionEditDenied: "\u4f60\u6ca1\u6709\u7f16\u8f91\u6d3b\u52a8\u6267\u884c\u9879\u7684\u6743\u9650",
  executionEditFrozen: "\u8425\u9500\u6d3b\u52a8\u5df2\u5b8c\u6210\uff0c\u6267\u884c\u9879\u5df2\u51bb\u7ed3",
  executionType: "类型",
  focusedExecution: "当前执行项",
  executionTypeLabel: {
    outreach: "外呼触达",
    content: "内容投放",
    event: "活动",
    nurture: "培育",
    handoff: "转交销售",
  } as Record<string, string>,
  executionAssignee: "负责人",
  executionDue: "计划完成",
  executionStatus: "状态",
  executionStatusLabel: {
    pending: "未开始",
    in_progress: "进行中",
    done: "已完成",
    skipped: "已跳过",
  } as Record<string, string>,
  executionEditing: "编辑哪一项",
  executionNew: "新建执行项",
  executionDelete: "删除执行项",
  executionDeleteConsequence: "\u8fd9\u4e00\u9879\u4f1a\u4ece\u8425\u9500\u6d3b\u52a8\u91cc\u5220\u6389\uff0c\u4e0d\u53ef\u6062\u590d\u3002\u5df2\u5b8c\u6210\u7684\u8425\u9500\u6d3b\u52a8\u4e0d\u80fd\u5220\u3002",
  executionSave: "保存执行项",
  executionSaved: "已保存",
  executionsDenied: "\u4f60\u6ca1\u6709\u7ef4\u62a4\u8425\u9500\u6d3b\u52a8\u6267\u884c\u9879\u7684\u6743\u9650",
  executionBlocks:
    "\u300c\u672a\u5f00\u59cb\u300d\u548c\u300c\u8fdb\u884c\u4e2d\u300d\u90fd\u7b97\u672a\u5b8c\u6210\u2014\u2014\u53ea\u8981\u8fd8\u6709\u4e00\u9879\uff0c\u8fd9\u573a\u8425\u9500\u6d3b\u52a8\u5c31\u4e0d\u80fd\u6807\u8bb0\u4e3a\u5df2\u5b8c\u6210\u3002\u505a\u5b8c\u6216\u8df3\u8fc7\u5b83\uff0c\u4e24\u8005\u90fd\u7b97\u7ed3\u6e05\u3002\u5df2\u5b8c\u6210\u7684\u8425\u9500\u6d3b\u52a8\u5176\u6267\u884c\u9879\u88ab\u51bb\u7ed3\uff1a\u5b83\u4eec\u6b63\u662f\u8fd9\u573a\u8425\u9500\u6d3b\u52a8\u636e\u4ee5\u6536\u5c3e\u7684\u8bb0\u5f55\u3002",
  title: "营销活动",
  description:
    "\u8425\u9500\u6d3b\u52a8\u662f\u5f52\u56e0\u7684\u951a\u70b9\u3002\u56de\u62a5\u6309\u8d62\u5355\u6536\u5165\u8ba1\uff0c\u4e0d\u6309\u7ba1\u9053\u989d\u2014\u2014\u672a\u6210\u4ea4\u7684\u7ba1\u9053\u8fd8\u4e0d\u662f\u56de\u62a5\u3002",
  // The headline. The page's central claim is the RETURN RULE, and it lived
  // only in a code comment and a section subtitle - so a reader could take the
  // ROI column at face value without ever meeting the caveat that makes it
  // mean something. It goes where the numbers are.
  lead: (n: number) => `${n} \u573a\u8425\u9500\u6d3b\u52a8`,
  leadSpend: (budget: string, won: string) => `预算 ${budget} · 已回收 ${won}`,
  leadRule: "回报只计赢单收入。管道额不算回报——未成交的钱还不是钱。",
  rowCount: (n: number) => `${n} \u573a\u8425\u9500\u6d3b\u52a8`,
  columnName: "\u8425\u9500\u6d3b\u52a8",
  columnChannel: "渠道",
  // campaign.channel is an open code (VARCHAR, no CHECK); these are the ones
  // seen so far, and an unknown code prints as itself rather than a blank.
  channelLabel: { outbound: "主动外拓", inbound: "集客", event: "活动", webinar: "线上研讨", content: "内容营销", partner: "伙伴渠道", ads: "广告投放" } as Record<string, string>,
  nameMeta: (no: string, channel: string | null) => (channel ? `${no} · ${channel}` : no),
  columnBudget: "预算",
  columnProgress: "执行进度",
  columnStatus: "状态",
  columnReturn: "回报",
  emptyTitle: "\u8fd8\u6ca1\u6709\u8425\u9500\u6d3b\u52a8",
  emptyDescription: "把战略与细分市场变成具体的触达动作。",
  progress: (done: number, total: number, skipped: number) =>
    skipped > 0
      ? `${done}/${total} 完成（${skipped} 跳过）`
      : `${done}/${total} 完成`,
} as const;

export const CAMPAIGN_STATUS_LABEL: Record<string, string> = {
  draft: "草稿",
  scheduled: "已排期",
  running: "进行中",
  paused: "暂停",
  completed: "已完成",
  cancelled: "已取消",
};

/** 漏斗退出原因 (incr/0033). Nine codes, one vocabulary, read at every stage. */
export const EXIT_REASON_LABEL: Record<string, string> = {
  duplicate: "重复记录",
  not_a_fit: "需求不匹配",
  no_budget: "没有预算",
  no_decision: "迟迟没有决策",
  lost_to_competitor: "输给竞争对手",
  timing: "时机不对",
  customer_withdrew: "客户取消了项目",
  unreachable: "联系不上",
  other: "其他",
};

export const FUNNEL_TEXT = {
  unit: {"signal": "\u6761\u4fe1\u53f7", "lead": "\u6761\u7ebf\u7d22", "opportunity": "\u4e2a\u5546\u673a", "project": "\u4e2a\u9879\u76ee", "revenue": "\u7b14\u671f\u6b21"},
  inventoryNote: "\u5404\u9636\u6bb5\u72ec\u7acb\u8ba1\u6570\uff0c\u4e0d\u8de8\u9636\u6bb5\u7d2f\u52a0",
  unavailable: "\u5f53\u524d\u65e0\u6cd5\u67e5\u770b\u8be5\u9636\u6bb5\u6570\u636e",
  reasonsUnavailable: "\u7ec8\u6b62\u539f\u56e0\u672a\u53d6\u5f97",

  title: "漏斗全景",
  why: "每一段的数字都是各自模块里那些行的计数。「没有记录原因」有两种来路：商机、项目、回款三段还没有录入入口；信号和线索有入口，但更早结束的行本来就没留下原因。",
  moduleWhy: "信号 → 线索 → 商机 → 项目 → 回款。这是唯一一个讲整条链的页面——其余每个模块只讲自己那一段。",
  stage: {
    signal: "信号",
    lead: "线索",
    opportunity: "商机",
    project: "项目",
    revenue: "回款",
  } as Record<string, string>,
  part: {
    advanced: "已推进",
    open: "在手上",
    exited: "已终止",
  } as Record<string, string>,
  passed: (pct: number, reached: number) => `${pct}% \u5df2\u63a8\u8fdb \u00b7 \u5f53\u524d ${reached}`,
  nothingReached: "\u5f53\u524d\u6682\u65e0\u8bb0\u5f55",
  byStage: "分段明细",
  // SAYS THE FACT, NOT A CAUSE. A row can be unexplained because the stage has
  // no surface that asks (商机/项目/回款 today) or because it ended before the
  // reason was ever recorded - and the count cannot tell those apart.
  unexplained: (n: number) => `${n} 条终止没有记录原因`,
  blind: (stages: string) => `你没有权限看：${stages}。这些段不显示，而不是显示为 0。`,
  listSeparator: "、",
  tagEntered: (n: number) => `${n} 条进入`,
  tagLive: (n: number) => `${n} 条在手上`,
  tagLeak: (stage: string, n: number) => `${stage}漏最多：${n} 条`,
} as const;

export const LEAD_TEXT = {
  sourceUnavailable: "\u6765\u6e90\u6d3b\u52a8\u4e0d\u53ef\u7528",

  viewOpportunity: "\u67e5\u770b\u5546\u673a",
  campaignSource: "\u6765\u6e90\u6d3b\u52a8",
  confirmSource: "\u786e\u8ba4\u6b64\u7ebf\u7d22\u6765\u81ea\u8be5\u6d3b\u52a8\uff1b\u4fdd\u5b58\u540e\u6765\u6e90\u4e0d\u53ef\u4fee\u6539",

  editDetails: "\u7f16\u8f91\u4fe1\u606f",
  editDetailsHint: "\u4fee\u6b63\u516c\u53f8\u4e0e\u8054\u7cfb\u4eba\u540d\u79f0\uff0c\u4fdd\u7559\u539f\u6765\u6e90\u548c\u8f6c\u5316\u8bb0\u5f55\u3002",
  title: "线索",
  // 模块头部 (design_yucer_110). `description` above is the SECTION's line and
  // stays with the table; this one explains the module.
  moduleWhy:
    "信号升级成线索，线索合格后转化为商机。「智能分配」按区域和负载给出该谁接的建议，采纳与否由你定——无人认领的线索无法判定合格。",
  addLead: "添加线索",
  addLeadWhy: "展会、电话、转介绍来的线索——它们背后没有信号。填了就进线索池，由「智能分配」决定谁接。",
  formContact: "联系人",
  formNoAccount: "暂不匹配",
  formAccountWhy: "没有客户就没有区域，分派和转商机都走不了。也可以之后在行操作里补。",
  formOwnerNote: "负责人和评分这里不填：谁接由「智能分配」按区域和负载给建议；评分是信号的算法，手工录入的线索没有信号。",
  formSave: "保存线索",

  searchLabel: "检索",
  resetFilters: "清空筛选",
  searchHint: "公司、线索号、联系人、负责人",
  filterAllStatus: "全部状态",
  filterAllOwners: "全部负责人",
  filterUnowned: "无人认领",
  filteredCount: (n: number, total: number) => `${n} / ${total} 条`,
  noMatch: "没有匹配的线索",
  noMatchWhy: "换个关键词，或把筛选条件放宽。",
  startWork: "开始跟进",
  convertWhy: (company: string) => `\u628a\u300c${company}\u300d\u8f6c\u6210\u5546\u673a\u3002\u8f6c\u5316\u8fd9\u4e00\u523b\u6765\u6e90\u8425\u9500\u6d3b\u52a8\u88ab\u590d\u5236\u5230\u5546\u673a\u4e0a\u5e76\u51bb\u7ed3\uff0c\u4e4b\u540e\u6539\u4e0d\u4e86\u3002`,
  convertRequirement: "客户需求",
  convertRequirementHint: "客户要解决什么问题",
  convertRequirementWhy: "商机必须说清客户要什么——没坐在那场会里的人，靠这句话判断该不该投入。之后可以改。",

  terminate: "终结线索",
  terminateConsequence: "这条线索是真的，但机会没了。记录会保留，并计入漏斗的分母——原因会被记下来，之后能按原因看漏在哪一段。",
  hintTerminateWhy: "机会曾经真实存在，但黄了——与「判定不合格」是两回事",
  exemptAsksReason: "这个动作会先问原因，比确认框更强",
  endSubmit: "确认结束",
  endReason: "原因",
  endReasonPick: "选择原因",
  endNote: "补充说明",
  endNoteRequired: "选了「其他」就必须写清楚",
  endNoteOptional: "可留空",

  hintAlreadyWorking: "已经在跟进或已有判定了",
  claim: "认领线索",
  assign: "分派线索",
  handOver: "转让负责人",
  matchAccount: "匹配客户",
  matchWhy: (company: string) => `把「${company}」连到客户档案。没有客户就没有区域，分派和转商机都走不了。`,
  matchSubmit: "匹配",
  matchPick: "选择客户",
  columnAccount: "客户",
  openAccount: "打开客户档案",
  remove: "删除线索",
  removeConsequence: "删除后不可恢复。这条线索将不再出现在任何漏斗统计里——如果它是真实存在过的机会，应该用「判定不合格」保留记录。",
  hintAlreadyOwned: "已经有负责人了——要换人请用「转让负责人」",
  hintAlreadyMatched: "已经匹配过客户了",
  hintAssignOpensPanel: "打开右侧「智能分配」，按区域和负载给建议",
  hintConvertedKept: "已转商机的线索不能删除——它是那个商机来源的唯一记录",
  bulkRefused: (n: number) => `有 ${n} 条没有删除`,

  bulkTarget: (n: number) => `已选的 ${n} 条线索`,
  bulkRemoveConsequence: "删除后无法恢复，已转为商机的线索会保留。",
  deleteSelected: (n: number) => `删除 ${n} 条`,
  columnRegion: "区域",
  noRegion: "无区域",
  tagOpen: (n: number) => `${n} 条在跟`,
  tagQualified: (n: number) => `${n} 条已合格`,
  tagUnowned: (n: number) => `${n} 条无人认领`,
  tagConverted: (n: number) => `${n} 条已转商机`,
  description:
    "\u7ebf\u7d22\u5408\u683c\u540e\u8f6c\u5316\u4e3a\u5546\u673a\u3002\u8f6c\u5316\u90a3\u4e00\u523b\uff0c\u6765\u6e90\u8425\u9500\u6d3b\u52a8\u88ab\u590d\u5236\u5230\u5546\u673a\u4e0a\u5e76\u51bb\u7ed3\u2014\u2014\u5f52\u56e0\u4e0d\u9760\u4e8b\u540e\u586b\u5199\u3002",
  columnCompany: "公司",
  columnScore: "评分",
  columnSource: "来源",
  columnOwner: "负责人",
  columnStatus: "状态",
  sourceCampaign: "\u8425\u9500\u6d3b\u52a8",
  sourceSignal: "\u5546\u673a\u4fe1\u53f7",
  sourceSignalCampaign: "\u4fe1\u53f7\u6240\u5c5e\u8425\u9500\u6d3b\u52a8",
  sourceSelf: "自拓",
  qualify: "标记合格",
  disqualify: "判定不合格",
  // The consequence, written from what the code actually does rather than from
  // what the word suggests. advanceLead only refuses a CONVERTED lead, so the
  // rule would let a disqualified one move again - but this list treats
  // disqualified as terminal and greys every action, so from here it is
  // one-way. The sentence states the interface's behaviour, because that is
  // the one the reader is about to be held to.
  disqualifyConsequence:
    "判定后这条线索的所有动作都会灰掉，无法从这个列表改回。",
  disqualifyTarget: (subject: string) => `线索「${subject}」`,
  convert: "转化为商机",
  converted: "已转化",
  hintTerminal: "线索已经结案，没有可做的动作",
  hintNoTriage: "你没有分拣线索的权限",
  hintNotQualified: "线索还没有判定为合格",
  hintAlreadyQualified: "线索已经判定为合格",
  hintNoOwner: "还没有归属——先「认领」或用「智能分配」指给人，再做判定",
  hintNoConvert: "你没有转化线索的权限",
  needAccount: "需先匹配客户",
  emptyTitle: "还没有线索",
  emptyDescription: "信号升级后会出现在这里。",
} as const;

export const LEAD_STATUS_LABEL: Record<string, string> = {
  new: "新线索",
  working: "跟进中",
  qualified: "已合格",
  converted: "\u5df2\u8f6c\u5546\u673a",
  disqualified: "\u5df2\u7ed3\u675f",
};

export const WINLOSS_TEXT = {
  // 行菜单的 XX（ROW_OPS）：原因配置 / 删除原因。
  reasonNoun: "原因",
  searchHint: "商机名或编号",
  filterOutcome: "结果",
  filterAllOutcomes: "全部结果",
  recordTitle: (name: string) => `记录复盘：${name}`,
  // 赢丢原因的配置面 (0039)。
  reasonConfigTitle: "赢丢原因",
  reasonCount: (n: number) => `${n} 条原因`,
  reasonConfigWhy: "复盘时可选的原因。被复盘引用后不能删除。",
  addReason: "新建原因",
  editReason: "编辑",
  saveReason: "保存",
  reasonCode: "原因代码",
  reasonCodeHint: "创建后不可更改。已存在的代码表示改名。",
  reasonName: "原因名称",
  colReasonName: "原因",
  colApplies: "适用结果",
  colCited: "被引用",
  appliesWon: "赢单",
  appliesLost: "丢单",
  appliesBoth: "赢丢皆可",
  appliesHint: "至少选一种。像「客户未决」这样只解释丢单的，就只勾丢单。",
  reasonDeleteConsequence: "该原因将从复盘表单中移除。已引用它的复盘不受影响——引用中的原因删不掉。",
  opUp: "上移",
  opDown: "下移",
  opDelete: "删除",

  tagPending: (n: number) => (n === 0 ? "没有待复盘的" : `${n} 单待复盘`),
  // Its own section now, so the title names the SUBJECT rather than one of its
  // two states - the pending list is a filter of this, not the whole of it.
  sectionTitle: "总结复盘",
  filterPending: "待复盘",
  filterAll: "全部复盘",
  allEmptyTitle: "还没有关闭的商机",
  allEmptyDescription: "赢单或丢单后，商机会出现在这里等待复盘。",
  columnState: "状态",
  reviewed: "已复盘",
  recordHintDone: "这一单已经复盘过了",
  recordHintDenied: "你没有记录复盘的权限",
  title: "待复盘",
  description:
    "已关闭但还没有复盘的商机。赢丢原因是结构化数据，回流给评分与建议——不写就没有闭环。",
  columnOpportunity: "商机",
  columnOutcome: "结果",
  columnAmount: "金额",
  columnClosed: "关闭时间",
  outcomeWon: "赢单",
  outcomeLost: "丢单",
  outcomeAbandoned: "放弃",
  // 作战页上的结局与复盘 (YC-065 R7).
  dealReviewTitle: "结局与复盘",
  dealReviewOwed: "待复盘",
  dealReviewLocked: "复盘需要商务版",
  dealReviewEdit: "修改复盘",
  dealReviewExit: (reason: string) => `退出原因:${reason}`,
  record: "写复盘",
  reasonLabel: "主要原因",
  reasonNone: "未选择",
  competitorLabel: "竞争对手",
  lessonsLabel: "经验",
  save: "保存",
  cancel: "取消",
  saved: "已记录",
  emptyTitle: "没有待复盘的商机",
  emptyDescription: "商机关闭后会出现在这里，直到复盘写完。",
} as const;

export const WINLOSS_REASON_LABEL: Record<string, string> = {
  price: "价格",
  fit: "方案匹配度",
  timing: "时机",
  competitor: "竞争对手",
  no_decision: "客户未决策",
  other: "其他",
};

/** 商机阶段目录的配置面 (incr/0057-0059)。 */
export const STAGE_CONFIG_TEXT = {
  noun: "阶段",
  title: "商机阶段",
  stageCount: (n: number) => `${n} 个阶段`,
  why: "商机从起点出发，经过各个过程阶段，到赢单或丢单这两个终点结束。可以改名称、调顺序、改默认赢率，或增删过程阶段；新建的阶段自动排在起点与终点之间，终点永远在最后，它的默认赢率由系统固定。",
  add: "新建阶段",
  save: "保存",
  codeLabel: "阶段代码",
  codeHint: "创建后不可更改。已存在的代码表示改名。",
  nameLabel: "阶段名称",
  colName: "阶段",
  deleteConsequence: "该阶段将从阶段目录中移除。仍有商机停留在这个阶段，或它是工作区最后一个过程阶段（起点）、最后一个赢单或丢单终点时，删不掉。",
  colPosition: "位置",
  colProbability: "默认赢率",
  colUsed: "商机数",
  positionStart: "起点",
  positionProcess: "过程",
  positionWon: "终点 · 赢单",
  positionLost: "终点 · 丢单",
  probabilityLabel: "默认赢率",
  probabilityHint: "0-100 之间的整数。",
  probabilityFixedWon: "固定 100%",
  probabilityFixedLost: "固定 0%",
  probabilityFixedHint: "终点（赢单、丢单）的默认赢率由系统固定，不可编辑。",
} as const;

/** 签约类型 / 业务形态两张目录的配置面 (incr/0067)。 */
export const CONTRACT_TYPE_TEXT = {
  noun: "类型",
  title: "签约类型",
  count: (n: number) => `${n} 个类型`,
  why: "这笔交易的性质——新签/续签/增购，可改名、调顺序、增删。新建商机时按客户历史自动给一个默认值，销售可以改。",
  add: "新建类型",
  save: "保存",
  codeLabel: "类型代码",
  codeHint: "创建后不可更改。已存在的代码表示改名。",
  nameLabel: "类型名称",
  colName: "类型",
  colFiled: "商机数",
  deleteConsequence: "该类型将从签约类型目录中移除。归在它下面的商机不受影响——有商机在用就删不掉。",
} as const;

export const BUSINESS_FORM_TEXT = {
  noun: "形态",
  title: "业务形态",
  count: (n: number) => `${n} 个形态`,
  why: "卖的是什么——项目定制类/标化产品类/咨询服务类，可改名、调顺序、增删。停滞天数也按形态设。",
  add: "新建形态",
  save: "保存",
  codeLabel: "形态代码",
  codeHint: "创建后不可更改。已存在的代码表示改名。",
  nameLabel: "形态名称",
  colName: "形态",
  colFiled: "商机数",
  deleteConsequence: "该形态将从业务形态目录中移除。归在它下面的商机不受影响——有商机在用就删不掉。",
  colStallOverride: "停滞天数",
  stallOverrideLabel: "停滞天数覆盖",
  stallOverrideHint: "留空表示沿用工作区的默认停滞天数。定制项目通常比标品谈得久，这里按形态单独设。",
  stallOverrideDefault: (n: number) => `默认 ${n} 天`,
} as const;

/** incr/0027：唯一能写入采购角色的控件，它只存在于商机上。 */
export const BUYING_ROLE_TEXT = {
  title: "这一单的采购角色",
  description:
    "谁签字、谁评估、谁能引荐——都是相对这一笔采购而言的。同一个人在另一单里可以是另一个角色。",
  person: "联系人",
  pickPerson: "选择联系人",
  removeFromDeal: "移出本单",
  role: "在本单的角色",
  // 立场是独立于角色的第二个维度 (owner, 2026-09-21: 对我方的立场态度), 跟
  // "role" 分开两个 Field, 不是同一个下拉的另一组选项。
  stance: "对我方的立场",
  stanceNotStated: "还没表过态",
  influence: "在本单的影响力 0-100",
  save: "保存角色",
  saved: "已保存",
} as const;

/**
 * 商机作战室 - owner 裁定 2026-09-05:判决 → 建议 → 动作。
 *
 * 判决条五格是规则层的裁定;行动卡只提供产品本来就允许人刻意去做的事,
 * 每张卡带依据 —— 没有依据的推荐是命令。
 */
export const WAR_ROOM_TEXT = {
  // 客户上下文, read-only (YC-070 S1): links to the customer page.
  accountHealth: (n: number) => `客户健康 ${n}`,
  accountSingleThread: "客户单线程",
  title: "态势判决",
  allClear: (n: number) => `${n} 项检查全部通过。没有需要处理的发现。`,
  findings: (n: number) => `${n} 项需要注意,可执行的动作按轻重排在下面。`,
  toneWord: { good: "稳", warn: "关注", bad: "风险" } as Record<string, string>,
  cell: {
    stage: "阶段",
    forecast: "预测",
    chain: "决策链",
    commitment: "承诺",
    price: "价格",
  } as Record<string, string>,
  // 判决条各格的句子
  stageMoving: (stage: string, days: number | null) =>
    days === null ? "在推进" : `本阶段第 ${days} 天`,
  stageStalled: (stage: string, days: number, line: number) => `已停 ${days} 天,超过 ${line} 天停滞线`,
  stageTerminal: (status: string): string =>
    status === "won" ? "已成交" : status === "abandoned" ? "已放弃" : status === "lost" ? "已丢单" : "已关闭",
  // 阶段停滞诊断 - who a stalled deal is waiting on (brief.ts stallHolder).
  stallOnUs: (statement: string, days: number) => `卡在我方：答应的「${statement}」已逾期 ${days} 天`,
  stallOnThem: (who: string | null, statement: string, days: number) =>
    `卡在对方${who ?? ""}：答应的「${statement}」已逾期 ${days} 天`,
  stallOnBuyer: (who: string, days: number | null) =>
    days === null ? `卡在决策人${who}：从未有过接触记录` : `卡在决策人${who}：${days} 天没有接触，比停在本阶段还久`,
  stallUnknown: "看不出卡在谁身上：双方没有逾期承诺，决策人在本阶段内也有接触",
  forecastAgrees: (c: string) => "与规则判断一致",
  forecastDisagrees: (filed: string, suggested: string) => `人填与规则不一致`,
  forecastSettled: "档位由阶段定死",
  forecastWhy: (caps: readonly string[], p: number, human: boolean) => {
    const capText = caps
      .map((c) =>
        c === "stalled" ? "停滞" : c === "no_close_date" ? "无成交日" : "成交日已过",
      )
      .join("、");
    return `${human ? "自报" : "阶段默认"}概率 ${p}%${capText ? `,降档因素:${capText}` : ""}`;
  },
  chainHealthy: (coaches: number) => `角色齐备,${coaches} 名内线`,
  chainMissing: (roles: readonly string[]) => `缺 ${roles.length} 个必需角色`,
  chainUnreachable: "无人能引荐到决策人",
  chainUnstated: "本单尚未确定任何采购角色",
  commitmentClear: (open: number) => (open === 0 ? "无未结承诺" : `${open} 条在办,均未逾期`),
  commitmentOverdue: (ours: number, theirs: number) =>
    ours > 0 && theirs > 0
      ? `我方逾期 ${ours} 条、对方 ${theirs} 条`
      : ours > 0
        ? `我方逾期 ${ours} 条`
        : `对方逾期 ${theirs} 条`,
  priceClean: (lines: number): string => (lines === 0 ? "尚无行项" : "无待批折扣"),
  pricePending: (n: number) => `${n} 行低于审批价待批`,
  // 行动卡
  applyCategory: (label: string) => `按规则改为「${label}」`,
  applyCta: "采用规则档位",
  applied: "已应用",
  applyCategoryReason: (basis: string) => `规则依据:${basis}。服务端会复核,事实变了会拒绝。`,
  settleTitle: (statement: string) => `了结承诺:${statement}`,
  settleReason: (direction: string, days: number) =>
    direction === "we_owe"
      ? `我方承诺已逾期 ${days} 天 —— 它在扣可靠度,也在客户那边挂着。`
      : `对方承诺已逾期 ${days} 天 —— 该问一句了。`,
  settleMet: "已兑现",
  settleMissed: "未兑现",
  settled: "已了结",
  stateRolesTitle: "确定这一单的采购角色",
  stateRolesReason: "谁签字、谁能引荐,是这一单的问题 —— 判断层的每条规则都从这里读。",
  stateRolesCta: "去确定",
  approveTitle: (n: number) => `${n} 行低于审批价,等待签字`,
  approveReason: (n: number) => "审批价存在的意义是约束正在成交的人;签字要看着具体行项做。",
  approveCta: "去逐行审批",
  adjudicateReason: (n: number) => "采纳即执行(ADR-003:参谋提议,人裁决)。逐条看,逐条定。",
  acceptAndExecute: "采纳并执行",
  accepted: "已采纳",
  toQueue: "到裁决队列看全部",
  adjudicateFailed: "裁决失败,到队列页看原因",
  analyseTitle: "分析这一单",
  analyseReason: "把本单的阶段、决策链、承诺、行项交给参谋做一次深度复盘。",
  analyseCta: "带上下文去问参谋",
  analyseQuestion: (deal: string, findings: number) =>
    `请复盘商机「${deal}」:当前判决条有 ${findings} 项发现。结合该客户的接触记录与承诺,给出下一步建议和风险点。`,
} as const;

export const CHAIN_TEXT = {
  title: "决策链",
  // A person the chain knows by id but the roster cannot name (not on this
  // customer any more). Never the id itself.
  unnamedPerson: "未知联系人",
  // 账户级覆盖聚合 (YC-021 L2) - read only; roles are edited on each deal.
  rollupTitle: (deals: number, people: number) => `${deals} 个在办商机合计 · 涉及 ${people} 人`,
  rollupCovered: "至少一单已覆盖",
  rollupMissingOn: (role: string, deals: number) => `${deals} 单缺${role}`,
  rollupSeparator: "；",
  editOnDeal: "去商机编辑角色",
  // 变化归因 (YC-021 L5, incr/0079).
  reasonLabel: "依据",
  reasonItem: (factor: string, text: string) => `${factor}：${text}`,
  changeLabel: "变化",
  changeTag: (since: string, delta: number) => `较 ${since} ${delta < 0 ? "↓" : "↑"}${Math.abs(delta)}`,
  benchmarkTag: (percentile: number) => `高于同类 ${percentile}%`,
  benchmarkLabel: "对标",
  changeSince: (from: number, to: number, date: string) => `较 ${date} 的 ${from} 分变为 ${to} 分`,
  changeFactor: (factor: string, delta: number) => `${factor} ${delta > 0 ? "+" : ""}${delta}`,
  changeSeparator: "，",
  // incr/0027：一单一条链。标题必须带上是哪一单，否则同一客户下的两条
  // 委员会读起来像一条自相矛盾的答案。
  forDeal: (deal: string) => `决策链 · ${deal}`,
  noOpenDealTitle: "没有在办商机",
  noOpenDealDescription:
    "采购角色是相对某一笔采购而言的。等这家客户有在办商机，再在那一单上确定谁是决策人、谁是内线。联系人和职务在上方的名册里。",
  description:
    "「档案里有经济决策人」和「有人能引荐到他」是两件事。只有后者能推进单子。",
  covered: "已覆盖",
  missing: "缺失角色",
  blockers: "阻碍者",
  coaches: "内线",
  reachable: "经济决策人可达",
  unreachable: "经济决策人不可达",
  unreachableHint:
    "没有从内线到经济决策人的路径——遍历会跳过对立关系和已离职的联系人。",
  noEconomicBuyer: "档案里还没有经济决策人",
  influence: "影响力",
  emptyTitle: "还没有联系人",
  emptyDescription: "录入联系人并标注决策角色后，这里会给出决策链分析。",
  // 从"健康拆解"改名"客户评估" (owner, 2026-09-20: 补充 - 中部区域从这张卡
  // 开始, 原健康拆解). mockup 本来一直叫这张卡"健康拆解"(健康评估是header
  // 的环, 是不同的 key/healthShort) - 这次是内容区重排时 owner 直接给的新
  // 名字, 不是照抄设计图, 记录在案。
  healthTitle: "客户评估",
  healthDescription:
    "派生值，随源数据重算。用于排序和预警，不作为任何业务判断的唯一依据。",
  // header 上放不下"客户健康度"这五个字的读数卡，短标题给 header 用
  // (owner, 2026-09-18: header 三维度顺序 - 健康评估改名四个字)。
  healthShort: "健康评估",
  primaryConcern: "首要问题",
  // owner, 2026-09-20: 设计图严格对齐 - mockup 用词是"重新评估"，"重新计算"
  // 这个措辞这次才发现一直没跟上（早前只在 mockup 里改过）。
  recompute: "重新评估",
  // 客户评估整卡可收起 (owner, 2026-09-21: 梳理全景图中心区域 - 客户评估
  // 收起来应该收到一行).
  collapse: "收起",
  expand: "展开",
  factorPipeline: "商机",
  factorRecency: "互动时效",
  factorRecencyShort: "时效",
  factorDelivery: "交付",
  factorCollections: "回款",
  // 第五因子 (L4 批三, 业务规则 §5)。
  factorRenewal: "续约",
  // 决策链主从视图 (owner, 2026-09-20: 设计图严格对齐 - 先做，别再等我确认) -
  // 栏1 只放摘要行, 点开在栏2 展开详情, 这些是详情视图自己的措辞。
  coverageCount: (n: number, total: number) => `已覆盖 ${n}/${total} 角色`,
  viewTable: "表格",
  viewGraph: "图谱",
  reachFlagYes: "可达",
  reachFlagNo: "未触达",
  detailBack: "返回全链条内容",
  // 摘要行的一句话小结 - 可达性 + (有阻碍者且未触达时) 未触达人数。人数来自
  // 真实的 recency 数据(该阻碍者是否在 warm 名单里), 不是编出来的。
  blockersUnreached: (n: number) => `${n} 位阻碍者未触达`,
  showAllChains: (n: number) => `查看全部（${n}）`,
  collapseChains: "收起",
  // 决策链表格的六列 (owner, 2026-09-21: 决策链非常重要，重点完善 - 组织内
  // 角色分类、立场、影响力权重、人际关系四个维度都要有, 应该表格化，不要
  // 信息堆积)。
  colPerson: "联系人",
  colRole: "角色",
  colStance: "立场",
  colStanceInfluence: "立场 · 影响力",
  colInfluence: "影响力",
  colRelationship: "关系",
  colReachable: "可达",
} as const;

export const CONTACT_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  name_required: "联系人需要一个姓名",
  unknown_decision_role: "未知的决策角色",
  unknown_stance: "未知的立场",
  unknown_status: "未知的联系人状态",
  influence_range: "影响力是 0 到 100 之间的整数",
  not_found: "这个联系人不在该客户名下",
};

export const EXECUTION_ERROR: Record<string, string> = {
  invalid_date: "\u8bf7\u9009\u62e9\u6709\u6548\u7684\u622a\u6b62\u65e5\u671f\uff0c\u672a\u77e5\u53ef\u7559\u7a7a\u3002",
  invalid_form_fields: "\u8bf7\u68c0\u67e5\u6807\u9898\u548c\u5df2\u9009\u5b57\u6bb5\u3002",
  invalid_form_owner: "\u8bf7\u91cd\u65b0\u9009\u62e9\u5f53\u524d\u5de5\u4f5c\u533a\u7684\u8d1f\u8d23\u4eba\uff0c\u6216\u6e05\u7a7a\u540e\u4fdd\u5b58\u3002",
  creation_conflict: "\u539f\u8bf7\u6c42\u5df2\u6709\u6267\u884c\u9879\uff0c\u8bf7\u5728\u6240\u5c5e\u6d3b\u52a8\u68c0\u67e5\u5e76\u4fee\u6539\u539f\u8bb0\u5f55\u3002",
  ...GATE_ERROR,
  title_required: "执行项需要一个动作名称",
  unknown_action_type: "未知的动作类型",
  unknown_status: "未知的执行状态",
  campaign_completed: "\u6d3b\u52a8\u5df2\u5b8c\u6210\u6216\u53d6\u6d88\uff0c\u4e0d\u80fd\u518d\u4fee\u6539\u6267\u884c\u9879\u3002",
  not_found: "\u8425\u9500\u6d3b\u52a8\u4e0d\u5b58\u5728\uff0c\u6216\u8fd9\u4e00\u9879\u4e0d\u5c5e\u4e8e\u5b83",
};

export const SEGMENT_ERROR: Record<string, string> = {
  creation_changed: "\u539f\u8bf7\u6c42\u5df2\u521b\u5efa\u4e14\u8d44\u6599\u4e0d\u540c\uff0c\u8bf7\u5148\u67e5\u770b\u539f\u8bb0\u5f55\u518d\u7f16\u8f91\u3002",
  snapshot_session_denied: "\u5206\u6790\u9700\u8981\u57fa\u4e8e\u5f53\u524d\u8d44\u6599\u91cd\u65b0\u5f00\u59cb\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  segment_text_too_long: "\u6587\u5b57\u8d85\u51fa\u4e0a\u9650\uff0c\u8bf7\u6309\u5404\u5b57\u6bb5\u5b57\u6570\u63d0\u793a\u7cbe\u7b80\u540e\u4fdd\u5b58\u3002",
  need_summary_too_long: "\u5171\u6027\u9700\u6c42\u6700\u591a60\u5b57\uff0c\u8bf7\u7cbe\u7b80\u540e\u4fdd\u5b58\u3002",
  number_taken: "\u7f16\u53f7\u5df2\u88ab\u4f7f\u7528\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  number_busy: "\u5f53\u524d\u7f16\u53f7\u5206\u914d\u7e41\u5fd9\uff0c\u8bf7\u518d\u4fdd\u5b58\u4e00\u6b21\u3002",
  empty_question: "\u8bf7\u5148\u63cf\u8ff0\u76ee\u6807\u5ba2\u7fa4\u6216\u4e1a\u52a1\u95ee\u9898\u3002",
  invalid_retry: "\u672c\u6b21\u91cd\u8bd5\u5df2\u5931\u6548\uff0c\u5df2\u6709\u8868\u5355\u5185\u5bb9\u4fdd\u7559\uff0c\u8bf7\u5237\u65b0\u540e\u7ee7\u7eed\u3002",
  quota_exceeded: "\u5f53\u524d\u667a\u80fd\u670d\u52a1\u989d\u5ea6\u4e0d\u8db3\uff0c\u8bf7\u8054\u7cfb\u7ba1\u7406\u5458\u3002",
  tenant_required: "\u8bf7\u5148\u9009\u62e9\u7ec4\u7ec7\u4e0e\u5de5\u4f5c\u7a7a\u95f4\u3002",
  no_active_tenant: "\u8bf7\u5148\u9009\u62e9\u7ec4\u7ec7\u4e0e\u5de5\u4f5c\u7a7a\u95f4\u3002",
  turn_failed: "\u667a\u80fd\u586b\u5199\u6682\u65f6\u5931\u8d25\uff0c\u5df2\u6709\u5185\u5bb9\u5df2\u4fdd\u7559\uff0c\u8bf7\u91cd\u8bd5\u3002",
  turn_in_progress: "\u4e0a\u4e00\u8f6e\u8fd8\u5728\u5904\u7406\uff0c\u8bf7\u7a0d\u5019\u3002",
  invalid_input: "\u8bf7\u586b\u5199\u76ee\u6807\u5ba2\u7fa4\u6216\u4e1a\u52a1\u95ee\u9898\uff0c\u6700\u591a 4000 \u5b57\u3002",
  invalid_draft: "\u6682\u672a\u6574\u7406\u6210\u53ef\u586b\u5199\u5185\u5bb9\uff0c\u8bf7\u8865\u5145\u4e00\u53e5\u4e1a\u52a1\u8bf4\u660e\u540e\u91cd\u8bd5\u3002",

  ...GATE_ERROR,
  segment_code_required: "细分市场需要一个代码",
  name_required: "细分市场需要一个名称",
  unknown_status: "未知的细分状态",
  priority_out_of_range: "优先级是 0 到 9999 之间的整数",
  plan_closed: "这个计划已收尾，它的市场切分是当期据以执行的记录，不能再改",
  not_found: "找不到这条记录，页面可能已过期，请刷新",
  status_unchanged: "已经是这个状态了",
  segment_in_use: "\u4ecd\u6709\u6218\u7565\u6216\u6d3b\u52a8\u5f15\u7528\uff0c\u6216\u6709\u5ba2\u6237\u4f7f\u7528\u6b64\u5206\u7c7b\uff0c\u4e0d\u80fd\u5220\u9664\u3002\u8bf7\u6539\u7528\u9000\u5f79\u3002",
  move_at_edge: "已经在清单的这一端了",
  not_movable: "这一行不在可排序的清单里",
  solution_not_selectable: "\u6240\u9009\u65b9\u6848\u4e0d\u53ef\u7528\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u65b0\u9009\u62e9\u3002",
  product_not_selectable: "\u6240\u9009\u4ea7\u54c1\u4e0d\u53ef\u7528\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u65b0\u9009\u62e9\u3002",
  solution_catalog_unavailable: "\u6682\u65f6\u65e0\u6cd5\u8bfb\u53d6\u65b9\u6848\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5\u3002",
  product_catalog_unavailable: "\u6682\u65f6\u65e0\u6cd5\u8bfb\u53d6\u4ea7\u54c1\u76ee\u5f55\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5\u3002",
};

export const CAMPAIGN_FORM_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  invalid_form_fields: "请检查活动资料的格式和长度，资料已保留。",
  invalid_form_owner: "请选择当前工作空间的在职成员，或暂时留空。",
  campaign_no_required: "\u8425\u9500\u6d3b\u52a8\u9700\u8981\u4e00\u4e2a\u7f16\u53f7",
  campaign_no_taken: "\u8fd9\u4e2a\u6d3b\u52a8\u7f16\u53f7\u5df2\u88ab\u5360\u7528\uff0c\u6362\u4e00\u4e2a",
  name_required: "\u8425\u9500\u6d3b\u52a8\u9700\u8981\u4e00\u4e2a\u540d\u79f0",
  budget_negative: "预算不能为负",
  window_inverted: "结束日不能早于开始日",
  currency_required: "请填写币种",
  invalid_date: "日期格式不对",
  plan_not_found: "选的战略计划不存在，刷新后再选",
  plan_not_accepting: "\u53ea\u6709\u6267\u884c\u4e2d\u7684\u6218\u7565\u8ba1\u5212\u80fd\u6302\u65b0\u8425\u9500\u6d3b\u52a8",
  segment_not_in_strategy: "\u8bf7\u9009\u62e9\u8be5\u6218\u7565\u5df2\u7eb3\u5165\u7684\u76ee\u6807\u5e02\u573a\u3002",
  segment_not_found: "选的细分市场不存在，刷新后再选",
  campaign_settled: "\u5df2\u5b8c\u6210\u6216\u5df2\u53d6\u6d88\u7684\u8425\u9500\u6d3b\u52a8\u662f\u8bb0\u5f55\uff0c\u4e0d\u80fd\u518d\u6539",
  not_found: "\u8fd9\u573a\u8425\u9500\u6d3b\u52a8\u5df2\u4e0d\u5b58\u5728\uff0c\u5237\u65b0\u540e\u518d\u8bd5",
};

export const PLAN_ERROR: Record<string, string> = {
  snapshot_session_denied: "\u5206\u6790\u9700\u8981\u57fa\u4e8e\u5f53\u524d\u8d44\u6599\u91cd\u65b0\u5f00\u59cb\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  empty_question: "\u8bf7\u5148\u8f93\u5165\u6218\u7565\u65b9\u5411\u6216\u586b\u5199\u8981\u6c42",
  invalid_retry: "\u672c\u8f6e\u65e0\u6cd5\u91cd\u8bd5\uff0c\u8bf7\u91cd\u65b0\u53d1\u9001",
  quota_exceeded: "\u667a\u80fd\u52a9\u624b\u53ef\u7528\u989d\u5ea6\u4e0d\u8db3",
  tenant_required: "\u8bf7\u5148\u9009\u62e9\u7ec4\u7ec7\u548c\u5de5\u4f5c\u7a7a\u95f4",
  turn_failed: "\u6682\u672a\u5b8c\u6210\u667a\u80fd\u586b\u5199\uff0c\u8bf7\u91cd\u8bd5",
  turn_in_progress: "\u4e0a\u4e00\u8f6e\u4ecd\u5728\u5904\u7406\u4e2d\uff0c\u8bf7\u7a0d\u5019",

  strategy_result_invalid: "\u8bf7\u68c0\u67e5\u76ee\u6807\u6570\u5b57\u548c\u65e5\u671f",
  strategy_option_unavailable: "\u9009\u9879\u4e0d\u53ef\u7528",
  strategy_incomplete: "\u8bf7\u5148\u8865\u9f50\u5fc5\u586b\u4fe1\u606f\u540e\u53d1\u5e03",
  expectations_invalid: "\u8bf7\u68c0\u67e5\u7ecf\u8425\u9884\u671f\u7684\u989d\u5ea6\u3001\u6570\u91cf\u4e0e\u5e01\u79cd\u3002",

  strategy_type_unavailable: "\u8bf7\u9009\u62e9\u53ef\u7528\u7684\u6218\u7565\u7c7b\u578b",
  strategy_type_invalid: "\u8bf7\u68c0\u67e5\u7c7b\u578b\u7f16\u7801\u3001\u540d\u79f0\u548c\u80cc\u666f\u4e3b\u9898",

  period_invalid: "\u8bf7\u9009\u62e9\u5e74\u5ea6\u3001\u5b63\u5ea6\u6216\u6709\u6548\u8d77\u6b62\u65e5\u671f\uff1b\u65e7\u5468\u671f\u540d\u79f0\u9700\u8865\u9f50\u65e5\u671f\u540e\u624d\u80fd\u53d1\u5e03",
  strategy_not_found: "\u6218\u7565\u4e0d\u5b58\u5728\u6216\u4e0d\u5c5e\u4e8e\u5f53\u524d\u5de5\u4f5c\u7a7a\u95f4",
  strategy_not_revisable: "\u4ec5\u5f53\u524d\u5df2\u53d1\u5e03\u6216\u6267\u884c\u4e2d\u7684\u7248\u672c\u53ef\u521b\u5efa\u4fee\u8ba2\u8349\u7a3f",
  strategy_draft_conflict: "\u5185\u5bb9\u5df2\u88ab\u5176\u4ed6\u64cd\u4f5c\u66f4\u65b0\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u65b0\u68c0\u67e5\uff1b\u672c\u6b21\u672a\u8986\u76d6",
  strategy_reason_required: "\u8bf7\u586b\u5199\u4fee\u8ba2\u8bf4\u660e",
  strategy_base_conflict: "\u5f53\u524d\u53d1\u5e03\u7248\u672c\u5df2\u53d8\u5316\u6216\u5df2\u7ed3\u675f\uff0c\u8bf7\u91cd\u65b0\u68c0\u67e5\u4fee\u8ba2\u4f9d\u636e",
  draft_required: "\u53ea\u6709\u672a\u53d1\u5e03\u8349\u7a3f\u53ef\u6267\u884c\u6b64\u64cd\u4f5c",
  invalid_publication: "\u53d1\u5e03\u4fe1\u606f\u4e0d\u5b8c\u6574\uff0c\u8bf7\u68c0\u67e5\u8349\u7a3f\u5185\u5bb9",
  controlled_release_required: "\u8bf7\u4f7f\u7528\u53d1\u5e03\u6218\u7565\u64cd\u4f5c\uff0c\u786e\u8ba4\u540e\u53d1\u5e03\u7248\u672c",

  owner_not_selectable: "\u8bf7\u9009\u62e9\u5f53\u524d\u5de5\u4f5c\u7a7a\u95f4\u7684\u6709\u6548\u6210\u5458\u4f5c\u4e3a\u8d1f\u8d23\u4eba",
  member_directory_unavailable: "\u6210\u5458\u76ee\u5f55\u6682\u4e0d\u53ef\u7528\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5",
  market_not_selectable: "\u6240\u9009\u7ec6\u5206\u5e02\u573a\u4e0d\u53ef\u7528\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u65b0\u9009\u62e9\u3002",
  solution_not_selectable: "\u6240\u9009\u65b9\u6848\u5df2\u505c\u7528\u6216\u4e0d\u53ef\u7528\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u65b0\u9009\u62e9\u3002",
  product_not_selectable: "\u6240\u9009\u4ea7\u54c1\u4e0d\u53ef\u7528\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u65b0\u9009\u62e9\u3002",
  solution_catalog_unavailable: "\u6682\u65f6\u65e0\u6cd5\u8bfb\u53d6\u65b9\u6848\u76ee\u5f55\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5\u3002",
  product_catalog_unavailable: "\u6682\u65f6\u65e0\u6cd5\u8bfb\u53d6\u4ea7\u54c1\u76ee\u5f55\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5\u3002",
  ...GATE_ERROR,
  plan_no_required: "计划需要一个编号",
  name_required: "计划需要一个名称",
  period_required: "计划需要一个周期",
  plan_no_taken: "这个编号已经被占用了",
  not_found: "计划不存在，或不属于当前工作区",
  unknown_status: "未知的计划状态",
  illegal_transition: "当前状态不能这样变更",
  plan_settled: "\u4ec5\u8349\u7a3f\u53ef\u4fee\u6539\uff0c\u5df2\u6279\u51c6\u7684\u6218\u7565\u5185\u5bb9\u4e0e\u5173\u8054\u4fdd\u6301\u9501\u5b9a",
};

/**
 * 项目健康度重算。`delivery-table` 的行操作 toast 此前直接显示 `error`。
 */
export const PROJECT_FORM_ERROR: Record<string, string> = {
  invalid_form_fields: "请检查项目必填项、金额和币种格式。",
  creation_changed: "原请求已创建且资料不同，请先查看原项目再修改。",
  manager_unavailable: "请选择当前可用的项目经理，或留空。",
  ...GATE_ERROR,
  project_no_required: "项目需要一个编号",
  project_no_taken: "这个项目编号已被占用，换一个",
  name_required: "项目需要一个名称",
  amount_negative: "合同额不能为负",
  currency_required: "请填写币种",
  unknown_engagement: "未知的交付类型",
  invalid_date: "日期格式不对",
  account_not_found: "选的客户不存在，或你看不到它",
  opportunity_not_found: "选的商机不存在，或你看不到它",
  opportunity_other_account: "这个商机属于另一家客户",
  project_settled: "已交付、已关闭或已取消的项目是记录，不能再改",
  illegal_transition: "只有筹备中、进行中或已暂停的项目能取消",
  project_has_receipts: "这个项目已经开过票或回过款，不能取消",
  not_found: "项目不存在，刷新后再试",
};

export const PROJECT_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  not_found: "项目不存在，或不属于当前工作区",
  name_required: "项目需要一个名称",
  unknown_status: "未知的项目状态",
  illegal_transition: "当前状态不能这样变更",
  project_has_receipts: "这个项目已经开过票或回过款，不能取消",
  sequence_immutable: "分期的序号是这一行的身份，调序意味着写新行而不是改旧行",
  sequence_invalid: "分期序号不合法",
};

export const MILESTONE_ERROR: Record<string, string> = {
  ...GATE_ERROR,
    invalid_form_fields: "资料格式不正确，请检查后保存。",
    invalid_date: "请选择有效日期。",
    creation_changed: "原请求已创建且资料不同，请先打开项目中的原记录。",
    sequence_taken: "该项目已有这个序号，请换一个序号后保存；原里程碑未修改。",
    project_settled: "项目已结束，不能新增里程碑。",
  name_required: "里程碑需要一个名称",
  sequence_invalid: "序号是从零开始的整数",
  unknown_status: "未知的里程碑状态",
  milestone_not_pending: "已完成或已验收的里程碑是记录，不能删除",
  milestone_moved: "这个里程碑的日期在承诺之后改过，那段历史要留着，不能删除",
  milestone_has_instalments: "有回款期次在等这个里程碑放行，不能删除",
  done_needs_completion: "标记为已完成的里程碑必须写明何时完成",
  completion_needs_done:
    "实际完成时间只属于已完成的里程碑——错过的那个并没有发生",
  acceptance_needs_done: "客户验收的关口，状态应当是已完成",
  acceptor_required: "请写下客户方是谁签字确认的",
  recorder_required: "验收记录需要写明是谁录入的",
  change_reason_required: "改动已承诺的关口，需要写明原因",
  changer_required: "变更记录需要写明是谁改的",
  not_found: "项目不存在，或不属于当前工作区",
};

export const DECISION_ROLE_LABEL: Record<string, string> = {
  economic: "经济决策人",
  technical: "技术决策人",
  user: "使用者",
  coach: "内线",
  blocker: "阻碍者",
  unknown: "未知",
};

// EB/UB/TB/Coach (owner, 2026-09-21: 组织内角色分类) - buying_role 早就是这
// 四个值(economic/user/technical/coach, 只是这四个都还留着 blocker/unknown 做
// 向后兼容), 这里只补上英文缩写, 不是重新发明一套角色。分开成自己的字典而不是
// 改写 DECISION_ROLE_LABEL 本身, 因为后者已经有好几处消费者(标签、tooltip、
// 表单下拉), 有的地方要缩写、有的地方要全名, 两个字典各自专心一件事。
export const DECISION_ROLE_ABBR: Partial<Record<string, string>> = {
  economic: "EB",
  user: "UB",
  technical: "TB",
};

// 拥护者/支持者/中立者/反对者 (owner, 2026-09-21: 对我方的立场态度) - 独立于
// buying_role 的第二个维度, incr/0075。null 表示没有人表过态, 不在字典里
// (调用方自己判断 null 走哪条分支, 不该有一个"未表态"的假标签)。
export const STANCE_LABEL: Record<string, string> = {
  champion: "拥护者",
  supporter: "支持者",
  neutral: "中立者",
  antagonist: "反对者",
};

// 核心圈/关键圈/边缘圈 (owner, 2026-09-21: 实际影响力权重) - domains/account/
// lib/health.ts 的 influenceTier() 算出属于哪一档, 这里只管怎么念。
export const INFLUENCE_TIER_LABEL: Record<string, string> = {
  high: "核心圈",
  medium: "关键圈",
  low: "边缘圈",
};

export const PREVIEW_TEXT = {
  eyebrow: "离线预览",
  title: "yucer 产品界面预览",
  description:
    "无会话、无平台、无数据库的静态预览。切换角色与档位，可以直接看到权益门与权限门各自的作用。",
  roleLegend: "产品职能角色（权限门）",
  tierLegend: "订阅档位（权益门）",
  decisionLog: (count: number, detail: string) => `裁决 ${count} 条：${detail}`,
} as const;

/**
 * Display text for the offline preview's fixtures. It lives here for the same
 * reason as everything else in this file - so the ONE non-ASCII source file
 * stays one. It is demonstration content, not product configuration.
 */
export const PREVIEW_FIXTURES = {
  // Local Chinese-language design review; no business writes or model calls.
  progression: {
    brand: "聿策", tagline: "销售智能体", preview: "交互设计稿 · 演示数据",
    module: "商机管理", moduleDescription: "商机清单看全局，跟进工作台把每次沟通变成可推进的下一步。",
    roster: "商机清单", workbench: "跟进工作台", mine: "我的跟进", team: "团队跟进",
    scope: "工作范围", viewLabel: "模块视图", search: "搜索商机、客户或推进目标",
    all: "全部", due: "逾期待办", feedback: "待反馈", blocked: "需协同", unplanned: "待策划", ready: "待拜访",
    confirmed: "已安排", next: "下一步", task: "商机 / 客户", goal: "本次推进目标", when: "行动时间", owner: "负责人", state: "进展",
    open: "进入推进", empty: "没有符合条件的跟进事项", emptyHint: "调整筛选，或从商机清单进入具体商机制定计划。",
    overdueReason: "逾期依据行动截止时间，待反馈依据已记录的拜访；不会从“长时间没联系”推断拜访已完成。",
    teamWhy: "先看受阻的商机，再确认团队需要你协调什么。", mineWhy: "从待办进入本单，把目标、准备和反馈放在同一条线上。",
    teamRequest: "需要负责人协调", teamSummary: "团队待办", personalSummary: "本人待办", action: "操作",
    currency: "金额", winRate: "赢率", stage: "当前阶段", contact: "关键联系人", context: "商机概况", back: "返回工作台",
    progression: "商机推进", goalLabel: "这次要拿到什么结果", plan: "跟进策划", prepare: "拜访准备", review: "反馈分析", history: "跟进记录", taskStep: "工作环节",
    saveDraft: "保存草稿", draftSaved: "草稿已保留在本次设计演示中。", publish: "确认安排", published: "已确认安排，可以准备这次拜访。", draft: "草稿",
    notPublished: "先确认目标和安排，再准备这次拜访。", expected: "验收依据", expectedPlaceholder: "买方确认试点范围及验收负责人。",
    person: "本次沟通对象", date: "计划时间", participants: "参与人和沟通重点", strategy: "沟通策略", strategyWhy: "围绕阶段缺口安排沟通，策略建议需要你判断后采用。",
    strategyAction: "生成策略草稿", strategyApply: "采纳到草稿", strategyApplied: "建议已带入草稿，尚未确认安排。", strategySource: "示例建议 · 依据上次跟进与阶段要求",
    strategyText: "先与业务推动者对齐试点范围，再请技术评估人共同确认验收负责人；预算未明确，避免直接进入价格承诺。",
    rules: "阶段要求", ruleText: "方案验证需要买方确认试点范围、验收标准与参与负责人。", origin: "来源依据", originLink: "上次跟进原文",
    sourceTitle: "跟进原文", sourceHint: "演示引用；实际产品会复核工作区、客户与商机权限。", sourceDate: "11 月 9 日 · 线上沟通",
    sourceQuote: "业务方认可先做区域试点，希望先明确门店范围和验收负责人；预算需要财务进一步确认。", sourceClose: "关闭",
    prepareWhy: "保留策划目标，带着必须确认的问题开始沟通。", agenda: "本次议程",
    agendaItems: ["回顾上次需求和待核实事项", "讨论本次目标及买方能确认的范围", "确认验收标准、负责人及下次沟通时间"],
    people: [{ name: "刘敏", role: "业务推动者", focus: "确认试点范围及业务验收负责人" }, { name: "陈伟", role: "技术评估人", focus: "确认数据接入条件与验收方法" }],
    mustAsk: "必须确认", askItems: ["谁对本次结果有最终确认权？", "买方能承诺什么，哪些仍需内部审批？", "双方认可的下一次检查时间是什么？"],
    meetingStart: "记录本次反馈", rehearsal: "沟通预演", rehearsalTitle: "沟通预演 · 示例",
    rehearsalPrompt: "买方问：为什么现在要先确认这件事？", rehearsalReply: "先解释验收口径能帮助界定试点范围，再询问买方优先验证的业务结果。不要替买方编造结论。",
    recordWhy: "直接记下发生了什么，后续分析再提出判断。", note: "本次沟通原文", notePlaceholder: "粘贴聊天记录、会议纪要，或写下刚才谈了什么……", noteRequired: "先填写沟通原文。",
    record: "保存原文并查看分析", recorded: "原文已保留在本次设计演示中。", comparison: "目标对照", evidence: "依据", partial: "部分确认", unknown: "尚未确认",
    result1: "推进目标的范围已有回应", result2: "验收负责人仍待买方确认", result3: "预算审批时间缺少证据",
    finding1: "示例：买方同意先做区域试点，具体范围仍需写清。", finding2: "示例：记录没有明确谁能签认验收口径。", finding3: "示例：不能把“预算再确认”解释为已经获批。",
    illustrative: "示例分析结果 · 不代表真实模型判断", nextFocus: "下次拜访重点", nextFocusText: "与买方确认验收负责人，把试点范围及验收口径形成可回看的确认记录。",
    nextApply: "带入下一次策划", nextCopied: "已建立下一次策划草稿，原计划与反馈仍可回看。", nextPending: "下一次策划草稿", beforeAfter: "上一次策划与本次反馈保持关联。",
    historyEmpty: "还没有本次沟通记录", historyHint: "先记录沟通，或查看上次跟进原文。", savedNote: "本次沟通原文（演示）", oldPlan: "本次计划目标", nextPlan: "下一次计划目标",
    noAuto: "反馈分析不会自动改阶段、胜率或标记承诺完成。", assistant: "本单智能助手", assistantSub: "围绕当前商机与环节提供建议", mode: "常规授权", assistantScope: "当前上下文", assistantAction: "本轮建议",
    scenario: "演示情形", scenarios: { normal: "资料充分", sparse: "记录稀少", conflict: "证据冲突", denied: "无分析权限", failed: "助手不可用" },
    sparseTitle: "先补齐事实，再制定策略", sparseText: "记录不足以判断买方立场。本次重点确认决策人、目标和时间。",
    conflictTitle: "两条记录说法不一致", conflictText: "一条记录写“预算已批”，另一条写“仍待审批”。先核对原文及时间，确认之前保留为未知。",
    deniedTitle: "当前身份不能使用智能分析", deniedText: "可以查看已获授权的商机资料和填写跟进，智能分析入口不可用。",
    failedTitle: "这次未生成建议", failedText: "原文和草稿仍保留，可以稍后重试。", retry: "重试示例", assistantToggle: "智能助手",
    commitmentHint: "安排拜访是内部行动；明确对外约定并确认后，才形成独立承诺。", reset: "重置演示", resetDone: "演示已重置。", statusAnnouncement: "操作反馈", filters: "跟进筛选",
    supportText: "协调售前参加验收评审，明确技术验收责任人。",
    sampleNote: "本次沟通确认先做区域试点。业务方认可先对齐验收口径，但尚未明确验收负责人；预算审批时间仍需财务确认。下次希望与技术负责人讨论验收方法。",
    round: "跟进轮次", nextStart: "继续下一次策划", nextStarted: "已进入新一轮草稿，上轮计划与反馈保留在跟进记录中。",
    currentDraft: "当前草稿目标", confirmedTarget: "本次已确认目标", customAnalysis: "原文已保存。本原型仅对内置示例展示固定分析，不对你的输入生成判断。",
    planNeeded: "尚未确认本次计划，仍可保存原文；目标对照需关联已确认的计划。", useExample: "填入本单示例原文",
    priorCycle: "上一轮跟进", awaitingPlan: "未关联已确认计划", accountPreview: "本原型聚焦商机推进，客户详情继续使用现有业务页面。",
    contexts: {
      retail: {
        expected: "买方确认试点范围及验收负责人。", strategy: "先与业务推动者对齐试点范围，再请技术评估人共同确认验收负责人；预算未明确，避免直接进入价格承诺。",
        rule: "方案验证需要买方确认试点范围、验收标准与参与负责人。", source: "业务方认可先做区域试点，希望先明确门店范围和验收负责人；预算需要财务进一步确认。",
        focus: "确认试点范围及业务验收负责人", peer: "陈伟 · 技术评估人", peerFocus: "确认数据接入条件与验收方法",
        sample: "本次沟通确认先做区域试点。业务方认可先对齐验收口径，但尚未明确验收负责人；预算审批时间仍需财务确认。下次希望与技术负责人讨论验收方法。",
        next: "与买方确认验收负责人，把试点范围及验收口径形成可回看的确认记录。",
        findings: ["买方同意先做区域试点，具体范围仍需写清。", "记录没有明确谁能签认验收口径。", "不能把“预算再确认”解释为已经获批。"],
      },
      supply: {
        expected: "买方确认技术评估会名单及时间。", strategy: "先核实评估会是否仍按原计划推进，再请技术评估人确认参会角色与议题，不把逾期等同于买方拒绝。",
        rule: "需求挖掘需确认业务问题、相关角色和下一次沟通安排。", source: "王辰希望安排技术评估会，参会人和时间还需要内部协调。",
        focus: "确认评估参与人及会议时间", peer: "业务负责人 · 尚待确认", peerFocus: "需要买方补充业务验收角色",
        sample: "王辰确认将组织技术评估，但参会人和具体时间仍未敲定，希望我们提供议题清单。",
        next: "与王辰确认评估会名单和日期，发送可供买方确认的议题清单。",
        findings: ["买方确认愿意组织技术评估。", "参会人仍未确定，不能算名单已确认。", "具体会议时间尚无证据。"],
      },
      service: {
        expected: "买方明确试点是否达到业务预期及验收人。", strategy: "先收集业务方对试点的具体反馈，再核实验收数据与签认人；不要从试点已运行推断验收通过。",
        rule: "方案验证需买方认可试点结果并明确验收口径。", source: "业务方已开始试用客服方案，约定今天回顾业务效果，尚未正式验收。",
        focus: "回顾试点效果与未满足的业务需求", peer: "验收负责人 · 尚待确认", peerFocus: "需要买方明确谁签认试点结果",
        sample: "何宁反馈常见问题处理更快，但复杂问题仍需人工，未给出正式验收结论；希望补充一周统计后再评估。",
        next: "补充一周业务统计，与何宁及验收负责人共同核实试点效果。",
        findings: ["买方反馈了部分正向效果，同时提出复杂问题的缺口。", "没有正式验收结论。", "验收负责人及最终评估时间仍需确认。"],
      },
      warehouse: {
        expected: "售前及买方技术负责人确认评审安排与验收责任。", strategy: "先解决售前资源缺口，再共同确定技术验收议题，不能把建议邀请售前当作已经有人承接。",
        rule: "方案验证需明确验收标准与技术责任人。", source: "赵岩要求组织验收评审；陈曦已提出售前专家协同请求，当前尚未落实人选。",
        focus: "明确技术验收范围与责任", peer: "售前专家 · 待协调", peerFocus: "需要团队负责人协调资源并确认承接",
        sample: "赵岩确认愿意组织技术评审，但我方售前人选尚未落实，因此暂未约定正式评审时间。",
        next: "由负责人落实售前人选，再与赵岩共同确认评审时间与议题。",
        findings: ["买方愿意组织评审。", "售前协同仍未落实。", "正式评审日期缺少确认。"],
      },
      energy: {
        expected: "买方确认当前业务问题及下一次沟通对象。", strategy: "先核实设备运维的业务问题与关键角色，再约定下一步；资料稀少时不预设预算与决策路径。",
        rule: "需求挖掘需先明确问题、影响与相关角色。", source: "周岚表示有运维改进意向，具体问题、参与角色与时间尚未明确。",
        focus: "核实业务问题与相关角色", peer: "业务负责人 · 尚待确认", peerFocus: "需要联系人引荐实际业务负责人",
        sample: "周岚提到设备告警较多，但尚未提供具体影响数据，也没有确定进一步交流的参与人。",
        next: "与周岚核实告警的业务影响，请其引荐运维负责人。",
        findings: ["买方提到设备告警问题。", "业务影响缺少数据，仍需核实。", "下一次沟通对象与时间尚未确认。"],
      },
    },
    tasks: [
      { id: "retail", name: "全国门店数字化", account: "华东零售集团", goal: "确认试点范围与验收口径", when: "今天 14:00", owner: "林舟", mine: true, status: "ready", stage: "方案验证", amount: "240 万", rate: "50%", person: "刘敏 · 业务推动者", support: "" },
      { id: "supply", name: "供应链协同一期", account: "西南制造股份", goal: "确认技术评估会参与人", when: "昨天 17:00", owner: "林舟", mine: true, status: "due", stage: "需求挖掘", amount: "115 万", rate: "30%", person: "王辰 · 技术评估人", support: "" },
      { id: "service", name: "客服智能化改造", account: "北方通信", goal: "确认业务试点是否满足预期", when: "今天 09:30", owner: "林舟", mine: true, status: "feedback", stage: "方案验证", amount: "80 万", rate: "50%", person: "何宁 · 业务推动者", support: "" },
      { id: "warehouse", name: "区域仓配一体化", account: "长江物流", goal: "组织技术验收评审", when: "明天 10:00", owner: "陈曦", mine: false, status: "blocked", stage: "方案验证", amount: "160 万", rate: "50%", person: "赵岩 · 技术评估人", support: "需要售前专家参加评审" },
      { id: "energy", name: "设备运维智能化", account: "西部能源装备", goal: "补齐本次推进目标", when: "尚未安排", owner: "陈曦", mine: false, status: "unplanned", stage: "需求挖掘", amount: "95 万", rate: "30%", person: "周岚 · 业务联系人", support: "" },
    ],
  },
  opportunityNames: [
    "全国零售门店数字化",
    "供应链协同平台一期",
    "客服智能化改造",
    "门店 POS 替换",
  ],
  accountNames: ["华东零售集团", "西南制造股份", "北方通信", "华东零售集团"],
  rationales: [
    "POC 验收报告已由技术决策人签字，且商务已索要正式报价单。",
    "对方预算审批推迟到下季度，本季承诺口径过于乐观。",
    "该客户 62 天无互动，且有一笔逾期回款，健康度已降至 38。",
    "招聘信号衰减后重算。",
    "对方已口头确认选型结果。",
  ],
} as const;

/**
 * Health reasons, rendered.
 *
 * The domain used to build these sentences itself, in English, inside a Chinese
 * product. It now emits a code and its numbers; the words live here with every
 * other user-visible string.
 */
/**
 * 项目健康度为什么被下调。
 *
 * 规则层给的是 `{ code, count }`，句子在这里。此前规则层直接拼一句英文散文，
 * 而它所在的文件必须 ASCII-only —— 于是中文产品的提示框里出现了
 * `1 overdue instalment(s): a project with unpaid instalments cannot be green`。
 * TD-010 的原始症状。
 */
export function healthOverrideText(
  r: { code: string; count: number } | null,
): string {
  if (!r) return "";
  switch (r.code) {
    case "overdue_instalment":
      return `${r.count} 期逾期未回款——有欠款的项目不能是健康`;
    case "missed_milestone":
      return `${r.count} 个里程碑已错期`;
    default:
      return "";
  }
}

export function healthReasonText(r: {
  code: string;
  count?: number;
  days?: number;
  furthestStage?: string;
}): string {
  switch (r.code) {
    case "no_open_deals":
      return "没有开放商机";
    case "open_deals":
      return `${r.count} 个开放商机，最远到 ${(STAGE_LABEL as Record<string, string>)[r.furthestStage ?? ""] ?? r.furthestStage}`;
    case "never_contacted":
      return "没有任何跟进记录";
    case "quiet_days":
      return `已 ${r.days} 天没有接触`;
    case "contacted_days":
      return `${r.days} 天前有过接触`;
    case "projects_red":
      return `${r.count} 个项目红灯`;
    case "projects_amber":
      return `${r.count} 个项目黄灯`;
    case "projects_green":
      return `${r.count} 个项目绿灯`;
    case "overdue_revenue":
      return `${r.count} 笔回款逾期`;
    case "revenue_clean":
      return "回款无逾期";
    case "renewal_lost":
      return `${r.days} 天前记录了续约流失`;
    case "renewal_downgraded":
      return `${r.days} 天前降级续约`;
    case "renewal_due_unopened":
      return (r.days ?? 0) < 0
        ? `通知期已过 ${-(r.days ?? 0)} 天，还没有续约商机`
        : `距通知截止 ${r.days} 天，还没有续约商机`;
    case "renewal_in_hand":
      return "临期合同的续约已在推进";
    case "renewal_not_due":
      return "合同未进入续约窗口";
    case "renewal_no_contract":
      return "没有合同数据";
    default:
      return r.code;
  }
}

/**
 * The position page - an opportunity-led pursuit review.
 *
 * Structured the way a deal review actually runs: whose position this is, what
 * the other side looks like, what our own side looks like, and what we intend
 * to do next. The last part is proposals a human signs, never a free-text memo
 * that becomes a second untended TODO list (ADR-003).
 */
export const POSITION_TEXT = {
  planTitle: "客户计划",
  planOpenPeriod: (period: string) => `${period} \u00b7 \u672a\u5173\u95ed`,
  planCurrent: "\u5f53\u524d\u6709\u6548\u8ba1\u5212",
  planNoCurrent: "\u5f53\u524d\u6ca1\u6709\u6709\u6548\u7ecf\u8425\u8ba1\u5212",
  planHistory: "\u8ba1\u5212\u8bb0\u5f55",
  planCreate: "\u65b0\u5efa\u5468\u671f\u8ba1\u5212",
  planEditHint: "\u5386\u53f2\u8ba1\u5212\u53ef\u5355\u72ec\u67e5\u770b\u548c\u7f16\u8f91\uff1b\u66f4\u6539\u5468\u671f\u4f1a\u65b0\u5efa\u8ba1\u5212\uff0c\u539f\u8bb0\u5f55\u4fdd\u7559\u3002",
  planActive: (period: string) => `${period} 的计划进行中`,
  planClosedAt: (period: string) => `${period} 的计划已关闭`,
  planReasonLabel: "关闭原因（选填）",
  planClose: "关闭计划",
  planReopen: "重开计划",
  planClosed: "计划已关闭",
  planReopened: "计划已重开",
  planCloseHint: "\u4ec5\u5173\u95ed\u6240\u9009\u8ba1\u5212\uff1b\u5176\u4ed6\u4ecd\u5728\u6709\u6548\u671f\u5185\u7684\u8ba1\u5212\u7ee7\u7eed\u751f\u6548\u3002\u5df2\u5173\u95ed\u8ba1\u5212\u53ef\u5728\u8bb0\u5f55\u4e2d\u5355\u72ec\u91cd\u5f00\u3002",
  planReason: (text: string) => `关闭原因：${text}`,
  // 档位带「级」，模块名不带（owner, 2026-09-17：模块改名为「战略客户」）。
  // 三档是 account.tier 的显示名，模块是收两档的名册——同一屏上两者都会
  // 出现（商机详情页的档位标 + 左栏的模块名），词面必须分得开，否则
  // 「战略客户」既像一档又像一张名单。库里的值 strategic/key/standard 不动，
  // 改的只是显示名，所以不需要新增量。
  tierStrategic: "战略级",
  tierKey: "关键级",
  tierStandard: "普通级",
  // 定级抽屉的三张奖牌卡各自一句 (owner, 2026-09-20: mockup 三档各带一句
  // tc-desc) - 跟下面 designateWhy/planRequired 说的是同一件事, 只是拆成
  // 每档一句, 不用打开抽屉细读大段说明就知道选哪档意味着什么。
  tierStandardDesc: "默认档位，不改变任何规则",
  tierKeyDesc: "重点关注，暂不需要经营计划",
  tierStrategicDesc: "需要一份经营计划，节奏规则据此判断",
  // header 商机数量/客户级别/健康评估三维度里, "客户级别"这个维度自己的标签
  // (owner, 2026-09-20: 严格按照设计实施) - tierStrategic/tierKey/tierStandard
  // 是三档的VALUE，这个是维度自己的NAME，两者不是一回事。
  tierDimensionLabel: "客户级别",
  planOf: (period: string) => `${period} 经营计划`,
  planTarget: "计划目标",
  // header 三维度里"商机数量"这个维度自己的标签 (owner, 2026-09-20: 逐个
  // 板块对照设计图核实 - mockup 原话: 标签明确写"开放商机"而不是笼统的
  // "商机数量", 圆圈里的数字是"状态为 open 的商机数"). 中文之前写成"在办
  // 商机", 跟这个 key 自己的英文翻译("Open deals")对不上, 也跟设计图对不上。
  planDeals: "开放商机",
  // 徽章区第一块补充的第二行 (owner, 2026-09-21: 补充一些信息， 商机数 /
  // 累计合同额). 只统计 status=open 的商机, 跟商机数本身同一个口径 - 不是
  // 这个客户全部历史成交额。
  openDealsAmountLabel: "累计合同额",
  amountUnit: (unit: string, currency: string) => (unit ? `单位：${unit} · 币种：${currency}` : `币种：${currency}`),

  triangle: "负责团队",
  /** The three owners, joined. The separator is text, so it lives here. */
  triangleOf: (sales: string, presales: string, delivery: string) =>
    `销售 ${sales} · 售前 ${presales} · 交付 ${delivery}`,
  roleOwner: "销售",
  rolePresales: "售前",
  roleDelivery: "交付",
  roleUnset: "未指定",

  external: "敌情 · 外部",
  externalWhy: "对方的决策结构、在交付的项目、以及竞争。",
  chain: "决策链",
  chainCovered: "已覆盖角色",
  chainMissing: "缺失角色",
  chainCoaches: "内线",
  chainBlockers: "阻力",
  chainUnreachable: "决策人不可达",
  chainReachable: "决策人可达",
  projects: "在交付的项目",
  noProjects: "这家客户目前没有在交付的项目",
  /**
   * Words that mark a note as mentioning a rival.
   *
   * Data about Chinese prose, so it lives with the other Chinese strings rather
   * than inside a page module. Crude on purpose: it selects QUOTES for a human
   * to read, never a conclusion, so a false positive costs one extra sentence
   * and a miss costs nothing that was not already invisible.
   */
  rivalWords: ["另一家", "竞争", "对手", "别家", "友商"] as readonly string[],
  competition: "竞争态势",
  competitionNone:
    "尚无结构化的竞争情报。以下是跟进原文里提到对手的片段——这是目前唯一的依据。",
  competitionNoMention:
    "跟进原文里没有出现竞争对手。这不等于没有对手，只等于没人记下来。",
  scout: "发起竞争态势分析",

  internal: "我情 · 内部",
  internalWhy: "我们这边：谁在负责、做过什么、卡在哪。",
  problems: "重点问题",
  problemsWhy: "由规则从已记录的证据推出，不是人工填写的风险清单。",
  noProblems: "规则没有在这个阵地上发现问题。",
  history: "跟进过程",
  historyCount: (n: number) => `${n} 条记录`,

  plan: "下一步作战计划",
  planWhy: "助手提议，人来签字。没有人落章就不会执行。",
  planEmpty: "助手目前没有针对这个阵地的提案。",
  planAccountLevel: (n: number) => `另有 ${n} 条客户级（关系类）提案，在客户页 →`,
  planCommercial: "商务",
  planTechnical: "产品技术",
  planRelation: "关系",
  /**
   * What a proposal would DO, in words.
   *
   * The page printed the raw action_type - the third time a bare key has
   * reached the screen in this repo. Unknown keys fall back to the key rather
   * than to a guess, so a new action type is visible as unlabelled instead of
   * silently mislabelled.
   */
  actionLabels: {
    advance_stage: "推进到下一阶段",
    draft_outreach: "起草一封外联",
    promote_signal: "把信号升级为线索",
    propose_upsell: "推荐增购",
    flag_conflict: "确认两条记录说法不一致",
    record_evidence: "写入购买证据",
    set_buying_role: "标注本单角色 / 立场",
    add_commitment: "记下一条承诺",
    plan_step: "推进计划的一步",
    adjust_forecast: "调整预测口径",
    draft_email: "起草邮件",
  } as Record<string, string>,
  approve: "批准",
  reject: "否决",
  confidence: (n: number) => `置信度 ${n}`,

  // --- designating a strategic account (batch 6c) ---------------------------
  designate: "定级",
  // header 里的 medal 徽标本身不再可点 (owner, 2026-09-20: 死死记住设计文件 -
  // mockup 原话: "定级: a BADGE...not a button - modifying it moved to the
  // ··· menu"), 这是那个共享菜单里的一项文案，不是徽标自己的标签。
  designateMenu: "定级 / 计划",
  designateWhy:
    "战略客户走的是另一套判断：其余规则都由事件触发、都需要一条开放商机，而战略客户最该报的恰恰是「没有开放商机却安静下来」——没有任何事件会为此触发。节奏规则是那时唯一会响的东西，而它读的是计划。",
  planRequired: "战略客户必须配计划，否则定级只是一个标签",
  planPeriod: "计划周期",
  cadenceContact: "接触节奏（天）",
  cadenceExec: "高层节奏（天）",
  designateSubmit: "确认定级",
  designated: (tier: string) => `已定为${tier}`,
  designateDenied: "你没有修改客户的权限",
} as const;

// 基础信息表单 (owner, 2026-09-20: 设计图严格对齐 - 先做基础信息表单，智能
// 采集先跳过). 字段全部对应 updateAccountBasics() 已经能写的真实列 - 没有
// 一个是这张表单发明的新事实。
/** 删除空壳客户 (owner, 2026-09-23: 只删空壳客户). */
export const ACCOUNT_DELETE_TEXT = {
  menu: "删除客户",
  verb: "删除",
  consequence: "只有还没有任何业务记录的客户能删（建错了的那种）。删除后不再出现在任何列表里，同一家企业以后可以重新建档。",
  condition: {
    deals: "没有商机",
    contracts: "没有合同",
    projects: "没有交付项目",
    interactions: "没有跟进记录",
    commitments: "没有承诺",
    contacts: "没有联系人",
    leads: "没有线索",
    children: "没有下级单位",
  } as Record<string, string>,
  checking: "正在核对…",
  present: (n: number) => `现有 ${n} 条`,
  done: "已删除",
  titleTemplate: "{verb}{target}？",
};

export const ACCOUNT_BASICS_TEXT = {
  identityGroup: "\u57fa\u7840\u8d44\u6599",
  positionGroup: "\u5ba2\u6237\u5b9a\u4f4d",
  locationGroup: "\u533a\u57df\u5f52\u5c5e",
  editButton: "编辑单位信息",
  title: "编辑单位信息",
  why: "客户的固有属性 - 名称、分类、联系入口。谁负责跟进、决策链这些另有自己的卡片。",
  name: "客户名称",
  accountNo: "客户编号",
  accountNoOnSave: "保存后自动生成",
  createCrumb: "新建客户",
  createTitle: "新建客户",
  createWhy: "基础资料中只有客户名称必填；战略级客户还需完善经营信息。其余资料可以之后补充，你是新客户的负责人，之后可以移交。",
  createSubmit: "创建",
  createCancel: "取消",
  createButton: "新建客户",
  region: "销售区域",
  regionPick: "请选择销售区域（可暂不选择）",
  regionNone: "暂无可选区域，请在「配置管理 → 区域设置」中配置。",
  regionLegacy: (name: string) => `${name}（历史值，未在当前区域设置中）`,
  province: "省份",
  provincePick: "未标注",
  industry: "行业",
  industryPick: "未标注",
  segment: "细分市场",
  segmentPick: "未标注",
  customerType: "客户类型",
  customerTypePick: "未标注",
  customerSize: "客户规模",
  customerSizePick: "未标注",
  customerNature: "客户性质",
  customerNaturePick: "未标注",
  creditCode: "统一社会信用代码",
  website: "官网",
  employeeCount: "员工规模",
  save: "保存",
  cancel: "取消",
  saved: "已保存",
} as const;

/* 权限管理 - the tree's own copy (owner, 2026-09-09: 业务域-模块-页面-操作 四级).
   The 业务域 and 模块 names come from DOMAIN_GROUP_LABEL / DOMAIN_LABEL; what
   is new here is the two planes as groups, the page names the action ids
   carry in their middle token, and a name for every one of the 69 operations
   - permission-tree.test.ts fails on a missing one. */
export const PERMISSION_TREE_TEXT = {
  title: "权限策略",
  why: "按业务域、模块、页面、操作四级展开；每个操作需要的权限，以及持有它的角色。权限为系统预置，授权在角色管理里改。",
  count: (actions: number, roles: number) => `${actions} 个操作 · ${roles} 个角色`,
  colPoint: "名称",
  colLevel: "类型",
  // 层级 / 子级 (owner, 2026-09-11): 两个Ln、x子项堆积在名称列后面太乱，
  // 拉出来各自独立成列。
  colTier: "层级",
  colChildren: "子级",
  colOps: "操作",
  // 来源一列（owner 2026-09-10：参考平台治理平面的三列布局）：目录整个是
  // 代码里的 authz/actions.ts，没有一条是从这个页面新建出来的，所以每一行
  // 都如实标"系统预置" - 不做假的"新增权限"入口。
  colSource: "来源",
  source: "系统预置",
  // 工具行的搜索与筛选（owner 2026-09-10：参考平台治理平面的搜索/筛选布局）。
  searchLabel: "搜索权限",
  searchHint: "搜索名称、权限码",
  domainFilterLabel: "业务域",
  filterAllDomains: "全部业务域",
  resetFilters: "重置筛选",
  toolbarCount: (n: number) => `共 ${n} 项操作`,
  toolbarFilteredCount: (shown: number, total: number) => `筛选出 ${shown} / ${total} 项操作`,
  filterEmpty: "没有匹配的权限点，换个关键词、层级或业务域再试",
  levelFilterLabel: "层级",
  filterAllLevels: "全部层级",
  // 复制权限码（owner 2026-09-10：操作列加一个只读能做的动作）。
  copyCode: "复制权限码",
  codeCopied: (code: string) => `已复制：${code}`,
  copyFailed: "复制失败，换成手动选中",
  // 标题旁的标签（owner 2026-09-30：三张统计卡提到页面标题后按标签显示，参考
  // 角色管理）。三个数：权限点总数、角色数、没有任何角色持有的权限点。
  tagOperations: (n: number) => `${n} 项操作`,
  tagRoles: (n: number) => `${n} 个角色`,
  tagUnheld: (n: number) => `${n} 项无人持有`,
  tagAllHeld: "每项都有角色持有",
  // 授权角色一列（owner, 2026-09-10: 撤掉角色横铺，前三名 + 数量，悬停看全部）。
  colHolders: "授权角色",
  // 授权角色列只放数量（owner 2026-09-10：只留数字，tags 模式，悬浮看名单）。
  holdersNone: "无角色持有",
  holdersTitle: (op: string, n: number) => `${op} · ${n} 个角色可执行`,
  // 分支行（业务域/模块/页面）的悬浮标题：角色汇聚——能做到它子树里任意一件事
  // 的角色（owner 2026-09-10：权限应该有继承关系，角色应该是汇聚关系）。
  holdersTitleBranch: (name: string, n: number) => `${name} · ${n} 个角色能做到子级里的至少一件事`,
  levelLabel: {
    // 业务 (owner, 2026-09-11: 四层的名称...= 业务) - not 业务域, which stays
    // the fuller form the filter labels/headers use (domainFilterLabel 等).
    domain: "业务",
    module: "模块",
    page: "页面",
    action: "操作",
  } as Record<string, string>,
  // 占位模块 - 还没有自己的权限点 (owner, 2026-09-11: 先建占位，应该有自己的
  // 权限点 / 先加一个空占位模块，后续补表): 见 PLACEHOLDER_MODULES。
  modulePending: "待补充权限点",
  expandTo: "展开到",
  collapseAll: "全部收起",
  granted: "持有",
  notGranted: "不持有",
  // The two planes, plus the two crosscutting modules (owner, 2026-09-11:
  // 缺少今日裁决和销售大屏) as 业务 of their own - 今日判断 / 销售大屏 own no
  // object either, same reason 智能副驾 doesn't sit inside a business group.
  groupLabel: {
    copilot: "智能副驾",
    admin: "配置管理",
    home: "\u9996\u9875",
    national: "销售大屏",
    enablement: "赋能分析",
  } as Record<string, string>,
  moduleLabel: {
    admin: "成员与权限",
  } as Record<string, string>,
  pageLabel: {
    "admin.strategytype": "\u6218\u7565\u7c7b\u578b",
    "strategy.plan": "战略方案",
    "strategy.segment": "细分市场",
    "planning.territory": "销售区域",
    "planning.target": "销售目标",
    "planning.attainment": "承诺达成",
    // 合成占位页面，复用模块名 (owner, 2026-09-11) - 一个模块的模块级操作
    // (campaign.view/signal.view/account.view/pipeline.view/copilot.ask 等)
    // 原来直接挂在模块下，现在每个模块下至少有一个页面节点，与 DOMAIN_LABEL
    // 里对应模块的名字相同。
    "campaign.base": "营销活动",
    "campaign.execution": "活动执行",
    "account.base": "客户管理",
    "account.contact": "联系人",
    "account.interaction": "互动记录",
    "account.commitment": "客户承诺",
    "account.graph": "客户关系图",
    "account.collaborator": "协作人",
    "signal.base": "商机智探",
    "signal.feed": "信号源",
    "signal.lead": "线索",
    "pipeline.base": "商机管理",
    "pipeline.opportunity": "商机",
    "pipeline.discount": "折扣审批",
    "pipeline.forecast": "销售预测",
    "pipeline.winloss": "赢丢复盘",
    "pipeline.stage": "阶段配置",
    "pipeline.contracttype": "签约类型",
    "pipeline.businessform": "业务形态",
    "pipeline.opportunityconfig": "业务配置",
    "delivery.project": "交付项目",
    "delivery.milestone": "里程碑",
    "delivery.revenue": "回款",
    "delivery.contract": "合同",
    "copilot.session": "会话",
    "copilot.base": "销售助手",
    "copilot.action": "副驾建议",
    "copilot.playbook": "剧本",
    "copilot.autopilot": "自动执行",
    "catalog.product": "产品",
    "catalog.solution": "解决方案",
    "catalog.pricebook": "价目",
    "admin.member": "成员",
    "admin.audit": "安全审计",
    "admin.diagnostics": "系统验证",
    "admin.role": "角色",
    "admin.org": "组织架构",
    "admin.reminderthreshold": "提醒阈值",
    "admin.division": "区域设置",
  } as Record<string, string>,
  actionLabel: {
    "strategy.plan.view": "查看战略方案",
    "strategy.plan.create": "新建战略方案",
    "strategy.plan.update": "修改战略方案",
    "strategy.plan.approve": "审批战略方案",
    "strategy.segment.view": "查看细分市场",
    "strategy.segment.upsert": "维护细分市场",
    "strategy.type.view": "\u67e5\u770b\u6218\u7565\u7c7b\u578b",
    "strategy.type.update": "\u914d\u7f6e\u6218\u7565\u7c7b\u578b",
    "planning.territory.view": "查看销售区域",
    "planning.territory.upsert": "维护销售区域",
    "planning.target.view": "查看销售目标",
    "planning.target.create": "设定销售目标",
    "planning.target.update": "调整销售目标",
    "planning.attainment.view": "查看承诺达成",
    "campaign.view": "查看营销活动",
    "campaign.upsert": "维护营销活动",
    "campaign.execution.view": "查看活动执行",
    "campaign.execution.upsert": "记录活动执行",
    "account.view": "查看客户",
    "account.upsert": "维护客户",
    "account.contact.upsert": "维护联系人",
    "account.interaction.record": "记录互动",
    "account.commitment.upsert": "维护客户承诺",
    "account.commitment.settle": "结清客户承诺",
    "account.graph.view": "查看客户关系图",
    "account.graph.link": "建立客户关联",
    "account.collaborator.manage": "管理协作人",
    "signal.view": "查看信号",
    "signal.triage": "处理信号",
    "signal.rescore": "重新评分",
    "signal.feed.configure": "配置信号源",
    "signal.feed.ingest": "接入信号",
    "signal.lead.view": "查看线索",
    "signal.lead.upsert": "维护线索",
    "signal.lead.convert": "转化线索",
    "pipeline.view": "查看商机",
    "pipeline.opportunity.create": "新建商机",
    "pipeline.opportunity.update": "修改商机",
    "pipeline.discount.approve": "审批折扣",
    "pipeline.opportunity.advance": "推进商机阶段",
    "pipeline.opportunity.abandon": "放弃商机",
    "pipeline.claims.view": "查看声明变更与推迟",
    "pipeline.evidence.record": "记录购买证据",
    "pipeline.competition.record": "记录竞争态势",
    "pipeline.exitcheck.view": "查看阶段退出核验",
    "pipeline.opportunity.importance": "设定商机重要度",
    "pipeline.forecast.view": "查看销售预测",
    "pipeline.forecast.snapshot": "提交预测快照",
    "pipeline.forecast.categorize": "归类预测",
    "pipeline.winloss.view": "查看赢丢复盘",
    "pipeline.winloss.record": "记录赢丢复盘",
    "pipeline.stage.view": "查看阶段配置",
    "pipeline.contracttype.view": "查看签约类型",
    "pipeline.businessform.view": "查看业务形态",
    "pipeline.opportunityconfig.view": "查看业务配置",
    "pipeline.opportunityconfig.manage": "维护业务配置",
    "delivery.project.view": "查看交付项目",
    "delivery.contract.view": "查看合同",
    "delivery.contract.upsert": "录入与编辑合同",
    "delivery.contract.renew": "续约与记录续约结果",
    "delivery.project.upsert": "维护交付项目",
    "delivery.milestone.upsert": "维护里程碑",
    "delivery.revenue.view": "查看回款",
    "delivery.revenue.upsert": "记录回款",
    "copilot.session.open": "打开副驾会话",
    "copilot.ask": "向副驾提问",
    "copilot.suggest": "获取副驾建议",
    "copilot.action.decide": "裁决副驾建议",
    "copilot.action.decide_batch": "批量裁决副驾建议",
    "copilot.autopilot.enable": "启用自动执行",
    "copilot.playbook.view": "查看剧本",
    "copilot.action.view": "查看副驾建议",
    "copilot.playbook.upsert": "维护剧本",
    "catalog.product.view": "查看产品",
    "catalog.product.upsert": "维护产品",
    "catalog.solution.view": "查看解决方案",
    "catalog.solution.upsert": "维护解决方案",
    "catalog.pricebook.view": "查看价目",
    "catalog.pricebook.upsert": "维护价目",
    "admin.member.view": "查看成员",
    "admin.audit.view": "查看安全审计",
    "admin.diagnostics.view": "查看系统验证",
    "admin.diagnostics.probe": "运行平台探测",
    "admin.reminderthreshold.view": "查看提醒阈值",
    "planning.division.view": "查看区域设置",
    "planning.division.upsert": "维护区域设置",
    "admin.reminderthreshold.manage": "设置提醒阈值",
    "admin.member.role.assign": "分配角色",
    "admin.member.role.revoke": "撤销角色",
    "admin.member.deactivate": "停用成员",
    "admin.member.reactivate": "恢复成员",
    "admin.member.scope": "设置数据范围",
    "admin.role.upsert": "新建或配置角色",
    "admin.role.remove": "删除角色",
    "admin.org.upsert": "新建或配置单位",
    "admin.org.remove": "删除单位",
  } as Record<string, string>,
  /* 简写 for the nine role columns (owner: 角色太多，可以简写); the full name
     is the header's tooltip. */
  roleShort: {
    sales_leader: "负责人",
    marketing_manager: "市场",
    sales_rep: "销售",
    presales: "售前",
    delivery_manager: "交付",
    sales_ops: "运营",
    viewer: "只读",
    sales_manager: "经理",
    regional_director: "总监",
    // 0047 - the fifteen new rungs and functions.
    executive: "高管",
    finance: "财务",
    workspace_admin: "管理员",
    senior_sales_manager: "高销经",
    regional_general_manager: "区总",
    channel_manager: "渠道",
    senior_channel_manager: "高渠道",
    senior_delivery_manager: "高交付",
    senior_presales: "高售前",
    marketing_specialist: "市专",
    sales_ops_specialist: "运专",
    key_account_manager: "大客户",
    sdr: "商开",
    deal_desk: "商务",
    customer_success: "客成",
    // 0049 - the heads of the lines and the sales ladder re-cut.
    sales_director: "销总",
    branch_general_manager: "分总",
    channel_head: "渠负",
    delivery_head: "交负",
    presales_head: "售前负",
    marketing_head: "市负",
    ops_head: "运负",
  } as Record<string, string>,
} as const;

// A rule sweep's proposal rationale, rebuilt from its payload for the reader
// (proposal-rationale.ts). The stored English sentence is the audit record.
export const RATIONALE_TEXT = {
  upsell: (product: string, owners: number, peers: number) =>
    `尚未使用${product}。同行业有在约合同的 ${peers} 家客户里，${owners} 家在用。`,
  chase: (direction: "they_owe" | "we_owe", statement: string, due: string, days: number) =>
    `${direction === "they_owe" ? "对方答应" : "我方答应"}：${statement}。${due} 到期，已过 ${days} 天，没有任何记录关闭它。`,
};

// 外部动态 (YC-021 L1 工商舆情异动) - the customer page's matched signals.
export const SIGNAL_PANEL_TEXT = {
  title: "外部动态",
  summary: (n: number, newestDaysAgo: number) =>
    `${n} 条外部动态 · 最新一条${newestDaysAgo === 0 ? "今天" : `${newestDaysAgo} 天前`}`,
  when: (days: number) => (days === 0 ? "今天" : `${days} 天前`),
  source: (source: string) => `来源：${source}`,
  sourceLabel: {
    web: "网页",
    news: "新闻",
    campaign: "营销活动",
    crm: "CRM",
    partner: "合作伙伴",
    manual: "手工录入",
    arda: "Arda",
    cohort: "相似客户",
  } as Record<string, string>,
  openSource: "来源原文",
  handleInInbox: "去商机智探处理",
  viewAll: (n: number) => `在商机智探查看全部 ${n} 条`,
  // The header button names where it goes (owner, 2026-09-24: 按钮名称改为商机智探).
  inboxButton: "商机智探",
};

// 风险分型 (YC-021 L5, owner 2026-09-24): five types, what each rests on, who to go to.
export const RISK_TEXT = {
  title: "风险分型",
  type: { relationship: "关系", advance: "推进", delivery: "交付", collections: "回款", renewal: "续约" },
  level: { risk: "有风险", watch: "关注", clear: "正常", unknown: "未知" } as Record<RiskLevel, string>,
  role: { account_owner: "客户负责人", deal_owner: "商机负责人", project_manager: "项目经理" },
  noFinding: (level: RiskLevel): string => (level === "unknown" ? "数据读取不到，不下结论" : "没有发现问题"),
  finding: (f: Exclude<RiskFinding, { code: "renewal" }>): string => {
    switch (f.code) {
      case "buyer_unreachable":
        return `「${f.deal}」决策人不可达`;
      case "no_buyer":
        return `「${f.deal}」没有经济决策人`;
      case "roles_missing":
        return `「${f.deal}」缺 ${f.count} 个角色`;
      case "blockers":
        return `「${f.deal}」有 ${f.count} 个阻碍者`;
      case "single_thread":
        return `只和${f.who}一个人有来往`;
      case "deal_stalled":
        return `「${f.deal}」停了 ${f.days} 天`;
      case "project_red":
        return `「${f.project}」红灯`;
      case "project_amber":
        return `「${f.project}」黄灯`;
      case "milestones_overdue":
        return `「${f.project}」${f.count} 个里程碑逾期`;
      case "revenue_overdue":
        return `「${f.project}」${f.count} 笔回款逾期`;
      case "contract_risk":
        return `合同 ${f.contractNo} 续约风险${f.level === "high" ? "高" : "中"}`;
    }
  },
  separator: "；",
  whoUnassigned: "未指定",
  who: (role: string, name: string | null): string => (name ? `找 ${name}（${role}）` : `找${role}（未指定）`),
  // 每条的开头标签: 谁在说话 (owner, 2026-09-24)。
  source: { rule: "规则判断", model: "智能分析", manual: "人工填报" } as Record<FindingSource, string>,
  sourceHint: {
    rule: "按固定规则从记录算出来的，可以自己复核",
    model: "模型从原文看出来的，只能核对它引用的原文",
    manual: "团队成员自己填写的判断",
  } as Record<FindingSource, string>,
  today: (lanes: string): string => `今天要处理：${lanes}`,
  lanesJoin: "、",
  showEvidence: "展开触发条件和证据",
};

// ICP 拟合度 (YC-021 L1, owner 2026-09-24) - against the workspace's own target segments.
// 钱包份额 (YC-021 L4, owner 2026-09-24) - 业务规则 §9.6: 按商机算, 客户项目总投入
// 由销售在商机上填 (人工填报); 单位卡和存量收入卡只做加总, 已承接与在谈分开说。
export const WALLET_TEXT = {
  // 商机占比 (owner 2026-09-25: 钱包份额 不适合商机场景 - 商机比重 / 商机占比)
  title: "商机占比",
  hint: "我方承接额 ÷ 客户在这个项目上的总投入；总投入由销售在商机上填写",
  fieldLabel: "客户项目总投入",
  fieldHint: (currency: string) => `客户在这个项目上一共投入多少（${currency}），人工填报，用于算商机占比；清空即未填`,
  committed: (n: number) => `已承接（${n} 个项目）`,
  quoted: (n: number) => `在谈（${n} 个项目）`,
  ratio: (pct: string, ours: string, budget: string) => `${pct} · ${ours} / ${budget}`,
  coverage: (withBudget: number, eligible: number) => `${eligible} 个在谈或已赢的商机中 ${withBudget} 个填了客户项目总投入`,
  noneFilled: "商机上还没有填客户项目总投入，算不出占比",
  exceeds: "我方金额超过了客户总投入，总投入可能填低了",
  basis: { committed: "承接占比", quoted: "报价占比" },
  dealNoBudget: "未填总投入",
  dealNotOurs: "未赢下，不计",
  dealUnpriced: "无金额",
  ours: (v: string) => `我方 ${v}`,
  budget: (v: string) => `客户总投入 ${v}`,
  by: (name: string, date: string) => `${name} 填于 ${date}`,
  dealDetail: (basis: string, ours: string, budget: string) => `${basis}：我方 ${ours} / 客户总投入 ${budget}`,
  orgValue: (pct: string) => `已承接 ${pct}`,
  orgNone: "未填",
};

export const ICP_TEXT = {
  // ICP = 理想客户画像: 工作区在「目标细分市场」里设的行业 / 规模 / 区域条件;
  // 拟合度 = 这家客户命中了最匹配的那个细分市场的几项条件 (0-3)。
  label: "ICP 拟合",
  fitValue: (fit: number, segment: string) => `${fit}/3 · ${segment}`,
  noSegmentShort: "未设目标市场",
  dimensionRow: (d: string) => `· ${d}`,
  summary: (fit: number, segment: string) => `ICP 拟合 ${fit}/3 · 目标市场「${segment}」`,
  noSegment: "工作区还没有设了条件的目标细分市场，无从计算 ICP 拟合度",
  dimension: { industry: "行业", size: "规模", region: "区域" } as Record<IcpDimension, string>,
  feature: (status: IcpFeatureStatus, value: string | null, targets: readonly string[]): string =>
    status === "open"
      ? "不限，任何值都符合"
      : status === "missing_value"
        ? `未填写（目标：${targets.join("、")}）`
        : status === "hit"
          ? `${value} ✓ 在目标内（${targets.join("、")}）`
          : `${value} ✗ 不在目标内（${targets.join("、")}）`,
};

/** 商机详情页 (deal batch 2, 2026-09-25): 栏1 档案 / 栏2 六板块, the same
 *  build as the customer page (owner: 这两个是同一级别的). */
export const DEAL_PAGE_TEXT = {
  editDetails: "\u7f16\u8f91\u4e1a\u52a1\u4fe1\u606f",
  editDetailsHint: "\u4fee\u6b63\u5546\u673a\u540d\u79f0\u4e0e\u5ba2\u6237\u9700\u6c42\uff0c\u4fdd\u7559\u539f\u6765\u6e90\u3001\u9636\u6bb5\u548c\u5386\u53f2\u4f9d\u636e\u3002",
  workspace: {
    views: "商机工作视图", analysis: "商机分析", progress: "跟进推进", steps: "跟进工作环节",
    plan: "跟进策划", prepare: "拜访准备", feedback: "反馈记录", history: "跟进记录",
    goalTitle: "本阶段要推进什么", goalHint: "结合阶段缺口、关键人和上次沟通，确定本次要核实的结果。",
    criteriaNone: "本阶段还没有可用的核验条件，可结合已有记录与买方确认沟通目标。",
    planTitle: "行动建议与约定", planHint: "现有建议采纳后会形成承诺；仅安排内部拜访时，请勿按对外承诺采纳。",
    planEmpty: "还没有待确认的行动建议。可结合本阶段缺口，请助手提供建议。",
    preparationTitle: "围绕本单准备沟通", preparationHint: "查看本单参与人、阶段目标与待兑现约定，再生成议程和逐人沟通重点。",
    noPeople: "本单还没有可用的参与人，请先在左侧决策分析中补齐联系人与角色。",
    promisesTitle: "沟通前需要核实的约定", promisesEmpty: "本单没有待兑现的约定。",
    feedbackHint: "先保存沟通原文，明确约定可一并录入。助手据此提出建议，阶段、赢率和承诺状态仍需分别确认。",
    feedbackAsk: "结合本单记录问助手", cannotRecord: "当前身份可查看本单跟进记录，尚无录入权限。",
    historyHint: "本单原始沟通记录，与商机分析中的互动依据使用同一来源。",
    closed: "本单已结束。可查看和补充事实记录，新的推进安排请在后续商机中处理。",
    contextLink: "查看阶段分析", recentTitle: "最近沟通依据",
  },
  // 栏1 · 交易档案
  factCustomer: "客户",
  factOwner: "负责人",
  factContractType: "签约类型",
  factBusinessForm: "业务形态",
  factSource: "来源",
  sourceCampaign: (name: string) => `\u8425\u9500\u6d3b\u52a8 \u00b7 ${name}`,
  sourceCampaignUnavailable: "\u8425\u9500\u6d3b\u52a8\uff08\u4e0d\u53ef\u8bfb\u53d6\uff09",
  sourceRenewal: (name: string) => `\u7eed\u7ea6\u9879\u76ee \u00b7 ${name}`,
  sourceRenewalUnavailable: "\u7eed\u7ea6\u9879\u76ee\uff08\u4e0d\u53ef\u8bfb\u53d6\uff09",
  sourceDirect: "直接录入",
  // The DEAL's sales territory - not the customer's region (客户信息 carries that).
  factTerritory: "销售区域",
  factCreated: "创建",
  factBudget: "客户项目总投入",
  factTeam: "\u5ba2\u6237\u552e\u524d / \u4ea4\u4ed8",
  notSet: "未设置",
  amountLabel: "金额",
  amountNone: "未定价",
  editTerms: "编辑交易档案",
  // 栏1 · 产品方案 (YC-069 §04b): 组合 + 定制, no prices.
  solutionTitle: "产品方案",
  solutionFrom: (name: string) => `来自方案「${name}」`,
  solutionCustom: "自定义组合",
  solutionScenario: (s: string) => `适用：${s}`,
  solutionStandard: "标准",
  solutionOptional: "选配",
  solutionCustomisations: "定制",
  customOn: (product: string) => `挂在「${product}」`,
  solutionItems: (n: number) => `${n} 项`,
  solutionOptionalCount: (n: number) => `${n} 项选配`,
  solutionCustomCount: (n: number) => `${n} 项定制`,
  solutionNone: "还没有产品明细",
  solutionPriceElsewhere: "价格与审批在「报价与审批」",
  // 栏1 · 决策流程
  // 决策分析 (owner 2026-09-25), was 决策链.
  decisionTitle: "决策分析",
  processExpand: "展开详情",
  processCollapse: "收起",
  decisionEmpty: "本单还没有写明任何人的角色",
  decisionNone: "本单决策链还没有人",
  decisionReachable: (n: number) => `${n} 人 · 经济决策人可触达`,
  decisionUnreachable: (n: number) => `${n} 人 · 经济决策人未触达`,
  decisionNoEconomic: (n: number) => `${n} 人 · 没有经济决策人`,
  decisionBlockers: (n: number) => `${n} 位反对`,
  decisionRole: (title: string | null, role: string) => (title ? `${title} · ${role}` : role),
  roleUnset: "角色未设",
  editRoles: "编辑决策角色",
  // 栏1 · 客户引用
  customerTitle: (name: string) => `客户 · ${name}`,
  // 客户信息 (owner 2026-09-25): 概要 + 标题链到客户详情页
  customerInfoTitle: "\u5ba2\u6237\u6982\u51b5",
  customerTitleHint: (name: string) => `打开客户详情：${name}`,
  customerName: "客户名称",
  customerIndustryRegion: "行业 · 区域",
  // 客户信息 counts, not names (owner 2026-09-25: 合同、交付这类留数量，或加点进度)
  customerOtherDeals: "其他在办商机",
  customerContracts: "合同",
  contractsCount: (n: number, active: number) => (n === 0 ? "无" : `${n} 份 · 生效 ${active}`),
  projectsCount: (n: number, red: number, amber: number) =>
    n === 0 ? "无" : red + amber === 0 ? `${n} 个 · 均正常` : `${n} 个 · ${[red ? `红灯 ${red}` : "", amber ? `黄灯 ${amber}` : ""].filter(Boolean).join(" ")}`,
  healthValue: (score: number, band: string) => `${score} · ${band}`,
  customerTier: "客户级别",
  customerHealth: "客户健康",
  customerOpenDeals: "本客户其他在办",
  dealsCount: (n: number) => `${n} 单`,
  customerProjects: "交付项目",
  customerReadOnly: "只读。客户的事在客户全景图上改。",
  customerOpen: "客户全景图",
  // 栏3 · 本单参谋 (YC-069): the deck's section that follows the page.
  advisorTitle: "本单参谋",
  advisorEmpty: "本单暂无待裁提案",
  advisorTrail: (group: string, confidence: number | null) =>
    confidence === null ? group : `${group} · 置信 ${confidence}`,
  // 推进进程 · 变更史 (声明变更日志 incr/0084 + 阶段日志)
  claimField: {
    amount: "金额",
    currency: "币种",
    expected_close_at: "预计成交日",
    forecast_category: "预测类别",
    probability: "赢率",
  } as Record<string, string>,
  claimSource: {
    manual: "人工",
    stage_machine: "阶段机",
    proposal: "采纳提案",
    lines: "明细重算",
  } as Record<string, string>,
  claimNone: "空",
  claimChange: (field: string, from: string, to: string) => `${field} ${from} → ${to}`,
  stageChange: (from: string | null, to: string) => (from ? `${from} → ${to}` : `创建于 ${to}`),
  historyReason: (r: string) => `理由：「${r}」`,
  historyBy: (who: string, source: string) => `${who} · ${source}`,
  historySystem: "系统",
  historyEmpty: "还没有变更",
  historyExit: (met: number, total: number) => (total === 0 ? "离开时未设条件" : `离开时 ${met}/${total}`),
  historyExitUnmet: (names: readonly string[]) => `未满足：${names.join("、")}`,
  slipped: (n: number, days: number) => `推迟 ${n} 次 · 累计 ${days} 天`,
  slippedQuarter: "推出本季",
  // 购买证据槽 (incr/0085)
  evidenceSlot: {
    pain: "痛点",
    metrics: "量化价值",
    status_quo: "不作为",
    decision_process: "决策流程",
    paper_process: "签约流程",
  } as Record<string, string>,
  evidenceEmpty: "未写明",
  evidenceGrounded: "有据",
  evidenceSaid: "口述",
  evidenceAccepted: "智能分析 · 已确认",
  evidenceFill: "填写",
  evidenceEdit: "修改",
  evidenceHistory: (n: number) => `历史 ${n} 版`,
  evidenceCleared: "（已清空）",
  evidenceDialog: (slot: string) => `写明${slot}`,
  evidenceDialogWhy: "每次保存都是新的一版，旧版留在历史里。清空内容再保存 = 清空这一项。",
  evidenceStatement: "内容",
  evidenceCite: "依据哪条跟进（可选）",
  evidenceCiteNone: "不引用（口述）",
  evidenceSave: "保存这一版",
  // 本阶段推进标准 (incr/0087)
  exitTitle: (met: number, total: number) => `本阶段推进标准 ${met}/${total}`,
  exitShort: (met: number, total: number) => `退出 ${met}/${total}`,
  exitNone: "本阶段未设推进标准",
  exitMet: "满足",
  exitUnmet: "未满足",
  exitUnknown: "无法判断",
  exitAnyone: "任何联系人",
  exitHolders: (n: number) => `${n} 人`,
  exitNoRole: (roles: string) => `本单还没有${roles}`,
  exitNeverReached: (roles: string) => `${roles}还没出现在本单跟进里`,
  exitReached: (d: number) => `${d} 天前触达`,
  exitReachedLate: (d: number, limit: number) => `${d} 天前，超过 ${limit} 天`,
  exitWritten: "已写明",
  exitGoTo: (panel: string) => `未写明 ↗ ${panel}`,
  exitNoLines: "还没有明细 ↗ 报价与审批",
  exitPendingLines: (n: number) => `${n} 行待批 ↗ 报价与审批`,
  exitPriced: (n: number) => `${n} 行已定价`,
  exitOverdue: (n: number) => `对方 ${n} 件逾期 · 见推进计划`,
  exitNoOverdue: "无逾期",
  exitNoDate: "没有预计成交日",
  exitDaysLeft: (n: number) => `还剩 ${n} 天`,
  exitDatePassed: (n: number) => `已过 ${n} 天`,
  exitUnreadable: "读不到依据",
  // 发现行 (deal batch 4b)
  findingSource: "智能分析",
  findingAccept: "采纳",
  findingIgnore: "忽略",
  findingRole: (name: string, role: string, stance: string | null) =>
    stance ? `${name}：本单角色 ${role} · 立场 ${stance}` : `${name}：本单角色 ${role}`,
  findingCommitment: (direction: string, due: string, statement: string) => `${direction} · ${due} 前：${statement}`,
  // 重要度与优先级 (deal batch 6, incr/0090)
  importanceLabel: "重要度",
  importanceEdit: "设定重要度",
  importanceDescription: "这个商机对我们有多重要。和客户级别交叉得出优先级，只影响列表的先后，不改任何规则。",
  importanceConfirm: "确定",
  importanceSaved: "重要度已更新",
  importancePriority: (p: number | null) => (p === null ? "未定级" : `优先级 P${p}`),
  importanceSetBy: (who: string, at: string) => `${who} 于 ${at} 设定`,
  importanceDefault: "默认档位，还没有人设定",
  importanceCross: (tier: string, level: string) => `客户 ${tier} × 商机 ${level}`,
  // 推进计划生成 (deal batch 5c)
  planGenerate: "生成计划草案",
  planGenerating: "深入推演中，约需半分钟到两分钟…",
  planDone: (n: number) => (n > 0 ? `起草了 ${n} 步，在推进计划下逐条采纳` : "这次没有起草出可用的步骤"),
  planCached: (n: number) => `条件与承诺没有变化，沿用今天的草案（${n} 步）`,
  findingPlanStep: (direction: string, due: string, statement: string, criterion: string) =>
    `${direction} · ${due} 前：${statement} · 对应「${criterion}」`,
  findingQuote: (source: string | null, quote: string) => `${source ? `${source}：` : ""}「${quote}」`,
  processTitle: "怎么决策、怎么签",
  reasonsFilled: (n: number, total: number) => `${n}/${total} 项已写明`,
  processUnwritten: "流程未写明",
  processPanelTitle: "决策流程",
  foldMore: (n: number) => `更多待办 · ${n} 条`,
  statusQuoSignal: "有不作为信号",
  // 栏2
  todo: "待动手的事",
  judgements: "判断",
  proposals: "参谋提案",
  progressTitle: "推进进程",
  progressSummary: (stage: string, days: number | null) =>
    days === null ? stage : `${stage} · 停 ${days} 天`,
  probability: (n: number) => `赢率 ${n}%`,
  closeOn: (d: string) => `成交日 ${d}`,
  plan: "推进计划",
  history: "变更史",
  trackCurrent: (met: number, total: number) => `当前 ${met}/${total}`,
  trackHere: "当前",
  trackWithReason: "有理由",
  trackUnrecorded: "未记录",
  planEmpty: "还没有承诺",
  exitTitlePlain: "本阶段推进标准",
  reasonsTitle: "购买理由",
  requirement: "需求",
  requirementNone: "还没有写明需求",
  competitionTitle: "竞争态势",
  competitionMentions: (n: number) => `跟进里 ${n} 处提到对手`,
  quoteTitle: "报价与审批",
  quoteSummary: (lines: number, pending: number) =>
    pending > 0 ? `${lines} 行明细 · ${pending} 行待批` : `${lines} 行明细`,
  quoteNone: "还没有明细",
  // 交易清单 (owner 2026-09-26: 承诺/变更史另起一张清单卡) - the deal's
  // list-shaped collections in one card, the customer page's 阵地清单.
  rosterTitle: "交易清单",
  // The quote clause is quoteSummary / quoteNone - the tab's own line, said
  // once. Only the two counts this card adds are formatted here.
  rosterSummary: (quote: string, commits: number, changes: number) =>
    [quote, `${commits} 条未结承诺`, `${changes} 次变更`].join(" · "),
  evidenceNoPenalty: "不扣分",
  commsTitle: "沟通记录",
  commsSummary: (days: number, recent: number) => `最近 ${days} 天前 · 近 30 天 ${recent} 次`,
  commsNone: "还没有沟通记录",
  reviewSummaryOwed: (outcome: string) => `${outcome} · 复盘未写`,
  reviewSummaryDone: (outcome: string) => `${outcome} · 已复盘`,
} as const;

/** 购买证据槽的写入回执 (incr/0085)。 */
export const EVIDENCE_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  not_found: "商机不存在，或不属于当前工作区",
  evidence_slot_unknown: "没有这一项证据",
  evidence_too_long: "内容最多 2000 字",
  evidence_citation_foreign: "只能引用这一单自己的跟进",
};

/** 阶段推进标准配置 (incr/0087, YC-065 R1)。 */
export const EXIT_CONFIG_TEXT = {
  title: "阶段推进标准",
  why: "每个阶段往下推进之前该拿到什么，由系统按已有记录判定，不是勾选框。阶段来自上面的「商机阶段」：增删、改名、调顺序都会自动同步到这里。作战页按当前阶段逐条核验，推进时不硬拦。",
  count: (n: number) => `${n} 条`,
  add: "添加标准",
  position: { start: "起点", process: "过程", won: "终点 · 赢单", lost: "终点 · 丢单" },
  winRate: (p: number) => `默认赢率 ${p}%`,
  endNote: "终点不再往下推进，没有推进标准",
  edit: "编辑",
  remove: "删除",
  addTitle: "添加推进标准",
  editTitle: "编辑推进标准",
  save: "保存",
  kindLabel: "判定方式",
  kindLocked: "判定方式不能改——要换判定方式，删掉这条再加一条，过往核验的含义才不会被悄悄换掉。",
  kind: {
    role_present: "本单有指定角色",
    role_reached: "指定角色近期触达",
    slot_filled: "证据已写明",
    lines_priced: "明细已定价",
    their_commitments_clear: "对方承诺无逾期",
    close_date_valid: "成交日未过",
  } as Record<string, string>,
  rolesLabel: "角色",
  rolesAnyone: "一个都不选 = 本单至少有一位联系人",
  daysLabel: "多少天内",
  slotLabel: "哪一项证据",
  nameLabel: "作战页显示的那句话",
  nameHint: "例如「经济决策人 30 天内触达」",
  describeRolePresent: (who: string) => `本单有${who}`,
  describeRoleReached: (who: string, days: number) => `${who} ${days} 天内触达`,
  describeSlot: (slot: string) => `${slot}已写明`,
  removeTitle: "{verb}推进标准「{target}」？",
  removeConsequence: "作战页不再核验这一条；已经写进阶段日志的过往核验不受影响。",
} as const;

/** 阶段推进标准的写入回执 (incr/0087)。 */
export const EXIT_CRITERION_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  not_found: "找不到这条条件，可能刚被删掉，刷新后重试",
  name_required: "要写一句作战页上显示的话",
  name_too_long: "最多 255 个字",
  criterion_kind_unknown: "没有这种判定方式",
  criterion_param_invalid: "参数不对：角色至少选一个（触达类），天数 1-365，证据项从列表里选",
  criterion_kind_locked: "判定方式不能改，删掉这条再加一条",
  criterion_on_terminal: "终点阶段没有推进标准",
  unknown_stage: "这个阶段不在本工作区的阶段目录里",
};

/** 价格参谋 (deal batch 10b)。 */
export const PRICE_ADVICE_TEXT = {
  title: "价格参谋",
  run: "让参谋看看",
  running: "参谋在深入分析，约需半分钟到两分钟…",
  why: "结合审批价、让价与跟进里对方说的价格，给出守价策略和可以换的条件。数字只用上表的，不替你决定批不批。",
  strategy: "策略",
  trades: "可以换的条件",
  quotes: "对方原话",
  dropped: (n: number) => `另有 ${n} 条因数字不在上表或原话对不上，没有显示`,
  cached: "与上次输入相同，沿用上次的建议（未再计费）",
};

/** 价格参谋的失败回执 (deal batch 10b)。 */
export const PRICE_ADVICE_ERROR: Record<string, string> = {
  snapshot_session_denied: "\u5206\u6790\u9700\u8981\u57fa\u4e8e\u5f53\u524d\u8d44\u6599\u91cd\u65b0\u5f00\u59cb\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  member_token_required: "\u767b\u5f55\u72b6\u6001\u9700\u8981\u66f4\u65b0\uff0c\u8bf7\u91cd\u65b0\u767b\u5f55\u540e\u7ee7\u7eed\u3002",
  ...GATE_ERROR,
  not_found: "商机不存在，或不属于当前工作区",
  no_active_tenant: "当前工作区没有接入平台租户，暂时不能调用模型",
  tenant_required: "当前工作区没有接入平台租户，暂时不能调用模型",
  advisor_not_admitted: "平台暂未放行本工作区的参谋调用",
  price_nothing_pending: "这一单没有待签的让价，无需参谋",
  price_advice_empty: "参谋这次给出的建议都没通过核对（数字或原话对不上），没有可显示的",
  empty_question: "请求为空",
  quota_exceeded: "本工作区的参谋调用额度已用完",
  turn_failed: "这次没完成（模型暂不可用），稍后再试",
  unknown: "这次没完成，稍后再试",
};

/** 生成计划草案的失败回执 (deal batch 5c)。 */
export const PLAN_DRAFT_ERROR: Record<string, string> = {
  snapshot_session_denied: "\u5206\u6790\u9700\u8981\u57fa\u4e8e\u5f53\u524d\u8d44\u6599\u91cd\u65b0\u5f00\u59cb\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  member_token_required: "\u767b\u5f55\u72b6\u6001\u9700\u8981\u66f4\u65b0\uff0c\u8bf7\u91cd\u65b0\u767b\u5f55\u540e\u7ee7\u7eed\u3002",
  ...GATE_ERROR,
  not_found: "商机不存在，或不属于当前工作区",
  no_active_tenant: "当前工作区没有接入平台租户，暂时不能调用模型",
  tenant_required: "当前工作区没有接入平台租户，暂时不能调用模型",
  advisor_not_admitted: "平台暂未放行本工作区的参谋调用，这次没有起草",
  plan_no_goals: "本阶段的推进标准都满足了，下一阶段也没有设条件——没有要推进的目标",
  plan_deal_closed: "商机已关闭，不再起草推进计划",
  empty_question: "起草请求为空",
  quota_exceeded: "本工作区的参谋调用额度已用完",
  turn_failed: "这次起草没完成（模型暂不可用），稍后再试",
  unknown: "这次起草没完成，稍后再试",
};

/** 设定重要度的失败回执 (incr/0090)。 */
export const IMPORTANCE_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  not_found: "商机不存在，或不属于当前工作区",
  importance_level_unknown: "这个档位不在本工作区的重要度里，刷新后重选",
  unknown: "没有保存成功，稍后再试",
};


/** 商机评估分 (incr/0091) - the admin section and the dossier coin. */
export const DEAL_SCORE_TEXT = {
  title: "商机评估分",
  why: "商机评估的五个维度，交易档案上的评估分和态势判决的五张卡都按它算：每维 0-100，按这里的权重加权平均。某一维没有任何可判断的信息时不计，权重按比例分给其余维度。",
  sum: (n: number) => `权重合计 ${n}/100`,
  weightsLabel: "维度权重",
  weightsHint: "五个权重合计必须是 100。某项设为 0 即不参与评分。",
  factor: {
    value: "需求价值",
    consensus: "买方共识",
    competition: "竞争位置",
    engagement: "互动热度",
    progress: "推进节奏",
  } as Record<string, string>,
  factorHow: {
    value: "痛点、量化价值、预算写明没有；有无不作为信号",
    consensus: "经济决策人、内线、反对者、接触面、决策流程",
    competition: "对手是否已知、被提及几次",
    engagement: "多少天没跟进、客户答应的事是否逾期",
    progress: "推进标准、停滞、成交日、下一步、待批",
  } as Record<string, string>,
  watchLabel: "「关注」得分",
  watchHint: "某项指标为「关注」时得几分（稳 100、风险 0）；每维是它各项指标的平均",
  recentLabel: "新鲜天数",
  recentHint: "最近一次跟进在这么多天内，互动热度的「联系」为稳",
  quietLabel: "沉寂天数",
  quietHint: "超过这么多天没跟进为风险；两者之间为关注",
  save: "保存",
  reset: "恢复默认",
  formula: "评估分 = Σ(权重 × 维度分) ÷ Σ权重",
  saved: "评估分权重已保存",
  // 交易档案的评估分币
  coinLabel: "商机评估分",
  band: { good: "良好", warn: "关注", bad: "风险" } as Record<string, string>,
  concern: (factor: string, value: number) => `主要失分：${factor}（${value} 分）`,
  noConcern: "各维均满分",
  // 每张评估卡的一行: 差在哪、该做什么 (owner 2026-09-25: 找到工作差距，聚焦工作重点)
  gap: {
    pain: () => "补写痛点",
    metrics: () => "补量化价值",
    budget: () => "弄清预算",
    statusQuo: () => "有不作为信号，化解它",
    noEconomic: () => "找到经济决策人",
    reachEconomic: () => "约到经济决策人",
    coach: () => "发展一位内线",
    opposition: (n: number) => `处理 ${n} 位反对者`,
    coverage: (n: number) => (n === 0 ? "本单还没有联系人" : "只接触 1 人，扩大接触面"),
    decisionProcess: () => "问清决策流程",
    rivalMentioned: (n: number) => `跟进里提到对手 ${n} 次，摸清是谁`,
    rivalUnknown: () => "摸清有哪些对手",
    criteriaNone: () => "写下客户的决策标准",
    criteriaShaperUnknown: () => "弄清标准是谁定的",
    criteriaShapedByOthers: () => "标准由对方定，争取影响标准",
    criteriaUnassessed: () => "逐条评估是否满足",
    criteriaUnmet: (n: number) => `${n} 条标准不满足，准备应对`,
    criteriaPartial: (n: number) => `${n} 条标准只部分满足`,
    winRateLow: (n: number) => `对该对手历史胜率 ${n}%`,
    neverTouched: () => "还没有任何跟进",
    quiet: (n: number) => `${n} 天没跟进，去联系`,
    theirOverdue: (n: number) => `客户有 ${n} 件事逾期，去追`,
    exitGap: (n: number) => `推进标准还差 ${n} 项`,
    stalled: (n: number) => `本阶段停了 ${n} 天`,
    closePassed: () => "成交日已过，重新约定",
    slipped: (n: number) => `成交日推迟过 ${n} 次`,
    nextStep: () => "约好下一步",
    approval: (n: number) => `${n} 行折扣待批`,
  } as Record<string, (n: number) => string>,
  allGood: "各项齐备",
  indicator: {
    pain: "痛点",
    metrics: "量化价值",
    budget: "预算",
    statusQuo: "不作为信号",
    chain: "决策链",
    economic: "经济决策人",
    coach: "内线",
    opposition: "反对者",
    coverage: "接触面",
    process: "决策流程",
    rivals: "对手",
    shaped: "标准主导",
    fit: "标准契合",
    winRate: "历史胜率",
    contact: "最近联系",
    theirPromises: "客户承诺",
    exit: "推进标准",
    stall: "停滞",
    closeDate: "成交日",
    nextStep: "下一步",
    approval: "折扣审批",
    closed: "已关闭",
  } as Record<string, string>,
  verdict: { good: "稳", warn: "关注", bad: "风险", unknown: "未知" } as Record<string, string>,
  // 不作为信号 absent: "无", not 稳 - 稳 read as "the inaction is fine".
  verdictNone: "无",
  todoCta: "去处理",
  todoReason: (dimension: string, indicator: string) => `${dimension} · ${indicator}`,
  unknownDim: "暂无可判断的信息",
  howTo: "权重在 管理 · 商机配置",
};

/** 竞争位置 (incr/0094, deal batch 7b) - the deal page's competition block. */
export const COMPETITION_TEXT = {
  rivalsTitle: "对手",
  criteriaTitle: "决策标准",
  addRival: "添加对手",
  onlyUs: "只有我们",
  onlyUsState: "已确认只有我们在竞争",
  summaryRivals: (names: string) => `对手：${names}`,
  summaryCriteria: (n: number) => `决策标准 ${n} 条`,
  incumbentMark: (name: string) => `${name}（现有供应商）`,
  noRivals: "还没有记录对手",
  incumbent: "现有供应商",
  setIncumbent: "设为现有供应商",
  unsetIncumbent: "取消现有供应商",
  markOut: "标记出局",
  outList: (names: string) => `已出局：${names}`,
  sep: "、",
  winRate: (pct: number, n: number) => `历史胜率 ${pct}%（${n} 单）`,
  winRateThin: (n: number) => (n === 0 ? "暂无交手记录" : `交手 ${n} 单，样本不足`),
  rivalName: "对手名称",
  rivalNameHint: "输入名称；已记录过的对手会自动匹配",
  incumbentAsk: "是客户现有的供应商",
  addCriterion: "添加标准",
  editCriterion: "编辑标准",
  removeCriterion: "删除",
  noCriteria: "还没有记录客户的决策标准",
  criterionStatement: "标准",
  criterionHint: "如：支持私有化部署；三年总拥有成本最低",
  shapedByLabel: "谁定的",
  shapedBy: { us: "我方影响", buyer: "客户自定", rfp: "招标文件", unknown: "不清楚" } as Record<string, string>,
  fitLabel: "我们是否满足",
  fit: { met: "满足", partial: "部分满足", unmet: "不满足" } as Record<string, string>,
  fitNone: "未评估",
  fitNoteLabel: "说明（可选）",
  save: "保存",
};

/** 竞争位置的写入回执 - one sentence per code the service can refuse with. */
export const COMPETITOR_TEXT = {
  title: "竞争对手",
  noun: "对手",
  why: "销售在商机上记下对手时会自动新建一条。这里可以改名、补别名、手工新增；被商机或复盘提到过的对手不能删。",
  add: "新增对手",
  save: "保存",
  name: "对手名称",
  colName: "对手",
  colAliases: "别名",
  colNamed: "被提到",
  dialogEdit: "编辑对手",
  dialogWhy: "别名用来把不同写法认成同一家，名称和别名都不能与其他对手重复。",
  aliasesHint: "多个别名用逗号分隔",
  deleteConsequence: "这个对手会从名单里删掉，不可恢复。",
};

export const COMPETITION_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  not_found: "这条记录已不存在，刷新后再试",
  competitor_not_found: "这个对手不在本工作区的对手名单里",
  competitor_name_required: "请填写对手名称",
  competitor_name_too_long: "对手名称最多 128 个字",
  competitor_taken: "这个名称已被另一个对手使用",
  competitor_in_use: "有商机或复盘提到过这个对手，不能删除——那是当时留下的记录",
  only_us_is_plain: "“只有我们”不能设为现有供应商或出局",
  only_us_with_rivals: "还有对手在场，先把他们标记出局",
  evidence_citation_foreign: "只能引用本商机的跟进记录",
  criterion_required: "请填写标准内容",
  criterion_too_long: "一条标准最多 500 个字",
  shaped_by_unknown: "请选择标准是谁定的",
  fit_unknown: "请选择是否满足",
  fit_note_too_long: "说明最多 255 个字",
  unknown: "没有保存成功，稍后再试",
};

/** 商机评估分权重的写入回执 (incr/0091)。 */
export const DEAL_SCORE_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  weight_out_of_range: "每项权重在 0 到 100 之间",
  weights_not_100: "五个权重合计必须正好是 100",
  watch_out_of_range: "「关注」得分在 1 到 99 之间",
  recent_out_of_range: "新鲜天数在 1 到 365 之间",
  quiet_not_after_recent: "沉寂天数要大于新鲜天数，且不超过 365",
  unknown: "没有保存成功，稍后再试",
};


/** 分析与判断 (owner 2026-09-26) - the deal page's judgements and their actions. */
export const JUDGEMENT_ACTION_TEXT = {
  title: "分析与判断",
  // 研判与行动 (owner 2026-09-26): 待动手的事 + 分析与判断, one list.
  listTitle: "研判与行动",
  listSep: "、",
  // 每条的分析: 这一单自己的事实，不是规则的说明
  why: {
    pain: () => "痛点还没写明：客户为什么要改变，说不清",
    metrics: () => "量化价值还没写明：值多少，说不清",
    budget: () => "客户项目总投入还没填",
    statusQuo: (q: string) => `跟进里有不作为信号：「${q}」`,
    noEconomic: () => "本单还没有标注经济决策人",
    reachEconomic: (name: string, days: number | null) => (days === null ? `${name} 至今未联系` : `${name} 已 ${days} 天没接触`),
    coach: () => "本单还没有内线",
    opposition: (names: string) => `${names} 立场反对`,
    coverage: (n: number) => (n === 0 ? "本单还没有任何联系人" : `本单只接触了 ${n} 人`),
    decisionProcess: () => "客户的决策流程还没写明",
    rivalMentioned: (text: string) => `最近一次提到对手：「${text}」`,
    rivalUnknown: () => "跟进里没提到对手——不等于没有对手",
    criteriaNone: () => "本单还没有记下客户的决策标准",
    criteriaShaperUnknown: () => "决策标准记下了，但不知道是谁定的",
    criteriaShapedByOthers: () => "决策标准都由客户或招标文件确定，我们没有参与塑造",
    criteriaUnassessed: () => "决策标准还没有逐条评估我们是否满足",
    criteriaUnmet: (n: number) => `有 ${n} 条决策标准我们不满足`,
    criteriaPartial: (n: number) => `有 ${n} 条决策标准我们只部分满足`,
    winRateLow: (n: number) => `近 12 个月对该对手的胜率只有 ${n}%`,
    neverTouched: () => "这一单还没有任何跟进记录",
    quiet: (days: number, date: string) => `最近一次跟进在 ${days} 天前（${date}）`,
    theirOverdue: (n: number, max: number) => `客户有 ${n} 件事逾期，最久 ${max} 天`,
    exitGap: (names: string) => `未满足：${names}`,
    stalled: (stage: string, days: number) => `${stage}已停 ${days} 天`,
    closePassed: (date: string) => `预计成交日 ${date} 已过`,
    slipped: (n: number) => `预计成交日已推迟 ${n} 次`,
    nextStep: () => "没有约好的下一步：双方都没有日期在未来的承诺",
    approval: (n: number) => `${n} 行报价低于审批价，等待审批`,
  },
  evidence: "依据",
  toPlan: "加入计划",
  ask: "问参谋",
  go: "去处理",
  analyse: "分析这一单",
  adopt: "采纳",
  reanalyse: "重新分析",
  ignore: "忽略",
  cancel: "取消",
  adoptTitle: "采纳为推进计划",
  adoptHint: "写成我方要做的一步，定一个完成日期。采纳后它进入推进计划，这条判断从列表移除。",
  adoptDraft: (claim: string) => `跟进：${claim}`,
  statementLabel: "要做的事",
  dueLabel: "完成日期",
  confirm: "采纳",
  adopted: "已加入推进计划",
  ignored: "已忽略",
  reanalyseQuestion: (deal: string, claim: string) =>
    `请结合商机「${deal}」的全部信息，进一步分析这条判断：「${claim}」——它说明了什么、可能的原因、下一步该怎么推进。`,
  empty: "暂无判断。可以让参谋分析这一单。",
};

/** 采纳判断的失败回执。 */
export const JUDGEMENT_ADOPT_ERROR: Record<string, string> = {
  ...GATE_ERROR,
  statement_required: "写一句要做的事",
  due_invalid: "选一个完成日期",
  unknown_direction: "承诺方向不对",
  unknown: "没有采纳成功，稍后再试",
};

export const PLAN_WORKSPACE_TEXT = {
  leaveDraft: "\u8349\u7a3f\u6709\u672a\u4fdd\u5b58\u4fee\u6539\uff0c\u786e\u8ba4\u79bb\u5f00\u5e76\u653e\u5f03\u8fd9\u4e9b\u4fee\u6539\uff1f",
  regionsHelp: "\u533a\u57df\u76ee\u6807\u627f\u63a5\u516c\u53f8\u53d1\u5e03\u7248\uff1b\u5ba2\u6237\u652f\u6491\u53ea\u7edf\u8ba1\u660e\u786e\u5173\u8054\u5230\u5e74\u5ea6\u6536\u5165\u76ee\u6807\u7684\u8d21\u732e\uff0c\u4e0d\u53e0\u52a0\u5b63\u5ea6\u3002\u7f3a\u5c11\u8d21\u732e\u65f6\u663e\u793a\u5f85\u6838\u5b9a\uff0c\u4e0d\u4ee3\u8868\u96f6\u6536\u5165\u3002\u5ba2\u6237\u6309 UUID \u53bb\u91cd\uff0c\u5305\u62ec\u4ec5\u5b89\u6392\u4e86\u884c\u52a8\u7684\u5ba2\u6237\u3002\u533a\u57df\u8d1f\u8d23\u4eba\u9700\u660e\u786e\u8bbe\u7f6e\uff0c\u4e0d\u6309\u56e2\u961f\u63a8\u65ad\u3002",
  deployedCustomers: "\u90e8\u7f72\u5ba2\u6237", deployment: "\u90e8\u7f72\u5b89\u6392",
  searchRegions: "\u641c\u7d22\u533a\u57df\u6216\u7701\u4efd", allRegions: "\u5168\u90e8\u533a\u57df", customerSupport: "\u5ba2\u6237\u652f\u6491", supportGap: "\u652f\u6491\u7f3a\u53e3", ownerPending: "\u5f85\u5b9a\u8d1f\u8d23\u4eba", customerUnit: "\u5bb6", actionUnit: "\u9879", unknownTargets: "\u5f85\u6838\u5b9a\u533a\u57df",
  companyBasis: "\u516c\u53f8\u57fa\u51c6", regionalBasis: "\u533a\u57df\u57fa\u51c6", noPublication: "\u5c1a\u672a\u53d1\u5e03\u516c\u53f8\u89c4\u5212", noPublicationHint: "\u65b0\u5efa\u516c\u53f8\u89c4\u5212\uff0c\u586b\u5199\u5e74\u5ea6\u76ee\u6807\u5e76\u81ea\u52a8\u62c6\u89e3\u5b63\u5ea6\uff1b\u4fdd\u5b58\u8349\u7a3f\u3001\u68c0\u67e5\u5206\u6790\u540e\u53d1\u5e03\uff0c\u518d\u5b89\u6392\u533a\u57df\u3001\u5ba2\u6237\u548c\u56e2\u961f\u3002",
  draftAvailable: "\u5df2\u6709\u8349\u7a3f\uff0c\u53ef\u7ee7\u7eed\u7f16\u8f91", scopeCompany: "\u516c\u53f8\u8349\u7a3f", scopeRegions: "\u533a\u57df\u8349\u7a3f", preview: "\u53ea\u8bfb\u67e5\u770b",
  assistantExample: "\u4f8b\u5982\uff1a\u5e74\u5ea6\u6536\u5165\u76ee\u6807 1000 \u4e07\u5143\uff0c\u65b0\u5ba2 30 \u5bb6\uff0c\u7ba1\u9053 3000 \u4e07\u5143\uff1b\u6309\u5b63\u5ea6\u81ea\u52a8\u5206\u89e3\uff0c\u8865\u5145\u8fbe\u6210\u5047\u8bbe",
  assistantTask: "\u9500\u552e\u89c4\u5212\u8349\u7a3f", assistantWelcome: "\u544a\u8bc9\u6211\u76ee\u6807\u4e0e\u90e8\u7f72\u601d\u8def\uff0c\u6211\u4f1a\u7ed3\u5408\u5f53\u524d\u8349\u7a3f\u586b\u5199\u76ee\u6807\u548c\u524d\u63d0\uff0c\u5b8c\u6210\u540e\u8bf7\u68c0\u67e5\u5e76\u4fdd\u5b58\u3002",
  assistantNoChange: "\u672c\u8f6e\u672a\u4fee\u6539\u8349\u7a3f\uff0c\u8bf7\u63cf\u8ff0\u9700\u8981\u586b\u5199\u7684\u76ee\u6807\u6216\u524d\u63d0\u3002",
  assistantApplied: "\u5df2\u56de\u586b\u5f53\u524d\u8349\u7a3f\uff0c\u8bf7\u68c0\u67e5\u5e76\u4fdd\u5b58\u3002", assistantStale: "\u8349\u7a3f\u5df2\u5207\u6362\uff0c\u8bf7\u5728\u5f53\u524d\u8349\u7a3f\u91cd\u8bd5\u3002", assistantError: "\u667a\u80fd\u586b\u5199\u672a\u5b8c\u6210\uff0c\u8f93\u5165\u5df2\u4fdd\u7559\uff0c\u8bf7\u91cd\u8bd5\u3002",
};

export const PLAN_VERSION_TEXT = {
  previewDraft: "\u9884\u89c8\u8349\u7a3f",
  savePreviewDraft: "\u4fdd\u5b58\u5e76\u9884\u89c8",
  previewDraftHint: "\u6b63\u5728\u9884\u89c8\u5df2\u4fdd\u5b58\u8349\u7a3f\uff0c\u5c1a\u672a\u53d1\u5e03\u3002\u9700\u8981\u4fee\u6539\u65f6\u70b9\u51fb\u7ee7\u7eed\u7f16\u8f91\uff1b\u751f\u6548\u7248\u672c\u4fdd\u6301\u4e0d\u53d8\u3002",

  publishCompany: "\u53d1\u5e03\u516c\u53f8\u89c4\u5212",
  publishRegions: "\u53d1\u5e03\u533a\u57df\u89c4\u5212",
  planRegions: "\u62c6\u89e3\u533a\u57df",
  adjustCompany: "\u8c03\u6574\u516c\u53f8",
  published: "\u5df2\u53d1\u5e03",
  companyBasis: "\u516c\u53f8\u57fa\u51c6",
  companyFlowHint: "\u5148\u4fdd\u5b58\u516c\u53f8\u76ee\u6807\u8349\u7a3f\uff0c\u518d\u68c0\u67e5\u5206\u6790\u5e76\u53d1\u5e03\u3002\u516c\u53f8\u53d1\u5e03\u540e\uff0c\u53ef\u57fa\u4e8e\u8be5\u7248\u672c\u81ea\u52a8\u62c6\u89e3\u533a\u57df\u3002",
  autofillHint: "\u586b\u5199\u5e74\u5ea6\u76ee\u6807\u81ea\u52a8\u751f\u6210\u4fdd\u5e95 60% \u4e0e\u6311\u6218 120%\uff0c\u53ef\u5355\u72ec\u8c03\u6574\u3002\u5b63\u5ea6\u4ec5\u62c6\u76ee\u6807\u503c\uff0c\u9ed8\u8ba4 Q1 10%\u3001Q2 20%\u3001Q3 30%\u3001Q4 \u4f59\u989d\u3002\u65b0\u5ba2\u6309\u6574\u6570\u5206\u914d\uff1b\u7ba1\u9053\u6309\u5f53\u5b63\u6536\u5165\u53ca\u5e74\u5ea6\u8986\u76d6\u500d\u6570\u8bbe\u50a8\u5907\u76ee\u6807\uff0c\u5404\u5b63\u4e0d\u7d2f\u8ba1\u3002\u6bdb\u5229\u9ed8\u8ba4\u6309\u5404\u6863\u6536\u5165\u7684 30%\u300140%\u300150% \u8ba1\u7b97\uff0c\u5b63\u5ea6\u6309\u6bdb\u5229\u76ee\u6807\u5206\u89e3\u3002\u4fee\u6539\u5e74\u5ea6\u76ee\u6807\u4f1a\u91cd\u7b97\u672a\u9501\u5b9a\u5b63\u5ea6\u3002",
  regionFlowHint: "\u516c\u53f8\u76ee\u6807\u53ea\u8bfb\uff0c\u533a\u57df\u6309\u516c\u53f8\u53d1\u5e03\u7248\u81ea\u52a8\u5206\u914d\uff0c\u53ef\u7ee7\u7eed\u8c03\u6574\u5ba2\u6237\u3001\u56e2\u961f\u4e0e\u884c\u52a8\u3002\u6240\u6709\u533a\u57df\u4e00\u6b21\u53d1\u5e03\uff0c\u907f\u514d\u6df7\u7528\u516c\u53f8\u57fa\u51c6\u3002",
  companyFirst: "\u5148\u53d1\u5e03\u516c\u53f8\u76ee\u6807",
  publishCompanyConfirm: "\u786e\u8ba4\u53d1\u5e03\u516c\u53f8\u89c4\u5212",
  publishRegionsConfirm: "\u786e\u8ba4\u53d1\u5e03\u533a\u57df\u89c4\u5212",
  checked: "\u68c0\u67e5\u5b8c\u6210",
  budgetLoaded: "\u5df2\u8bfb\u53d6\u5339\u914d\u5468\u671f\u7684\u5ba2\u6237\u7ecf\u8425\u8ba1\u5212\u9884\u7b97",
  budgetManualHint: "\u6ca1\u6709\u5339\u914d\u5468\u671f\u7684\u7ecf\u8425\u8ba1\u5212\u9884\u7b97\uff0c\u8bf7\u586b\u5199\u9884\u7b97\u53ca\u4f9d\u636e\u3002",
  editItem: "\u7f16\u8f91\u6761\u76ee",
  editRegion: "\u7f16\u8f91\u533a\u57df\u89c4\u5212",
  removeHint: "\u4ec5\u4ece\u5f53\u524d\u8349\u7a3f\u79fb\u9664\uff1b\u53d1\u5e03\u7248\u672c\u4fdd\u7559\u3002",
  removeTargetHint: "\u540c\u65f6\u79fb\u9664\u8be5\u6307\u6807\u7684\u5468\u671f\u5206\u89e3\u548c\u5ba2\u6237\u8d21\u732e\uff0c\u76f8\u5173\u884c\u52a8\u4fdd\u7559\u5e76\u89e3\u9664\u76ee\u6807\u5173\u8054\u3002\u53d1\u5e03\u7248\u672c\u4fdd\u7559\u3002",
  excludeRegion: "\u79fb\u51fa\u89c4\u5212",
  excludeRegionHint: "\u5c06\u6e05\u7a7a\u672c\u8349\u7a3f\u4e2d\u8be5\u533a\u57df\u7684\u76ee\u6807\u3001\u5ba2\u6237\u8d21\u732e\u3001\u56e2\u961f\u6295\u5165\u548c\u884c\u52a8\u5b89\u6392\u3002\u91cd\u65b0\u7eb3\u5165\u65f6\u9700\u91cd\u65b0\u586b\u5199\uff1b\u5df2\u53d1\u5e03\u7248\u672c\u4fdd\u7559\u3002",
  lockedHint: "\u5df2\u9501\u5b9a\u5468\u671f\u7684\u5185\u5bb9\u4e0d\u53ef\u8c03\u6574\u3002",
  allQuartersAdded: "\u5df2\u8865\u9f50\u53ef\u7f16\u8f91\u5b63\u5ea6",
  noFinishedPeriods: "\u6682\u65e0\u53ef\u9501\u5b9a\u7684\u5df2\u7ed3\u675f\u5468\u671f",
  closeHint: "\u5e74\u5ea6\u7ed3\u6848\u5c06\u653e\u5f03\u73b0\u6709\u8349\u7a3f\u3001\u53d6\u6d88\u5f85\u751f\u6548\u7248\u672c\uff0c\u5e76\u7981\u6b62\u540e\u7eed\u7f16\u8f91\u4e0e\u53d1\u5e03\u3002",
  discardHint: "\u653e\u5f03\u540e\u8349\u7a3f\u8f93\u5165\u4e0d\u518d\u4fdd\u7559\uff0c\u5df2\u53d1\u5e03\u89c4\u5212\u4e0d\u53d7\u5f71\u54cd\u3002",
  cancelScheduleHint: "\u53d6\u6d88\u672c\u6b21\u5b9a\u65f6\u751f\u6548\uff0c\u5f53\u524d\u751f\u6548\u89c4\u5212\u4fdd\u6301\u4e0d\u53d8\uff1b\u53d1\u5e03\u5feb\u7167\u548c\u7248\u672c\u53f7\u4ecd\u7136\u4fdd\u7559\u3002",
  lockHint: "\u9501\u5b9a\u540e\uff0c\u540e\u7eed\u7248\u672c\u4e0d\u80fd\u4fee\u6539\u8be5\u5468\u671f\u7684\u76ee\u6807\u3001\u5ba2\u6237\u8d21\u732e\u548c\u4eba\u5458\u6295\u5165\u3002",
  apply: "\u5e94\u7528\u5230\u8349\u7a3f",
  budgetSharedHint: "\u6b64\u9884\u7b97\u7531\u5404\u533a\u57df\u5171\u7528\uff1b\u4fee\u6539\u540e\u4f1a\u6821\u9a8c\u5168\u90e8\u533a\u57df\u7684\u8ba1\u5212\u8d21\u732e\u3002",
  budgetLoading: "\u6b63\u5728\u8bfb\u53d6\u5ba2\u6237\u7ecf\u8425\u8ba1\u5212\u2026",
  budgetRetry: "\u91cd\u65b0\u8bfb\u53d6\u9884\u7b97",
  personnel: "\u4eba\u5458",
  personUnit: "\u4eba",
  staffingGap: "\u5f85\u8865",
  resources: "\u8d44\u6e90",
  resume: "\u7ee7\u7eed\u7f16\u8f91",
  browse: "\u8fd4\u56de\u6d4f\u89c8",
  editHint: "\u5f53\u524d\u6b63\u5728\u7f16\u8f91\u8349\u7a3f\uff1b\u53d1\u5e03\u540e\u751f\u6210\u65b0\u7248\u672c\uff0c\u65e5\u5e38\u6d4f\u89c8\u4f7f\u7528\u5df2\u751f\u6548\u7248\u672c\u3002",

  annualTargets: "\u5e74\u5ea6\u76ee\u6807",
  targetLedger: "\u5e74\u5ea6\u4e0e\u5468\u671f\u76ee\u6807",
  periodTargets: "\u5468\u671f\u76ee\u6807",
  operations: "\u64cd\u4f5c",
  collapsePeriods: "\u6536\u8d77\u5468\u671f\u76ee\u6807",
  splitPeriods: (n: number) => `\u5df2\u62c6\u5206 ${n} \u4e2a\u5468\u671f`,

  prerequisitesTooLong: "\u89c4\u5212\u524d\u63d0\u5df2\u8fbe\u957f\u5ea6\u4e0a\u9650\uff0c\u8bf7\u7cbe\u7b80\u6761\u76ee\u540e\u4fdd\u5b58\u3002",
  checksInvalidHint: "\u5f53\u524d\u8f93\u5165\u5c1a\u4e0d\u5b8c\u6574\u6216\u91d1\u989d\u683c\u5f0f\u4e0d\u6b63\u786e\uff0c\u8bf7\u5b8c\u5584\u540e\u91cd\u65b0\u68c0\u67e5\u3002",
  noQuarters: "\u5c1a\u672a\u8bbe\u7f6e\u5b63\u5ea6\u76ee\u6807",
  quartersHint: "\u5b63\u5ea6\u53ea\u8bbe\u7f6e\u76ee\u6807\u503c\uff0c\u9ed8\u8ba4\u6309 10%\u300120%\u300130% \u548c\u4f59\u989d\u81ea\u52a8\u62c6\u5206\uff1b\u7ba1\u9053\u4e3a\u5f53\u5b63\u50a8\u5907\uff0c\u4e0d\u7d2f\u8ba1\u4e3a\u5e74\u5ea6\u6210\u4ea4\u3002",
  regionsHint: "\u6309\u5730\u57df\u914d\u7f6e\u5236\u5b9a\u5e74\u5ea6\u9636\u68af\u76ee\u6807\uff1b\u5c55\u5f00\u67e5\u770b\u5b63\u5ea6\u5206\u89e3\uff0c\u70b9\u51fb\u533a\u57df\u540d\u79f0\u5b8c\u5584\u5ba2\u6237\u4e0e\u56e2\u961f\u5b89\u6392\u3002",
  participation: "\u89c4\u5212\u8303\u56f4",
  noCoverage: "\u5c1a\u672a\u8bbe\u7f6e\u8986\u76d6\u5730\u57df",
  annualRevenue: "\u5e74\u5ea6\u6536\u5165",
  regionalAllocation: "\u533a\u57df\u76ee\u6807\u5206\u914d",
  allocated: "\u5df2\u5206\u914d",
  planningResources: "\u5b9e\u9645\u6210\u5458\u53bb\u91cd\u7edf\u8ba1\uff1b\u9700\u6c42\u5c97\u4f4d\u4e0d\u4ee3\u8868\u5df2\u5230\u4f4d",
  assumptionsHint: "\u660e\u786e\u76ee\u6807\u6210\u7acb\u7684\u524d\u63d0\u6761\u4ef6\uff1b\u6309\u5ba2\u6237\u3001\u4ea7\u54c1\u3001\u4eba\u5458\u4e0e\u670d\u52a1\u9010\u6761\u8bb0\u5f55\uff0c\u5c1a\u672a\u786e\u8ba4\u7684\u4e8b\u9879\u5e94\u6ce8\u660e\u5f85\u786e\u8ba4\u3002",
  capacityHint: "\u8bf4\u660e\u8de8\u533a\u57df\u8d85\u914d\u7684\u539f\u56e0\u3001\u8c03\u914d\u65b9\u5f0f\u4e0e\u8865\u9f50\u5b89\u6392\u3002",
  prerequisiteLabels: {"general": "\u901a\u7528\u524d\u63d0", "customers": "\u5ba2\u6237\u524d\u63d0", "products": "\u4ea7\u54c1\u524d\u63d0", "people": "\u4eba\u5458\u524d\u63d0", "services": "\u670d\u52a1\u524d\u63d0"},
  prerequisiteHints: {"general": "\u4fdd\u7559\u539f\u6709\u89c4\u5212\u5047\u8bbe\uff0c\u53ef\u5728\u65b0\u7248\u672c\u4e2d\u6309\u4e1a\u52a1\u5206\u7c7b\u6574\u7406\u3002", "customers": "\u5ba2\u6237\u9884\u7b97\u3001\u91c7\u8d2d\u8ba1\u5212\u3001\u5173\u952e\u51b3\u7b56\u4e0e\u9884\u8ba1\u7b7e\u7ea6\u65f6\u70b9\u3002", "products": "\u4ea7\u54c1\u53ef\u552e\u8303\u56f4\u3001\u5b9a\u4ef7\u3001\u7ec4\u5408\u65b9\u6848\u4e0e\u4e0a\u5e02\u8282\u594f\u3002", "people": "\u9500\u552e\u8986\u76d6\u3001\u5173\u952e\u5c97\u4f4d\u5230\u4f4d\u3001\u8de8\u533a\u57df\u6295\u5165\u4e0e\u534f\u4f5c\u3002", "services": "\u4ea4\u4ed8\u4ea7\u80fd\u3001\u670d\u52a1\u627f\u8bfa\u3001\u5b9e\u65bd\u5468\u671f\u4e0e\u652f\u6301\u80fd\u529b\u3002"},
  prerequisitePlaceholder: "\u586b\u5199\u5177\u4f53\u524d\u63d0\u3001\u786e\u8ba4\u4f9d\u636e\u4e0e\u9884\u8ba1\u843d\u5b9e\u65f6\u95f4",
  prerequisiteEmpty: "\u5c1a\u672a\u8bb0\u5f55\u524d\u63d0\u6761\u4ef6",
  addPrerequisite: "\u6dfb\u52a0\u524d\u63d0",
  checksEmpty: "\u5f53\u524d\u672a\u53d1\u73b0\u68c0\u67e5\u9879",
  checksEmptyHint: "\u4ec5\u8986\u76d6\u5f53\u524d\u89c4\u5219\u53ef\u68c0\u67e5\u7684\u76ee\u6807\u3001\u5ba2\u6237\u8d21\u732e\u4e0e\u56e2\u961f\u6295\u5165\uff1b\u4e0d\u4ee3\u8868\u4e1a\u52a1\u524d\u63d0\u5df2\u786e\u8ba4\u3002",
  regionCount: (n: number) => `\u533a\u57df ${n}`,
  prerequisiteItem: (n: number) => `\u524d\u63d0 ${n}`,

  insights: "规划检查",
  insightsHint: "以下结论仅来自当前所选规划，不把计划贡献视为真实成交或已落实资源。",
  checkMissingTarget: (name: string) => `${name}尚未填写正式年度收入目标`,
  checkCustomerGap: (name: string, value: string, currency: string) => `${name}尚有 ${value} ${currency} 目标未由客户计划贡献覆盖`,
  checkTeamGap: (name: string) => `${name}尚未安排实际成员投入`,
  checkCapacity: (name: string, value: string) => `${name}跨区域重叠投入最高为 ${value}%`,
  checkConcentration: (name: string, value: string, currency: string) => `${name}计划贡献 ${value} ${currency}，占该区域年度目标一半以上`,

  year: "规划年度",
  version: "规划版本",
  current: "当前生效",
  baseline: "原始基线",
  scheduled: "待生效",
  draft: "草稿",
  abandoned: "已放弃",
  canceled: "已取消",
  history: "版本历史",
  noRelease: "尚未发布",
  noReleaseHint: "建立年度草稿，按区域完善阶梯目标、客户贡献、团队投入与行动安排。",
  create: "\u65b0\u5efa\u89c4\u5212",
  adjust: "调整规划",
  restore: "基于此版恢复",
  save: "保存草稿",
  publish: "发布规划",
  discard: "放弃草稿",
  cancelSchedule: "取消定时生效",
  close: "年度结案",
  lock: "锁定已完成季度",
  closed: "已结案",
  company: "公司目标",
  regions: "区域规划",
  regionDetail: "区域规划详情",
  configure: "区域设置",
  back: "返回区域总览",
  target: "目标",
  floor: "保底",
  stretch: "挑战",
  period: "周期",
  metric: "指标",
  currency: "币种",
  amount: "金额",
  count: "数量",
  empty: "未填写",
  notApplicable: "不适用",
  targetHint: "\u5e74\u5ea6\u4fdd\u5e95\u3001\u76ee\u6807\u3001\u6311\u6218\u96c6\u4e2d\u586b\u5199\uff1b\u5b63\u5ea6\u53ea\u62c6\u76ee\u6807\u3002\u81ea\u52a8\u586b\u5199\u540e\u53ef\u8c03\u6574\uff0cQ4 \u6309\u4f59\u989d\u66f4\u65b0\u3002",
  quarters: "季度分解",
  addQuarter: "添加季度目标",
  addMetric: "添加指标",
  remove: "移除",
  included: "纳入规划",
  excluded: "本期不纳入",
  exclusionReason: "不纳入原因",
  allocation: "待分配",
  allocationNote: "分配说明",
  allocationHint: "未完成区域、季度或阶梯分配时，发布前说明余额安排。",
  assumptions: "规划假设",
  capacityNote: "资源超配说明",
  customers: "客户贡献",
  customer: "客户",
  customerHint: "引用既有客户，统一确认本周期预算，再向区域分配；不会修改客户资料或实际业绩归属。",
  addCustomer: "关联客户贡献",
  customerSearch: "检索客户",
  customerBudget: "客户贡献总预算",
  contribution: "本区域计划贡献",
  budgetNote: "预算依据",
  primary: "主责",
  support: "协同",
  responsibility: "分工",
  select: "请选择",
  team: "团队投入",
  teamHint: "同一成员跨区参与只计一人；重叠投入超过 100% 时须说明。需求岗位不计为已到位成员。",
  addMember: "安排团队投入",
  member: "成员",
  demand: "待补齐岗位",
  role: "业务职责",
  percent: "投入比例（%）",
  requestedFte: "需求人数（FTE）",
  start: "开始日期",
  end: "结束日期（不含）",
  unit: "组织部门",
  noUnit: "不指定部门",
  actions: "行动安排",
  addAction: "添加行动",
  objective: "行动目标",
  owner: "责任人",
  due: "截止日期",
  actionHint: "跟进与承诺记录承载执行反馈；计划目标、责任人和期限调整进入下一版。",
  reason: "调整 / 操作说明",
  reasonHint: "V2 起必须说明调整原因；取消调度、锁定季度与年度结案也须说明。",
  effectiveAt: "生效时间",
  immediate: "立即生效",
  future: "定时生效",
  publishHint: "\u53d1\u5e03\u5f53\u524d\u8349\u7a3f\u5e76\u4fdd\u7559\u7248\u672c\uff1b\u516c\u53f8\u76ee\u6807\u5148\u53d1\u5e03\uff0c\u533a\u57df\u62c6\u89e3\u4ee5\u516c\u53f8\u53d1\u5e03\u7248\u4e3a\u57fa\u51c6\u3002",
  saveFirst: "有未保存修改，请先保存草稿。",
  saved: "草稿已保存",
  done: "操作已完成",
  dirty: "未保存",
  reasonRequired: "请填写本次操作的原因",
  diff: "调整差异",
  before: "调整前",
  after: "调整后",
  noDiff: "与当前版本内容相同",
  item: "条目",
  changes: "处变化",
  targetChange: "正式目标变化",
  noPercent: "原目标为零，不计算比例",
  publishConfirm: "确认发布完整规划",
  discardConfirm: "确认放弃此草稿",
  closeConfirm: "确认结案并锁定年度规划",
  confirm: "确认",
  cancel: "取消",
  adopt: "确认接管已有目标",
  adoptHint: "首版发布后，同周期同范围的已有目标由本规划统一管理；保留旧 ID 和原始记录，后续调整通过新版本完成。",
  baselineHint: "原始基线和历史版本固定保留；历史达成使用提交时记录的目标版本。",
  actual: "查看承诺达成",
  customerEmpty: "尚未配置客户贡献",
  teamEmpty: "尚未配置团队投入",
  actionEmpty: "尚未配置行动安排",
  sourceChanged: "区域配置已变化，可在新草稿确认采用最新配置。",
  refreshSources: "采用当前区域配置",
  people: "实际成员",
  needs: "资源需求",
  changed: "已变化",
  noAccess: "版本规划需要工作区范围的规划权限；含客户或团队明细时还需对应读取权限。",
  amountUnit: "金额按标示币种；新客户数为整数",
  note: "说明",
  historyTarget: "当时目标 / 达成",
  legacyBasis: "旧口径 · 未记录目标版本",
  noneBasis: "未设目标",
  targetVersion: "目标版本",
  salesRole: "销售",
  validation: "请检查目标、分配和规划来源",
  filters: "规划视图",
  overview: "区域总览",
  list: "目标清单",
  original: "原始",
  lockedPeriod: "季度已锁定",
  snapshot: "发布快照",
  readOnly: "只读版本",
  noRegions: "尚无地域划分，请先配置销售区域。",
} as const;
export const PLAN_VERSION_ERROR: Record<string, string> = {
  invalid_new_logo_estimate: "\u65b0\u5ba2\u6536\u5165\u5360\u6bd4\u987b\u4e3a0\u81f3100%\uff0c\u9996\u5355\u5747\u989d\u987b\u5927\u4e8e0\uff0c\u6700\u591a\u4e24\u4f4d\u5c0f\u6570",
  new_logo_basis_mismatch: "\u65b0\u5ba2\u6570\u91cf\u4e0e\u8425\u6536\u6216\u4f30\u7b97\u53e3\u5f84\u4e0d\u4e00\u81f4\uff0c\u8bf7\u91cd\u65b0\u5e94\u7528\u4f30\u7b97",
  invalid_margin_rate: "\u6bdb\u5229\u7387\u8bf7\u8f93\u51650\u81f3100\u4e4b\u95f4\u7684\u767e\u5206\u6bd4\uff0c\u6700\u591a\u4e24\u4f4d\u5c0f\u6570",
  margin_rate_mismatch: "\u4f30\u7b97\u6bdb\u5229\u4e0e\u6bdb\u5229\u7387\u6216\u8425\u6536\u57fa\u51c6\u4e0d\u4e00\u81f4\uff0c\u8bf7\u91cd\u65b0\u586b\u5199\u6bdb\u5229\u7387",
  strategy_acceptance_invalid: "\u8bf7\u68c0\u67e5\u6218\u7565\u627f\u63a5\u4fe1\u606f\u3002",
  strategy_duplicate: "\u540c\u4e00\u6218\u7565\u7684\u540c\u7c7b\u76ee\u6807\u53ea\u627f\u63a5\u4e00\u6b21\u3002",
  strategy_period_mismatch: "\u6218\u7565\u5468\u671f\u4e0e\u89c4\u5212\u5e74\u5ea6\u4e0d\u91cd\u53e0\u3002",
  strategy_allocation_invalid: "\u8bf7\u9009\u62e9\u6709\u6548\u7684\u9500\u552e\u533a\u57df\u548c\u5b63\u5ea6\uff0c\u907f\u514d\u91cd\u590d\u3002",
  strategy_overallocated: "\u6218\u7565\u627f\u63a5\u4e0d\u80fd\u8d85\u8fc7\u516c\u53f8\u3001\u533a\u57df\u6216\u5b63\u5ea6\u7684\u53ef\u5206\u914d\u76ee\u6807\u3002",
  strategy_owner_required: "\u8bf7\u8865\u9f50\u627f\u63a5\u8d1f\u8d23\u4eba\u548c\u6e20\u9053\u3001\u6848\u4f8b\u7684\u5151\u73b0\u6807\u51c6\u3002",
  strategy_source_changed: "\u6218\u7565\u4f9d\u636e\u5df2\u53d8\u5316\uff0c\u8bf7\u5237\u65b0\u5e76\u91cd\u65b0\u9009\u62e9\u5df2\u53d1\u5e03\u7248\u672c\u3002",
  strategy_source_permission: "\u5f53\u524d\u8d26\u53f7\u65e0\u6743\u67e5\u770b\u6218\u7565\u4f9d\u636e\u3002",
  strategy_result_invalid: "\u8bf7\u68c0\u67e5\u5151\u73b0\u65e5\u671f\u3001\u8bf4\u660e\u548c\u6709\u6548\u7684\u51ed\u636e\u94fe\u63a5\u3002",
  strategy_result_conflict: "\u5151\u73b0\u8bb0\u5f55\u5df2\u53d8\u5316\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  strategy_result_duplicate: "\u8fd9\u4efd\u51ed\u636e\u5df2\u767b\u8bb0\uff0c\u8bf7\u52ff\u91cd\u590d\u767b\u8bb0\u3002",

  company_release_required: "\u8bf7\u5148\u53d1\u5e03\u516c\u53f8\u76ee\u6807\uff0c\u518d\u62c6\u89e3\u533a\u57df\u3002",
  company_basis_changed: "\u516c\u53f8\u53d1\u5e03\u57fa\u51c6\u4e0d\u80fd\u5728\u533a\u57df\u8349\u7a3f\u4e2d\u4fee\u6539\uff0c\u8bf7\u8fd4\u56de\u516c\u53f8\u76ee\u6807\u53d1\u8d77\u8c03\u6574\u3002",
  regional_draft_required: "\u8bf7\u5728\u533a\u57df\u8349\u7a3f\u4e2d\u8c03\u6574\u533a\u57df\uff0c\u516c\u53f8\u8349\u7a3f\u53ea\u4fee\u6539\u516c\u53f8\u76ee\u6807\u3002",

  legacy_source_changed: "待接管的旧目标已变化，请重新确认草稿与接管内容。",
  not_authenticated: "登录已过期，请重新登录",
  plan_denied: "没有销售规划权限",
  plan_scope_required: "完整规划需要工作区范围权限",
  plan_source_permission: "缺少查看客户或团队资料的权限",
  invalid_plan: "规划内容不完整或格式不正确",
  invalid_amount: "请输入非负金额，最多两位小数",
  invalid_period: "规划周期不正确",
  invalid_target: "目标的区域、周期或指标不正确",
  target_ladder: "请保持保底 ≤ 目标 ≤ 挑战",
  count_integer: "新客户数必须为整数",
  currency_mismatch: "币种与指标不匹配",
  overallocated: "区域或时间分配合计超过上级目标",
  allocation_note_required: "存在待分配金额或档位，请填写分配说明",
  target_required: "请填写已添加目标行的正式目标",
  workspace_target_required: "请填写公司年度收入目标",
  region_target_required: "请填写纳入区域的年度收入目标",
  exclusion_reason_required: "请说明区域本期不纳入的原因",
  draft_conflict: "草稿已被其他人修改；输入已保留，请刷新核对后重试",
  plan_conflict: "规划基线或事件已变化；请保留输入并刷新核对",
  draft_exists: "已有共享草稿，请编辑现有草稿",
  draft_not_found: "草稿已发布或不存在，请刷新",
  plan_closed: "该年度已经结案",
  change_reason_required: "请填写本次调整或操作说明",
  scheduled_exists: "已有待生效版本，请先取消调度",
  no_scheduled_release: "没有可取消的待生效版本",
  retroactive_release: "生效时间不能早于发布时间",
  effective_outside_period: "生效时间必须在本规划年度结束前",
  closed_period_changed: "已结案周期的目标、客户或团队分配不能修改",
  period_not_finished: "只能锁定已经结束的季度或月份",
  period_already_closed: "该周期已锁定",
  legacy_confirmation_required: "请确认接管已有目标",
  unadopted_target_conflict: "存在未接管的相同范围目标，请核对",
  budget_overallocated: "跨区域客户贡献超过统一预算",
  contribution_overallocated: "客户贡献超过对应区域目标",
  capacity_note_required: "成员重叠投入超过 100%，请填写说明",
  source_read_failed: "读取规划来源失败，请重试",
  region_unknown: "区域配置已变化，请核对",
  account_unknown: "引用客户不存在或不可访问",
  member_unknown: "引用成员不存在或不可访问",
  unit_unknown: "引用部门不存在或不可访问",
  budget_source_changed: "客户经营计划已变化，请重新确认预算",
  budget_basis_required: "请填写本周期客户预算依据",
  invalid_budget: "客户预算的周期、币种或指标不正确",
  invalid_contribution: "客户贡献与预算或区域目标不匹配",
  invalid_resource: "团队投入的日期、比例或资源类型不正确",
  invalid_action: "请完善行动目标、责任人和有效期限",
  duplicate_line: "存在重复的规划条目",
  overlapping_period: "同层周期不能重叠",
  line_identity_changed: "目标身份变化需要新建条目",
  plan_too_large: "规划内容超过本次支持的容量",
  idempotency_conflict: "请求标识已用于另一操作，请重新发起",
  plan_save_failed: "操作未完成；输入已保留，请重试",
  managed_by_sales_plan: "该目标由版本规划管理，请前往销售规划调整",
  invalid_request: "请求格式不正确",
  version_not_found: "历史版本不存在",
  adoption_first_release_only: "仅首版发布可接管旧目标",
  already_adopted: "该目标已被接管",
};

export const ATTAINMENT_PLAN_TEXT = {
    "progressCard": "\u8fbe\u6210\u8fdb\u5c55",
    "reserveCard": "\u5546\u673a\u50a8\u5907",
    "balanceCard": "\u8fbe\u6210\u60c5\u51b5",
    "attainmentRatio": "\u8fbe\u6210\u6bd4\u4f8b",
    "coverageMultiple": "\u8986\u76d6\u5ea6",
    "coveragePage": "\u5546\u673a\u8986\u76d6",
    "coveragePageHint": "\u67e5\u770b\u5f53\u524d\u8303\u56f4\u4e0e\u5468\u671f\u7684\u5546\u673a\u50a8\u5907\u3001\u652f\u6491\u660e\u7ec6\u53ca\u4ea7\u54c1\u6784\u6210",
    "belowTarget": "\u5c1a\u672a\u8fbe\u76ee\u6807",
    "belowFloor": "\u5c1a\u672a\u8fbe\u4fdd\u5e95",
    "floorReached": "\u5df2\u8fbe\u4fdd\u5e95",
    "targetReached": "\u5df2\u8fbe\u76ee\u6807",
    "stretchReached": "\u5df2\u8fbe\u6311\u6218",

    "regionsView": "\u5927\u533a",
    "teamView": "\u56e2\u961f",
    "mineView": "\u6211\u7684",
    "perspectiveLabel": "\u67e5\u770b\u89c6\u89d2",
    "teamTitle": "\u6211\u7684\u56e2\u961f",
    "teamHint": "\u6309\u7ec4\u7ec7\u5f52\u5c5e\u5c55\u793a\u56e2\u961f\u6210\u5458\uff1b\u4e2a\u4eba\u914d\u989d\u72ec\u7acb\u8ba1\u7b97\uff0c\u4e0d\u4e0e\u5927\u533a\u76ee\u6807\u7d2f\u52a0",
    "teamUnavailable": "\u5c1a\u672a\u8bbe\u7f6e\u56e2\u961f\u5f52\u5c5e\uff0c\u6682\u5c55\u793a\u672c\u4eba\uff1b\u8bf7\u5728\u7ec4\u7ec7\u67b6\u6784\u4e2d\u7ef4\u62a4\u6210\u5458\u5f52\u5c5e",
    "teamRestricted": "\u4ec5\u5c55\u793a\u6709\u6743\u9650\u67e5\u770b\u7684\u56e2\u961f\u6210\u5458",
    "member": "\u6210\u5458",
    "excess": "\u8d85\u989d",
    "gapOrExcess": "\u7f3a\u53e3 / \u8d85\u989d",
    "progressLabel": "\u8fbe\u6210\u8fdb\u5ea6",
    "periodOverall": "\u5e74\u5ea6\u6574\u4f53",
    "teamPersonalHint": "\u6211\u7684\u89c6\u89d2\u7528\u4e8e\u5feb\u901f\u67e5\u770b\u4e2a\u4eba\u914d\u989d\u3001\u5546\u673a\u4e0e\u9884\u6d4b",
    "dataCutoff": "\u6570\u636e\u622a\u81f3",
    "periodYear": "\u5e74\u5ea6",
    "memberBasis": "\u4e2a\u4eba\u914d\u989d",
    "regionsBasis": "\u5f53\u524d\u5927\u533a\u89c6\u89d2",
    "coveragePlain": (multiple: string) => `\u5f00\u653e\u5546\u673a\u603b\u989d\u7ea6\u4e3a\u5f53\u524d\u7f3a\u53e3\u7684 ${multiple} \u500d\uff1b\u8868\u793a\u5546\u673a\u50a8\u5907\uff0c\u4e0d\u4ee3\u8868\u9884\u8ba1\u6210\u4ea4`,

  "company": "\u516c\u53f8\u76ee\u6807",
  "region": "\u533a\u57df\u76ee\u6807",
  "personal": "\u4e2a\u4eba\u76ee\u6807",
  "currentTarget": "\u6b63\u5f0f\u76ee\u6807",
  "currentClosed": "\u5f53\u524d\u6210\u4ea4",
  "currentRate": "\u5f53\u524d\u8fbe\u6210\u7387",
  "currentGap": "\u5f53\u524d\u7f3a\u53e3",
  "currentBasis": "\u6309\u5f53\u524d\u751f\u6548\u76ee\u6807\u8ba1\u7b97",
  "asOf": "\u6570\u636e\u622a\u81f3",
  "floor": "\u4fdd\u5e95",
  "stretch": "\u6311\u6218",
  "notSet": "\u672a\u8bbe\u5b9a",
  "source": "\u76ee\u6807\u4f9d\u636e",
  "sourceHint": "\u5f53\u524d\u6267\u884c\u4f7f\u7528\u751f\u6548\u89c4\u5212\uff0c\u5386\u53f2\u62a5\u9001\u4fdd\u7559\u5f53\u65f6\u4f9d\u636e",
  "baseline": "\u539f\u59cb\u57fa\u7ebf",
  "current": "\u5f53\u524d\u751f\u6548",
  "effectiveAt": "\u751f\u6548\u65f6\u95f4",
  "boundaryChanged": "\u5730\u57df\u8fb9\u754c\u5df2\u6709\u53d8\u5316\uff0c\u4ec5\u5bf9\u7167\u76ee\u6807\uff0c\u4e0d\u76f4\u63a5\u6bd4\u8f83\u8fbe\u6210\u7387",
  "legacy": "\u65e7\u76ee\u6807",
  "none": "\u5c1a\u65e0\u751f\u6548\u76ee\u6807",
  "noPersonal": "\u5c1a\u672a\u5206\u914d\u4e2a\u4eba\u76ee\u6807",
  "noPersonalHint": "\u4e2a\u4eba\u76ee\u6807\u72ec\u7acb\u5206\u914d\uff0c\u4e0d\u6309\u533a\u57df\u76ee\u6807\u6216\u4eba\u6570\u81ea\u52a8\u63a8\u5bfc",
  "planning": "\u67e5\u770b\u9500\u552e\u89c4\u5212",
  "adjust": "\u8c03\u6574\u89c4\u5212",
  "periods": "\u5468\u671f\u8fdb\u5c55",
  "expand": "\u5c55\u5f00\u5468\u671f\u8fdb\u5c55",
  "collapse": "\u6536\u8d77\u5468\u671f\u8fdb\u5c55",
  "noPeriods": "\u5c1a\u672a\u62c6\u5206\u5468\u671f\u76ee\u6807",
  "allHint": "\u5404\u5468\u671f\u72ec\u7acb\u5c55\u793a\uff0c\u5e74\u5ea6\u3001\u5b63\u5ea6\u4e0e\u533a\u57df\u4e0d\u91cd\u590d\u5408\u8ba1",
  "regions": "\u533a\u57df\u8fdb\u5c55",
  "regionsHint": "\u627f\u63a5\u5df2\u53d1\u5e03\u9500\u552e\u533a\u57df\uff0c\u5f53\u524d\u6210\u4ea4\u6309\u5546\u673a\u660e\u786e\u5f52\u5c5e\u7edf\u8ba1",
  "openRegion": "\u67e5\u770b\u533a\u57df\u8fbe\u6210",
  "support": "\u89c4\u5212\u652f\u6491",
  "customers": "\u5ba2\u6237\u8d21\u732e",
  "team": "\u56e2\u961f\u4e0e\u8d44\u6e90",
  "actions": "\u884c\u52a8\u5b89\u6392",
  "planAmount": "\u8ba1\u5212\u8d21\u732e",
  "actualAmount": "\u5b9e\u9645\u6210\u4ea4",
  "supportHint": "\u8ba1\u5212\u6295\u5165\u4e0e\u6267\u884c\u4e8b\u5b9e\u5206\u5f00\u5c55\u793a\uff0c\u8c03\u6574\u8ba1\u5212\u8bf7\u8fd4\u56de\u9500\u552e\u89c4\u5212",
  "restricted": "\u90e8\u5206\u89c4\u5212\u652f\u6491\u53d7\u6743\u9650\u9650\u5236",
  "noSupport": "\u6682\u65e0\u8be5\u8303\u56f4\u3001\u8be5\u5468\u671f\u7684\u89c4\u5212\u652f\u6491",
  "noEvidence": "\u6682\u65e0\u660e\u786e\u5173\u8054\u7684\u6267\u884c\u8bc1\u636e",
  "owner": "\u8d1f\u8d23\u4eba",
  "due": "\u671f\u9650",
  "people": "\u5b9e\u9645\u6210\u5458",
  "requested": "\u5f85\u8865\u9f50",
  "role": "\u89d2\u8272",
  "percent": "\u8ba1\u5212\u6295\u5165",
  "evidence": "\u8bc1\u636e\u5f15\u7528",
  "evidenceHint": "\u4ec5\u5c55\u793a\u8ba1\u5212\u4e2d\u5df2\u6709\u660e\u786e\u5f15\u7528\uff0c\u4e0d\u4ee3\u8868\u5168\u90e8\u6267\u884c\u8bb0\u5f55",
  "snapshotDetail": "\u9884\u6d4b\u5feb\u7167\u4f9d\u636e",
  "snapshotClosed": "\u5f53\u65f6\u6210\u4ea4",
  "snapshotRate": "\u5f53\u65f6\u8fbe\u6210\u7387",
  "snapshotTarget": "\u5f53\u65f6\u76ee\u6807",
  "noSnapshot": "\u5c1a\u672a\u63d0\u4ea4\u9884\u6d4b",
  "noSnapshotTarget": "\u5f53\u65f6\u672a\u8bbe\u76ee\u6807",
  "legacySnapshot": "\u65e7\u5feb\u7167\u672a\u8bb0\u5f55\u76ee\u6807\u4f9d\u636e",
  "historyMissing": "\u6240\u9009\u5386\u53f2\u8bb0\u5f55\u4e0d\u5b58\u5728\u6216\u65e0\u6743\u8bfb\u53d6",
  "contextMissing": "\u6240\u9009\u89c4\u5212\u7248\u672c\u4e0d\u5b58\u5728\u6216\u65e0\u6743\u8bfb\u53d6",
  "contextHint": "\u6765\u81ea\u5386\u53f2\u89c4\u5212\uff0c\u5f53\u524d\u6267\u884c\u4ecd\u6309\u751f\u6548\u7248\u672c\u8ba1\u7b97",
  "invalidScope": "\u6240\u9009\u8303\u56f4\u4e0d\u53ef\u8bbf\u95ee\u6216\u94fe\u63a5\u53c2\u6570\u65e0\u6548",
  "retry": "\u91cd\u65b0\u52a0\u8f7d",
  "currencyConflict": "\u5e01\u79cd\u4e0d\u4e00\u81f4\uff0c\u65e0\u6cd5\u5408\u8ba1\u6216\u8ba1\u7b97\u8fbe\u6210\u7387",
  "loadFailed": "\u6570\u636e\u8bfb\u53d6\u5931\u8d25\uff0c\u8bf7\u91cd\u8bd5",
  "commit": "\u5f85\u6210\u4ea4\u627f\u8bfa",
  "coverage": "\u7f3a\u53e3\u8986\u76d6",
  "noTarget": "\u672a\u8bbe\u76ee\u6807",
  "met": "\u5df2\u8fbe\u6807",
  "thin": "\u8986\u76d6\u4e0d\u8db3",
  "unallocatedTarget": "\u5f85\u5206\u914d\u76ee\u6807",
  "zeroTarget": "\u76ee\u6807\u4e3a 0",
  "unallocated": "\u5c1a\u672a\u5f52\u5c5e\u533a\u57df",
  "allocationExcess": "\u533a\u57df\u76ee\u6807\u8d85\u914d",
  "unallocatedHint": "\u627f\u63a5\u516c\u53f8\u5c1a\u672a\u5206\u914d\u7684\u76ee\u6807\u4e0e\u672a\u5173\u8054\u5f53\u524d\u9500\u552e\u533a\u57df\u7684\u4e1a\u7ee9\uff1b\u5e74\u5ea6\u53ca\u5404\u5468\u671f\u5206\u522b\u6838\u5bf9\uff0c\u4e0d\u4ee3\u8868\u603b\u90e8\u76f4\u5c5e\u3002",
  "risk": "\u7f3a\u53e3\u4e0e\u98ce\u9669",
  "commitGap": "\u627f\u8bfa\u652f\u6491\u540e\u7f3a\u53e3",
  "coverageHint": "\u5f00\u653e\u5546\u673a\u91d1\u989d\u4e0e\u5f53\u524d\u7f3a\u53e3\u7684\u6bd4\u503c\uff0c\u4e0d\u8868\u793a\u9884\u8ba1\u6210\u4ea4",
  "showComposition": "\u4ea7\u54c1\u6784\u6210",
  "prepare": "\u6838\u5bf9\u63d0\u4ea4\u5185\u5bb9",
  "preparing": "\u6b63\u5728\u8bfb\u53d6\u6700\u65b0\u6570\u636e",
  "confirmChanged": "\u76ee\u6807\u6216\u5546\u673a\u91d1\u989d\u5df2\u53d8\u5316\uff0c\u8bf7\u6838\u5bf9\u66f4\u65b0\u540e\u7684\u5185\u5bb9\u5e76\u518d\u6b21\u786e\u8ba4",
  "confirmExpired": "\u786e\u8ba4\u5df2\u8fc7\u671f\uff0c\u8bf7\u91cd\u65b0\u6838\u5bf9\u63d0\u4ea4\u5185\u5bb9",
  "confirmDenied": "\u5f53\u524d\u8303\u56f4\u4e0d\u53ef\u63d0\u4ea4\u9884\u6d4b",
  "confirmConflict": "\u672c\u6b21\u9884\u6d4b\u5df2\u7ecf\u63d0\u4ea4\uff0c\u4e0d\u80fd\u7528\u540c\u4e00\u786e\u8ba4\u4fee\u6539\u5185\u5bb9",
  "confirmFailed": "\u63d0\u4ea4\u672a\u786e\u8ba4\uff0c\u8bf7\u4fdd\u7559\u8f93\u5165\u5e76\u91cd\u8bd5",
  "confirmBasis": "\u672c\u6b21\u91c7\u7528\u7684\u76ee\u6807\u4f9d\u636e",
  "confirmNoTarget": "\u672c\u6b21\u672a\u8bbe\u9500\u552e\u76ee\u6807\uff0c\u4ecd\u53ef\u63d0\u4ea4\u9884\u6d4b",
  "confirmHidden": "\u76ee\u6807\u4f9d\u636e\u53d7\u8bfb\u53d6\u6743\u9650\u9650\u5236",
  "confirmAt": "\u672c\u6b21\u6838\u5bf9\u65f6\u70b9",
  "quarterHint": "\u672a\u8bbe\u5b63\u5ea6\u76ee\u6807\u65f6\u4e0d\u6309\u5e74\u5ea6\u5e73\u5747\u62c6\u5206",
  "noRegions": "\u5f53\u524d\u8303\u56f4\u6682\u65e0\u9500\u552e\u533a\u57df",
  "planContext": "\u6765\u6e90\u89c4\u5212",
  "dateMissing": "\u7f3a\u5c11\u6210\u4ea4\u65e5\u671f\u6216\u9884\u8ba1\u6210\u4ea4\u65e5\u671f\u7684\u5546\u673a\u672a\u8ba1\u5165",
  "sourceUnavailable": "\u6682\u65e0\u53ef\u8bfb\u53d6\u7684\u89c4\u5212\u6765\u6e90",
  "viewEvidence": "\u67e5\u770b\u6267\u884c\u6765\u6e90",
  "budgetHint": "\u8ba1\u5212\u8d21\u732e\u4e0d\u4ee3\u8868\u5df2\u6210\u4ea4\u91d1\u989d",
  "snapshotScope": "\u5386\u53f2\u6210\u4ea4\u6309\u6240\u9009\u9884\u6d4b\u5feb\u7167\u5c55\u793a",
  "version": "\u7248\u672c"
} as const;

export const MARKET_STRATEGY_TEXT = {
  viewDraft: "\u67e5\u770b\u8349\u7a3f",
  noPublishedPlans: "\u5c1a\u65e0\u5df2\u53d1\u5e03\u6218\u7565",
  noPublishedPlansHint: "\u53d1\u5e03\u6218\u7565\u540e\u53ef\u5728\u8fd9\u91cc\u8ddf\u8e2a\u5546\u673a\u50a8\u5907\u3001\u8d62\u5355\u4e0e\u8d62\u7387\u3002\u8349\u7a3f\u8bf7\u5728\u6218\u7565\u603b\u89c8\u4e2d\u7ee7\u7eed\u5b8c\u5584\u3002",

  editDraft: "\u7f16\u8f91\u8349\u7a3f",
  planActions: "\u6218\u7565\u64cd\u4f5c",
  workspaceActions: "\u6218\u7565\u89c4\u5212\u66f4\u591a\u64cd\u4f5c",
  startExecution: "\u5f00\u59cb\u6267\u884c",
  startHint: "\u5f00\u59cb\u540e\u53ef\u65b0\u589e\u5173\u8054\u8425\u9500\u6d3b\u52a8\uff0c\u9500\u552e\u89c4\u5212\u53ef\u7ee7\u7eed\u627f\u63a5\u3002\u5185\u5bb9\u4ecd\u4fdd\u6301\u53ea\u8bfb\uff0c\u540e\u7eed\u901a\u8fc7\u4fee\u8ba2\u8c03\u6574\u3002",
  endStrategy: "\u7ed3\u675f\u6267\u884c",
  endVerb: "\u7ed3\u675f\u6267\u884c",
  endHint: "\u7ed3\u675f\u540e\u4e0d\u80fd\u6062\u590d\u6267\u884c\uff0c\u4e5f\u4e0d\u80fd\u518d\u521b\u5efa\u6216\u53d1\u5e03\u4fee\u8ba2\u3002\u672a\u53d1\u5e03\u7684\u4fee\u8ba2\u5c06\u65e0\u6cd5\u7ee7\u7eed\uff1b\u5df2\u6709\u9500\u552e\u627f\u63a5\u3001\u8425\u9500\u6d3b\u52a8\u548c\u5546\u673a\u4fdd\u7559\u539f\u5173\u8054\u3002",
  archiveStrategy: "\u5f52\u6863\u6218\u7565",
  archiveVerb: "\u5f52\u6863",
  archiveHint: "\u5f52\u6863\u540e\u79fb\u5165\u5386\u53f2\u6218\u7565\uff0c\u4e0d\u80fd\u5f00\u59cb\u6267\u884c\u6216\u521b\u5efa\u3001\u53d1\u5e03\u4fee\u8ba2\uff1b\u672a\u53d1\u5e03\u7684\u4fee\u8ba2\u65e0\u6cd5\u7ee7\u7eed\uff0c\u5df2\u6709\u4e1a\u52a1\u8bb0\u5f55\u548c\u7248\u672c\u5386\u53f2\u4fdd\u7559\u3002",
  staleDraftHint: "\u57fa\u7840\u7248\u672c\u5df2\u7ed3\u675f\u3001\u5f52\u6863\u6216\u88ab\u65b0\u7248\u672c\u66ff\u4ee3\u3002\u8fd9\u4efd\u8349\u7a3f\u4ec5\u4f9b\u67e5\u770b\uff0c\u53ef\u5728\u6218\u7565\u64cd\u4f5c\u4e2d\u653e\u5f03\uff0c\u65e0\u6cd5\u7ee7\u7eed\u7f16\u8f91\u6216\u53d1\u5e03\u3002",
  discardInitialHint: "\u8fd9\u4efd\u6218\u7565\u5c1a\u672a\u53d1\u5e03\u3002\u653e\u5f03\u540e\u4e0d\u80fd\u7ee7\u7eed\u7f16\u8f91\u6216\u53d1\u5e03\uff0c\u8349\u7a3f\u8bb0\u5f55\u4fdd\u7559\u5728\u5386\u53f2\u6218\u7565\u4e2d\u3002",

  previousNumbers: "\u65e7\u7f16\u53f7",
  resourceUnspecified: "\u672a\u660e\u786e",
  strategyType: "\u6218\u7565\u7c7b\u578b",
  typeUnclassified: "\u672a\u8bbe\u7c7b\u578b",
  typeSelect: "\u9009\u62e9\u6218\u7565\u7c7b\u578b",
  typeConfig: "\u6218\u7565\u914d\u7f6e",
  typeHelp: "\u7c7b\u578b\u8868\u8fbe\u8fd9\u4efd\u6218\u7565\u7684\u589e\u957f\u65b9\u5411\uff0c\u53ef\u5728\u6218\u7565\u914d\u7f6e\u4e2d\u7ef4\u62a4\uff1b\u5df2\u53d1\u5e03\u7248\u672c\u4fdd\u7559\u5f53\u65f6\u7684\u7c7b\u578b\u4e0e\u89c6\u89c9\u3002",
  typeConfigHelp: "\u7ef4\u62a4\u6218\u7565\u7c7b\u578b\u3001\u4e1a\u52a1\u8bf4\u660e\u548c\u80cc\u666f\u4e3b\u9898\uff1b\u4ef7\u503c\u4e3b\u5f20\u4e0e\u5b9e\u73b0\u8def\u5f84\u5728\u4e0b\u65b9\u5206\u522b\u8bbe\u7f6e\u3002\u505c\u7528\u540e\u4e0d\u53ef\u65b0\u9009\uff0c\u5df2\u6709\u6218\u7565\u548c\u53d1\u5e03\u5386\u53f2\u4fdd\u7559\u3002",
  typeName: "\u7c7b\u578b\u540d\u79f0",
  typeCode: "\u7c7b\u578b\u7f16\u7801",
  typeDescription: "\u4e1a\u52a1\u8bf4\u660e",
  typeTheme: "\u80cc\u666f\u4e3b\u9898",
  typeEnabled: "\u542f\u7528\u72b6\u6001",
  typeAdd: "\u65b0\u589e\u7c7b\u578b",
  typeSave: "\u4fdd\u5b58\u8bbe\u7f6e",
  typeEdit: "\u7c7b\u578b\u8bbe\u7f6e",
  typeSaved: "\u8bbe\u7f6e\u5df2\u4fdd\u5b58",
  typePlaceholder: "\u4f8b\u5982\uff1a\u91cd\u70b9\u884c\u4e1a\u7a81\u7834",
  typeDescriptionPlaceholder: "\u4f8b\u5982\uff1a\u805a\u7126\u4f18\u52bf\u884c\u4e1a\uff0c\u4ee5\u6807\u51c6\u5316\u65b9\u6848\u5efa\u7acb\u6807\u6746\u5ba2\u6237",
  themeFocus: "\u5e02\u573a\u6df1\u8015 \u00b7 \u805a\u7126",
  themeExpand: "\u5e02\u573a\u5f00\u62d3 \u00b7 \u8fdc\u62d3",
  themeInnovate: "\u4ea7\u54c1\u521b\u65b0 \u00b7 \u7ed3\u6784",
  themePartner: "\u751f\u6001\u534f\u540c \u00b7 \u8fde\u63a5",
  themeDiversify: "\u591a\u5143\u5e03\u5c40 \u00b7 \u7fa4\u5cf0",
  typeEnabledLabel: "\u542f\u7528",
  typeDisabledLabel: "\u505c\u7528",
  strategyPosition: "\u6218\u7565\u4e3b\u5f20",
  marketEmpty: "\u5c1a\u672a\u9009\u62e9\u76ee\u6807\u5e02\u573a",
  offeringEmpty: "\u5c1a\u672a\u9009\u62e9\u4e3b\u63a8\u4ea7\u54c1\u65b9\u6848",
  strategyOpen: "\u67e5\u770b\u6218\u7565",
  strategyPortfolio: "\u6218\u7565\u5e03\u5c40",
  typeCodeHint: "\u5c0f\u5199\u5b57\u6bcd\u3001\u6570\u5b57\u548c\u77ed\u6a2a\u7ebf\uff0c\u521b\u5efa\u540e\u4fdd\u6301\u4e0d\u53d8",
  typeSort: "\u663e\u793a\u987a\u5e8f",

  productOptionsUnavailable: "\u6682\u65f6\u65e0\u6cd5\u67e5\u770b\u4ea7\u54c1\uff0c\u5df2\u6709\u4ea7\u54c1\u5173\u8054\u4f1a\u4fdd\u7559\u3002",
  solutionKind: "\u89e3\u51b3\u65b9\u6848",
  productKind: "\u4ea7\u54c1",
  periodShortcuts: "\u5feb\u6377\u586b\u5145",

  executionPeriod: "\u6267\u884c\u5468\u671f",
  quarterly: "\u5b63\u5ea6",
  customDateRange: "\u81ea\u5b9a\u4e49\u5468\u671f",
  year: "\u5e74\u4efd",
  startDate: "\u5f00\u59cb\u65e5\u671f",
  endDate: "\u7ed3\u675f\u65e5\u671f",
  periodApply: "\u5e94\u7528\u5468\u671f",
  periodNeedsDates: "\u8865\u5145\u6267\u884c\u65e5\u671f",
  periodInvalidDates: "\u8bf7\u9009\u62e9\u6709\u6548\u7684\u5f00\u59cb\u65e5\u671f\u548c\u7ed3\u675f\u65e5\u671f",
  periodEndBeforeStart: "\u7ed3\u675f\u65e5\u671f\u4e0d\u80fd\u65e9\u4e8e\u5f00\u59cb\u65e5\u671f",
  legacyPeriodLabel: "\u65e7\u5468\u671f\u540d\u79f0\uff0c\u5c1a\u65e0\u660e\u786e\u65e5\u671f",
  executionWindow: "\u8ba1\u5212\u6267\u884c\u65f6\u95f4",

  strategyNumber: "\u6218\u7565\u7f16\u53f7",
  numberAuto: "\u81ea\u52a8",
  numberManual: "\u81ea\u5b9a\u4e49",
  numberHint: "\u81ea\u52a8\u7f16\u53f7\u4e3a STR-\u521b\u5efa\u65e5\u671f-\u5e8f\u53f7\uff08\u5317\u4eac\u65f6\u95f4\uff09\uff0c\u4e0e\u6267\u884c\u5468\u671f\u5206\u5f00\uff1b\u521b\u5efa\u540e\u5404\u4fee\u8ba2\u7248\u6cbf\u7528\u3002\u65e7\u7f16\u53f7\u4ecd\u53ef\u67e5\u8be2\uff0c\u4e5f\u53ef\u5728\u521b\u5efa\u65f6\u586b\u5199\u4f01\u4e1a\u81ea\u6709\u7f16\u53f7\u3002",
  numberReset: "\u81ea\u52a8\u7f16\u53f7",
  numberDone: "\u5b8c\u6210",

  changeReason: "\u4fee\u8ba2\u8bf4\u660e",
  changeReasonHint: "\u8bf4\u660e\u672c\u6b21\u8c03\u6574\u7684\u539f\u56e0\u548c\u91cd\u70b9\uff0c\u4fdd\u5b58\u524d\u5fc5\u586b",
  publishVersion: "\u53d1\u5e03\u6218\u7565",
  publishNext: "\u53d1\u5e03\u65b0\u7248",
  reviseStrategy: "\u521b\u5efa\u4fee\u8ba2",
  resumeDraft: "\u7ee7\u7eed\u4fee\u8ba2",
  revisionDraft: "\u4fee\u8ba2\u8349\u7a3f",
  draftAvailable: "\u6709\u4fee\u8ba2\u8349\u7a3f",
  versionHistory: "\u7248\u672c\u5386\u53f2",
  publishedBy: "\u53d1\u5e03\u4eba",
  publishedAt: "\u53d1\u5e03\u65f6\u95f4",
  baseVersion: "\u57fa\u4e8e\u7248\u672c",
  currentVersion: "\u5f53\u524d\u7248\u672c",
  historicalVersion: "\u5386\u53f2\u7248\u672c",
  publishConfirm: "\u786e\u8ba4\u53d1\u5e03\u6218\u7565",
  publishHint: "\u53d1\u5e03\u540e\u5185\u5bb9\u4fdd\u6301\u53ea\u8bfb\uff0c\u53ef\u7531\u9500\u552e\u89c4\u5212\u627f\u63a5\uff1b\u70b9\u51fb\u201c\u5f00\u59cb\u6267\u884c\u201d\u540e\u624d\u80fd\u65b0\u589e\u5173\u8054\u8425\u9500\u6d3b\u52a8\u3002\u540e\u7eed\u5185\u5bb9\u8c03\u6574\u9700\u521b\u5efa\u4fee\u8ba2\u3002",
  publishReplacementHint: "\u65b0\u7248\u63a5\u66ff\u5f53\u524d\u7248\u672c\uff0c\u5e76\u7ee7\u627f\u5176\u5df2\u53d1\u5e03\u6216\u6267\u884c\u4e2d\u72b6\u6001\u3002\u5386\u53f2\u9500\u552e\u627f\u63a5\u3001\u8425\u9500\u6d3b\u52a8\u548c\u5546\u673a\u7ee7\u7eed\u5f15\u7528\u539f\u7248\u672c\u3002",
  publishSuccess: "\u6218\u7565\u5df2\u53d1\u5e03",
  discardDraft: "\u653e\u5f03\u8349\u7a3f",
  discardConfirm: "\u786e\u8ba4\u653e\u5f03\u8349\u7a3f",
  discardHint: "\u4fdd\u7559\u5f53\u524d\u53d1\u5e03\u7248\u672c\uff0c\u653e\u5f03\u672c\u6b21\u672a\u53d1\u5e03\u7684\u8c03\u6574\u3002",
  legacyVersionHelp: "\u90e8\u5206\u65e7\u7248\u672c\u53ea\u4fdd\u7559\u4e86\u540e\u6765\u8bb0\u5f55\u7684\u5185\u5bb9\uff0c\u6700\u521d\u53d1\u5e03\u7684\u5185\u5bb9\u5df2\u65e0\u6cd5\u67e5\u770b\u3002",
  versionResultsHint: "\u53d1\u5e03\u65b0\u7248\u540e\uff0c\u5df2\u6709\u6d3b\u52a8\u548c\u5546\u673a\u4ecd\u7b97\u5728\u539f\u7248\u672c\u3002",
  noPublication: "\u5c1a\u672a\u53d1\u5e03",
  versionRead: "\u67e5\u770b\u7248\u672c",

  basicInfo: "\u57fa\u672c\u4fe1\u606f",
  productSolutionsTitle: "\u4ea7\u54c1\u65b9\u6848",
  targetMarketsTitle: "\u76ee\u6807\u5e02\u573a",
  featuredSolutions: "\u4e3b\u63a8\u4ea7\u54c1\u65b9\u6848",
  creator: "\u521b\u5efa\u4eba",
  creatorAutomatic: "\u7531\u5f53\u524d\u767b\u5f55\u8d26\u53f7\u81ea\u52a8\u8bb0\u5f55",
  creatorUnknown: "\u672a\u8bb0\u5f55",
  chooseOwner: "\u9009\u62e9\u8d1f\u8d23\u4eba",
  noOwnerOptions: "\u6682\u65e0\u53ef\u9009\u6210\u5458",
  ownerSearch: "\u641c\u7d22\u6210\u5458\u59d3\u540d",
  periodCustom: "\u81ea\u5b9a\u4e49\u5468\u671f",
  periodSelect: "\u9009\u62e9\u5e74\u5ea6\u6216\u5b63\u5ea6",
  periodCustomLabel: "\u81ea\u5b9a\u4e49\u5468\u671f\u540d\u79f0",
  draftOnlyHint: "\u4fdd\u5b58\u4e3a\u8349\u7a3f\uff0c\u53d1\u5e03\u540e\u624d\u751f\u6548\u3002",
  sharedScope: "\u9762\u5411\u5168\u90e8\u76ee\u6807\u5e02\u573a",
  marketScope: "\u5173\u8054\u76ee\u6807\u5e02\u573a",
  annual: "\u5e74\u5ea6",

  relationApply: "\u5e94\u7528\u4fee\u6539",
  linkMarketAction: "\u5173\u8054\u7ec6\u5206\u5e02\u573a",
  linkMarkets: "\u5173\u8054\u7ec6\u5206\u5e02\u573a",
  linkSolutions: "\u5173\u8054\u4ea7\u54c1\u65b9\u6848",
  marketSettings: "\u5e02\u573a\u8bbe\u7f6e",
  relationSave: "\u4fdd\u5b58\u5173\u8054",
  relationCancel: "\u53d6\u6d88",
  relationSaved: "\u5173\u8054\u5df2\u4fdd\u5b58",
  relationMarketsHint: "\u52fe\u9009\u672c\u6218\u7565\u8981\u6295\u5165\u7684\u5e02\u573a\uff1b\u6295\u5165\u65b9\u5f0f\u3001\u6253\u6cd5\u548c\u65b9\u6848\u5728\u5404\u5e02\u573a\u5361\u7247\u4e2d\u8bbe\u7f6e\u3002",
  relationMarketHint: "\u4ec5\u8c03\u6574\u5f53\u524d\u6218\u7565\u5728\u8fd9\u4e2a\u5e02\u573a\u7684\u6295\u5165\u65b9\u5f0f\u3001\u6253\u6cd5\u548c\u4e3b\u63a8\u65b9\u6848\u3002",
  relationScopeHint: "\u53ea\u4fee\u6539\u5f53\u524d\u6218\u7565\u7684\u5173\u8054\uff0c\u4e0d\u4fee\u6539\u5e02\u573a\u5e93\u6216\u65b9\u6848\u76ee\u5f55\u3002",
  relationRemoveHint: "\u53d6\u6d88\u5173\u8054\u4f1a\u79fb\u9664\u8be5\u5e02\u573a\u5728\u672c\u6218\u7565\u4e2d\u7684\u6295\u5165\u8bbe\u7f6e\u548c\u4e3b\u63a8\u65b9\u6848\uff0c\u4e0d\u5220\u9664\u5e02\u573a\u6216\u5df2\u6709\u6d3b\u52a8\u3002",
  relationSelectedCount: "\u5df2\u9009\u62e9",
  relationLocked: "\u5173\u8054\u65b9\u6848\u6682\u4e0d\u53ef\u8bfb\uff0c\u4fdd\u7559\u539f\u5173\u8054",
  relationNewPlanHint: "\u5173\u8054\u5148\u4fdd\u7559\u5728\u5f53\u524d\u8349\u7a3f\uff0c\u63d0\u4ea4\u6218\u7565\u65f6\u4e00\u8d77\u4fdd\u5b58\u3002",

  primarySolutions: "\u4e3b\u63a8\u4ea7\u54c1\u65b9\u6848",
  primarySolutionsHint: "\u53ef\u5173\u8054\u4ea7\u54c1\u548c\u89e3\u51b3\u65b9\u6848\uff0c\u968f\u6218\u7565\u4e00\u8d77\u4fdd\u5b58\u3002",
  addSolution: "\u6dfb\u52a0\u4ea7\u54c1\u65b9\u6848",
  noSelectableSolutions: "\u6682\u65e0\u53ef\u6dfb\u52a0\u7684\u4ea7\u54c1\u65b9\u6848",
  searchSolutions: "\u641c\u7d22\u4ea7\u54c1\u6216\u65b9\u6848\u540d\u79f0\u3001\u7f16\u53f7",
  removeSolution: "\u79fb\u9664\u5173\u8054",
  retiredSolution: "\u5df2\u505c\u7528",
  noPlanSolutions: "\u5c1a\u672a\u5173\u8054",
  solutionOptionsUnavailable: "\u6682\u65e0\u6cd5\u8bfb\u53d6\u65b9\u6848\u76ee\u5f55\uff0c\u5df2\u6709\u65b9\u6848\u5173\u8054\u4f1a\u4fdd\u7559\u3002",
  planning: "\u9500\u552e\u89c4\u5212",
  basis: "\u7edf\u8ba1\u53e3\u5f84\u4e0e\u5f02\u5e38",
  searchPlans: "\u641c\u7d22\u6218\u7565\u540d\u79f0\u6216\u7f16\u53f7",
  searchMarkets: "\u641c\u7d22\u5e02\u573a\u540d\u79f0\u6216\u6761\u4ef6",
  searchCustomers: "\u641c\u7d22\u5ba2\u6237\u540d\u79f0\u6216\u7f16\u53f7",
  layout: "\u663e\u793a\u65b9\u5f0f",
  listView: "\u5217\u8868\u89c6\u56fe",
  planCount: "\u89c4\u5212",
  cardsView: "\u5361\u7247\u89c6\u56fe",
  expand: "\u5c55\u5f00",
  collapse: "\u6536\u8d77",
  attributionIncomplete: "\u90e8\u5206\u6d3b\u52a8\u5f15\u7528\u4e0d\u53ef\u8bfb\u53d6\uff0c\u76f8\u5173\u5546\u673a\u672a\u8ba1\u5165\uff1b\u5f53\u524d\u7ed3\u679c\u53ef\u80fd\u4e0d\u5b8c\u6574",
  brief: "\u9009\u62e9\u503c\u5f97\u6295\u5165\u7684\u5e02\u573a\uff0c\u8ba9\u5ba2\u7fa4\u3001\u6218\u7565\u4e0e\u6267\u884c\u8fde\u8d77\u6765",
  overview: "\u6218\u7565\u603b\u89c8",
  markets: "\u7ec6\u5206\u5e02\u573a",
  validation: "\u6267\u884c\u8ddf\u8e2a",
  newPlan: "\u65b0\u5efa\u6218\u7565",
  newMarket: "\u65b0\u5efa\u5e02\u573a",
  checks: "\u6218\u7565\u68c0\u67e5",
  search: "\u641c\u7d22\u6218\u7565\u3001\u5e02\u573a\u6216\u7f16\u53f7",
  allPlans: "\u5168\u90e8\u6218\u7565",
  allPeriods: "\u5168\u90e8\u5468\u671f",
  allStates: "\u5168\u90e8\u72b6\u6001",
  live: "\u5f53\u524d\u6218\u7565",
  history: "\u5386\u53f2\u6218\u7565",
  library: "\u7ec6\u5206\u5e02\u573a",
  marketRoster: "\u5e02\u573a\u6e05\u5355",
  libraryWhy: "\u7528\u5ba2\u7fa4\u6761\u4ef6\u548c\u5171\u6027\u9700\u6c42\u5b9a\u4e49\u5e02\u573a\uff0c\u4f9b\u4e0d\u540c\u6218\u7565\u9009\u62e9\u3002",
  direction: "\u6218\u7565\u65b9\u5411",
  directionEmpty: "\u5c1a\u672a\u660e\u786e\u6218\u7565\u65b9\u5411",
  marketCount: "\u76ee\u6807\u5e02\u573a",
  solutionCount: "\u4ea7\u54c1\u65b9\u6848",
  customerCount: "\u5339\u914d\u5ba2\u6237",
  campaignCount: "\u8425\u9500\u6d3b\u52a8",
  unknown: "\u6682\u4e0d\u53ef\u8bfb\u53d6",
  none: "\u6682\u65e0",
  noPlans: "\u4ece\u4e00\u4efd\u5e02\u573a\u6218\u7565\u5f00\u59cb",
  noPlansWhy: "\u660e\u786e\u672c\u5468\u671f\u7684\u5e02\u573a\u65b9\u5411\uff0c\u518d\u9009\u62e9\u5ba2\u7fa4\u5e76\u5b89\u6392\u6267\u884c",
  noMarkets: "\u5148\u5b9a\u4e49\u4e00\u4e2a\u503c\u5f97\u7ecf\u8425\u7684\u5e02\u573a",
  noMarketsWhy: "\u6309\u884c\u4e1a\u3001\u89c4\u6a21\u548c\u5730\u57df\u7ec4\u5408\u5ba2\u7fa4\u6761\u4ef6\uff0c\u4e5f\u53ef\u4ee5\u63a2\u7d22\u5c1a\u65e0\u5ba2\u6237\u7684\u65b0\u5e02\u573a",
  noMatches: "\u6ca1\u6709\u7b26\u5408\u7b5b\u9009\u6761\u4ef6\u7684\u8bb0\u5f55",
  marketName: "\u5e02\u573a\u540d\u79f0",
  criteria: "\u5ba2\u7fa4\u6761\u4ef6",
  customers: "\u5e93\u5185\u5ba2\u6237",
  adoptedBy: (count: number) => `${count} \u4efd\u6218\u7565`,
  linkedPlan: "\u91c7\u7528\u6218\u7565",
  status: "\u72b6\u6001",
  industry: "\u884c\u4e1a",
  size: "\u5ba2\u6237\u89c4\u6a21",
  region: "\u5730\u57df\u8303\u56f4",
  unlimited: "\u4e0d\u9650",
  undefined: "\u672a\u5b9a\u4e49",
  match: "\u5339\u914d",
  missing: "\u8d44\u6599\u4e0d\u8db3",
  miss: "\u4e0d\u5339\u914d",
  assigned: "\u5df2\u5f52\u7c7b",
  preview: "\u5ba2\u6237\u9884\u89c8",
  previewWhy: "\u6309\u5f53\u524d\u5ba2\u6237\u8d44\u6599\u8bc4\u4f30\uff0c\u4e0d\u4f1a\u81ea\u52a8\u4fee\u6539\u5ba2\u6237\u5206\u7c7b\u6216\u8d1f\u8d23\u4eba",
  baseOnly: "\u4ec5\u7edf\u8ba1\u5f53\u524d\u53ef\u67e5\u770b\u5ba2\u6237\u5e93\uff0c\u4e0d\u4ee3\u8868\u5916\u90e8\u5e02\u573a\u89c4\u6a21\uff1b\u8de8\u5e02\u573a\u5ba2\u6237\u5408\u8ba1\u53bb\u91cd",
  customerName: "\u5ba2\u6237",
  assessment: "\u5339\u914d\u7ed3\u679c",
  noCustomers: "\u5f53\u524d\u5ba2\u6237\u5e93\u6682\u65e0\u5019\u9009",
  noCustomersWhy: "\u53ef\u4ee5\u4fdd\u7559\u8fd9\u4e2a\u5e02\u573a\uff0c\u540e\u7eed\u901a\u8fc7\u83b7\u5ba2\u548c\u5ba2\u6237\u8865\u5f55\u9a8c\u8bc1",
  openMarket: "\u67e5\u770b\u5e02\u573a",
  deleteMarket: "\u5220\u9664\u5e02\u573a",
  editMarket: "\u7f16\u8f91\u5e02\u573a",
  editPlan: "\u7f16\u8f91\u6218\u7565",
  openPlan: "\u67e5\u770b\u6218\u7565",
  openCampaigns: "\u8425\u9500\u6d3b\u52a8",
  openPlanning: "\u9500\u552e\u89c4\u5212",
  owner: "\u8d1f\u8d23\u4eba",
  period: "\u6218\u7565\u5468\u671f",
  approvedAt: "\u6279\u51c6\u65f6\u95f4",
  noOwner: "\u672a\u6307\u5b9a",
  currentMarkets: "\u76ee\u6807\u5e02\u573a",
  currentMarketsWhy: "\u4ece\u7ec6\u5206\u5e02\u573a\u9009\u62e9\u672c\u671f\u8981\u7ecf\u8425\u7684\u5ba2\u7fa4\uff0c\u518d\u4e3a\u5404\u5e02\u573a\u786e\u5b9a\u6253\u6cd5\u4e0e\u4e3b\u63a8\u65b9\u6848\u3002",
  marketInsight: "\u5ba2\u6237\u75db\u70b9\u4e0e\u91c7\u8d2d\u5207\u5165",
  marketInsightHint: "\u8bf4\u660e\u5ba2\u6237\u4e3a\u4ec0\u4e48\u613f\u610f\u6539\u53d8\uff0c\u4ece\u75db\u70b9\u627e\u5230\u91c7\u8d2d\u5207\u5165\u70b9\uff1b\u5c1a\u672a\u786e\u8ba4\u7684\u5185\u5bb9\u8bf7\u6ce8\u660e\u5f85\u9a8c\u8bc1\u3002",
  buyingEntry: "\u91c7\u8d2d\u5207\u5165",
  expectedOutcome: "\u671f\u671b\u6539\u5584",
  insightPrompts: {
    customerNeed: "\u4f8b\u5982\uff1a\u8fde\u9501\u95e8\u5e97\u5e93\u5b58\u4e0e\u7ebf\u4e0a\u4e0d\u540c\u6b65\uff0c\u7f3a\u8d27\u548c\u79ef\u538b\u5e76\u5b58\u3002",
    buyingScenario: "\u4f8b\u5982\uff1a\u5f00\u8bbe\u65b0\u95e8\u5e97\u3001\u66ff\u6362\u65e7\u7cfb\u7edf\u65f6\uff0c\u7531\u8fd0\u8425\u4e0e IT \u5171\u540c\u8bc4\u4f30\u3002",
    expectedOutcome: "\u4f8b\u5982\uff1a\u51cf\u5c11\u4eba\u5de5\u5bf9\u8d26\u548c\u7f3a\u8d27\u635f\u5931\uff1b\u5177\u4f53\u76ee\u6807\u5f85\u5ba2\u6237\u786e\u8ba4\u3002",
    entryBarrier: "\u4f8b\u5982\uff1a\u5fc5\u987b\u5bf9\u63a5\u73b0\u6709 ERP\uff0c\u9700\u5148\u5728\u5355\u5e97\u9a8c\u8bc1\uff1b\u6ca1\u6709\u53ef\u7559\u7a7a\u3002",
  },
  insightHints: {
    customerNeed: "\u5199\u6e05\u5177\u4f53\u95ee\u9898\u53ca\u4e1a\u52a1\u5f71\u54cd\uff0c\u4e00\u4e24\u53e5\u8bdd\u5373\u53ef\u3002",
    buyingScenario: "\u5199\u6e05\u4ec0\u4e48\u53d8\u5316\u4f1a\u63a8\u52a8\u91c7\u8d2d\u3001\u901a\u5e38\u4ece\u54ea\u4e2a\u89d2\u8272\u5207\u5165\u3002",
    expectedOutcome: "\u5199\u5ba2\u6237\u5e0c\u671b\u6539\u5584\u7684\u7ed3\u679c\uff1b\u6709\u4f9d\u636e\u518d\u5199\u6570\u5b57\uff0c\u4e0d\u4f5c\u6548\u679c\u627f\u8bfa\u3002",
    entryBarrier: "\u53ef\u9009\uff0c\u53ea\u8bb0\u5f55\u5f71\u54cd\u8fdb\u5165\u6216\u4ea4\u4ed8\u7684\u5173\u952e\u6761\u4ef6\u3002",
  },
  qualitativeHint: "\u4f9b\u6218\u7565\u7814\u5224\u53c2\u8003\uff1b\u81ea\u52a8\u5339\u914d\u53ea\u4f7f\u7528\u884c\u4e1a\u3001\u89c4\u6a21\u548c\u5730\u57df\u6761\u4ef6\u3002",
  entryBarrier: "\u5207\u5165\u95e8\u69db",
  buyingScenario: "\u91c7\u8d2d\u573a\u666f",
  customerNeed: "\u5171\u6027\u9700\u6c42",
  targetMarketBasis: "\u6309\u9009\u5165\u65f6\u7684\u5ba2\u7fa4\u6761\u4ef6\u9884\u89c8\u5f53\u524d\u5019\u9009\uff0c\u8de8\u5e02\u573a\u5339\u914d\u5ba2\u6237\u53bb\u91cd\u3002",
  manageTargets: "\u8c03\u6574\u76ee\u6807\u5e02\u573a",
  marketDefaultSolutions: "\u5173\u8054\u4ea7\u54c1\u65b9\u6848",
  marketDefaultSolutionsHint: "\u9009\u5165\u76ee\u6807\u5e02\u573a\u65f6\u81ea\u52a8\u5e26\u5165\u542f\u7528\u7684\u4ea7\u54c1\u548c\u65b9\u6848\u3002\u6218\u7565\u4e2d\u53ef\u72ec\u7acb\u8c03\u6574\uff0c\u540e\u7eed\u4fee\u6539\u8fd9\u91cc\u4e0d\u4f1a\u6539\u53d8\u5df2\u6709\u6218\u7565\u3002",
  sharedSolutionsHint: "\u9002\u7528\u4e8e\u6574\u4efd\u6218\u7565\u3001\u6682\u4e0d\u5206\u914d\u5230\u5177\u4f53\u76ee\u6807\u5e02\u573a\u7684\u4ea7\u54c1\u548c\u89e3\u51b3\u65b9\u6848\u3002",
  sharedSolutions: "\u6218\u7565\u901a\u7528\u4ea7\u54c1\u65b9\u6848",
  noMarketApproach: "\u5c1a\u672a\u586b\u5199\u6253\u6cd5",
  marketApproachHint: "\u4e3a\u4ec0\u4e48\u9009\u8fd9\u4e2a\u5e02\u573a\uff0c\u4e3b\u6253\u4ec0\u4e48\u4ef7\u503c\uff0c\u51c6\u5907\u4ece\u54ea\u91cc\u5207\u5165\uff1f",
  marketApproach: "\u5e02\u573a\u6253\u6cd5",
  unclassifiedMarket: "\u5f85\u786e\u5b9a",
  validateMarket: "\u9a8c\u8bc1",
  focusMarket: "\u4e3b\u653b",
  marketIntent: "\u6295\u5165\u65b9\u5f0f",
  removeTargetMarket: "\u79fb\u9664\u76ee\u6807\u5e02\u573a",
  addTargetMarket: "\u52a0\u5165\u6218\u7565",
  noSelectableMarkets: "\u6ca1\u6709\u53ef\u9009\u7684\u7ec6\u5206\u5e02\u573a",
  marketOptionsUnavailable: "\u6682\u65f6\u65e0\u6cd5\u8bfb\u53d6\u7ec6\u5206\u5e02\u573a\uff1b\u5df2\u6709\u76ee\u6807\u5e02\u573a\u4f1a\u4fdd\u7559\u3002",
  parallelStrategies: "\u540c\u4e00\u5468\u671f\u53ef\u6709\u591a\u4efd\u6218\u7565\u3002\u76ee\u6807\u548c\u6253\u6cd5\u76f8\u540c\u7684\u5ba2\u7fa4\uff0c\u5efa\u8bae\u653e\u5728\u540c\u4e00\u4efd\u6218\u7565\u3002",
  handoff: "\u6267\u884c\u627f\u63a5",
  handoffWhy: "\u9500\u552e\u89c4\u5212\u627f\u62c5\u76ee\u6807\u5206\u914d\uff0c\u8425\u9500\u6d3b\u52a8\u627f\u62c5\u6267\u884c\u5b89\u6392",
  planningHint: "\u524d\u5f80\u9500\u552e\u89c4\u5212\u6838\u5bf9\u76ee\u6807\u4e0e\u8d44\u6e90\u5b89\u6392",
  campaignHint: "\u67e5\u770b\u5df2\u660e\u786e\u5173\u8054\u672c\u6218\u7565\u7684\u8425\u9500\u6d3b\u52a8",
  noCampaigns: "\u5c1a\u672a\u5173\u8054\u8425\u9500\u6d3b\u52a8",
  noPlanMarkets: "\u5c1a\u672a\u9009\u62e9\u76ee\u6807\u5e02\u573a",
  chooseMarkets: "\u9009\u62e9\u76ee\u6807\u5e02\u573a",
  validationScope: "\u5546\u673a\u50a8\u5907\u6309\u5f53\u524d\u5728\u8c08\u91d1\u989d\u8ba1\u7b97\uff1b\u6210\u4ea4\u989d\u662f\u8be5\u7248\u6218\u7565\u5173\u8054\u5546\u673a\u7684\u7d2f\u8ba1\u8d62\u5355\u91d1\u989d\uff0c\u4e0d\u9650\u6267\u884c\u65e5\u671f\u3002\u4e0d\u540c\u5e01\u79cd\u5206\u522b\u7edf\u8ba1\u3002",
  pipeline: "\u5f00\u653e\u5546\u673a\u50a8\u5907",
  won: "\u7d2f\u8ba1\u6210\u4ea4",
  winRate: "\u8d62\u7387",
  noDeals: "\u5c1a\u65e0\u660e\u786e\u5f52\u56e0\u7684\u5546\u673a",
  noDealsWhy: "\u53ea\u7edf\u8ba1\u5df2\u5173\u8054\u5230\u672c\u6218\u7565\u7684\u6d3b\u52a8\u548c\u5546\u673a\uff0c\u4ec5\u5ba2\u6237\u5339\u914d\u4e0d\u8ba1\u5165\u3002",
  resultsPartial: "\u7edf\u8ba1\u53ef\u80fd\u4e0d\u5b8c\u6574",
  currency: "\u5e01\u79cd",
  strategy: "\u6218\u7565",
  sample: "\u8d62\u5355 / \u4e22\u5355",
  conflict: "\u5f52\u56e0\u94fe\u51b2\u7a81\uff0c\u5df2\u4ece\u91d1\u989d\u4e2d\u6392\u9664",
  unpriced: "\u6761\u5546\u673a\u672a\u586b\u5199\u91d1\u989d",
  closed: "\u5173\u95ed",
  back: "\u8fd4\u56de\u6218\u7565\u603b\u89c8",
  checkWhy: "\u6839\u636e\u5f53\u524d\u53ef\u8bfb\u53d6\u6570\u636e\u68c0\u67e5\u65b9\u5411\u3001\u5e02\u573a\u5b9a\u4e49\u53ca\u6267\u884c\u8854\u63a5",
  checkIncomplete: "\u90e8\u5206\u6570\u636e\u6682\u4e0d\u53ef\u8bfb\u53d6\uff0c\u76f8\u5173\u68c0\u67e5\u672a\u6267\u884c",
  compareDimension: "\u6bd4\u8f83\u9879\u76ee",
  cancelCompare: "\u53d6\u6d88\u5bf9\u6bd4",
  compareSelected: (count: number) => `\u5f00\u59cb\u5bf9\u6bd4 (${count})`,
  notProvided: "\u672a\u586b\u5199",
  compare: "\u6bd4\u8f83\u5e02\u573a",
  compareWhy: "\u6bd4\u8f83\u5ba2\u6237\u6761\u4ef6\u4e0e\u73b0\u6709\u8986\u76d6\uff1b\u91cd\u53e0\u5ba2\u6237\u4e0d\u610f\u5473\u7740\u4e24\u4e2a\u5e02\u573a\u4e92\u65a5",
  compareLimit: "\u9009\u62e9 2\u20133 \u4e2a\u5e02\u573a\u8fdb\u884c\u6bd4\u8f83",
  readOnly: "\u67e5\u770b\u8be6\u60c5",
  shelvedMarkets: "\u6682\u505c\u4e0e\u9000\u5f79\u5e02\u573a",
  allCustomers: "\u5168\u90e8\u5019\u9009",
  priority: "\u6392\u5e8f",
  dataAt: "\u6570\u636e\u622a\u6b62",
  results: "\u4e1a\u52a1\u7ed3\u679c",
  legacyObjective: "\u76ee\u6807\u8bf4\u660e",
  noSelection: "\u8bf7\u9009\u62e9\u6218\u7565",
} as const;

export const ACCOUNT_REGISTRATION_TEXT = {
  quickReadyEdit: "\u8d44\u6599\u5df2\u6574\u7406\uff0c\u53ef\u4fee\u6539\u540e\u4fdd\u5b58\u3002",
  quickFill: "\u8865\u5168\u8d44\u6599",
  quickHint: "\u8f93\u5165\u516c\u53f8\u540d\u79f0\u6216\u4e00\u53e5\u8bdd\uff0c\u6211\u4f1a\u628a\u8d44\u6599\u586b\u8fdb\u8868\u5355\u3002\u67e5\u4e0d\u5230\u7684\u53ef\u4ee5\u7559\u7a7a\u3002",
  quickPending: "\u6b63\u5728\u8865\u5168\u8d44\u6599\uff0c\u4f60\u53ef\u4ee5\u7ee7\u7eed\u4fee\u6539\u6216\u76f4\u63a5\u521b\u5efa\u3002",
  quickPendingEdit: "\u6b63\u5728\u8865\u5168\u8d44\u6599\uff0c\u4f60\u53ef\u4ee5\u7ee7\u7eed\u4fee\u6539\u6216\u76f4\u63a5\u4fdd\u5b58\u3002",
  quickReady: "\u8d44\u6599\u5df2\u6574\u7406\uff0c\u53ef\u4fee\u6539\u540e\u76f4\u63a5\u521b\u5efa\u3002",
  quickPartial: "\u5df2\u4fdd\u7559\u73b0\u6709\u8d44\u6599\uff0c\u5176\u4ed6\u4fe1\u606f\u53ef\u4ee5\u7a0d\u540e\u8865\u5145\u3002",
  quickCreate: "\u521b\u5efa\u5ba2\u6237",
  quickExtra: "\u66f4\u591a\u8bbe\u7f6e\uff08\u9009\u586b\uff09",
  quickPlaceholder: "\u4f8b\u5982\uff1a\u589e\u52a0\u897f\u5b89\u4e2d\u7b56\u6d4b\u7ed8\uff0c\u57fa\u672c\u8d44\u6599\u5e2e\u6211\u67e5\u8be2",
  quickSource: "\u8d44\u6599\u6765\u6e90",

  researchSource: (index: number) => `\u67e5\u8be2\u6765\u6e90 ${index}`,
  assistBegin: "\u5f00\u59cb\u586b\u5199",
  dockPlaceholder: "\u7ee7\u7eed\u8865\u5145\u5ba2\u6237\u8d44\u6599\uff0c\u6216\u544a\u8bc9\u6211\u9700\u8981\u8c03\u6574\u4ec0\u4e48",
  dockWelcome: "\u544a\u8bc9\u6211\u5ba2\u6237\u540d\u79f0\u548c\u4e1a\u52a1\u5b9a\u4f4d\uff0c\u6211\u4f1a\u5e2e\u4f60\u6574\u7406\u8d44\u6599\u3001\u5173\u8054\u5df2\u6709\u4e0a\u4e0b\u7ea7\uff0c\u5e76\u628a\u5f85\u786e\u8ba4\u4fe1\u606f\u586b\u5165\u5de6\u4fa7\u8868\u5355\u3002",

  hierarchyHelp: "\u53ef\u5173\u8054\u5f53\u524d\u5de5\u4f5c\u533a\u5df2\u767b\u8bb0\u7684\u4e0a\u7ea7\u548c\u4e0b\u7ea7\u5ba2\u6237\u3002\u667a\u80fd\u5339\u914d\u7684\u5173\u7cfb\u5148\u586b\u5165\u8349\u7a3f\uff0c\u786e\u8ba4\u767b\u8bb0\u540e\u4e00\u8d77\u4fdd\u5b58\u3002\u4e0b\u7ea7\u5df2\u6709\u4e0a\u7ea7\u65f6\u4f1a\u663e\u793a\u539f\u5f52\u5c5e\uff0c\u8bf7\u786e\u8ba4\u662f\u5426\u8c03\u6574\u3002",
  searchAccounts: "\u641c\u7d22\u5ba2\u6237\u540d\u79f0\u6216\u7f16\u53f7",
  noAccountMatches: "\u672a\u627e\u5230\u5ba2\u6237",
  currentParent: "\u5f53\u524d\u4e0a\u7ea7",
  registeredParent: "\u5df2\u6709\u4e0a\u7ea7",
  addSubsidiary: "\u5173\u8054\u4e0b\u7ea7",
  accountsUnavailable: "\u5ba2\u6237\u6e05\u5355\u6682\u4e0d\u53ef\u7528\uff0c\u8bf7\u7a0d\u540e\u5237\u65b0",
  existingCustomer: "\u5ba2\u6237\u5df2\u767b\u8bb0",
  noSubsidiaries: "\u6682\u65e0",
  relationNotRegistered: "\u5c1a\u672a\u767b\u8bb0\uff0c\u6682\u672a\u5173\u8054",
  relationChoose: "\u8bf7\u9009\u62e9\u5bf9\u5e94\u5ba2\u6237",
  relationConflict: "\u8bf7\u786e\u8ba4\u5f52\u5c5e",
  chooseAccount: "\u9009\u62e9\u5ba2\u6237",
  confirmRelation: "\u786e\u8ba4\u5173\u8054",
  moveFrom: (name: string) => `\u539f\u4e0a\u7ea7\uff1a${name}\uff0c\u767b\u8bb0\u540e\u8c03\u6574`,

  assistUnavailable: "\u667a\u80fd\u52a9\u624b\u6682\u4e0d\u53ef\u7528\u3002\u53ef\u7ee7\u7eed\u586b\u5199\u4e0b\u65b9\u8868\u5355\uff0c\u5df2\u586b\u8d44\u6599\u4f1a\u4fdd\u7559\u3002",
  "assistTitle": "\u5ba2\u6237\u767b\u8bb0\u52a9\u624b",
  "assistHint": "\u5ba2\u6237\u540d\u79f0\u4e0e\u5b9a\u4f4d",
  "assistPlaceholder": "\u4f8b\u5982\uff1a\u676d\u5dde\u67d0\u67d0\u96f6\u552e\u6709\u9650\u516c\u53f8\uff0c\u4f4d\u4e8e\u6d59\u6c5f\uff0c\u4e3b\u8425\u8fde\u9501\u4fbf\u5229\u5e97\uff0c200 \u540d\u5458\u5de5\uff0c\u5173\u952e\u7ea7\u5ba2\u6237\u3002",
  "assistStart": "\u667a\u80fd\u586b\u5199",
  "assistSend": "\u53d1\u9001\u8865\u5145",
  "assistRetry": "\u91cd\u65b0\u6574\u7406",
  "assistPending": "\u6b63\u5728\u6574\u7406\u5ba2\u6237\u8d44\u6599\u2026",
  "assistMessage": "\u8865\u5145\u4fe1\u606f",
  "assistDenied": "\u5f53\u524d\u8d26\u53f7\u6682\u4e0d\u80fd\u4f7f\u7528\u667a\u80fd\u586b\u5199\uff0c\u53ef\u76f4\u63a5\u586b\u5199\u4e0b\u65b9\u8868\u5355\u3002",
  "assistInvalid": "\u8bf7\u8865\u5145\u4e00\u6bb5\u5ba2\u6237\u4fe1\u606f\uff0c\u6700\u591a 4000 \u5b57\u3002",
  "assistInvalidDraft": "\u8fd9\u6b21\u672a\u80fd\u6574\u7406\u51fa\u53ef\u9760\u4fe1\u606f\uff0c\u8868\u5355\u5185\u5bb9\u5df2\u4fdd\u7559\u3002\u8bf7\u8865\u5145\u6216\u91cd\u65b0\u6574\u7406\u3002",
  "assistUpdated": "\u5df2\u66f4\u65b0\u5b57\u6bb5",
  "assistNoChanges": "\u672c\u6b21\u672a\u4fee\u6539\u8868\u5355\u8d44\u6599\u3002",
  "assistSimilar": "\u53d1\u73b0\u76f8\u4f3c\u5ba2\u6237",
  "assistHelp": "\u53ef\u6309\u4f60\u7684\u8981\u6c42\u67e5\u8be2\u4f01\u4e1a\u516c\u5f00\u8d44\u6599\uff0c\u9644\u6765\u6e90\u4f9b\u6838\u5bf9\uff1b\u67e5\u8be2\u670d\u52a1\u6682\u4e0d\u53ef\u7528\u65f6\u4f1a\u8bf4\u660e\u3002\u5bf9\u8bdd\u63d0\u4f9b\u7ebf\u7d22\uff0c\u5148\u6309\u67e5\u8be2\u8d44\u6599\u586b\u5168\u8349\u7a3f\uff0c\u518d\u7531\u4f60\u4fee\u6b63\uff1b\u540e\u7eed\u624b\u52a8\u4fee\u6539\u4f1a\u4fdd\u7559\uff0c\u9500\u552e\u76ee\u6807\u3001\u5468\u671f\u4e0e\u5ba2\u6237\u7ea7\u522b\u7531\u4f60\u786e\u8ba4\u3002\u5ba2\u6237\u5b9a\u4f4d\u4f1a\u5339\u914d\u7cfb\u7edf\u5df2\u6709\u884c\u4e1a\u548c\u7ec6\u5206\u5e02\u573a\u3002\u53ef\u4ee5\u7ee7\u7eed\u5bf9\u8bdd\u8865\u5145\uff0c\u4e5f\u53ef\u4ee5\u76f4\u63a5\u4fee\u6539\u8868\u5355\u3002\u6218\u7565\u7ea7\u5ba2\u6237\u9700\u586b\u5199\u76ee\u6807\u91d1\u989d\uff1b\u5176\u4ed6\u975e\u5fc5\u586b\u8d44\u6599\u53ef\u4ee5\u6682\u7559\u7a7a\u3002\u70b9\u51fb\u786e\u8ba4\u767b\u8bb0\u540e\u624d\u4fdd\u5b58\uff0c\u6210\u529f\u540e\u8fdb\u5165\u5ba2\u6237\u8be6\u60c5\u3002 \u5df2\u767b\u8bb0\u7684\u4e0a\u4e0b\u7ea7\u5ba2\u6237\u53ef\u81ea\u52a8\u5339\u914d\uff1b\u91cd\u540d\u6216\u5f52\u5c5e\u51b2\u7a81\u9700\u786e\u8ba4\uff0c\u6240\u6709\u5173\u7cfb\u5728\u6838\u5bf9\u540e\u4e00\u8d77\u4fdd\u5b58\u3002 \u9875\u9762\u9876\u90e8\u4e0e\u53f3\u4fa7\u52a9\u624b\u5171\u7528\u4e00\u4efd\u5ba2\u6237\u8349\u7a3f\u548c\u5bf9\u8bdd\uff0c\u4efb\u4e00\u5904\u8865\u5145\u90fd\u540c\u6b65\u5230\u8868\u5355\u3002\u6536\u8d77\u53f3\u4fa7\u4ecd\u53ef\u7ee7\u7eed\u586b\u5199\uff0c\u6838\u5bf9\u767b\u8bb0\u540e\u624d\u4fdd\u5b58\u3002",
  saveRefusedTitle: "\u767b\u8bb0\u672a\u5b8c\u6210",
  saveRefusedHelp: "\u8d44\u6599\u5df2\u4fdd\u7559\uff0c\u8bf7\u6839\u636e\u63d0\u793a\u8c03\u6574\u540e\u518d\u786e\u8ba4\u767b\u8bb0\u3002",
  saveUnknownTitle: "\u767b\u8bb0\u7ed3\u679c\u5f85\u6838\u5bf9",
  saveUnknownHelp: "\u6682\u672a\u6536\u5230\u4fdd\u5b58\u6210\u529f\u786e\u8ba4\uff0c\u8d44\u6599\u5df2\u4fdd\u7559\u3002\u70b9\u51fb\u201c\u6838\u5bf9\u5e76\u5b8c\u6210\u767b\u8bb0\u201d\u7ee7\u7eed\u672c\u6b21\u767b\u8bb0\u3002",
  checkSaveSubmit: "\u6838\u5bf9\u5e76\u5b8c\u6210\u767b\u8bb0",
  ordinaryUnknownHelp: "\u8bf7\u4fdd\u6301\u5f53\u524d\u9875\u9762\u548c\u8d44\u6599\uff0c\u5148\u5728\u5176\u4ed6\u9875\u9762\u6838\u5bf9\u5ba2\u6237\u6e05\u5355\u3002\u786e\u8ba4\u662f\u5426\u5df2\u7ecf\u767b\u8bb0\u524d\uff0c\u8bf7\u52ff\u518d\u6b21\u63d0\u4ea4\u6216\u53e6\u5efa\u5ba2\u6237\u3002",
  ordinaryRefusedHelp: "\u672c\u6b21\u5ba2\u6237\u767b\u8bb0\u672a\u5b8c\u6210\uff0c\u8bf7\u6838\u5bf9\u63d0\u793a\u3001\u5f53\u524d\u8d44\u6599\u4e0e\u6743\u9650\u3002",
  draftUnknownTitle: "\u8349\u7a3f\u540c\u6b65\u7ed3\u679c\u5c1a\u672a\u6838\u5b9e",
  draftUnknownHelp: "\u8bf7\u4fdd\u6301\u5f53\u524d\u9875\u9762\uff0c\u8fd4\u56de\u5c0f\u807f\u4efb\u52a1\u6838\u5bf9\u6700\u65b0\u8349\u7a3f\u540e\u518d\u7ee7\u7eed\u3002\u8fd9\u91cc\u540c\u6b65\u7684\u662f\u534f\u4f5c\u8349\u7a3f\uff0c\u5ba2\u6237\u767b\u8bb0\u4ecd\u9700\u53e6\u884c\u786e\u8ba4\u6267\u884c\u3002",
  draftRefusedTitle: "\u8349\u7a3f\u540c\u6b65\u672a\u5b8c\u6210",
  draftRefusedHelp: "\u8bf7\u4fdd\u7559\u5f53\u524d\u5185\u5bb9\uff0c\u6838\u5bf9\u4efb\u52a1\u72b6\u6001\u548c\u6743\u9650\u540e\u518d\u7ee7\u7eed\u540c\u6b65\u8349\u7a3f\u3002",
  confirmDraftTitle: "\u6838\u5bf9\u5ba2\u6237\u8349\u7a3f",
  confirmDraftSubmit: "\u540c\u6b65\u8349\u7a3f",
  confirmDraftHelp: "\u672c\u6b21\u53ea\u5c06\u6838\u5bf9\u540e\u7684\u8d44\u6599\u540c\u6b65\u5230\u5c0f\u807f\u4efb\u52a1\u8349\u7a3f\uff1b\u540e\u7eed\u7531\u4f60\u786e\u8ba4\u6267\u884c\u5ba2\u6237\u767b\u8bb0\u3002",
  "confirmTitle": "\u786e\u8ba4\u5ba2\u6237\u8d44\u6599",
  "confirmSubmit": "\u786e\u8ba4\u767b\u8bb0",
  "confirmEdit": "\u7ee7\u7eed\u4fee\u6539",
  "confirmHelp": "\u786e\u8ba4\u540e\u5c06\u521b\u5efa\u5ba2\u6237\u5e76\u5206\u914d\u7f16\u53f7\uff0c\u4f60\u662f\u9ed8\u8ba4\u8d1f\u8d23\u4eba\u3002\u672a\u586b\u5199\u7684\u975e\u5fc5\u586b\u8d44\u6599\u53ef\u7a0d\u540e\u8865\u5145\u3002",
  "reviewSubmit": "\u6838\u5bf9\u767b\u8bb0",
  "notProvided": "\u672a\u586b\u5199",
  "numberAuto": "\u81ea\u52a8\u751f\u6210",
  "createHelp": "\u5148\u63d0\u4f9b\u5ba2\u6237\u540d\u79f0\u4e0e\u5b9a\u4f4d\uff0c\u8ba9\u52a9\u624b\u6574\u7406\u8d44\u6599\uff1b\u4e5f\u53ef\u76f4\u63a5\u586b\u5199\u3002\u57fa\u7840\u8d44\u6599\u4ec5\u5ba2\u6237\u540d\u79f0\u5fc5\u586b\uff1b\u6218\u7565\u5ba2\u6237\u8fd8\u9700\u7ecf\u8425\u76ee\u6807\u3002\u786e\u8ba4\u767b\u8bb0\u540e\u624d\u521b\u5efa\uff0c\u7f16\u53f7\u81ea\u52a8\u751f\u6210\uff0c\u5f53\u524d\u7528\u6237\u4e3a\u9ed8\u8ba4\u8d1f\u8d23\u4eba\u3002"
} as const;

export const SEGMENT_FORM_TEXT = {
  tooLong: (limit: number) => "\u6700\u591a" + limit + "\u5b57\uff0c\u8bf7\u7cbe\u7b80\u540e\u4fdd\u5b58\u3002",
  "chooseOfferings": "\u9009\u62e9\u5173\u8054",
  "manageOfferings": "\u8c03\u6574\u5173\u8054",
  "basic": "\u57fa\u672c\u4fe1\u606f",
  "conditions": "\u5ba2\u7fa4\u6761\u4ef6",
  "insights": "\u9700\u6c42\u91c7\u8d2d",
  "offerings": "\u5173\u8054\u4ea7\u54c1\u65b9\u6848",
  "code": "\u7cfb\u7edf\u5728\u4fdd\u5b58\u65f6\u81ea\u52a8\u5206\u914d\u7f16\u53f7\u3002",
  "name": "\u5e02\u573a\u540d\u79f0",
  "priority": "\u663e\u793a\u6392\u5e8f",
  "status": "\u4f7f\u7528\u72b6\u6001",
  "statusLabels": {
    "active": "\u542f\u7528",
    "paused": "\u6682\u505c",
    "retired": "\u9000\u5f79"
  },
  "industries": "\u6240\u5c5e\u884c\u4e1a",
  "regions": "\u9500\u552e\u533a\u57df",
  "sizes": "\u5ba2\u6237\u89c4\u6a21",
  "needSummary": "\u5171\u6027\u9700\u6c42",
  "customerNeed": "\u5ba2\u6237\u75db\u70b9",
  "buyingScenario": "\u91c7\u8d2d\u573a\u666f",
  "expectedOutcome": "\u671f\u671b\u6539\u5584",
  "entryBarrier": "\u8fdb\u5165\u95e8\u69db",
  "assist": "\u667a\u80fd\u586b\u5199",
  "begin": "\u667a\u80fd\u586b\u5199",
  "send": "\u7ee7\u7eed\u5b8c\u5584",
  "retry": "\u91cd\u65b0\u5c1d\u8bd5",
  "save": "\u4fdd\u5b58\u5e02\u573a",
  "cancel": "\u53d6\u6d88",
  "pickMany": "\u8bf7\u9009\u62e9\uff0c\u53ef\u591a\u9009",
  "search": "\u641c\u7d22\u9009\u9879",
  "empty": "\u6ca1\u6709\u5339\u914d\u9009\u9879",
  "remove": "\u79fb\u9664",
  "notLimited": "\u4e0d\u9650\uff0c\u53ef\u591a\u9009",
  "noneSelected": "\u5c1a\u672a\u5173\u8054\u4ea7\u54c1\u65b9\u6848",
  "selectOfferings": "\u9009\u62e9\u4ea7\u54c1\u6216\u65b9\u6848\uff0c\u53ef\u591a\u9009",
  "conditionRule": "\u540c\u4e00\u6761\u4ef6\u9009\u4e2d\u4efb\u610f\u4e00\u9879\u5373\u53ef\uff1b\u4e0d\u540c\u6761\u4ef6\u9700\u8981\u540c\u65f6\u7b26\u5408\u3002",
  "noConditions": "\u672a\u8bbe\u7f6e\u5ba2\u7fa4\u6761\u4ef6\uff0c\u6682\u4e0d\u81ea\u52a8\u5339\u914d\u5ba2\u6237\u3002",
  "assistExample": "\u4f8b\u5982\uff1a\u534e\u4e1c\u5730\u533a\u7684\u4e2d\u578b\u8fde\u9501\u96f6\u552e\u4f01\u4e1a\uff0c\u5e93\u5b58\u4e0d\u540c\u6b65\uff0c\u51c6\u5907\u66ff\u6362\u95e8\u5e97\u7cfb\u7edf\uff0c\u5e2e\u6211\u5b8c\u5584\u5ba2\u7fa4\u3001\u75db\u70b9\u53ca\u9002\u5408\u7684\u4ea7\u54c1\u65b9\u6848",
  "assistWelcome": "\u8bf4\u8bf4\u4f60\u60f3\u670d\u52a1\u54ea\u7c7b\u5ba2\u6237\u3001\u9047\u5230\u4ec0\u4e48\u95ee\u9898\uff0c\u6211\u4f1a\u6574\u7406\u5e76\u586b\u5199\u5230\u5de6\u4fa7\u8868\u5355\u3002\u4f60\u53ef\u4ee5\u7ee7\u7eed\u8865\u5145\uff0c\u4e5f\u53ef\u4ee5\u76f4\u63a5\u4fee\u6539\uff1b\u70b9\u51fb\u4fdd\u5b58\u540e\u624d\u4f1a\u767b\u8bb0\u3002",
  "assistTask": "\u7ec6\u5206\u5e02\u573a\u586b\u5199",
  "assistDenied": "\u5f53\u524d\u8d26\u53f7\u6682\u4e0d\u80fd\u4f7f\u7528\u667a\u80fd\u586b\u5199\uff0c\u53ef\u4ee5\u76f4\u63a5\u586b\u5199\u8868\u5355\u3002",
  "assistUpdated": "\u5df2\u66f4\u65b0\u8349\u7a3f\uff0c\u8bf7\u67e5\u770b\u8868\u5355\uff1b\u786e\u8ba4\u540e\u70b9\u51fb\u4fdd\u5b58\u3002",
  "assistNoChange": "\u672c\u8f6e\u672a\u65b0\u589e\u586b\u5199\u5185\u5bb9\uff0c\u53ef\u8865\u5145\u5ba2\u7fa4\u6216\u4ea7\u54c1\u65b9\u5411\u540e\u7ee7\u7eed\u3002",
  "changed": "\u672c\u6b21\u5df2\u586b",
  "pending": "\u6b63\u5728\u5206\u6790\u5e76\u586b\u5199\u2026",
  "codeConflict": "\u8fd9\u4e2a\u7f16\u53f7\u5df2\u88ab\u4f7f\u7528\uff0c\u8bf7\u6362\u4e00\u4e2a\u7f16\u53f7\u3002",
  "help": {
    "code": "\u5e02\u573a\u7684\u552f\u4e00\u7f16\u53f7\uff0c\u5df2\u4e3a\u65b0\u5e02\u573a\u9884\u586b\uff0c\u53ef\u5728\u4fdd\u5b58\u524d\u8c03\u6574\uff1b\u4fdd\u5b58\u540e\u4e0d\u53ef\u4fee\u6539\u3002",
    "name": "\u7528\u201c\u54ea\u7c7b\u5ba2\u6237\uff0b\u6838\u5fc3\u7279\u5f81\u201d\u547d\u540d\uff0c\u5efa\u8bae30\u5b57\u4ee5\u5185\uff0c\u6700\u591a50\u5b57\uff0c\u4f8b\u5982\u201c\u6d4b\u7ed8GIS\u5e73\u53f0\u4e0e\u7cfb\u7edf\u96c6\u6210\u5546\u201d\u3002\u80cc\u666f\u548c\u4e1a\u52a1\u8bf4\u660e\u5199\u5165\u9700\u6c42\u5b57\u6bb5\u3002",
    "priority": "\u63a7\u5236\u6e05\u5355\u7684\u5c55\u793a\u987a\u5e8f\uff0c\u6570\u5b57\u8d8a\u5c0f\u8d8a\u9760\u524d\uff1b\u9ed8\u8ba4 0 \u5373\u53ef\uff0c\u4e0d\u4ee3\u8868\u5ba2\u6237\u4ef7\u503c\u6216\u6218\u7565\u4f18\u5148\u7ea7\u3002",
    "status": "\u542f\u7528\uff1a\u53ef\u52a0\u5165\u6218\u7565\uff1b\u6682\u505c\uff1a\u6682\u4e0d\u4f5c\u4e3a\u65b0\u589e\u76ee\u6807\uff1b\u9000\u5f79\uff1a\u4fdd\u7559\u5386\u53f2\uff0c\u505c\u6b62\u4f7f\u7528\u3002",
    "industries": "\u4ece\u5ba2\u6237\u884c\u4e1a\u5206\u7c7b\u4e2d\u591a\u9009\uff1b\u4e0d\u9009\u4ee3\u8868\u4e0d\u9650\u5236\u884c\u4e1a\u3002\u7ec6\u5206\u5e02\u573a\u53ef\u4ee5\u540c\u65f6\u8986\u76d6\u591a\u4e2a\u884c\u4e1a\u3002",
    "regions": "\u6309\u914d\u7f6e\u7ba1\u7406\u4e2d\u7684\u9500\u552e\u533a\u57df\u591a\u9009\uff0c\u4f8b\u5982\u4e1c\u90e8\u533a\u57df\uff1b\u4e0d\u662f\u7ec4\u7ec7\u90e8\u95e8\uff0c\u4e5f\u4e0d\u662f\u7701\u4efd\u3002\u672a\u9009\u4ee3\u8868\u4e0d\u9650\u533a\u57df\u3002",
    "sizes": "\u4ece\u5ba2\u6237\u89c4\u6a21\u5206\u7c7b\u4e2d\u591a\u9009\uff0c\u4f8b\u5982\u4e2d\u578b\u4f01\u4e1a\uff1b\u672a\u9009\u4ee3\u8868\u4e0d\u9650\u89c4\u6a21\uff0c\u6309\u5ba2\u6237\u767b\u8bb0\u7684\u89c4\u6a21\u5206\u7c7b\u5339\u914d\u3002",
    "needSummary": "\u7528\u4e00\u53e5\u8bdd\u6982\u62ec\u8fd9\u7c7b\u5ba2\u6237\u5171\u540c\u7684\u95ee\u9898\u4e0e\u671f\u671b\u4ef7\u503c\uff0c\u5efa\u8bae30\u201350\u5b57\uff0c\u6700\u591a60\u5b57\u3002\u5c55\u793a\u5728\u9700\u6c42\u91c7\u8d2d\u9996\u884c\u3001\u5361\u7247\u548c\u6e05\u5355\u4e2d\uff1b\u8be6\u7ec6\u5206\u6790\u4fdd\u7559\u5728\u5ba2\u6237\u75db\u70b9\u7b49\u5b57\u6bb5\u3002",
    "customerNeed": "\u5ba2\u6237\u73b0\u5728\u9047\u5230\u4ec0\u4e48\u56f0\u96be\uff0c\u7ed9\u4e1a\u52a1\u9020\u6210\u4ec0\u4e48\u5f71\u54cd\uff1f\u5199\u4e00\u4e24\u53e5\u5177\u4f53\u95ee\u9898\u5373\u53ef\u3002",
    "buyingScenario": "\u4ec0\u4e48\u65f6\u5019\u4f1a\u4e70\u3001\u8c01\u53c2\u4e0e\u51b3\u5b9a\uff1f\u4f8b\u5982\u5f00\u65b0\u5e97\u6216\u66f4\u6362\u65e7\u7cfb\u7edf\u65f6\uff0c\u7531\u8fd0\u8425\u4e0e IT \u5171\u540c\u8bc4\u4f30\u3002",
    "expectedOutcome": "\u5ba2\u6237\u5e0c\u671b\u5f97\u5230\u4ec0\u4e48\u6539\u5584\uff1f\u4f8b\u5982\u51cf\u5c11\u7f3a\u8d27\u548c\u4eba\u5de5\u5bf9\u8d26\uff1b\u6ca1\u6709\u4f9d\u636e\u65f6\u4e0d\u7528\u7f16\u767e\u5206\u6bd4\u3002",
    "entryBarrier": "\u8fdb\u5165\u8fd9\u4e2a\u5e02\u573a\u5fc5\u987b\u6ee1\u8db3\u4ec0\u4e48\u6761\u4ef6\uff1f\u4f8b\u5982\u9700\u8981\u5bf9\u63a5 ERP\u3001\u5148\u8bd5\u70b9\u6216\u53d6\u5f97\u8d44\u8d28\uff1b\u6ca1\u6709\u53ef\u7559\u7a7a\u3002",
    "offerings": "\u53ef\u4ee5\u5173\u8054\u591a\u4e2a\u4ea7\u54c1\u548c\u591a\u4e2a\u89e3\u51b3\u65b9\u6848\uff0c\u56fe\u6807\u533a\u5206\u7c7b\u578b\u3002\u52a0\u5165\u6218\u7565\u65f6\u5e26\u5165\u5f53\u524d\u542f\u7528\u6761\u76ee\uff1b\u6218\u7565\u4e2d\u4ecd\u53ef\u72ec\u7acb\u8c03\u6574\u3002",
    "assist": "\u8f93\u5165\u76ee\u6807\u5ba2\u7fa4\u3001\u4e1a\u52a1\u95ee\u9898\u6216\u4ea7\u54c1\u65b9\u5411\uff0c\u52a9\u624b\u4f1a\u7ed3\u5408\u73b0\u6709\u9009\u9879\u6574\u7406\u8349\u7a3f\uff0c\u53ef\u7ee7\u7eed\u5bf9\u8bdd\u5b8c\u5584\u3002\u516c\u5f00\u884c\u4e1a\u8d44\u6599\u53ef\u8f85\u52a9\u7814\u7a76\uff0c\u5224\u65ad\u6027\u5185\u5bb9\u5148\u4f5c\u4e3a\u5f85\u9a8c\u8bc1\u5047\u8bbe\uff1b\u6700\u7ec8\u7531\u4f60\u4fee\u6b63\u5e76\u4fdd\u5b58\u3002"
  },
  "examples": {
    "code": "\u4f8b\u5982 MKT-20261117-001",
    "name": "\u4f8b\u5982 \u534e\u4e1c\u4e2d\u578b\u8fde\u9501\u96f6\u552e",
    "priority": "\u4f8b\u5982 0\uff0c\u8d8a\u5c0f\u8d8a\u9760\u524d",
    "needSummary": "\u4f8b\u5982 \u8ba9GIS\u5e73\u53f0\u66f4\u6613\u7528\uff0c\u7528\u53ef\u590d\u7528\u667a\u80fd\u4f53\u51cf\u5c11\u91cd\u590d\u4f5c\u4e1a\uff0c\u517c\u5bb9\u73b0\u6709\u7cfb\u7edf",
    "customerNeed": "\u4f8b\u5982 \u5e93\u5b58\u4e0e\u7ebf\u4e0a\u8ba2\u5355\u4e0d\u540c\u6b65\uff0c\u5e38\u6709\u7f3a\u8d27\u548c\u79ef\u538b",
    "buyingScenario": "\u4f8b\u5982 \u5f00\u65b0\u5e97\u6216\u66ff\u6362\u65e7\u7cfb\u7edf\u65f6\uff0c\u7531\u8fd0\u8425\u4e0e IT \u5171\u540c\u8bc4\u4f30",
    "expectedOutcome": "\u4f8b\u5982 \u51cf\u5c11\u7f3a\u8d27\u548c\u4eba\u5de5\u5bf9\u8d26\uff0c\u5177\u4f53\u5e45\u5ea6\u5f85\u9a8c\u8bc1",
    "entryBarrier": "\u4f8b\u5982 \u5fc5\u987b\u5bf9\u63a5\u73b0\u6709 ERP\uff0c\u5148\u505a\u5355\u5e97\u8bd5\u70b9"
  }
} as const;

export const STRATEGY_HANDOFF_TEXT = {
  multiStrategyHelp: "\u53ef\u8de8\u591a\u4e2a\u6218\u7565\u9009\u62e9\u6307\u6807\uff0c\u5c55\u5f00\u540e\u8c03\u6574\u91d1\u989d\u3001\u627f\u63a5\u4eba\u548c\u8bf4\u660e\uff1b\u5e94\u7528\u9009\u62e9\u540e\u4ecd\u9700\u4fdd\u5b58\u89c4\u5212\u8349\u7a3f\u3002",
  applySelection: "\u5e94\u7528\u6240\u9009\u627f\u63a5",
  selectStrategy: "\u9009\u62e9\u6218\u7565",
  selectedSummary: (strategies: number, metrics: number) => `\u5df2\u9009 ${strategies} \u4efd\u6218\u7565 \u00b7 ${metrics} \u9879\u6307\u6807`,

  batchHint: "\u540c\u4e00\u6218\u7565\u7684\u591a\u4e2a\u76ee\u6807\u96c6\u4e2d\u627f\u63a5\uff0c\u5207\u6362\u6218\u7565\u4fdd\u7559\u672c\u6b21\u4fee\u6539",
  strategyCount: "\u4efd\u6218\u7565",
  expand: "\u5c55\u5f00\u6218\u7565\u627f\u63a5",
  collapse: "\u6536\u8d77\u6218\u7565\u627f\u63a5",
  expandLabel: "\u5c55\u5f00",
  collapseLabel: "\u6536\u8d77",
  removeLocked: "\u5df2\u6709\u7ed3\u6848\u5b63\u5ea6\u627f\u63a5\uff0c\u4e0d\u80fd\u79fb\u9664",
  pendingAllocation: "\u672a\u5206\u914d",
  regionalBreakdown: "\u672c\u533a\u5206\u89e3",
  confirmBreakdown: "\u786e\u5b9a\u5206\u89e3",
  noAllocations: "\u672c\u533a\u5c1a\u672a\u5206\u914d\uff0c\u53ef\u81ea\u52a8\u62c6\u89e3\u6216\u6dfb\u52a0\u5b63\u5ea6\u3002",
  closeDetails: "\u5173\u95ed",
  companyHelp: "\u9009\u62e9\u5df2\u53d1\u5e03\u6218\u7565\uff0c\u9010\u9879\u6838\u5b9a\u672c\u5e74\u5ea6\u627f\u8bfa\u4e0e\u8d1f\u8d23\u4eba\u3002\u8425\u6536\u6309\u540c\u5e01\u79cd\u627f\u63a5\u4efd\u989d\u5bf9\u7167\u5e74\u5ea6\u76ee\u6807\uff1b\u6e20\u9053\u4e0e\u6848\u4f8b\u6309\u6218\u7565\u5206\u522b\u5c55\u793a\uff0c\u4e0d\u5408\u6210\u516c\u53f8\u53bb\u91cd\u603b\u91cf\u3002\u516c\u53f8\u53d1\u5e03\u540e\uff0c\u518d\u6309\u5b63\u5ea6\u548c\u533a\u57df\u62c6\u89e3\u3002",
  acceptanceDetails: "\u627f\u63a5\u660e\u7ec6",
  editAllocation: "\u8c03\u6574\u5206\u89e3",
  addAllocation: "\u6dfb\u52a0\u5206\u914d",
  removeAllocation: "\u79fb\u9664\u5206\u914d",
  revenueTarget: "\u6536\u5165\u76ee\u6807",
  details: "\u5206\u914d\u660e\u7ec6",
  validation: "\u8bf7\u68c0\u67e5\u989d\u5ea6\u3001\u5468\u671f\u3001\u533a\u57df\uff0c\u627f\u63a5\u548c\u5206\u914d\u4e0d\u80fd\u8d85\u8fc7\u5bf9\u5e94\u76ee\u6807\u3002",

  "title": "\u7ecf\u8425\u9884\u671f",
  "help": "\u6218\u7565\u5148\u63d0\u51fa\u9884\u671f\uff0c\u9500\u552e\u89c4\u5212\u518d\u6838\u5b9a\u5177\u4f53\u76ee\u6807\u3002\u6536\u5165\u6309\u5df2\u6210\u4ea4\u5546\u673a\u91d1\u989d\u6838\u5bf9\uff0c\u6e20\u9053\u548c\u6807\u6746\u6309\u9010\u6761\u5151\u73b0\u51ed\u636e\u6838\u5bf9\u3002\u4e24\u4e2a\u7ef4\u5ea6\u7684\u989d\u5ea6\u4e0d\u91cd\u590d\u76f8\u52a0\u3002",
  "revenue": "\u9884\u671f\u6536\u5165",
  "channels": "\u6e20\u9053\u5efa\u8bbe",
  "reference_cases": "\u6807\u6746\u6848\u4f8b",
  "amount": "\u9884\u671f\u503c",
  "currency": "\u5e01\u79cd",
  "criterion": "\u5151\u73b0\u6807\u51c6",
  "criterionExample": "\u4f8b\u5982\uff1a\u5b8c\u6210\u7b7e\u7ea6\u5e76\u4ea7\u751f\u9996\u5355\u7684\u5408\u4f5c\u6e20\u9053",
  "empty": "\u5c1a\u672a\u8bbe\u5b9a\u7ecf\u8425\u9884\u671f",
  "handoff": "\u6218\u7565\u627f\u63a5",
  "accept": "\u627f\u63a5\u6218\u7565\u76ee\u6807",
  "accepted": "\u627f\u63a5\u76ee\u6807",
  "expected": "\u6218\u7565\u9884\u671f",
  "owner": "\u627f\u63a5\u4eba",
  "note": "\u627f\u63a5\u4f9d\u636e",
  "source": "\u6765\u6e90\u6218\u7565",
  "remove": "\u79fb\u9664\u627f\u63a5",
  "auto": "\u81ea\u52a8\u62c6\u89e3",
  "allocation": "\u5468\u671f\u4e0e\u533a\u57df",
  "period": "\u5468\u671f",
  "region": "\u9500\u552e\u533a\u57df",
  "value": "\u627f\u63a5\u503c",
  "save": "\u786e\u5b9a\u627f\u63a5",
  "cancel": "\u53d6\u6d88",
  "edit": "\u8c03\u6574\u627f\u63a5",
  "none": "\u5c1a\u672a\u627f\u63a5\u6218\u7565\u76ee\u6807",
  "choose": "\u8bf7\u9009\u62e9",
  "unallocated": "\u5f85\u5206\u914d",
  "allocated": "\u5df2\u5206\u914d",
  "actual": "\u5151\u73b0\u7ed3\u679c",
  "won": "\u6210\u4ea4\u989d",
  "verified": "\u5df2\u6838\u9a8c",
  "unknown": "\u6682\u4e0d\u53ef\u6838\u5bf9",
  "pending": "\u5f85\u627f\u63a5",
  "newVersion": "\u6218\u7565\u5df2\u6709\u65b0\u7248\u672c",
  "openPlan": "\u9500\u552e\u89c4\u5212",
  "openStrategy": "\u67e5\u770b\u6218\u7565",
  "openAttainment": "\u627f\u8bfa\u5151\u73b0",
  "count": "\u9879",
  "results": "\u5151\u73b0\u51ed\u636e",
  "record": "\u767b\u8bb0\u5151\u73b0",
  "date": "\u5151\u73b0\u65e5\u671f",
  "evidence": "\u51ed\u636e\u94fe\u63a5",
  "evidenceExample": "https://... \u5408\u4f5c\u7b7e\u7ea6\u6216\u6807\u6746\u9a8c\u6536\u8bb0\u5f55",
  "memo": "\u5151\u73b0\u8bf4\u660e",
  "revoke": "\u64a4\u9500\u8bb0\u5f55",
  "recorded": "\u5df2\u767b\u8bb0",
  "resultHelp": "\u6536\u5165\u4ec5\u7edf\u8ba1\u660e\u786e\u5f52\u5c5e\u6218\u7565\u3001\u5728\u6240\u9009\u5468\u671f\u5185\u6210\u4ea4\u7684\u5546\u673a\uff0c\u540c\u4e00\u5546\u673a\u53ea\u8ba1\u4e00\u6b21\u3002\u6e20\u9053\u3001\u6848\u4f8b\u6bcf\u4efd\u51ed\u636e\u8ba1\u4e00\u9879\uff1b\u9519\u8bef\u8bb0\u5f55\u53ef\u64a4\u9500\uff0c\u4fdd\u7559\u5386\u53f2\u3002",
  "sourceDenied": "\u65e0\u6743\u67e5\u770b\u6218\u7565\u4f9d\u636e",
  "annual": "\u5e74\u5ea6\u627f\u63a5",
  "actualBasis": "\u6210\u4ea4\u5546\u673a\u91d1\u989d",
  "current": "\u5f53\u524d\u7248\u672c",
  "allocationHelp": "\u81ea\u52a8\u62c6\u89e3\u6309\u533a\u57df\u6536\u5165\u76ee\u6807\u4e0e\u5b63\u5ea6\u8282\u594f\u5206\u914d\uff0c\u6574\u6570\u6307\u6807\u4fdd\u7559\u6574\u9879\u3002\u53ef\u4fee\u6b63\uff1b\u5f85\u5206\u914d\u989d\u5ea6\u4fdd\u7559\uff0c\u4e0d\u5f3a\u884c\u644a\u5e73\u3002",
  "noSources": "\u6682\u65e0\u53ef\u627f\u63a5\u7684\u6807\u51c6\u6218\u7565\u76ee\u6807",
  "capacity": "\u516c\u53f8\u76ee\u6807\u4f59\u989d",
  "quarter": "\u5b63\u5ea6",
  "recordSuccess": "\u5151\u73b0\u51ed\u636e\u5df2\u767b\u8bb0",
  "error": "\u64cd\u4f5c\u5931\u8d25\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5",
  "criterionRequired": "\u8bf7\u586b\u5199\u53ef\u6838\u9a8c\u7684\u5151\u73b0\u6807\u51c6",
  "updated": "\u6765\u6e90\u7248\u672c\u4fdd\u6301\u4e0d\u53d8\uff0c\u53ef\u5728\u8c03\u6574\u89c4\u5212\u65f6\u5bf9\u9f50\u65b0\u6218\u7565",
  "noEvidence": "\u5c1a\u65e0\u5151\u73b0\u51ed\u636e",
  "allocateFirst": "\u8bf7\u5148\u53d1\u5e03\u533a\u57df\u4e0e\u5468\u671f\u627f\u63a5\uff0c\u518d\u767b\u8bb0\u5151\u73b0",
  "planVersion": "\u89c4\u5212\u7248\u672c",
  "sourceVersion": "\u6218\u7565\u7248\u672c",
  "progress": "\u5151\u73b0\u8fdb\u5ea6"
} as const;

export const STRATEGY_RESULT_TEXT = {
  edit: "\u7f16\u8f91\u6218\u7565",
  "basic": "\u57fa\u672c\u4fe1\u606f",
  "value": "\u4ef7\u503c\u4e3b\u5f20",
  "positioning": "\u6218\u7565\u76ee\u6807",
  "goals": "\u91cf\u5316\u76ee\u6807",
  "addGoal": "\u6dfb\u52a0\u76ee\u6807",
  "name": "\u6307\u6807\u540d\u79f0",
  "baseline": "\u57fa\u7ebf\u503c",
  "target": "\u76ee\u6807\u503c",
  "unit": "\u8ba1\u91cf\u5355\u4f4d",
  "dueOn": "\u8fbe\u6210\u65f6\u95f4",
  "criterion": "\u63cf\u8ff0\u8981\u6c42",
  "custom": "\u81ea\u5b9a\u6307\u6807",
  "advanced": "\u9ad8\u7ea7\u8bbe\u7f6e",
  "filled": "\u5df2\u586b",
  "paths": "\u5b9e\u73b0\u8def\u5f84",
  "resources": "\u8d44\u6e90\u9884\u7b97",
  "peopleUnit": "\u4eba",
  "technologyUnit": "\u9879",
  "milestones": "\u9636\u6bb5\u91cc\u7a0b",
  "risks": "\u98ce\u9669\u5047\u8bbe",
  "people": "\u4eba\u529b\u6295\u5165",
  "funds": "\u8d44\u91d1\u6295\u5165",
  "technology": "\u6280\u672f\u6295\u5165",
  "peopleNote": "\u4eba\u5458\u8bf4\u660e",
  "fundsNote": "\u8d44\u91d1\u8bf4\u660e",
  "technologyNote": "\u6280\u672f\u8bf4\u660e",
  "stage": "\u9636\u6bb5\u540d\u79f0",
  "start": "\u5f00\u59cb\u65e5\u671f",
  "end": "\u7ed3\u675f\u65e5\u671f",
  "deliverable": "\u4ea4\u4ed8\u6210\u679c",
  "addStage": "\u6dfb\u52a0\u9636\u6bb5",
  "addRisk": "\u6dfb\u52a0\u6761\u76ee",
  "assumption": "\u5173\u952e\u5047\u8bbe",
  "risk": "\u4e1a\u52a1\u98ce\u9669",
  "description": "\u5177\u4f53\u63cf\u8ff0",
  "response": "\u5e94\u5bf9\u63aa\u65bd",
  "remove": "\u79fb\u9664\u6761\u76ee",
  "existing": "\u73b0\u6709",
  "new": "\u65b0\u589e",
  "unknown": "\u5f85\u786e\u8ba4",
  "marketAttribute": "\u5e02\u573a\u5c5e\u6027",
  "offeringAttribute": "\u4ea7\u54c1\u5c5e\u6027",
  "sizes": "\u5ba2\u6237\u89c4\u6a21",
  "unlimitedSize": "\u4e0d\u9650\u89c4\u6a21",
  "required": "\u8bf7\u8865\u9f50\u6b64\u9879",
  "invalid": "\u8bf7\u68c0\u67e5\u6570\u5b57\u3001\u65e5\u671f\u548c\u586b\u5199\u683c\u5f0f",
  "past": "\u8bf7\u9009\u62e9\u4eca\u5929\u6216\u4e4b\u540e\u7684\u65e5\u671f",
  "saveDraft": "\u4fdd\u5b58\u8349\u7a3f",
  "check": "\u68c0\u67e5\u6218\u7565",
  "cancel": "\u53d6\u6d88",
  "leave": "\u6709\u5c1a\u672a\u4fdd\u5b58\u7684\u4fee\u6539\uff0c\u662f\u5426\u79bb\u5f00\uff1f",
  "choose": "\u8bf7\u9009\u62e9",
  "dismiss": "\u5173\u95ed\u63d0\u793a",
  "never": "\u4e0d\u518d\u63d0\u793a",
  "warning": "\u6218\u7565\u7c7b\u578b\u4e0e\u5173\u8054\u5185\u5bb9\u53ef\u80fd\u4e0d\u4e00\u81f4\uff0c\u8bf7\u786e\u8ba4\u9009\u62e9\u662f\u5426\u7b26\u5408\u6218\u7565\u65b9\u5411\u3002",
  "new-market": "\u5173\u8054\u4e86\u65b0\u5e02\u573a",
  "new-product": "\u5173\u8054\u4e86\u65b0\u4ea7\u54c1\u6216\u65b9\u6848",
  "existing-market": "\u5173\u8054\u4e86\u73b0\u6709\u5e02\u573a",
  "existing-product": "\u5173\u8054\u4e86\u73b0\u6709\u4ea7\u54c1\u6216\u65b9\u6848",
  "help": "\u5148\u786e\u5b9a\u6218\u7565\u65b9\u5411\u548c\u76ee\u6807\uff0c\u518d\u5173\u8054\u5e02\u573a\u4e0e\u4ea7\u54c1\u65b9\u6848\u3002\u8349\u7a3f\u53ef\u4ee5\u9010\u6b65\u8865\u9f50\uff0c\u53d1\u5e03\u540e\u5f62\u6210\u7a33\u5b9a\u7248\u672c\uff1b\u9700\u8981\u8c03\u6574\u65f6\u5efa\u7acb\u4fee\u8ba2\u8349\u7a3f\u3002",
  "advancedHelp": "\u6309\u9700\u586b\u5199\u8d44\u6e90\u9884\u7b97\u4e0e\u9636\u6bb5\u91cc\u7a0b\u3002\u9636\u6bb5\u9009\u62e9\u8d77\u6b62\u65f6\u95f4\u548c\u8d1f\u8d23\u4eba\uff0c\u6298\u53e0\u540e\u4fdd\u7559\u5df2\u586b\u5185\u5bb9\u3002",
  "resourcesHelp": "\u4eba\u529b\u6309\u4eba\u6570\u586b\u5199\uff0c\u6280\u672f\u6309\u6295\u5165\u4e8b\u9879\u8ba1\u6570\uff0c\u8d44\u91d1\u6cbf\u7528\u5168\u5c40\u5e01\u79cd\uff1b\u6570\u91cf\u540e\u7edf\u4e00\u663e\u793a\u5355\u4f4d\u3002\u8bf4\u660e\u8fd9\u6761\u6218\u7565\u9700\u8981\u591a\u5c11\u4eba\u529b\u3001\u8d44\u91d1\u548c\u6280\u672f\u652f\u6301\u3002\u6570\u5b57\u586b\u5199\u6295\u5165\u91cf\uff0c\u8bf4\u660e\u586b\u5199\u7528\u9014\u3001\u4f30\u7b97\u4f9d\u636e\u548c\u9884\u7b97\u8fb9\u754c\uff1b\u8fd9\u4e9b\u662f\u6218\u7565\u6295\u5165\u8ba1\u5212\uff0c\u4e0d\u4ee3\u8868\u5df2\u53d1\u751f\u652f\u51fa\u3002\u8be6\u60c5\u9875\u53ea\u5c55\u793a\u4e24\u884c\u8bf4\u660e\uff0c\u70b9\u51fb\u5361\u7247\u53ef\u67e5\u770b\u5b8c\u6574\u5185\u5bb9\u3002",
  "milestonesHelp": "\u628a\u6218\u7565\u843d\u5730\u62c6\u6210\u53ef\u68c0\u67e5\u7684\u9636\u6bb5\uff0c\u4e3a\u6bcf\u4e2a\u9636\u6bb5\u586b\u5199\u540d\u79f0\u3001\u8d77\u6b62\u65e5\u671f\u3001\u8d1f\u8d23\u4eba\u548c\u4ea4\u4ed8\u6210\u679c\u3002\u7ed3\u675f\u65e5\u671f\u4e0d\u80fd\u65e9\u4e8e\u5f00\u59cb\u65e5\u671f\u3002\u8be6\u60c5\u9875\u6309\u5f00\u59cb\u65e5\u671f\u6392\u5217\uff0c\u4fbf\u4e8e\u6838\u5bf9\u8c01\u5728\u4ec0\u4e48\u65f6\u95f4\u4ea4\u4ed8\u4ec0\u4e48\u6210\u679c\u3002",
  "goalExample": "\u4f8b\u5982\uff1a\u65b0\u589e\u6218\u7565\u5ba2\u6237",
  "positioningExample": "\u4f8b\u5982\uff1a\u901a\u8fc7\u95e8\u5e97 POS \u66ff\u6362\u65b9\u6848\u6df1\u8015\u4e2d\u578b\u96f6\u552e\u5ba2\u6237",
  "criterionExample": "\u4f8b\u5982\uff1a\u5b8c\u6210\u7b7e\u7ea6\u4e14\u5df2\u6295\u5165\u4f7f\u7528",
  "noteExample": "\u4f8b\u5982\uff1a\u914d\u7f6e 2 \u540d\u884c\u4e1a\u987e\u95ee",
  "assist": "\u667a\u80fd\u586b\u5199",
  "assistTask": "\u534f\u52a9\u5236\u5b9a\u6218\u7565",
  "assistExample": "\u4f8b\u5982\uff1a2027 \u5e74\u6df1\u8015\u4e2d\u578b\u96f6\u552e\u5e02\u573a\uff0c\u4e3b\u63a8\u95e8\u5e97\u6570\u5b57\u5316\u65b9\u6848\uff0c\u9884\u671f\u6536\u5165 500 \u4e07\uff0c\u8bf7\u5b8c\u5584\u6218\u7565\u76ee\u6807\u548c\u843d\u5730\u5b89\u6392",
  "assistWelcome": "\u544a\u8bc9\u6211\u6218\u7565\u65b9\u5411\u3001\u76ee\u6807\u6216\u5ba2\u6237\u7fa4\uff0c\u6211\u4f1a\u7ed3\u5408\u5e02\u573a\u4e0e\u4ea7\u54c1\u65b9\u6848\u5b8c\u5584\u8349\u7a3f\uff0c\u586b\u5199\u540e\u4f9b\u4f60\u590d\u6838\u3002",
  "assistUpdated": "\u5df2\u56de\u586b\u8349\u7a3f\uff0c\u8bf7\u590d\u6838\u540e\u4fdd\u5b58\u3002",
  "assistError": "\u6682\u672a\u5b8c\u6210\u586b\u5199\uff0c\u8bf7\u91cd\u8bd5\u3002",
  "configValue": "\u4ef7\u503c\u4e3b\u5f20",
  "configPath": "\u5b9e\u73b0\u8def\u5f84",
  "add": "\u6dfb\u52a0\u9009\u9879",
  "save": "\u4fdd\u5b58\u914d\u7f6e",
  "enable": "\u542f\u7528",
  "disable": "\u505c\u7528",
  "configHelp": "\u7ef4\u62a4\u6218\u7565\u5236\u5b9a\u53ef\u9009\u7684\u4e1a\u52a1\u5206\u7c7b\u3002\u4fee\u6539\u914d\u7f6e\u4e0d\u6539\u53d8\u5df2\u53d1\u5e03\u7248\u672c\u3002",
  "configCode": "\u9009\u9879\u4ee3\u7801",
  "configName": "\u9009\u9879\u540d\u79f0",
  "count": "\u4e2a",
  "period": "\u6267\u884c\u5468\u671f",
  "revenue": "\u9884\u671f\u6536\u5165",
  "channels": "\u6e20\u9053\u5efa\u8bbe",
  "reference_cases": "\u6807\u6746\u6848\u4f8b",
  "untitled": "\u672a\u547d\u540d\u6307\u6807",
  "fullHelp": "\u5fc5\u586b\u5185\u5bb9\u5728\u53d1\u5e03\u524d\u68c0\u67e5\u3002\u52a9\u624b\u4f1a\u586b\u5165\u5efa\u8bae\uff0c\u4f60\u53ef\u4ee5\u4fee\u6b63\uff1b\u6536\u5165\u3001\u6e20\u9053\u4e0e\u6807\u6746\u6848\u4f8b\u53ef\u7531\u9500\u552e\u89c4\u5212\u627f\u63a5\u3002",
  "publishIncomplete": "\u8bf7\u5148\u7f16\u8f91\u8349\u7a3f\uff0c\u8865\u9f50\u6218\u7565\u7c7b\u578b\u3001\u4ef7\u503c\u4e3b\u5f20\u3001\u5b9a\u4f4d\u3001\u8d1f\u8d23\u4eba\u3001\u76ee\u6807\u548c\u76ee\u6807\u5e02\u573a\u540e\u518d\u53d1\u5e03\u3002",
  "dateRange": "\u8d77\u6b62\u65e5\u671f",
  "clear": "\u6e05\u7a7a\u65e5\u671f",
  "apply": "\u5e94\u7528\u65e5\u671f",
  "owner": "\u8d1f\u8d23\u4eba",
  "stageExample": "\u4f8b\u5982\uff1a\u5b8c\u6210\u9996\u6279\u5ba2\u6237\u8bd5\u70b9",
  "deliverableExample": "\u4f8b\u5982\uff1a3 \u5bb6\u8bd5\u70b9\u5ba2\u6237\u9a8c\u6536\u901a\u8fc7\uff0c\u5f62\u6210\u6807\u51c6\u4ea4\u4ed8\u65b9\u6848",
  "catalogNovelty": "\u4ea7\u54c1\u5c5e\u6027",
  "unmarked": "\u672a\u6807\u8bb0",
} as const;

export const DATE_RANGE_TEXT = {
  label: "\u8d77\u6b62\u65e5\u671f",
  start: "\u5f00\u59cb\u65e5\u671f",
  end: "\u7ed3\u675f\u65e5\u671f",
  clear: "\u6e05\u7a7a\u65e5\u671f",
  apply: "\u5e94\u7528\u65e5\u671f",
} as const;

export const STRATEGY_DETAIL_TEXT = {
  "customerUnit": "\u5bb6",
  "campaignUnit": "\u573a",
  "recordUnit": "\u9879",
  preview: "\u67e5\u770b\u8be6\u60c5",
  emptyGoals: "\u5c1a\u672a\u8bbe\u5b9a\u6218\u7565\u76ee\u6807",
  viewPlanning: "\u67e5\u770b\u89c4\u5212",
  viewCampaigns: "\u67e5\u770b\u6d3b\u52a8",
  goals: "\u6218\u7565\u76ee\u6807",
  order: "\u5e8f\u53f7",
  allRelated: "\u67e5\u770b\u5168\u90e8",
  collapse: "\u6536\u8d77\u6761\u76ee",
  handoffDetails: "\u627f\u63a5\u660e\u7ec6",
  relatedHelp: "\u5361\u7247\u5c55\u793a\u5173\u952e\u6458\u8981\uff1b\u70b9\u51fb\u5361\u7247\u5728\u4fa7\u680f\u67e5\u770b\u5b8c\u6574\u4fe1\u606f\uff0c\u70b9\u51fb\u540d\u79f0\u8fdb\u5165\u5bf9\u5e94\u6a21\u5757\u3002\u8d85\u8fc7\u4e09\u9879\u53ef\u5c55\u5f00\u6e05\u5355\u3002",
} as const;

export const SEGMENT_DETAIL_TEXT = {
  audience: "\u76ee\u6807\u5ba2\u7fa4",
  "help": "\u7ec6\u5206\u5e02\u573a\u5b9a\u4e49\u4e00\u7c7b\u503c\u5f97\u7ecf\u8425\u7684\u5ba2\u6237\u3002\u5148\u770b\u5ba2\u7fa4\u6761\u4ef6\u4e0e\u91c7\u8d2d\u9700\u6c42\uff0c\u518d\u770b\u53ef\u7528\u4ea7\u54c1\u65b9\u6848\u3001\u91c7\u7528\u6218\u7565\u548c\u5f53\u524d\u5ba2\u6237\u8986\u76d6\u3002\u9700\u8981\u8c03\u6574\u65f6\u70b9\u51fb\u201c\u7f16\u8f91\u5e02\u573a\u201d\u3002",
  "strategies": "\u5173\u8054\u6218\u7565",
  "strategyHelp": "\u5c55\u793a\u5f53\u524d\u53ef\u67e5\u770b\u3001\u660e\u786e\u91c7\u7528\u6b64\u5e02\u573a\u7684\u6218\u7565\u3002\u6218\u7565\u4e2d\u7684\u5e02\u573a\u6253\u6cd5\u548c\u4e3b\u63a8\u65b9\u6848\u72ec\u7acb\u7ef4\u62a4\uff1b\u4fee\u6539\u5e02\u573a\u5e93\u4e0d\u4f1a\u6539\u5199\u5df2\u53d1\u5e03\u6218\u7565\u3002",
  "noStrategies": "\u5c1a\u672a\u88ab\u6218\u7565\u91c7\u7528",
  "coverage": "\u5ba2\u6237\u8986\u76d6",
  "customerUnit": "\u5bb6",
  "recordUnit": "\u9879",
  "strategyUnit": "\u4efd",
  "openCustomer": "\u67e5\u770b\u5ba2\u6237",
  "coverageHelp": "\u5339\u914d\u5ba2\u6237\u7b26\u5408\u5f53\u524d\u5ba2\u7fa4\u6761\u4ef6\uff1b\u5df2\u5f52\u7c7b\u8868\u793a\u5ba2\u6237\u5df2\u660e\u786e\u5f52\u5c5e\u672c\u5e02\u573a\uff0c\u5373\u4f7f\u6761\u4ef6\u6709\u53d8\u5316\u4ecd\u4fdd\u7559\u5c55\u793a\u3002\u8d44\u6599\u4e0d\u8db3\u8868\u793a\u8fd8\u7f3a\u5c11\u5224\u65ad\u6761\u4ef6\u3002\u8fd9\u4e09\u9879\u53ef\u80fd\u91cd\u53e0\uff0c\u4e0d\u80fd\u76f8\u52a0\u3002\u672a\u8bbe\u7f6e\u5ba2\u7fa4\u6761\u4ef6\u65f6\u4e0d\u81ea\u52a8\u5339\u914d\u3002"
} as const;

export const FOCUS_TEXT = {
  removeFromPlan: "\u79fb\u51fa\u672c\u671f\u89c4\u5212",
  commitmentUnavailable: "\u76ee\u6807\u4e0e\u884c\u52a8\u6682\u65f6\u65e0\u6cd5\u8bfb\u53d6",
  noGlobalCustomers: "\u5c1a\u672a\u8bbe\u7f6e\u91cd\u70b9\u5ba2\u6237",
  globalNoCandidates: "\u6ca1\u6709\u53ef\u6dfb\u52a0\u7684\u5ba2\u6237",
  globalHelp: "\u91cd\u70b9\u5ba2\u6237\u662f\u5168\u5c40\u540d\u5355\uff0c\u65b0\u589e\u548c\u79fb\u51fa\u7acb\u5373\u5bf9\u5168\u5c40\u751f\u6548\u3002\u5e74\u5ea6\u76ee\u6807\u3001\u884c\u52a8\u4e0e\u5386\u53f2\u627f\u8bfa\u4ecd\u6309\u539f\u89c4\u5212\u4fdd\u7559\u3002",
  addGlobal: "\u6dfb\u52a0\u91cd\u70b9\u5ba2\u6237",
  globalRoster: "\u91cd\u70b9\u5ba2\u6237\u6e05\u5355",
  globalActions: "\u5ba2\u6237\u64cd\u4f5c",
  removeGlobal: "\u79fb\u51fa\u91cd\u70b9",
  removeGlobalHint: "\u4ec5\u79fb\u51fa\u5168\u5c40\u91cd\u70b9\u5ba2\u6237\u540d\u5355\uff0c\u4fdd\u7559\u5ba2\u6237\u6863\u6848\u53ca\u5168\u90e8\u76ee\u6807\u3001\u884c\u52a8\u548c\u5386\u53f2\u627f\u8bfa\u3002",
  globalNoRevenue: "\u5c1a\u672a\u6838\u5b9a",
  goalsAndActions: "\u76ee\u6807\u4e0e\u884c\u52a8",
  globalNoCommitment: "\u5c1a\u672a\u5173\u8054\u76ee\u6807\u4e0e\u884c\u52a8",
  globalEmpty: "\u6dfb\u52a0\u9700\u8981\u957f\u671f\u91cd\u70b9\u7ecf\u8425\u7684\u5ba2\u6237\uff1b\u540d\u5355\u4e0d\u968f\u5e74\u5ea6\u5207\u6362\u3002",
  globalCount: (n: number) => `\u5171\u8ba1 ${n} \u5bb6\u91cd\u70b9\u5ba2\u6237`,
  "overview": "\u5ba2\u6237\u90e8\u7f72",
  "help": "\u6309\u89c4\u5212\u7248\u672c\u548c\u671f\u95f4\u67e5\u770b\u5ba2\u6237\u8d21\u732e\u4e0e\u63a8\u8fdb\u5b89\u6392\u3002\u7eb3\u5165\u4e0d\u6539\u53d8\u5ba2\u6237\u7ea7\u522b\uff0c\u4fee\u6539\u4fdd\u5b58\u5230\u533a\u57df\u8349\u7a3f\uff0c\u53d1\u5e03\u540e\u751f\u6548\u3002",
  "empty": "\u672c\u671f\u5c1a\u672a\u5b89\u6392\u91cd\u70b9\u5ba2\u6237",
  "emptyHint": "\u5148\u53d1\u5e03\u516c\u53f8\u76ee\u6807\u5e76\u62c6\u89e3\u533a\u57df\uff0c\u518d\u7eb3\u5165\u5ba2\u6237\u3001\u6838\u5b9a\u8d21\u732e\u548c\u5b89\u6392\u4efb\u52a1\u3002",
  "add": "\u7eb3\u5165\u5ba2\u6237",
  "edit": "\u90e8\u7f72\u5b89\u6392",
  "planning": "\u67e5\u770b\u89c4\u5212",
  "master": "\u5ba2\u6237\u7ba1\u7406",
  "create": "\u65b0\u5efa\u5ba2\u6237",
  "openAccount": "\u5ba2\u6237\u6863\u6848",
  "detail": "\u90e8\u7f72\u8be6\u60c5",
  "back": "\u8fd4\u56de\u6e05\u5355",
  "year": "\u89c4\u5212\u5e74\u5ea6",
  "version": "\u89c4\u5212\u7248\u672c",
  "current": "\u5f53\u524d\u751f\u6548",
  "draft": "\u533a\u57df\u8349\u7a3f",
  "companyDraft": "\u516c\u53f8\u8349\u7a3f\u5f85\u5904\u7406",
  "period": "\u89c4\u5212\u671f\u95f4",
  "region": "\u90e8\u7f72\u533a\u57df",
  "allRegions": "\u5168\u90e8\u533a\u57df",
  "search": "\u641c\u7d22\u5ba2\u6237\u540d\u79f0\u6216\u7f16\u53f7",
  "none": "\u6ca1\u6709\u5339\u914d\u7684\u5ba2\u6237",
  "customer": "\u5ba2\u6237\u540d\u79f0",
  "tier": "\u5ba2\u6237\u7ea7\u522b",
  "accountOwner": "\u5ba2\u6237\u4e3b\u8d23",
  "actionOwner": "\u884c\u52a8\u8d1f\u8d23",
  "revenue": "\u8425\u6536\u76ee\u6807",
  "targetMissing": "\u672a\u660e\u786e",
  "keyCoverage": "\u5173\u952e\u4eba\u8986\u76d6",
  "decisionChains": "\u51b3\u7b56\u94fe\u6761",
  "relationshipCoverage": "\u5173\u7cfb\u8986\u76d6",
  "notCovered": "\u672a\u8986\u76d6",
  "partialCoverage": "\u5f85\u8865\u9f50",
  "roleUnit": "\u9879",
  "peopleUnit": "\u4eba",
  "chainUnit": "\u6761",
  "noChain": "\u672a\u5efa\u7acb",
  "coverageDenied": "\u65e0\u67e5\u770b\u6743\u9650",
  "coverageUnavailable": "\u6682\u4e0d\u53ef\u8bfb\u53d6",
  "buyerGap": "\u51b3\u7b56\u4eba\u5c1a\u4e0d\u53ef\u8fbe",
  "covered": "\u8986\u76d6\u5b8c\u6574",
  "attentionFilter": "\u5173\u6ce8\u4e8b\u9879",
  "allCoverage": "\u5168\u90e8\u8986\u76d6\u60c5\u51b5",
  "needsAttention": "\u9700\u8981\u5173\u6ce8",
  "coverageUnknown": "\u8986\u76d6\u5f85\u6838\u67e5",
  "coverageHelp": "\u8425\u6536\u76ee\u6807\u6309\u6240\u9009\u7248\u672c\u3001\u671f\u95f4\u53ca\u6388\u6743\u533a\u57df\u7684\u6536\u5165\u8d21\u732e\u6c47\u603b\uff0c\u672a\u6838\u5b9a\u4e0d\u89c6\u4e3a\u96f6\u3002\u5173\u952e\u4eba\u4e0e\u51b3\u7b56\u94fe\u4e3a\u5ba2\u6237\u5f53\u524d\u5173\u7cfb\uff0c\u7edf\u8ba1\u6709\u6743\u67e5\u770b\u7684\u5728\u9014\u5546\u673a\uff0c\u4e0d\u53d7\u6240\u9009\u89c4\u5212\u671f\u95f4\u9650\u5236\uff0c\u4e5f\u4e0d\u4ee3\u8868\u5386\u53f2\u5feb\u7167\u3002\u6bcf\u7b14\u5546\u673a\u9700\u8986\u76d6\u7ecf\u6d4e\u51b3\u7b56\u4eba\u3001\u6280\u672f\u51b3\u7b56\u4eba\u548c\u6559\u7ec3\u4e09\u4e2a\u5173\u952e\u89d2\u8272\uff0c\u540c\u4e00\u4eba\u5728\u591a\u7b14\u5546\u673a\u4e2d\u53bb\u91cd\u8ba1\u4eba\u3001\u5206\u522b\u8ba1\u89d2\u8272\uff1b\u7f3a\u5931\u6216\u79bb\u804c\u4eba\u5458\u4e0d\u7b97\u8986\u76d6\u3002\u6709\u5728\u804c\u4eba\u5458\u660e\u786e\u89d2\u8272\u624d\u7b97\u5efa\u7acb\u4e00\u6761\u94fe\uff1b\u5173\u952e\u89d2\u8272\u9f50\u5168\u4e14\u6559\u7ec3\u53ef\u89e6\u8fbe\u7ecf\u6d4e\u51b3\u7b56\u4eba\u624d\u7b97\u5b8c\u6574\u3002\u6ca1\u6709\u5546\u673a\u663e\u793a\u672a\u8986\u76d6\u3001\u672a\u5efa\u7acb\uff1b\u6743\u9650\u4e0d\u8db3\u6216\u8bfb\u53d6\u5931\u8d25\u5355\u72ec\u6807\u793a\u3002\u53ef\u8fdb\u5165\u5ba2\u6237\u6863\u6848\u8865\u9f50\u5173\u952e\u4eba\u4e0e\u5546\u673a\u5173\u7cfb\u3002",
  completeChains: (complete: number, total: number) => `\u5b8c\u6574 ${complete}/${total}`,
  "unknown": "\u5f85\u6838\u5b9a",
  "pending": "\u5f85\u5b89\u6392",
  "next": "\u4e0b\u4e00\u884c\u52a8",
  "actions": "\u63a8\u8fdb\u4efb\u52a1",
  "contributions": "\u8d21\u732e\u5b89\u6392",
  "teams": "\u533a\u57df\u652f\u6301",
  "teamsHelp": "\u5c55\u793a\u533a\u57df\u516c\u5171\u56e2\u961f\uff0c\u4e0d\u4ee3\u8868\u5168\u90e8\u5206\u914d\u7ed9\u8be5\u5ba2\u6237\u3002\u4e2a\u4eba\u8303\u56f4\u4e0d\u5c55\u793a\u533a\u57df\u5168\u5458\u540d\u5355\u3002",
  "noTeam": "\u6682\u65e0\u53ef\u67e5\u770b\u7684\u533a\u57df\u56e2\u961f\u652f\u6301",
  "budget": "\u5ba2\u6237\u9884\u7b97",
  "contribution": "\u8d21\u732e\u91d1\u989d",
  "target": "\u627f\u63a5\u76ee\u6807",
  "basis": "\u9884\u7b97\u4f9d\u636e",
  "responsibility": "\u8d21\u732e\u8d23\u4efb",
  "primary": "\u4e3b\u8d23",
  "support": "\u534f\u540c",
  "objective": "\u63a8\u8fdb\u76ee\u6807",
  "objectiveExample": "\u4f8b\u5982\uff1a\u5b8c\u6210\u9700\u6c42\u8bbf\u8c08\uff0c\u786e\u8ba4\u91c7\u8d2d\u7a97\u53e3\u548c\u4e0b\u4e00\u6b21\u8bc4\u5ba1\u65f6\u95f4",
  "due": "\u5b8c\u6210\u671f\u9650",
  "owner": "\u8d1f\u8d23\u4eba",
  "select": "\u8bf7\u9009\u62e9",
  "selected": "\u5df2\u9009\u62e9",
  "selectHelp": "\u591a\u9009\u5ba2\u6237\u5e76\u586b\u5199\u5171\u540c\u7684\u9996\u9879\u884c\u52a8\uff0c\u540e\u7eed\u9010\u5ba2\u6237\u8c03\u6574\u3002\u8d21\u732e\u672a\u77e5\u65f6\u4e0d\u521b\u5efa\u96f6\u9884\u7b97\u3002",
  "cancel": "\u53d6\u6d88",
  "save": "\u4fdd\u5b58\u8349\u7a3f",
  "saved": "\u5df2\u4fdd\u5b58\u533a\u57df\u8349\u7a3f\uff0c\u5c1a\u672a\u53d1\u5e03",
  "remove": "\u79fb\u51fa\u533a\u57df",
  "removeHint": "\u79fb\u9664\u8349\u7a3f\u4e2d\u8be5\u5ba2\u6237\u5728\u672c\u533a\u57df\u7684\u8d21\u732e\u548c\u884c\u52a8\uff0c\u5176\u4ed6\u533a\u57df\u53ca\u53d1\u5e03\u5386\u53f2\u4fdd\u7559\u3002",
  "confirmRemove": "\u786e\u8ba4\u79fb\u51fa",
  "continueDraft": "\u7ee7\u7eed\u8349\u7a3f",
  "startDraft": "\u8c03\u6574\u90e8\u7f72",
  "startHelp": "\u521b\u5efa\u533a\u57df\u8349\u7a3f\u8c03\u6574\u5ba2\u6237\u90e8\u7f72\uff0c\u53d1\u5e03\u7248\u4fdd\u6301\u539f\u6837\u3002",
  "readonly": "\u6240\u9009\u7248\u672c\u53ea\u8bfb",
  "unpublished": "\u672c\u5e74\u5ea6\u5c1a\u65e0\u5df2\u53d1\u5e03\u89c4\u5212",
  "noAction": "\u5c1a\u65e0\u63a8\u8fdb\u4efb\u52a1",
  "noContribution": "\u672c\u671f\u8d21\u732e\u5f85\u6838\u5b9a",
  "addAction": "\u6dfb\u52a0\u884c\u52a8",
  "addContribution": "\u6dfb\u52a0\u8d21\u732e",
  "removeAction": "\u5220\u9664\u884c\u52a8",
  "count": "\u5bb6",
  "itemUnit": "\u9879",
  "moneyUnit": "\u5e01\u79cd",
  "membersUnavailable": "\u5f53\u524d\u65e0\u6210\u5458\u76ee\u5f55\u6743\u9650\uff0c\u4eba\u5458\u4fe1\u606f\u6682\u4e0d\u5c55\u793a",
  "unsaved": "\u5f53\u524d\u8f93\u5165\u5c1a\u672a\u4fdd\u5b58\uff0c\u786e\u8ba4\u79bb\u5f00\uff1f",
  "periodHelp": "\u5e74\u5ea6\u4e0e\u5b63\u5ea6\u5206\u522b\u5c55\u793a\uff0c\u4e0d\u8de8\u671f\u53e0\u52a0\u3002\u540c\u5ba2\u6237\u591a\u533a\u57df\u6309\u5e01\u79cd\u6c47\u603b\u8d21\u732e\uff0c\u9884\u7b97\u4e0d\u4e0e\u8d21\u732e\u91cd\u590d\u76f8\u52a0\u3002",
  "newCreatedHint": "\u65b0\u5ba2\u6237\u5728\u5ba2\u6237\u7ba1\u7406\u5355\u72ec\u4fdd\u5b58\uff0c\u8fd4\u56de\u5237\u65b0\u5019\u9009\u6e05\u5355\u540e\u518d\u7eb3\u5165\u672c\u671f\u90e8\u7f72\u3002",
  "refresh": "\u5237\u65b0\u6e05\u5355",
  "sourceUnavailable": "\u76f8\u5173\u6765\u6e90\u6682\u65f6\u65e0\u6cd5\u8bfb\u53d6",
  "history": "\u5386\u53f2\u7248\u672c",
  "currentDraft": "\u5f53\u524d\u8349\u7a3f",
  "actionHelp": "\u884c\u52a8\u660e\u786e\u5173\u8054\u5ba2\u6237\u548c\u533a\u57df\uff0c\u8d1f\u8d23\u4eba\u53ca\u671f\u9650\u7528\u4e8e\u63a8\u8fdb\u672c\u671f\u76ee\u6807\u3002",
  "contributionHelp": "\u590d\u7528\u9500\u552e\u89c4\u5212\u7684\u5171\u4eab\u9884\u7b97\u4e0e\u8d21\u732e\uff0c\u4f7f\u7528\u5168\u5c40\u5e01\u79cd\u3002\u9884\u7b97\u53d8\u52a8\u987b\u8003\u8651\u5176\u4ed6\u533a\u57df\u8d21\u732e\u3002",
  "notFound": "\u5f53\u524d\u7248\u672c\u6216\u8303\u56f4\u4e2d\u6ca1\u6709\u8fd9\u4f4d\u5ba2\u6237",
  "regionOwner": "\u533a\u57df\u8d1f\u8d23",
  "wholeBudget": "\u5171\u4eab\u9884\u7b97",
  "budgetUnknown": "\u5171\u4eab\u9884\u7b97\u4ec5\u7ef4\u62a4\u4eba\u5458\u53ef\u67e5\u770b",
  "opportunities": "\u76f8\u5173\u5546\u673a",
  "openOpportunity": "\u67e5\u770b\u5546\u673a",
  "pipelineDenied": "\u5f53\u524d\u65e0\u5546\u673a\u8bfb\u53d6\u6743\u9650",
  "noOpportunities": "\u672c\u671f\u6ca1\u6709\u53ef\u67e5\u770b\u7684\u5173\u8054\u5546\u673a",
  "status": "\u90e8\u7f72\u60c5\u51b5",
  "withAction": "\u5df2\u6709\u884c\u52a8",
  "withoutAction": "\u5f85\u6392\u884c\u52a8",
  "allStatus": "\u5168\u90e8\u60c5\u51b5",
  "inspect": "\u68c0\u67e5\u53d1\u5e03",
  "assistantExample": "\u4f8b\u5982\uff1a\u5b89\u6392\u9700\u6c42\u786e\u8ba4\u4e0e\u65b9\u6848\u8bc4\u5ba1\uff0c\u63d0\u51fa\u672c\u671f\u6536\u5165\u8d21\u732e\u548c\u9884\u7b97\u4f9d\u636e",
  "assistantTask": "\u5ba2\u6237\u90e8\u7f72\u8349\u7a3f",
  "assistantWelcome": "\u8bf4\u660e\u5ba2\u6237\u76ee\u6807\u3001\u91c7\u8d2d\u8fdb\u5ea6\u548c\u8d44\u6e90\u6761\u4ef6\uff0c\u6211\u4f1a\u51c6\u5907\u8d21\u732e\u53ca\u4e0b\u4e00\u6b65\u884c\u52a8\uff0c\u786e\u8ba4\u540e\u518d\u4fdd\u5b58\u3002",
  "assistantApplied": "\u5df2\u56de\u586b\u90e8\u7f72\u8349\u7a3f\uff0c\u8bf7\u6838\u5bf9\u540e\u4fdd\u5b58",
  "assistantError": "\u667a\u80fd\u586b\u5199\u672a\u5b8c\u6210\uff0c\u8bf7\u91cd\u8bd5",
  "noMembers": "\u6682\u4e0d\u6307\u5b9a",
  "editAction": "\u4fee\u6539\u884c\u52a8",
  "editContribution": "\u4fee\u6539\u8d21\u732e",
  "teamRole": "\u6295\u5165\u804c\u8d23",
  "teamPeriod": "\u6295\u5165\u671f\u95f4",
  "teamLoad": "\u6295\u5165\u6bd4\u4f8b",
  "regionPending": "\u672a\u5206\u914d\u533a\u57df",
  "stale": "\u8349\u7a3f\u5df2\u53d8\u5316\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u65b0\u6838\u5bf9\u8f93\u5165",
  "invalid": "\u8bf7\u68c0\u67e5\u5fc5\u586b\u5185\u5bb9\u3001\u91d1\u989d\u548c\u65e5\u671f",
  "savedHelp": "\u5f53\u524d\u4ec5\u4fdd\u5b58\u8349\u7a3f\uff0c\u68c0\u67e5\u5206\u6790\u548c\u53d1\u5e03\u533a\u57df\u5728\u9500\u552e\u89c4\u5212\u4e2d\u5b8c\u6210\u3002",
  "applyYear": "\u67e5\u770b\u5e74\u5ea6",
  "error": "\u64cd\u4f5c\u672a\u5b8c\u6210\uff0c\u8bf7\u91cd\u8bd5",
  "revenueMetric": "\u6536\u5165",
  "new_logoMetric": "\u65b0\u5ba2",
  "pipelineMetric": "\u7ba1\u9053",
  "marginMetric": "\u6bdb\u5229",
  "annual": "\u5e74\u5ea6",
  "sourcePlan": "\u89c4\u5212\u6765\u6e90",
  "amountPlaceholder": "\u4f8b\u5982\uff1a200000",
  "notePlaceholder": "\u4f8b\u5982\uff1a\u4f9d\u636e\u5df2\u786e\u8ba4\u7684\u91c7\u8d2d\u8303\u56f4\u548c\u9879\u76ee\u9884\u7b97\u4f30\u7b97",
  "emptyTeam": "\u5c1a\u672a\u914d\u7f6e\u56e2\u961f",
  "personUnit": "\u4eba",
  "notPublished": "\u5c1a\u672a\u53d1\u5e03"
} as const;

export const ATTAINMENT_DEPLOYMENT_TEXT = {
  "back": "\u8fd4\u56de\u8fbe\u6210\u603b\u89c8",
  "title": "\u8fbe\u6210\u53e3\u5f84",
  "help": "\u76ee\u6807\u6309\u6240\u9009\u5df2\u53d1\u5e03\u7248\u672c\u6bd4\u8f83\uff1b\u6210\u4ea4\u4e0e\u5546\u673a\u662f\u5f53\u524d\u6388\u6743\u8303\u56f4\u5185\u7684\u5b9e\u65f6\u8bb0\u5f55\uff0c\u4e0d\u662f\u5f53\u65f6\u7684\u5386\u53f2\u5feb\u7167\u3002\u6210\u4ea4\u6309\u5b9e\u9645\u6210\u4ea4\u65e5\u671f\uff0c\u5f00\u653e\u5546\u673a\u6309\u9884\u8ba1\u6210\u4ea4\u65e5\u671f\u3002\u5386\u53f2\u62a5\u9001\u4fdd\u7559\u62a5\u9001\u65f6\u7684\u91d1\u989d\u548c\u76ee\u6807\u4f9d\u636e\uff1b\u539f\u59cb\u57fa\u7ebf\u4ec5\u7528\u4e8e\u5bf9\u7167\u3002\u8c03\u6574\u76ee\u6807\u987b\u8fd4\u56de\u9500\u552e\u89c4\u5212\u4fdd\u5b58\u8349\u7a3f\u5e76\u53d1\u5e03\u3002",
  "live": "\u5b9e\u65f6\u8fdb\u5c55",
  "comparison": "\u5bf9\u7167\u7248\u672c",
  "latest": "\u5f53\u524d\u7248\u672c",
  "historical": "\u5386\u53f2\u76ee\u6807\u5bf9\u7167",
  "legacy": "\u72ec\u7acb\u914d\u989d / \u65e7\u76ee\u6807",
  "planning": "\u67e5\u770b\u89c4\u5212",
  "focus": "\u91cd\u70b9\u5ba2\u6237",
  "chooseVersion": "\u9009\u62e9\u76ee\u6807\u7248\u672c",
  "missing": "\u6240\u9009\u89c4\u5212\u7248\u672c\u4e0d\u53ef\u7528\uff0c\u8bf7\u8fd4\u56de\u5f53\u524d\u7248\u672c\u67e5\u770b",
  "historicalHint": "\u6309\u6240\u9009\u76ee\u6807\u7248\u672c\u5bf9\u7167\u5b9e\u65f6\u6210\u4ea4\uff1b\u4e0d\u4ee3\u8868\u5f53\u65f6\u7684\u8fbe\u6210\u5feb\u7167\u3002",
  "open": "\u5546\u673a\u50a8\u5907",
  "won": "\u6210\u4ea4\u660e\u7ec6",
  "undated": "\u65e5\u671f\u5f85\u8865",
  "evidence": "\u652f\u6491\u660e\u7ec6",
  "evidenceHelp": "\u6210\u4ea4\u660e\u7ec6\u6309\u5b9e\u9645\u6210\u4ea4\u65e5\u671f\u5f52\u5165\u5468\u671f\uff0c\u5546\u673a\u50a8\u5907\u6309\u9884\u8ba1\u6210\u4ea4\u65e5\u671f\u5f52\u5165\u5468\u671f\u3002\u65e5\u671f\u5f85\u8865\u5217\u51fa\u672c\u8303\u56f4\u5185\u7f3a\u5c11\u5bf9\u5e94\u65e5\u671f\u7684\u5f00\u653e\u6216\u8d62\u5355\u5546\u673a\uff0c\u4e0d\u5f52\u5165\u4efb\u4f55\u5468\u671f\u91d1\u989d\u3002\u591a\u5e01\u79cd\u4fdd\u7559\u539f\u503c\uff0c\u4e0d\u81ea\u52a8\u6362\u6c47\u3002",
  "undatedHint": "\u4ee5\u4e0b\u5546\u673a\u65e5\u671f\u5f85\u8865\uff0c\u672a\u8ba1\u5165\u6240\u9009\u5468\u671f\u91d1\u989d\u3002",
  "date": "\u6210\u4ea4 / \u9884\u8ba1\u65e5\u671f",
  "status": "\u4e1a\u52a1\u72b6\u6001",
  "assistantBasis": "\u8bf7\u56f4\u7ed5\u5f53\u524d\u9875\u9762\u7684\u5468\u671f\u3001\u8303\u56f4\u548c\u76ee\u6807\u7248\u672c\u5206\u6790\uff0c\u5148\u6838\u5bf9\u8bc1\u636e\uff1b\u5b9e\u65f6\u5206\u7c7b\u5efa\u8bae\u4e0d\u4f1a\u4fee\u6539\u5df2\u53d1\u5e03\u76ee\u6807\u3002",
  "history": "\u5386\u53f2\u56de\u770b",
  "selectedTarget": "\u5bf9\u7167\u76ee\u6807",
  "selectedBasis": "\u6309\u6240\u9009\u5df2\u53d1\u5e03\u7248\u672c\u5bf9\u7167\u5b9e\u65f6\u6210\u4ea4",
  "allPeriods": "\u5468\u671f\u62c6\u5206"
} as const;

export const CONTACT_VIEW_TEXT = {
  summaryUnavailable: "\u8054\u7cfb\u4eba\u5f85\u6838\u67e5",
  "detail": "\u8054\u7cfb\u4eba\u8be6\u60c5",
  "fullDetail": "\u5b8c\u6574\u8be6\u60c5",
  "account": "\u6240\u5c5e\u5ba2\u6237",
  "notRecorded": "\u672a\u767b\u8bb0",
  "unknownStatus": "\u5f85\u6838\u5b9e",
  "unavailable": "\u8054\u7cfb\u4eba\u4fe1\u606f\u6682\u4e0d\u53ef\u67e5\u770b\uff0c\u8bf7\u91cd\u8bd5\u6216\u6838\u5bf9\u8bbf\u95ee\u6743\u9650",
  "none": "\u672a\u767b\u8bb0\u8054\u7cfb\u4eba",
  "loading": "\u6b63\u5728\u8bfb\u53d6\u8054\u7cfb\u4eba",
  "retry": "\u91cd\u65b0\u8bfb\u53d6",
  "close": "\u5173\u95ed",
  "openAccount": "\u5ba2\u6237\u6863\u6848",
  "edit": "\u7f16\u8f91\u8d44\u6599",
  total: (n: number) => `\u5171 ${n} \u4eba`,
  openSummary: (name: string, n: number) => `${name}\uff0c\u5171 ${n} \u4f4d\u8054\u7cfb\u4eba\uff0c\u70b9\u51fb\u67e5\u770b\u8be6\u60c5`,
} as const;

export const COMPANY_PLANNING_TEXT = {
  newCustomerBasis: "\u9996\u6b21\u6210\u4ea4\u5ba2\u6237\u53bb\u91cd\u8ba1\u6570",
  marginRate: "\u6bdb\u5229\u7387",
  estimatedMargin: "\u4f30\u7b97\u6bdb\u5229",
  marginBasis: "\u8425\u6536\u57fa\u51c6 \xd7 \u6bdb\u5229\u7387",
  pipelineBasis: "\u8425\u6536\u57fa\u51c6 \xd7 \u8986\u76d6\u500d\u6570",
  allMetricsAdded: "\u5f53\u524d\u53ef\u7528\u6307\u6807\u5df2\u5168\u90e8\u6dfb\u52a0\uff0c\u53ef\u5728\u8868\u683c\u4e2d\u4fee\u6539\u6570\u503c\uff0c\u6216\u901a\u8fc7\u884c\u5c3e\u64cd\u4f5c\u79fb\u9664\u8f85\u52a9\u6307\u6807\u3002",
  companyAllocationHint: "\u672a\u5b8c\u6210\u5b63\u5ea6\u5206\u89e3\u65f6\uff0c\u8bf4\u660e\u4f59\u989d\u5b89\u6392\u3002\u516c\u53f8\u53d1\u5e03\u4e0d\u8981\u6c42\u5b8c\u6210\u533a\u57df\u5206\u914d\u3002",
  "primaryMetric": "\u7ecf\u8425\u4e3b\u6307\u6807",
  "auxiliaryMetric": "\u8f85\u52a9\u6307\u6807",
  "customerUnit": "\u5bb6",
  "periodMode": "\u5468\u671f\u76ee\u6807\u6a21\u5f0f",
  "simpleMode": "\u7cbe\u7b80\u6a21\u5f0f",
  "completeMode": "\u5b8c\u6574\u6a21\u5f0f",
  "industryPresets": "\u884c\u4e1a\u7ec4\u5408",
  "presets": {
    "general": "\u901a\u7528\u9500\u552e",
    "projects": "\u9879\u76ee\u9500\u552e",
    "products": "\u4ea7\u54c1\u9500\u552e",
    "services": "\u8ba2\u9605\u670d\u52a1"
  },
  "metricDescriptions": {
    "revenue": "\u672c\u5468\u671f\u786e\u8ba4\u7684\u9500\u552e\u6536\u5165\uff0c\u4f5c\u4e3a\u516c\u53f8\u7ecf\u8425\u4e3b\u76ee\u6807\u3002",
    "new_logo": "\u9996\u6b21\u6210\u4ea4\u5ba2\u6237\u53bb\u91cd\u8ba1\u6570\uff1b\u6309\u65b0\u5ba2\u6536\u5165\u5360\u6bd4\u4e0e\u9996\u5355\u5747\u989d\u4f30\u7b97\uff0c\u53ef\u53c2\u8003\u884c\u4e1a\u8c03\u6574\uff0c\u652f\u6301\u76f4\u63a5\u4fee\u6539\u6570\u91cf\u3002",
    "pipeline": "\u8425\u6536\u57fa\u51c6\u76ee\u6807 \xd7 \u7ba1\u9053\u8986\u76d6\u500d\u6570\uff0c\u9ed8\u8ba43\u500d\uff0c\u53ef\u8c03\u6574\u50a8\u5907\u91d1\u989d\uff1b\u8868\u793a\u6240\u9700\u5546\u673a\u50a8\u5907\uff0c\u4e0d\u7b49\u4e8e\u9884\u8ba1\u6210\u4ea4\u6536\u5165\uff0c\u5404\u5b63\u5ea6\u4e0d\u7d2f\u52a0\u4e3a\u5b9e\u9645\u4e1a\u7ee9\u3002",
    "margin": "\u6309\u767e\u5206\u6bd4\u8bbe\u7f6e\u6bdb\u5229\u7387\uff0c\u9ed8\u8ba4\u4fdd\u5e9530%\u3001\u76ee\u680740%\u3001\u6311\u621850%\uff0c\u5747\u4e58\u4ee5\u540c\u4e00\u8425\u6536\u57fa\u51c6\u76ee\u6807\u4f30\u7b97\u6bdb\u5229\u91d1\u989d\u3002\u5b63\u5ea6\u6cbf\u7528\u76ee\u6807\u7387\uff0c\u4e0d\u62c6\u5206\u767e\u5206\u6bd4\u3002"
  },
  "help": "\u8425\u6536\u76ee\u6807\u6863\u662f\u8ba1\u7b97\u57fa\u51c6\u3002\u6bdb\u5229\u7387\u4e09\u6863\u9ed8\u8ba430%\u300140%\u300150%\uff0c\u5747\u4e58\u4ee5\u540c\u4e00\u8425\u6536\u57fa\u51c6\u76ee\u6807\u4f30\u7b97\u6bdb\u5229\uff1b\u5b63\u5ea6\u6309\u8425\u6536\u8282\u594f\u8ba1\u7b97\u91d1\u989d\uff0c\u6bdb\u5229\u7387\u4e0d\u76f8\u52a0\u3002\u7ba1\u9053\u662f\u57fa\u51c6\u8425\u6536\u4e58\u8986\u76d6\u500d\u6570\uff0c\u9ed8\u8ba43\u500d\uff0c\u53ef\u8c03\u6574\uff0c\u4ee3\u8868\u5546\u673a\u50a8\u5907\uff0c\u4e0d\u7b49\u4e8e\u6210\u4ea4\u6536\u5165\u3002\u7cbe\u7b80\u6a21\u5f0f\u53ea\u663e\u793a\u8425\u6536\u5b63\u5ea6\u76ee\u6807\uff0c\u5b8c\u6574\u6a21\u5f0f\u663e\u793a\u6240\u6709\u6307\u6807\uff0c\u5207\u6362\u4e0d\u6539\u6570\u636e\u3002\u65b0\u5ba2\u6309\u6536\u5165\u5360\u6bd4\u4e0e\u9996\u5355\u5747\u989d\u4f30\u7b97\uff0c\u53ef\u4fee\u8ba2\u884c\u4e1a\u53c2\u8003\uff1b\u5b9e\u9645\u4ecd\u6309\u9996\u6b21\u6210\u4ea4\u5ba2\u6237\u53bb\u91cd\u3002\u516c\u53f8\u72ec\u7acb\u53d1\u5e03\uff0c\u533a\u57df\u5386\u53f2\u4fdd\u7559\u5e76\u53e6\u884c\u627f\u63a5\u3002\u5df2\u5206\u914d\u7edf\u8ba1\u5df2\u77e5\u540c\u5e01\u79cd\u533a\u57df\u76ee\u6807\uff0c\u5f85\u5206\u914d\u4e3a\u516c\u53f8\u76ee\u6807\u51cf\u5df2\u77e5\u5206\u914d\uff0c\u5f85\u6838\u5b9a\u533a\u57df\u53e6\u5217\u3002"
};

export const NEW_LOGO_ESTIMATE_TEXT = {
  "settings": "\u65b0\u5ba2\u4f30\u7b97",
  "share": "\u65b0\u5ba2\u6536\u5165\u5360\u6bd4",
  "firstOrder": "\u9884\u8ba1\u9996\u5355\u5747\u989d",
  "industry": "\u884c\u4e1a\u53c2\u8003",
  "formula": "\u8425\u6536\u76ee\u6807 \u00d7 \u65b0\u5ba2\u6536\u5165\u5360\u6bd4 \u00f7 \u9996\u5355\u5747\u989d\uff0c\u5411\u4e0a\u53d6\u6574\u3002\u9996\u5355\u5747\u989d\u6307\u672c\u5468\u671f\u9884\u8ba1\u786e\u8ba4\u6536\u5165\uff1b\u5b63\u5ea6\u6cbf\u7528\u8425\u6536\u8282\u594f\uff0cQ4 \u6536\u4f59\u989d\u3002",
  "reference": "\u4ee5\u4e0b\u662f\u53ef\u8c03\u6574\u7684\u4eba\u6c11\u5e01\u89c4\u5212\u53c2\u8003\u503c\uff0c\u4e0d\u662f\u5df2\u6838\u9a8c\u7684\u884c\u4e1a\u5e73\u5747\u503c\u3002\u52a9\u624b\u53ef\u7ed3\u5408\u4e1a\u52a1\u8d44\u6599\u4fee\u8ba2\u3002",
  "otherCurrency": "\u5f53\u524d\u5e01\u79cd\u6682\u65e0\u9884\u7f6e\u9996\u5355\u53c2\u8003\uff0c\u8bf7\u586b\u5199\u672c\u5e01\u9996\u5355\u5747\u989d\uff1b\u4e0d\u81ea\u52a8\u5957\u7528\u4eba\u6c11\u5e01\u6570\u503c\u3002",
  "apply": "\u5e94\u7528\u4f30\u7b97",
  "automatic": "\u81ea\u52a8\u4f30\u7b97",
  "manual": "\u5df2\u624b\u52a8\u8c03\u6574",
  "estimate": "\u9884\u8ba1\u65b0\u5ba2",
  "error": "\u5360\u6bd4\u987b\u4e3a 0\u2013100%\uff0c\u9996\u5355\u5747\u989d\u987b\u5927\u4e8e 0\uff0c\u4e14\u6700\u591a\u4e24\u4f4d\u5c0f\u6570\u3002",
  "general": "\u901a\u7528\u9500\u552e",
  "software": "\u8f6f\u4ef6\u670d\u52a1",
  "projects": "\u9879\u76ee\u4ea4\u4ed8",
  "equipment": "\u8bbe\u5907\u4ea7\u54c1",
  "subscription": "\u8ba2\u9605\u670d\u52a1",
  "custom": "\u81ea\u5b9a\u4e49",
  "compact": "\u65b0\u5ba2\u6536\u5165\u5360\u6bd4 / \u9996\u5355\u5747\u989d",
  "perCustomer": "/\u5bb6"
} as const;

export const REGIONAL_PLANNING_TEXT = {
  "basis": "\u516c\u53f8\u57fa\u51c6",
  "companyReadOnly": "\u627f\u63a5\u5df2\u53d1\u5e03\u516c\u53f8\u89c4\u5212\uff0c\u57fa\u51c6\u76ee\u6807\u53ea\u8bfb\uff1b\u533a\u57df\u8c03\u6574\u4e0e\u5b63\u5ea6\u62c6\u5206\u5728\u4e0b\u65b9\u5b8c\u6210\u3002",
  "allocationHelp": "\u6309\u516c\u53f8\u53d1\u5e03\u7248\u5206\u914d\u5404\u533a\u57df\u5e74\u5ea6\u76ee\u6807\u3002\u4fdd\u5e95\u3001\u76ee\u6807\u3001\u6311\u6218\u5206\u522b\u6838\u5bf9\u4f59\u989d\uff1b\u4fee\u6539\u76ee\u6807\u540e\u6309\u516c\u53f8\u5b63\u5ea6\u8282\u594f\u751f\u6210\u672c\u533a\u57df\u5b63\u5ea6\u503c\u3002\u5df2\u6709\u533a\u57df\u4e0d\u4f1a\u88ab\u81ea\u52a8\u91cd\u65b0\u5747\u5206\u3002",
  "metric": "\u62c6\u5206\u6307\u6807",
  "share": "\u516c\u53f8\u5360\u6bd4",
  "pending": "\u5f85\u6838\u5b9a",
  "configureTarget": "\u8bbe\u7f6e\u76ee\u6807",
  "regionHelp": "\u672c\u533a\u57df\u627f\u63a5\u516c\u53f8\u53d1\u5e03\u76ee\u6807\u3002\u5e74\u5ea6\u4e09\u6863\u548c\u5b63\u5ea6\u56db\u5217\u4e0e\u516c\u53f8\u89c4\u5212\u4e00\u81f4\uff1b\u6bdb\u5229\u7387\u6309\u672c\u533a\u57df\u8425\u6536\u57fa\u51c6\u4f30\u7b97\uff0c\u7ba1\u9053\u8868\u793a\u5546\u673a\u50a8\u5907\u3002\u5b63\u5ea6\u8d85\u8fc7\u516c\u53f8\u540c\u5b63\u57fa\u51c6\u6216\u5e74\u5ea6\u4f59\u989d\u65f6\u987b\u8c03\u6574\u540e\u4fdd\u5b58\u3002",
  "inheritedMetrics": "\u533a\u57df\u6307\u6807\u627f\u63a5\u516c\u53f8\u5df2\u8bbe\u7f6e\u7684\u6307\u6807\uff0c\u53ef\u6309\u9700\u8865\u9f50\uff1b\u516c\u53f8\u6ca1\u6709\u8bbe\u7f6e\u7684\u6307\u6807\u8bf7\u5148\u8c03\u6574\u516c\u53f8\u89c4\u5212\u3002",
  "companyTarget": "\u516c\u53f8\u76ee\u6807",
  "regionTarget": "\u533a\u57df\u76ee\u6807",
  "balanceHelp": "\u4f59\u989d\u6309\u540c\u6307\u6807\u3001\u540c\u5e01\u79cd\u5206\u522b\u8ba1\u7b97\uff1b\u7f3a\u9879\u663e\u793a\u5f85\u6838\u5b9a\uff0c\u96f6\u76ee\u6807\u4fdd\u7559\u4e3a\u96f6\uff0c\u8d1f\u6570\u8868\u793a\u8d85\u914d\u3002",
  "allocationSave": "\u5206\u914d\u4fee\u6539\u8fdb\u5165\u5f53\u524d\u533a\u57df\u8349\u7a3f\uff0c\u8bf7\u7edf\u4e00\u4fdd\u5b58\u5e76\u53d1\u5e03\u533a\u57df\u89c4\u5212\u3002",
  "noCompanyMetric": "\u516c\u53f8\u5c1a\u672a\u8bbe\u7f6e\u6b64\u6307\u6807",
  "unallocatedStrategy": "\u5c1a\u672a\u5206\u914d"
} as const;


export const HOME_OVERVIEW_TEXT = {
  dailyBaseline:"\u672c\u65e5\u6c47\u603b", dailyChanged:(n:number)=>`\u5df2\u6709 ${n} \u9879\u53d8\u5316\uff0c\u5f53\u524d\u4fe1\u606f\u5df2\u91cd\u65b0\u6838\u9a8c`, dailyUnavailable:"\u6bcf\u65e5\u57fa\u7ebf\u6682\u4e0d\u53ef\u7528\uff0c\u5f53\u524d\u663e\u793a\u5df2\u6838\u9a8c\u7684\u5b9e\u65f6\u4fe1\u606f\u3002",
  dailyLead: (accounts: number, findings: number) => `\u5df2\u6838\u5bf9 ${accounts} \u5bb6\u6709\u6743\u67e5\u770b\u7684\u5ba2\u6237\u53ca\u53ef\u7528\u76ee\u6807\uff0c\u5f53\u524d\u6709 ${findings} \u9879\u5173\u6ce8\u3002`,
  dailyPace: (today: number, week: number, watch: number) => `\u5148\u6838\u5bf9 ${today} \u9879\u4eca\u65e5\u5173\u6ce8\uff0c\u518d\u5b89\u6392 ${week} \u9879\u672c\u5468\u5904\u7406\uff1b${watch} \u9879\u6301\u7eed\u89c2\u5bdf\u6839\u636e\u65b0\u8bc1\u636e\u8c03\u6574\u3002`,
  noHypotheses: "\u5f53\u524d\u6ca1\u6709\u5355\u72ec\u6807\u8bb0\u7684\u5f85\u9a8c\u8bc1\u4e8b\u9879\u3002",

  "insufficient": "\u4e1a\u52a1\u8bb0\u5f55\u4e0d\u8db3\uff0c\u6682\u65f6\u65e0\u6cd5\u5f62\u6210\u5224\u65ad",
  "noNamed": "\u5c1a\u672a\u53d1\u5e03\u91cd\u70b9\u5ba2\u6237\u89c4\u5212",
  "noChanges": "\u6682\u65e0\u89c4\u5219\u89e6\u53d1\u7684\u5173\u6ce8\u4e8b\u9879\u3002",
  "title": "\u5168\u5c40\u603b\u89c8",
  "headlines": ["\u4eca\u5929\uff0c\u4e00\u8d77\u628a\u4e8b\u60c5\u5f80\u524d\u63a8\u3002", "\u5148\u770b\u5168\u5c40\uff0c\u518d\u8d70\u597d\u4e0b\u4e00\u6b65\u3002", "\u628a\u63e1\u4eca\u5929\u7684\u673a\u4f1a\uff0c\u7a33\u7a33\u5411\u524d\u3002", "\u91cd\u8981\u7684\u4e8b\uff0c\u6211\u4eec\u4e00\u8d77\u63a8\u8fdb\u3002", "\u76ee\u6807\u5728\u524d\uff0c\u4eca\u5929\u4ece\u5bb9\u5f00\u573a\u3002", "\u7406\u6e05\u7ebf\u7d22\uff0c\u8ba9\u673a\u4f1a\u66f4\u8fdb\u4e00\u6b65\u3002", "\u628a\u60f3\u6cd5\u804a\u900f\uff0c\u628a\u4e8b\u60c5\u505a\u597d\u3002", "\u4eca\u5929\u7684\u8fdb\u5c55\uff0c\u4ece\u8fd9\u4e00\u523b\u5f00\u59cb\u3002", "\u770b\u89c1\u53d8\u5316\uff0c\u4e5f\u770b\u89c1\u673a\u4f1a\u3002", "\u65b0\u7684\u4e00\u5929\uff0c\u548c\u5c0f\u807f\u4e00\u8d77\u5f00\u5de5\u3002"],
  "goalRevenue": "\u8425\u6536\u76ee\u6807",
  "goalNewCustomers": "\u65b0\u5ba2\u76ee\u6807",
  "goalPipeline": "\u7ba1\u9053\u76ee\u6807",
  "goalMarginRate": "\u6bdb\u5229\u7387\u76ee\u6807",
  "goalMargin": "\u6bdb\u5229\u76ee\u6807",
  "supportHeading": "\u8fbe\u6210\u652f\u6491",
  "publishedPipeline": "\u5df2\u53d1\u5e03\u7ba1\u9053",
  "actualMargin": "\u5b9e\u9645\u6bdb\u5229",
  "noCostData": "\u5f85\u8865\u6210\u672c\uff0c\u6682\u4e0d\u53ef\u6838\u7b97",
  "goalMissing": "\u5f85\u8bbe\u76ee\u6807",
  "supportPending": "\u5f85\u53d1\u5e03\u8fbe\u6210",
  "estimatedProfit": "\u4f30\u7b97\u6bdb\u5229",
  "marginBasis": "\u6309\u8425\u6536\u57fa\u51c6\u76ee\u6807\u4f30\u7b97",
  "marginBasisMissing": "\u7f3a\u5c11\u540c\u53e3\u5f84\u8425\u6536\u57fa\u51c6\uff0c\u6682\u4e0d\u6362\u7b97\u6bdb\u5229\u7387",
  "recentLoading": "\u6b63\u5728\u8bfb\u53d6\u6700\u8fd1\u534f\u4f5c\u2026",
  "openAccount": "\u67e5\u770b\u5ba2\u6237",
  "openOpportunity": "\u67e5\u770b\u5546\u673a",
  "openPlanning": "\u67e5\u770b\u9500\u552e\u89c4\u5212",
  "taskContext": "\u5df2\u4fdd\u7559\u7684\u4efb\u52a1",
  "taskContextHint": "\u5c1a\u65e0\u5206\u6790\u56de\u590d\uff0c\u53ef\u4ece\u5df2\u4fdd\u7559\u7684\u5185\u5bb9\u7ee7\u7eed\u534f\u4f5c\u3002",
  "savedNotes": "\u5df2\u4fdd\u7559\u7684\u5de5\u4f5c\u8bf4\u660e",
  "savedInput": "\u5f85\u53d1\u9001\u5185\u5bb9",
  "savedReferences": "\u5df2\u5173\u8054\u7684\u4e1a\u52a1\u8bb0\u5f55",
  "taskRestoring": "\u6b63\u5728\u6062\u590d\u8fd9\u6b21\u534f\u4f5c\u2026",
  "hello": "\u4eca\u5929\uff0c\u4e00\u8d77\u628a\u4e8b\u60c5\u5f80\u524d\u63a8\u3002",
  "subtitle": "\u5148\u770b\u5168\u8c8c\uff0c\u518d\u505a\u5224\u65ad\uff1b\u9700\u8981\u52a8\u624b\u65f6\uff0c\u53eb\u4e0a\u5c0f\u807f\u3002",
  "today": "\u4eca\u65e5\u5224\u65ad",
  "partner": "\u5c0f\u807f \u00b7 \u4f60\u7684\u667a\u80fd\u642d\u6863",
  "bubble": "\u6709\u4e8b\u4e00\u8d77\u634b\uff0c\u6709\u6d3b\u4e00\u8d77\u5e72\u3002",
  "start": "\u4e00\u8d77\u5f00\u5de5",
  "scopeWorkspace": "\u5de5\u4f5c\u7a7a\u95f4\u8303\u56f4",
  "scopeVisible": "\u5f53\u524d\u6709\u6743\u67e5\u770b\u7684\u8303\u56f4",
  "company": "\u516c\u53f8\u76ee\u6807",
  "personal": "\u672c\u4eba\u76ee\u6807",
  "revenue": "\u5df2\u786e\u8ba4\u8425\u6536",
  "pipeline": "\u5728\u8c08\u5546\u673a",
  "named": "\u91cd\u70b9\u5ba2\u6237",
  "newCustomers": "\u9996\u5355\u65b0\u5ba2",
  "target": "\u57fa\u51c6\u76ee\u6807",
  "unitAccount": "\u5bb6",
  "unitDeal": "\u7b14",
  "noTarget": "\u5c1a\u672a\u8bbe\u7f6e\u6709\u6548\u76ee\u6807",
  "unmeasured": "\u6682\u65e0\u540c\u53e3\u5f84\u5df2\u53d1\u5e03\u8fbe\u6210\u6570\u636e",
  "denied": "\u5f53\u524d\u6743\u9650\u4e0d\u53ef\u67e5\u770b",
  "unavailable": "\u6570\u636e\u6682\u65f6\u65e0\u6cd5\u8bfb\u53d6",
  "multiCurrency": "\u6309\u5e01\u79cd\u5206\u522b\u6c47\u603b",
  "missingAmounts": "\u90e8\u5206\u5546\u673a\u91d1\u989d\u5f85\u8865\u9f50",
  "source": "\u67e5\u770b\u6765\u6e90",
  "supportTitle": "\u76ee\u6807\u4e0e\u652f\u6491",
  "changesTitle": "\u503c\u5f97\u7559\u610f\u7684\u53d8\u5316",
  "changesHint": "\u5177\u4f53\u5224\u65ad\u548c\u5efa\u8bae\u96c6\u4e2d\u5728\u4eca\u65e5\u5224\u65ad\u4e2d\uff0c\u907f\u514d\u91cd\u590d\u5806\u53e0\u3002",
  "recentTitle": "\u6700\u8fd1\u534f\u4f5c",
  "recentEmpty": "\u8fd8\u6ca1\u6709\u534f\u4f5c\u4efb\u52a1\uff0c\u548c\u5c0f\u807f\u804a\u804a\u63a5\u4e0b\u6765\u60f3\u505a\u4ec0\u4e48\u3002",
  "covered": "\u5173\u952e\u89d2\u8272\u6709\u8986\u76d6",
  "coverageUnknown": "\u90e8\u5206\u5173\u952e\u89d2\u8272\u8986\u76d6\u5c1a\u4e0d\u53ef\u6838\u5bf9",
  "publishedBasis": "\u56db\u9879\u76ee\u6807\u91c7\u7528\u540c\u5468\u671f\u6709\u6548\u89c4\u5212\uff1b\u8fbe\u6210\u4ee5\u5df2\u53d1\u5e03\u6570\u636e\u4e3a\u51c6\uff0c\u4f30\u7b97\u6bdb\u5229\u4e0d\u8ba1\u4e3a\u5b9e\u9645\u5229\u6da6\u3002",
  "summaryAt": "\u6c47\u603b\u65f6\u95f4",
  "dailySummary": "\u6bcf\u65e5\u63d0\u8981",
  "dailyCounts": "\u5173\u6ce8\u6458\u8981",
  "priorities": "\u91cd\u70b9\u5224\u65ad",
  "pace": "\u5efa\u8bae\u8282\u594f",
  "hypotheses": "\u5f85\u9a8c\u8bc1\u4e8b\u9879",
  "dailyHint": "\u5148\u5904\u7406\u4eca\u65e5\u5173\u6ce8\uff0c\u518d\u63a8\u8fdb\u672c\u5468\u4e8b\u9879\uff1b\u6bcf\u9879\u5224\u65ad\u90fd\u53ef\u67e5\u770b\u4f9d\u636e\uff0c\u5e76\u4e0e\u5c0f\u807f\u7ee7\u7eed\u5904\u7406\u3002",
  "hypothesisHint": "\u89c4\u5219\u89e6\u53d1\u7684\u5224\u65ad\u9700\u8981\u7ed3\u5408\u4e1a\u52a1\u6838\u5bf9\uff1b\u6682\u7f13\u3001\u8ba8\u8bba\u548c\u51c6\u5907\u8349\u7a3f\u4e0d\u4ee3\u8868\u4e1a\u52a1\u5df2\u7ecf\u5b8c\u6210\u3002",
  "continueTask": "\u7ee7\u7eed\u534f\u4f5c",
  "workspace": "\u534f\u4f5c\u7a7a\u95f4"
};

export const XIAOYU_WORKSPACE = {
  "identity": "\u5f53\u524d\u4efb\u52a1",
  "activity": "\u534f\u4f5c\u8fdb\u5ea6",
  "activityHint": "\u8fd9\u91cc\u8bb0\u5f55\u5206\u6790\u8f6e\u6b21\uff1b\u4e1a\u52a1\u662f\u5426\u4fdd\u5b58\u6216\u53d1\u5e03\uff0c\u4ee5\u6267\u884c\u56de\u6267\u4e3a\u51c6\u3002",
  "previousTurn": "\u6b64\u524d\u7684\u5206\u6790",
  "kinds": {
    "conversation": "\u4efb\u52a1\u534f\u4f5c",
    "research": "\u7814\u7a76\u5206\u6790",
    "form": "\u8868\u5355\u534f\u4f5c",
    "judgement": "\u5224\u65ad\u8ddf\u8fdb"
  },
  "stages": {
    "awaiting": "\u5f85\u7eed\u63a5",
    "running": "\u5904\u7406\u4e2d",
    "paused": "\u5df2\u6682\u505c",
    "completed": "\u5df2\u7ed3\u675f",
    "cancelled": "\u5df2\u53d6\u6d88",
    "interrupted": "\u5df2\u4e2d\u65ad",
    "failed": "\u5f85\u6062\u590d"
  },
  "turns": {
    "running": "\u5206\u6790\u4e2d",
    "succeeded": "\u7b54\u590d\u5b8c\u6210",
    "failed": "\u5206\u6790\u5931\u8d25",
    "interrupted": "\u5df2\u4e2d\u65ad"
  }
} as const;

export const XIAOYU_TEXT = {stoppedGeneration:"本次生成已停止，不再继续此请求。",
  businessTerms: { prepare_business_form: "准备业务资料", business_form_contract: "可填写的业务资料", query_business: "查询业务资料", prepare_customer_registration: "准备客户登记", request_business_execution: "保存业务修改", source_unavailable: "关联资料暂时不可用", targetId: "目标记录", "action=edit": "修改操作", prospect: "潜在客户" },
  businessIssue: "本次处理未完成，请查看操作结果后继续。",
  runDetails: "处理进度",
  runProgressHint: "这里显示已发生的处理步骤，是否修改成功请查看操作结果。",
  runStatuses: { running: "处理中", stop_requested: "正在停止", succeeded: "回复完成", failed: "本次未完成", interrupted: "已停止", checking: "正在核对结果" },
  runSteps: { preparing: "准备处理", reading: "读取相关资料", answering: "整理回复", checking: "检查处理结果", recording: "保留本次回复", completed: "回复已完成", stopping: "停止处理" },
  runAwaitingCheck: "上游状态待核对",
  checkRun: "更新进度",
  modelProcessing: "模型处理中",
  runRequest: "本次请求",
  runState: "请求状态",
  runAttempt: "传输标识",
  runModelCall: "模型调用",
  runProviderState: "上游状态",
  runProviderPhase: "最新阶段",
  runUnknown: "未知",
  stopGeneration:"停止生成", stopRequested:"已请求停止，正在核对结果…", stopUnknown:"暂未确认停止结果，请核对同一请求。", checkStop:"核对停止结果",
  "budgetExceeded": "\u672c\u8f6e\u8bfb\u53d6\u6216\u5206\u6790\u8fbe\u5230\u5904\u7406\u4e0a\u9650\uff0c\u672a\u751f\u6210\u5b8c\u6574\u56de\u7b54\u3002\u95ee\u9898\u5df2\u4fdd\u7559\uff0c\u53ef\u91cd\u65b0\u5206\u6790\uff1b\u6ca1\u6709\u4fdd\u5b58\u6216\u53d1\u5e03\u4e1a\u52a1\u8bb0\u5f55\u3002", "restoreQuestion": "\u91cd\u65b0\u586b\u5165\u539f\u95ee\u9898",
  exportCollaboration:"\u5bfc\u51fa\u672c\u6b21\u534f\u4f5c",
  "focus": "\u8ba8\u8bba\u7126\u70b9",
  "noFocus": "\u6682\u4e0d\u805a\u7126",
  "followPage": "\u81ea\u52a8\u8ddf\u968f\u5f53\u524d\u9875\u9762",
  "focusPage": "\u56fa\u5b9a\u5f53\u524d\u5bf9\u8c61",
  "linkedFocus": "\u5df2\u56fa\u5b9a\u4e1a\u52a1\u5bf9\u8c61",
  "clearFocus": "\u89e3\u9664\u7126\u70b9",
  focusTarget: (n: number) => `\u5173\u8054\u5bf9\u8c61 ${n}`,

  "collapseConclusion": "\u6536\u8d77\u5b8c\u6574\u5185\u5bb9",
  "boardConclusion": "\u5206\u6790\u4e0e\u5efa\u8bae",
  "expandConclusion": "\u5c55\u5f00\u5b8c\u6574\u5185\u5bb9",
  "boardUpdating": "\u5c0f\u807f\u6b63\u5728\u66f4\u65b0\u8fd9\u4efd\u6210\u679c\u2026",

  "boardTitle": "\u534f\u4f5c\u7a7a\u95f4",
  "boardSubtitle": "\u4e00\u8d77\u770b\u6e05\u95ee\u9898\uff0c\u628a\u4e0b\u4e00\u6b65\u843d\u4e0b\u6765",
  "boardLabel": "\u534f\u4f5c\u7a7a\u95f4",
  "boardResults": "\u672c\u6b21\u6210\u679c",
  "boardEmpty": "\u6210\u679c\u4f1a\u7559\u5728\u8fd9\u91cc",
  "boardEmptyHint": "\u5206\u6790\u8d44\u6599\u3001\u8868\u5355\u8349\u7a3f\u548c\u6267\u884c\u8fdb\u5ea6\u653e\u5728\u8fd9\u91cc\uff0c\u6211\u4eec\u5728\u53f3\u4fa7\u7ee7\u7eed\u8ba8\u8bba\u3002",
  "chatSubtitle": "\u4f60\u7684\u9500\u552e\u667a\u80fd\u642d\u6863",
  "chatWelcome": "\u4f60\u597d\uff0c\u6211\u4eec\u4ece\u54ea\u4ef6\u4e8b\u5f00\u59cb\uff1f",
  "chatWelcomeHint": "\u53ef\u4ee5\u4ece\u4eca\u65e5\u5224\u65ad\u4e2d\u7684\u4e8b\u9879\u5f00\u59cb\uff0c\u4e5f\u53ef\u4ee5\u76f4\u63a5\u544a\u8bc9\u6211\uff0c\u4f60\u8981\u63a8\u8fdb\u4ec0\u4e48\u5de5\u4f5c\u3002",
  "chatPlaceholder": "\u548c\u5c0f\u807f\u8bf4\u8bf4\uff0c\u63a5\u4e0b\u6765\u60f3\u505a\u4ec0\u4e48\u2026",
  "readyToDiscuss": "\u8fd9\u4ef6\u4e8b\uff0c\u6211\u4eec\u4e00\u8d77\u770b\u770b",
  "discussHint": "\u53ef\u4ee5\u5148\u6838\u5bf9\u4e1a\u52a1\u60c5\u51b5\uff0c\u518d\u4e00\u8d77\u786e\u5b9a\u4e0b\u4e00\u6b65\u3002",
  "history": "\u5168\u90e8\u4efb\u52a1",
  "newChat": "\u65b0\u5bf9\u8bdd",
  "moreActions": "\u66f4\u591a\u64cd\u4f5c",
  "viewResults": "\u67e5\u770b\u5de5\u4f5c\u677f\u4e0a\u7684\u6210\u679c",
  "thinking": "正在处理，请稍候…",

  "name": "\u5c0f\u807f",
  "subtitle": "\u4e0e\u4f60\u4e00\u8d77\uff0c\u628a\u5224\u65ad\u53d8\u6210\u884c\u52a8",
  "entry": "\u6253\u5f00\u5c0f\u807f\u9762\u677f",
  "title": "\u807f\u7b56 \u00b7 \u5c0f\u807f",
  "conversation": "\u4efb\u52a1\u5bf9\u8bdd",
  "pageAssist": "\u9875\u9762\u586b\u5199",
  "pageTools": "\u9875\u9762\u5efa\u8bae",
  "newTask": "\u65b0\u5efa\u4efb\u52a1",
  "recent": "\u6211\u7684\u4efb\u52a1",
  "emptyTasks": "\u8fd8\u6ca1\u6709\u4efb\u52a1\uff0c\u4ece\u4e00\u4e2a\u95ee\u9898\u5f00\u59cb\u3002",
  "historyLoading": "正在读取历史任务，请稍候…",
  "historyUnavailable": "暂时无法读取历史任务，请重新读取。",
  "historyNotLoaded": "尚未读取历史任务。",
  "retryHistory": "读取历史任务",
  "noSelection": "\u65b0\u4efb\u52a1",
  "privateScope": "\u672c\u4eba\u79c1\u6709 \u00b7 \u5f53\u524d\u5de5\u4f5c\u7a7a\u95f4",
  "phase": "\u8de8\u677f\u5757\u7ee7\u7eed\u6c9f\u901a\uff0c\u4fee\u6539\u5148\u5728\u4e1a\u52a1\u8868\u5355\u4e2d\u590d\u6838\u3002",
  "welcome": "\u4ece\u4e00\u4e2a\u95ee\u9898\uff0c\u5f00\u59cb\u4e00\u8d77\u63a8\u8fdb",
  "welcomeDescription": "\u544a\u8bc9\u6211\u4f60\u60f3\u5206\u6790\u6216\u63a8\u8fdb\u7684\u4e8b\u3002\u5728\u677f\u5757\u95f4\u5207\u6362\uff0c\u4ecd\u53ef\u7ee7\u7eed\u540c\u4e00\u4efb\u52a1\u3002",
  "example": "\u4f8b\u5982\uff1a\u5e2e\u6211\u68b3\u7406\u660e\u5e74\u7684\u76ee\u6807\u5e02\u573a\u548c\u6218\u7565\u65b9\u5411",
  "startHint": "\u9996\u6b21\u53d1\u9001\u4f1a\u521b\u5efa\u4efb\u52a1\uff1b\u5df2\u6709\u4efb\u52a1\u53ef\u4ece\u5de6\u4fa7\u7ee7\u7eed\u3002",
  "notes": "\u4efb\u52a1\u7b14\u8bb0",
  "notesHint": "\u4fdd\u5b58\u540e\u53ef\u5728\u5237\u65b0\u6216\u4e0b\u6b21\u6253\u5f00\u65f6\u6062\u590d\uff0c\u4ec5\u672c\u4eba\u53ef\u89c1\u3002",
  "saveNotes": "\u4fdd\u5b58\u7b14\u8bb0",
  "notesUnsaved": "\u7b14\u8bb0\u5c1a\u672a\u4fdd\u5b58\uff0c\u8bf7\u5148\u4fdd\u5b58\u518d\u5207\u6362\u4efb\u52a1\u3002",
  "notesPlaceholder": "\u8bb0\u5f55\u4f60\u7684\u5224\u65ad\u3001\u51b3\u5b9a\u6216\u4e0b\u4e00\u6b65\u3002",
  "loading": "\u6b63\u5728\u6062\u590d\u4efb\u52a1\u2026",
  "refresh": "\u91cd\u65b0\u6838\u5bf9\u72b6\u6001",
  "recover": "\u6838\u5bf9\u72b6\u6001\u540e\u7ee7\u7eed",
  "resume": "\u7ee7\u7eed\u4efb\u52a1",
  "pause": "\u6682\u505c\u4efb\u52a1",
  "complete": "\u5b8c\u6210\u4efb\u52a1",
  "cancel": "\u53d6\u6d88\u4efb\u52a1",
  "cancelTitle": "\u53d6\u6d88\u8fd9\u4e2a\u4efb\u52a1\uff1f",
  "cancelDescription": "\u5bf9\u8bdd\u548c\u7b14\u8bb0\u4f1a\u4fdd\u7559\uff0c\u4efb\u52a1\u505c\u6b62\u7ee7\u7eed\u3002\u5173\u95ed\u4fa7\u680f\u53ea\u9690\u85cf\u754c\u9762\uff0c\u4e0d\u4f1a\u53d6\u6d88\u4efb\u52a1\u3002",
  "cancelConfirm": "\u786e\u8ba4\u53d6\u6d88",
  "back": "\u8fd4\u56de",
  "full": "\u8fdb\u5165\u534f\u4f5c\u7a7a\u95f4",
  "close": "\u5173\u95ed\u534f\u4f5c\u680f",
  "dock": "\u9875\u9762\u534f\u4f5c",
  "currentPage": "\u5f53\u524d\u9875\u9762",
  "taskGoal": "\u4efb\u52a1\u76ee\u6807",
  "targets": "\u5173\u8054\u5bf9\u8c61",
  "linkPage": "\u5173\u8054\u5f53\u524d\u5bf9\u8c61",
  "pageHint": "\u9875\u9762\u63d0\u793a\u72ec\u7acb\u4e8e\u4efb\u52a1\u76ee\u6807\uff1b\u4e0d\u4f1a\u81ea\u52a8\u628a\u4e0a\u4e2a\u5bf9\u8c61\u7684\u5185\u5bb9\u586b\u5230\u8fd9\u91cc\u3002",
  "noObject": "\u5f53\u524d\u662f\u677f\u5757\u6216\u65b0\u5efa\u9875\u9762",
  "openNotes": "\u67e5\u770b\u7b14\u8bb0",
  "hideNotes": "\u6536\u8d77\u7b14\u8bb0",
  "showTasks": "\u663e\u793a\u4efb\u52a1",
  "hideTasks": "\u6536\u8d77\u4efb\u52a1",
  "proposals": "\u63d0\u6848\u4e0e\u65e7\u5bf9\u8bdd",
  "legacyNotice": "\u539f\u6709\u5bf9\u8c61\u5bf9\u8bdd\u4e0e\u63d0\u6848\u4fdd\u6301\u539f\u5165\u53e3\uff1b\u65e7\u5bf9\u8bdd\u4e0d\u4f1a\u81ea\u52a8\u5e76\u5165\u65b0\u4efb\u52a1\u3002",
  "statusActive": "\u8fdb\u884c\u4e2d",
  "statusPaused": "\u5df2\u6682\u505c",
  "statusCompleted": "\u5df2\u5b8c\u6210",
  "statusCancelled": "\u5df2\u53d6\u6d88",
  "sending": "\u6b63\u5728\u601d\u8003\uff0c\u5173\u95ed\u4fa7\u680f\u540e\u53ef\u56de\u6765\u6838\u5bf9\u7ed3\u679c\u3002",
  "unknown": "\u8fd9\u6b21\u8bf7\u6c42\u5c1a\u672a\u786e\u8ba4\u7ed3\u679c\u3002\u5148\u6838\u5bf9\u72b6\u6001\uff0c\u907f\u514d\u91cd\u590d\u8c03\u7528\u3002",
  "interrupted": "\u8fd0\u884c\u72b6\u6001\u5f85\u6838\u5bf9\uff1b\u786e\u8ba4\u539f\u8c03\u7528\u5df2\u505c\u6b62\u540e\uff0c\u53ef\u6807\u8bb0\u4e2d\u65ad\uff0c\u518d\u7ee7\u7eed\u3002",
  "markInterrupted": "\u6807\u8bb0\u8bf7\u6c42\u4e2d\u65ad",
  "ruleChanged": "\u6267\u884c\u89c4\u5219\u5df2\u66f4\u65b0\uff0c\u8bf7\u91cd\u65b0\u6838\u9a8c\u540e\u7ee7\u7eed\u3002",
  "failed": "\u672c\u6b21\u8bf7\u6c42\u672a\u5b8c\u6210\u3002\u6838\u5bf9\u56de\u6267\u540e\uff0c\u53ef\u4ee5\u4fdd\u7559\u95ee\u9898\u518d\u53d1\u9001\u3002",
  "error": "\u6682\u65f6\u65e0\u6cd5\u7ee7\u7eed\uff0c\u8bf7\u91cd\u65b0\u6838\u5bf9\u72b6\u6001\u3002",
  "conflict": "\u4efb\u52a1\u5df2\u88ab\u5176\u4ed6\u7a97\u53e3\u66f4\u65b0\u3002\u8bf7\u6838\u5bf9\u6700\u65b0\u72b6\u6001\u540e\u518d\u64cd\u4f5c\u3002",
  "sourceChanged": "\u5173\u8054\u8d44\u6599\u5df2\u66f4\u65b0\uff0c\u65e7\u4e0a\u4e0b\u6587\u6682\u505c\u4f7f\u7528\u3002\u8bf7\u65b0\u5efa\u4efb\u52a1\uff0c\u4ee5\u5f53\u524d\u8d44\u6599\u7ee7\u7eed\u3002",
  "accessChanged": "\u5f53\u524d\u6743\u9650\u6216\u5de5\u4f5c\u7a7a\u95f4\u5df2\u53d8\u5316\uff0c\u79c1\u4eba\u5185\u5bb9\u5df2\u505c\u6b62\u5c55\u793a\u3002",
  "sourceUnavailable": "\u5173\u8054\u5bf9\u8c61\u5f53\u524d\u4e0d\u53ef\u8bbf\u95ee\uff0c\u4efb\u52a1\u5185\u5bb9\u5df2\u505c\u6b62\u5c55\u793a\u3002",
  "unavailable": "\u4efb\u52a1\u670d\u52a1\u6682\u4e0d\u53ef\u7528\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5\u3002",
  "toolDenied": "\u8be5\u4efb\u52a1\u5c1a\u672a\u63a5\u901a\u8fd9\u9879\u4e1a\u52a1\u64cd\u4f5c\uff0c\u672a\u6267\u884c\u4fdd\u5b58\u6216\u53d1\u5e03\u3002",
  "formInputFailed": "\u8fd9\u6b21\u8868\u5355\u51c6\u5907\u672a\u5b8c\u6210\uff0c\u539f\u95ee\u9898\u5df2\u4fdd\u7559\u3002\u53ef\u4ee5\u6062\u590d\u539f\u95ee\u9898\u7ee7\u7eed\u5904\u7406\uff0c\u4fdd\u5b58\u7ed3\u679c\u4ee5\u6267\u884c\u56de\u6267\u4e3a\u51c6\u3002",
  "modelFailed": "\u672c\u6b21\u5bf9\u8bdd\u672a\u5b8c\u6210\uff0c\u5c1a\u672a\u83b7\u5f97\u6709\u6548\u56de\u7b54\u3002",
  "verificationUnavailable": "\u6682\u65f6\u65e0\u6cd5\u590d\u6838\u5f53\u524d\u8bbf\u95ee\u6743\u9650\uff0c\u672c\u8f6e\u672a\u4ea4\u4ed8\u56de\u7b54\u3002\u8bf7\u7a0d\u540e\u91cd\u8bd5\u3002",
  "persistenceFailed": "\u672c\u8f6e\u56de\u7b54\u672a\u80fd\u4fdd\u5b58\uff0c\u539f\u95ee\u9898\u5df2\u4fdd\u7559\u3002\u8bf7\u7a0d\u540e\u91cd\u8bd5\u3002",
  "completionFailed": "\u672c\u8f6e\u7ed3\u679c\u6682\u65f6\u65e0\u6cd5\u4ea4\u4ed8\uff0c\u8bf7\u5237\u65b0\u4efb\u52a1\u6838\u5bf9\u72b6\u6001\u3002",
  "quota": "\u5f53\u524d\u5bf9\u8bdd\u989d\u5ea6\u4e0d\u8db3\u3002",
  "legacyPageHint": "\u9875\u9762\u586b\u5199\u6cbf\u7528\u539f\u8868\u5355\u80fd\u529b\uff0c\u5f53\u524d\u4e0e\u4efb\u52a1\u5bf9\u8bdd\u5206\u5f00\uff1b\u5207\u56de\u540e\u4ecd\u4fdd\u7559\u672c\u4efb\u52a1\u3002",
  "navigate": "\u524d\u5f80\u4e1a\u52a1\u9875\u9762",
  "segmentNew": "\u65b0\u5efa\u7ec6\u5206\u5e02\u573a",
  "strategyHome": "\u6218\u7565\u89c4\u5212",
  "products": "\u4ea7\u54c1\u76ee\u5f55",
  "unnamedTarget": "\u4e1a\u52a1\u5bf9\u8c61",
  "readOnly": "\u4efb\u52a1\u5df2\u7ed3\u675f\uff0c\u5bf9\u8bdd\u4e0e\u7b14\u8bb0\u53ef\u67e5\u9605\u3002",
  "conversationFailed": "\u5f85\u6838\u5bf9\u8bf7\u6c42",
  "discardNotes": "\u653e\u5f03\u672a\u4fdd\u5b58\u7b14\u8bb0",
  "keepEditing": "\u7ee7\u7eed\u7f16\u8f91",
  "interruptTitle": "\u6807\u8bb0\u8bf7\u6c42\u5df2\u4e2d\u65ad\uff1f",
  "interruptDescription": "\u8bf7\u5148\u6838\u5bf9\u8c03\u7528\u72b6\u6001\u3002\u6b64\u64cd\u4f5c\u53ea\u5173\u95ed\u672a\u5b8c\u6210\u56de\u6267\uff0c\u4e0d\u627f\u8bfa\u64a4\u9500\u5df2\u53d1\u9001\u7684\u6a21\u578b\u8c03\u7528\u3002",
  "selectTask": "\u7ee7\u7eed\u8fd9\u9879\u4efb\u52a1"
} as const;

export const XIAOYU_MEMORY = {
  older: "\u8f83\u65e9\u8bb0\u5fc6", newer: "\u8f83\u65b0\u8bb0\u5fc6", refresh: "\u91cd\u65b0\u8bfb\u53d6",
  title: "\u6211\u7684\u8bb0\u5fc6",
  subtitle: "\u4ec5\u672c\u4eba\u53ef\u89c1 \u00b7 \u4ec5\u5f53\u524d\u5de5\u4f5c\u7a7a\u95f4",
  hint: "\u505c\u7528\u548c\u7ea0\u6b63\u7acb\u5373\u5f71\u54cd\u68c0\u7d22\u3002\u5f15\u7528\u65e7\u7248\u672c\u7684\u4efb\u52a1\u4f1a\u6682\u505c\u56de\u653e\uff1b\u56e2\u961f\u4e1a\u52a1\u77e5\u8bc6\u5355\u72ec\u7ba1\u7406\u3002",
  back: "\u8fd4\u56de\u5c0f\u807f", new: "\u65b0\u589e\u8bb0\u5fc6", text: "\u8bb0\u5fc6\u5185\u5bb9", kind: "\u5185\u5bb9\u7c7b\u578b",
  fact: "\u4e1a\u52a1\u4e8b\u5b9e", decision: "\u7528\u6237\u51b3\u7b56", inference: "\u6a21\u578b\u63a8\u65ad", hypothesis: "\u5f85\u9a8c\u8bc1\u5047\u8bbe",
  save: "\u4fdd\u5b58", cancel: "\u53d6\u6d88", edit: "\u7ea0\u6b63", stop: "\u505c\u6b62\u4f7f\u7528", restore: "\u6062\u590d\u4f7f\u7528",
  active: "\u4f7f\u7528\u4e2d", stopped: "\u5df2\u505c\u7528", unavailable: "\u6765\u6e90\u5df2\u5931\u6548\uff0c\u6b63\u6587\u505c\u6b62\u5c55\u793a",
  empty: "\u8fd8\u6ca1\u6709\u957f\u671f\u8bb0\u5fc6\u3002\u5bf9\u8bdd\u540e\u4f1a\u5728\u79c1\u6709\u8303\u56f4\u5185\u63d0\u70bc\uff0c\u4e5f\u53ef\u624b\u52a8\u8bb0\u5f55\u3002",
  failure: "\u64cd\u4f5c\u672a\u5b8c\u6210\uff0c\u8bf7\u91cd\u65b0\u8bfb\u53d6\u6700\u65b0\u72b6\u6001\u3002",
  updated: "\u66f4\u65b0\u65f6\u95f4", source: "\u6765\u6e90", user: "\u672c\u4eba\u8bb0\u5f55", model: "\u5bf9\u8bdd\u63d0\u70bc", revision: "\u7248\u672c",
  history: "\u67e5\u627e\u6211\u7684\u5bf9\u8bdd", search: "\u67e5\u627e", query: "\u8f93\u5165\u81f3\u5c11\u4e24\u4e2a\u5b57\uff0c\u4ec5\u68c0\u7d22\u672c\u4eba\u53ef\u8bbf\u95ee\u7684\u5386\u53f2",
  openTask: "\u6253\u5f00\u539f\u4efb\u52a1", capture: "\u91cd\u65b0\u63d0\u70bc\u5f53\u524d\u5bf9\u8bdd", loading: "\u6b63\u5728\u8bfb\u53d6\u2026",
  limit: "\u6bcf\u6761\u6700\u591a 1200 \u5b57\uff1b\u4e1a\u52a1\u4e8b\u5b9e\u9700\u8981\u53ef\u6838\u9a8c\u6765\u6e90\uff0c\u624b\u52a8\u65b0\u589e\u53ef\u5148\u8bb0\u4e3a\u51b3\u7b56\u6216\u5047\u8bbe\u3002"
} as const;
export const XIAOYU_KNOWLEDGE = {
  "newer": "\u4e0a\u4e00\u9875",
  "older": "\u4e0b\u4e00\u9875",
  "title": "\u56e2\u961f\u77e5\u8bc6",
  "description": "\u72ec\u7acb\u7ef4\u62a4\u4e1a\u52a1\u77e5\u8bc6\uff0c\u6309\u8303\u56f4\u5171\u4eab\uff0c\u4e0e\u79c1\u4eba\u8bb0\u5fc6\u5206\u5f00\u3002",
  "add": "\u65b0\u589e\u77e5\u8bc6",
  "boundary": "\u53ea\u5171\u4eab\u5ba1\u9605\u540e\u7684\u4e1a\u52a1\u5185\u5bb9\u3002\u6e90\u8bb0\u5f55\u7684\u8bfb\u53d6\u6743\u9650\u4ecd\u7136\u6709\u6548\uff1b\u804a\u5929\u3001\u79c1\u4eba\u8bb0\u5fc6\u548c\u7b14\u8bb0\u4e0d\u4f1a\u81ea\u52a8\u5171\u4eab\u3002",
  "error": "\u64cd\u4f5c\u672a\u5b8c\u6210\uff0c\u8bf7\u91cd\u65b0\u8bfb\u53d6\u6700\u65b0\u72b6\u6001\uff1b\u6765\u6e90\u6216\u5171\u4eab\u8303\u56f4\u53ef\u80fd\u5df2\u53d8\u66f4\u3002",
  "edit": "\u4fee\u8ba2\u77e5\u8bc6",
  "name": "\u77e5\u8bc6\u6807\u9898",
  "content": "\u4e1a\u52a1\u5185\u5bb9",
  "scope": "\u53ea\u5904\u7406\u6240\u9009\u5bf9\u8c61\u548c\u5f53\u524d\u5185\u5bb9\u3002\u4f60\u7684\u660e\u786e\u63d0\u4ea4\u5df2\u786e\u8ba4\u672c\u6b21\u64cd\u4f5c\uff1b\u672a\u6267\u884c\u9879\u6062\u590d\u540e\u4e0d\u4f1a\u81ea\u52a8\u4fdd\u5b58\u3002",
  "workspace": "\u5de5\u4f5c\u7a7a\u95f4",
  "members": "\u6307\u5b9a\u6210\u5458",
  "findMembers": "\u67e5\u627e\u6388\u6743\u6210\u5458",
  "sources": "\u4e1a\u52a1\u6765\u6e90",
  "sourcesHint": "\u53ef\u9009\u53d6\u5f53\u524d\u4efb\u52a1\u5173\u8054\u7684\u4e1a\u52a1\u8bb0\u5f55\uff0c\u4ec5\u4fdd\u5b58\u4e1a\u52a1 UUID \u4e0e\u7248\u672c\uff0c\u4e0d\u4fdd\u5b58\u5bf9\u8bdd\u5f15\u7528\u3002",
  "reviewOnly": "\u6211\u5df2\u68c0\u67e5\u5185\u5bb9\uff0c\u4ec5\u5305\u542b\u53ef\u5171\u4eab\u7684\u4e1a\u52a1\u77e5\u8bc6\uff0c\u4e0d\u5305\u542b\u79c1\u4eba\u804a\u5929\u6216\u8bb0\u5fc6\u3002",
  "preview": "\u9884\u89c8\u5171\u4eab\u5185\u5bb9",
  "previewNote": "\u4ec5\u4ee5\u4e0a\u4e1a\u52a1\u6b63\u6587\u53ca\u6765\u6e90\u8fdb\u5165\u56e2\u961f\u77e5\u8bc6\uff0c\u6765\u6e90\u6743\u9650\u4e0e\u5171\u4eab\u8303\u56f4\u53d6\u4ea4\u96c6\u3002",
  "share": "\u786e\u8ba4\u5171\u4eab",
  "empty": "\u6682\u65e0\u53ef\u7528\u56e2\u961f\u77e5\u8bc6\u3002\u6765\u6e90\u53d8\u66f4\u6216\u6743\u9650\u5931\u6548\u7684\u5185\u5bb9\u4f1a\u505c\u6b62\u5c55\u793a\u3002"
} as const;

export const XIAOYU_TOPICS = {
  loading: "\u6b63\u5728\u8bfb\u53d6\u5224\u65ad\u2026",
  checking: "\u6b63\u5728\u68c0\u67e5\u66f4\u65b0",
  updating: "\u6b63\u5728\u66f4\u65b0\u7ed3\u679c",
  refreshHint: "\u68c0\u67e5\u4e1a\u52a1\u53d8\u5316\uff1b\u6ca1\u6709\u53d8\u5316\u65f6\u4fdd\u7559\u5f53\u524d\u5224\u65ad",
  scheduleHint: "\u6bcf\u5929 08:00\uff08\u5317\u4eac\u65f6\u95f4\uff09\u751f\u6210\u6bcf\u65e5\u5224\u65ad\uff0c\u4e1a\u52a1\u53d8\u5316\u540e\u66f4\u65b0",
  triggerRule: "\u89e6\u53d1\u6761\u4ef6",
  dueAt: "\u7ea6\u5b9a\u5230\u671f",
  recordedEvidence: "\u5df2\u8bb0\u5f55\u7684\u4f9d\u636e",
  structuralBasis: "\u4f9d\u636e\u5f53\u524d\u53ef\u89c1\u4e1a\u52a1\u7ed3\u6784\u4e0e\u8bb0\u5f55\u72b6\u6001\u5224\u65ad\uff1b\u7f3a\u5c11\u8bb0\u5f55\u4e0d\u7b49\u4e8e\u5b9e\u9645\u672a\u53d1\u751f\u3002",
  evidenceHint: "\u8fd9\u91cc\u53ea\u5217\u51fa\u652f\u6491\u672c\u6761\u5224\u65ad\u7684\u8bb0\u5f55\uff1b\u672a\u8bb0\u5f55\u7684\u4fe1\u606f\u4e0d\u63a8\u65ad\u4e3a\u4e8b\u5b9e\u3002",
  recordReference: "\u76f8\u5173\u4e1a\u52a1\u8bb0\u5f55",
  evidenceKinds: {"interaction": "\u8ddf\u8fdb\u8bb0\u5f55", "commitment": "\u627f\u8bfa\u4e8b\u9879", "structure": "\u4e1a\u52a1\u7ed3\u6784", "metric": "\u8ba1\u7b97\u53e3\u5f84"},

  todayShort: "\u4eca\u65e5",
  weekShort: "\u672c\u5468",
  watchShort: "\u89c2\u5bdf",
  "moreActions": "\u66f4\u591a\u5904\u7406",
  "verified": "\u5df2\u9a8c\u8bc1",
  "pendingVerification": "\u5f85\u9a8c\u8bc1",
  "noLongerTriggered": "\u5f53\u524d\u89c4\u5219\u672a\u518d\u89e6\u53d1\uff0c\u8bf7\u9a8c\u8bc1\u5904\u7406\u7ed3\u679c\u3002",
  "title": "\u4eca\u65e5\u5224\u65ad",
  "scopeHint": "\u89c4\u5219\u8ba1\u7b97 \u00b7 \u4ec5\u542b\u6709\u6743\u67e5\u770b\u7684\u6570\u636e",
  "scope": "\u53ea\u5904\u7406\u6240\u9009\u5bf9\u8c61\u548c\u5f53\u524d\u5185\u5bb9\u3002\u4f60\u7684\u660e\u786e\u63d0\u4ea4\u5df2\u786e\u8ba4\u672c\u6b21\u64cd\u4f5c\uff1b\u672a\u6267\u884c\u9879\u6062\u590d\u540e\u4e0d\u4f1a\u81ea\u52a8\u4fdd\u5b58\u3002",
  "defaultScope": "\u9ed8\u8ba4\u8303\u56f4",
  "mine": "\u6211\u7684\u5ba2\u6237",
  "all": "\u53ef\u89c1\u8303\u56f4",
  "refresh": "\u5237\u65b0\u5224\u65ad",
  "unavailable": "\u5224\u65ad\u4f9d\u636e\u5df2\u53d8\u5316\u6216\u6682\u65f6\u65e0\u6cd5\u6838\u9a8c\uff0c\u8bf7\u5237\u65b0\u540e\u67e5\u770b\uff1b\u4ecd\u5b58\u5728\u7684\u95ee\u9898\u4e0d\u4f1a\u6807\u4e3a\u89e3\u51b3\u3002",
  "none": "\u5f53\u524d\u8303\u56f4\u6682\u65e0\u9700\u8981\u5904\u7406\u7684\u5224\u65ad\u3002",
  "insufficient": "\u5f53\u524d\u8d44\u6599\u4e0d\u8db3\uff0c\u6682\u4e0d\u80fd\u4f5c\u51fa\u5224\u65ad\u3002",
  "today": "\u4eca\u65e5\u5173\u6ce8",
  "week": "\u672c\u5468\u5904\u7406",
  "watch": "\u6301\u7eed\u89c2\u5bdf",
  "open": "\u5f85\u5904\u7406",
  "processing": "\u5904\u7406\u4e2d",
  "evidence": "\u67e5\u770b\u4f9d\u636e",
  "source": "\u67e5\u770b\u4e1a\u52a1\u8bb0\u5f55",
  "discuss": "\u4e0e\u5c0f\u807f\u8ba8\u8bba",
  "process": "\u5f00\u59cb\u5904\u7406",
  "verify": "\u9a8c\u8bc1\u7ed3\u679c",
  "snooze": "\u6682\u7f13\u4e03\u5929",
  "less": "\u6536\u8d77\u5176\u4ed6\u5224\u65ad",
  "more": "\u5c55\u5f00\u5176\u4ed6\u5224\u65ad"
} as const;

export const XIAOYU_FORMS = {
  choicesFailed: "\u9009\u9879\u6682\u65f6\u65e0\u6cd5\u8f7d\u5165\uff0c\u5f53\u524d\u8349\u7a3f\u5df2\u4fdd\u7559\u3002\u8bf7\u91cd\u8bd5\u3002",
  registrationHint: "\u4ec5\u540d\u79f0\u5fc5\u586b\u3002\u5df2\u6838\u5b9e\u7684\u4fe1\u606f\u53ef\u76f4\u63a5\u786e\u8ba4\uff1b\u672a\u77e5\u7684\u975e\u5fc5\u586b\u8d44\u6599\u53ef\u4ee5\u7559\u7a7a\u3002",
  visit: "\u62dc\u8bbf",
  contract: "\u5408\u540c",
  project: "\u4ea4\u4ed8\u9879\u76ee",
  instalment: "\u56de\u6b3e\u8ba1\u5212",
  nativeUnknown: "\u4fdd\u5b58\u7ed3\u679c\u5c1a\u672a\u6838\u5b9e\uff0c\u8bf7\u4fdd\u6301\u5f53\u524d\u9875\u9762\u5e76\u518d\u6b21\u70b9\u51fb\u4fdd\u5b58\uff0c\u6838\u9a8c\u539f\u8bf7\u6c42\uff1b\u8bf7\u52ff\u53e6\u5efa\u91cd\u590d\u8bb0\u5f55\u3002",

  opportunity: "\u5546\u673a",
  campaign: "\u8425\u9500\u6d3b\u52a8",
  execution: "\u6d3b\u52a8\u6267\u884c",
  lead: "\u9700\u6c42\u7ebf\u7d22",

supplement:"\u96c6\u4e2d\u8865\u586b",editCommon:"\u8865\u5145\u4e0e\u4fee\u6539",retain:"\u4fdd\u7559\u672c\u9879\u4fee\u6539",retainAll:"\u4fdd\u7559\u5168\u90e8\u4fee\u6539",expandAll:"\u5c55\u5f00\u5168\u90e8\u8865\u586b\u9879",draftOnly:"\u4ec5\u4fdd\u7559\u4efb\u52a1\u8349\u7a3f\uff0c\u5c1a\u672a\u5199\u5165\u4e1a\u52a1\u8bb0\u5f55",partialSync:"\u90e8\u5206\u8349\u7a3f\u672a\u80fd\u540c\u6b65\u3002\u5df2\u4fdd\u7559\u5f53\u524d\u8f93\u5165\uff0c\u8bf7\u68c0\u67e5\u5bf9\u5e94\u6761\u76ee\u540e\u91cd\u8bd5\u3002",choose:"\u8bf7\u9009\u62e9",empty:"\u5f85\u8865\u5145",referenceUnavailable:"\u5173\u8054\u4fe1\u606f\u5f85\u6838\u5bf9",choicesUnavailable:"\u6b63\u5728\u6838\u5bf9\u53ef\u7528\u9009\u9879\uff1b\u82e5\u6301\u7eed\u672a\u8f7d\u5165\uff0c\u53ef\u91cd\u8bd5\u3002",editingOriginal:"\u6b64\u9879\u6b63\u5728\u4e0a\u65b9\u539f\u4e1a\u52a1\u8868\u5355\u4e2d\u590d\u6838\uff0c\u8bf7\u5728\u90a3\u91cc\u8865\u5145\u3002",extracted:"\u6765\u6e90\u63d0\u53d6\uff0c\u5f85\u590d\u6838",yes:"\u662f",no:"\u5426",structured:"\u7ed3\u6784\u5316\u660e\u7ec6\uff0c\u5c55\u5f00\u539f\u8868\u5355\u67e5\u770b",values:{
    create: "\u65b0\u5efa",
    save_plan: "\u4fdd\u5b58\u8ba1\u5212",
    confirm_plan: "\u786e\u8ba4\u8ba1\u5212",
    feedback: "\u767b\u8bb0\u53cd\u9988",
    correct_feedback: "\u66f4\u6b63\u53cd\u9988",
    schedule_action: "\u5b89\u6392\u4e0b\u4e00\u6b65",
    action_result: "\u8bb0\u5f55\u884c\u52a8\u7ed3\u679c",
    publish_report: "\u6c89\u6dc0\u6240\u9009\u6210\u679c",
    cancel: "\u53d6\u6d88\u9879\u76ee",
    milestone: "\u66f4\u65b0\u91cc\u7a0b\u7891",
    line: "\u5408\u540c\u6761\u76ee",
    renewal_outcome: "\u8bb0\u5f55\u7eed\u7ea6\u7ed3\u679c",
    renew: "\u7eed\u8ba2\u5408\u540c",
    transition: "\u66f4\u65b0\u56de\u6b3e",
    draft: "\u8349\u7a3f",
    terminated: "\u5df2\u7ec8\u6b62",
    one_off: "\u4e00\u6b21\u6027\u4ea4\u4ed8",
    subscription: "\u8ba2\u9605\u670d\u52a1",
    invoiced: "\u5df2\u5f00\u7968",
    settled: "\u5df2\u6536\u6b3e",
    overdue: "\u5df2\u903e\u671f",
    written_off: "\u5df2\u6838\u9500",
    planned: "\u8ba1\u5212\u4e2d",
    missed: "\u5df2\u5ef6\u671f",
    downgraded: "\u7f29\u51cf\u7eed\u7ea6",
    lost: "\u672a\u7eed\u7ea6",

    edit: "\u7f16\u8f91\u5546\u673a",
    advance: "\u63a8\u8fdb\u9636\u6bb5",
    commitment: "\u65b0\u589e\u7ea6\u5b9a",
    we_owe: "\u6211\u65b9\u627f\u8bfa",
    they_owe: "\u5ba2\u6237\u627f\u8bfa",

    outreach: "\u5ba2\u6237\u89e6\u8fbe",
    content: "\u5185\u5bb9\u4f20\u64ad",
    event: "\u6d3b\u52a8\u7ec4\u7ec7",
    nurture: "\u6301\u7eed\u57f9\u80b2",
    handoff: "\u9700\u6c42\u4ea4\u63a5",
    pending: "\u5f85\u5904\u7406",
    in_progress: "\u8fdb\u884c\u4e2d",
    done: "\u5df2\u5b8c\u6210",
    skipped: "\u5df2\u8df3\u8fc7",
"standard": "\u666e\u901a\u5ba2\u6237", "key": "\u91cd\u70b9\u5ba2\u6237", "strategic": "\u6218\u7565\u5ba2\u6237", "active": "\u8fdb\u884c\u4e2d", "paused": "\u5df2\u6682\u505c", "retired": "\u5df2\u7ed3\u675f", "existing": "\u5df2\u6709\u4ea7\u54c1", "new": "\u521b\u65b0\u4ea7\u54c1", "focus": "\u91cd\u70b9\u63a8\u8fdb", "validate": "\u9a8c\u8bc1\u63a2\u7d22", "company": "\u516c\u53f8\u89c4\u5212", "regions": "\u533a\u57df\u89c4\u5212", "revenue": "\u8425\u6536", "new_logo": "\u65b0\u5ba2", "gross_margin": "\u6bdb\u5229\u7387", "pipeline": "\u7ba1\u9053", "true": "\u662f", "false": "\u5426"},
  reviewDone: "\u5b8c\u6210\u590d\u6838", openOriginal: "\u5230\u539f\u9875\u9762\u7cbe\u4fee", account: "\u5ba2\u6237\u8d44\u6599",
  "before": "\u539f\u503c",
  "after": "\u62df\u586b\u503c",
  "unchanged": "\u4fdd\u7559",
  labels:{
    contractNo: "\u5408\u540c\u7f16\u53f7",
    totalAmount: "\u5408\u540c\u91d1\u989d",
    termStart: "\u670d\u52a1\u5f00\u59cb",
    termEnd: "\u670d\u52a1\u7ed3\u675f",
    noticeDays: "\u901a\u77e5\u63d0\u524d\u5929\u6570",
    signedAt: "\u7b7e\u7ea6\u65e5\u671f",
    parentContractId: "\u539f\u5408\u540c",
    lineId: "\u5408\u540c\u6761\u76ee",
    productId: "\u4ea7\u54c1",
    quantity: "\u6570\u91cf",
    unitPrice: "\u5355\u4ef7",
    eventType: "\u7eed\u7ea6\u7ed3\u679c",
    projectNo: "\u9879\u76ee\u7f16\u53f7",
    managerSub: "\u9879\u76ee\u8d1f\u8d23\u4eba",
    contractAmount: "\u5408\u540c\u91d1\u989d",
    engagementType: "\u4ea4\u4ed8\u65b9\u5f0f",
    milestoneId: "\u91cc\u7a0b\u7891",
    sequence: "\u987a\u5e8f",
    completedAt: "\u5b8c\u6210\u65e5\u671f",
    acceptanceAt: "\u9a8c\u6536\u65e5\u671f",
    acceptanceBy: "\u9a8c\u6536\u4eba",
    projectId: "\u4ea4\u4ed8\u9879\u76ee",
    plannedAmount: "\u8ba1\u5212\u91d1\u989d",
    actualAmount: "\u5b9e\u6536\u91d1\u989d",
    at: "\u6536\u6b3e\u65e5\u671f",

    action: "\u64cd\u4f5c\u7c7b\u578b",
    requirement: "\u672c\u5355\u9700\u6c42",
    amount: "\u5546\u673a\u91d1\u989d",
    expectedCloseAt: "\u9884\u8ba1\u6210\u4ea4",
    customerBudget: "\u5ba2\u6237\u9884\u7b97",
    contractTypeId: "\u5408\u540c\u7c7b\u578b",
    businessFormId: "\u4e1a\u52a1\u5f62\u6001",
    to: "\u76ee\u6807\u9636\u6bb5",
    reason: "\u63a8\u8fdb\u8bf4\u660e",
    statement: "\u7ea6\u5b9a\u5185\u5bb9",
    direction: "\u627f\u8bfa\u65b9\u5411",
    counterpartContactId: "\u5bf9\u65b9\u8054\u7cfb\u4eba",
    campaignNo: "\u6d3b\u52a8\u7f16\u53f7",
    planId: "\u5173\u8054\u6218\u7565",
    channel: "\u6d3b\u52a8\u6e20\u9053",
    budgetAmount: "\u9884\u7b97\u91d1\u989d",
    currency: "\u5e01\u79cd",
    startsAt: "\u5f00\u59cb\u65e5\u671f",
    endsAt: "\u7ed3\u675f\u65e5\u671f",
    campaignId: "\u6765\u6e90\u6d3b\u52a8",
    title: "\u4e8b\u9879\u6807\u9898",
    actionType: "\u884c\u52a8\u7c7b\u578b",
    assigneeSub: "\u6267\u884c\u4eba",
    dueAt: "\u622a\u6b62\u65e5\u671f",
    companyName: "\u5ba2\u6237\u540d\u79f0",
    contactName: "\u5ba2\u6237\u8054\u7cfb\u4eba",
    subject: "\u9700\u6c42\u4e3b\u9898",
    accountId: "\u5173\u8054\u5ba2\u6237",
    contactId: "\u5ba2\u6237\u8054\u7cfb\u4eba",
    nextFollowUpOn: "\u4e0b\u6b21\u8ddf\u8fdb",
"region": "\u6240\u5c5e\u5927\u533a", "province": "\u6240\u5c5e\u7701\u4efd", "industryId": "\u6240\u5c5e\u884c\u4e1a", "segmentId": "\u7ec6\u5206\u5e02\u573a", "customerTypeId": "\u5ba2\u6237\u7c7b\u578b", "customerSizeId": "\u5ba2\u6237\u89c4\u6a21", "customerNatureId": "\u5ba2\u6237\u6027\u8d28", "creditCode": "\u7edf\u4e00\u4fe1\u7528\u4ee3\u7801", "website": "\u4f01\u4e1a\u7f51\u7ad9", "employeeCount": "\u5458\u5de5\u4eba\u6570", "tier": "\u5ba2\u6237\u7b49\u7ea7", "parentId": "\u4e0a\u7ea7\u5ba2\u6237", "childLinks": "\u4e0b\u7ea7\u5ba2\u6237", "plan": "\u7ecf\u8425\u8ba1\u5212","industries": "\u884c\u4e1a\u8303\u56f4", "regions": "\u533a\u57df\u8303\u56f4", "sizes": "\u5ba2\u6237\u89c4\u6a21", "needSummary": "\u9700\u6c42\u6458\u8981", "customerNeed": "\u5171\u6027\u9700\u6c42", "buyingScenario": "\u91c7\u8d2d\u573a\u666f", "expectedOutcome": "\u9884\u671f\u6210\u6548", "entryBarrier": "\u8fdb\u5165\u6761\u4ef6", "valuePropositionId": "\u4ef7\u503c\u4e3b\u5f20", "goals": "\u6218\u7565\u76ee\u6807", "pathIds": "\u5b9e\u73b0\u8def\u5f84", "people": "\u4eba\u529b\u6570\u91cf", "peopleNote": "\u4eba\u529b\u8bf4\u660e", "funds": "\u8d44\u91d1\u6295\u5165", "fundsNote": "\u8d44\u91d1\u8bf4\u660e", "technology": "\u6280\u672f\u6295\u5165", "technologyNote": "\u6280\u672f\u8bf4\u660e", "milestones": "\u9636\u6bb5\u91cc\u7a0b", "risks": "\u98ce\u9669\u5047\u8bbe", "markets": "\u5e02\u573a\u5c5e\u6027", "offerings": "\u4ea7\u54c1\u65b9\u6848\u5c5e\u6027", "extensions": "\u8865\u5145\u4fe1\u606f", "dependencies": "\u4f9d\u8d56\u6218\u7565", "additionalValueIds": "\u8865\u5145\u4e3b\u5f20", "channels": "\u6e20\u9053\u6a21\u5f0f", "businessModel": "\u5546\u4e1a\u6a21\u5f0f", "strategyAcceptances": "\u6218\u7565\u627f\u63a5", "releaseScope": "\u53d1\u5e03\u8303\u56f4", "companyRevisionId": "\u516c\u53f8\u89c4\u5212\u7248\u672c", "periods": "\u5468\u671f\u8bbe\u7f6e", "targets": "\u7ecf\u8425\u76ee\u6807", "budgets": "\u5ba2\u6237\u9884\u7b97", "contributions": "\u5ba2\u6237\u8d21\u732e", "team": "\u56e2\u961f\u5206\u914d", "actions": "\u6267\u884c\u884c\u52a8", "assumptions": "\u5173\u952e\u5047\u8bbe", "allocationNote": "\u5206\u914d\u8bf4\u660e", "capacityNote": "\u4ea7\u80fd\u8bf4\u660e", "schemaVersion": "\u6570\u636e\u683c\u5f0f", "name": "\u540d\u79f0", "priority": "\u663e\u793a\u987a\u5e8f", "status": "\u72b6\u6001", "criteria": "\u5ba2\u7fa4\u4e0e\u9700\u6c42", "solutionIds": "\u5173\u8054\u65b9\u6848", "productIds": "\u5173\u8054\u4ea7\u54c1", "summary": "\u65b9\u6848\u7b80\u4ecb", "scenario": "\u5e94\u7528\u573a\u666f", "novelty": "\u4ea7\u54c1\u5c5e\u6027", "items": "\u4ea7\u54c1\u6784\u6210", "period": "\u6267\u884c\u5468\u671f", "ownerSub": "\u8d1f\u8d23\u4eba", "objective": "\u6218\u7565\u5b9a\u4f4d", "strategyTypeId": "\u6218\u7565\u7c7b\u578b", "result": "\u76ee\u6807\u4e0e\u843d\u5730", "changeReason": "\u4fee\u8ba2\u8bf4\u660e", "targetMarkets": "\u76ee\u6807\u5e02\u573a", "year": "\u5e74\u5ea6", "content": "\u89c4\u5212\u5185\u5bb9"},
  fields:"\u8868\u5355\u5b57\u6bb5",sources:"\u4e1a\u52a1\u4f9d\u636e",entries:"\u9879",
  "draftSnapshot": "\u5c0f\u807f\u8868\u5355\u8349\u7a3f", "savedSnapshot": "\u5df2\u4fdd\u5b58 \u00b7 \u8349\u7a3f\u5feb\u7167",
  "notSaved": "\u5c0f\u807f\u8868\u5355\u8349\u7a3f \u00b7 \u5c1a\u672a\u4fdd\u5b58\u4e1a\u52a1\u8bb0\u5f55",
  "open": "\u6253\u5f00\u8868\u5355\u590d\u6838",
  "protected": "\u5df2\u4fdd\u7559\u4eba\u5de5\u8c03\u6574\u5b57\u6bb5",
  "unavailable": "\u8349\u7a3f\u6682\u672a\u540c\u6b65\uff0c\u8bf7\u91cd\u8bd5\uff1b\u5f53\u524d\u8868\u5355\u5185\u5bb9\u4ecd\u4fdd\u7559\u3002",
  "syncing": "\u6b63\u5728\u4fdd\u7559\u4f60\u7684\u4fee\u6539\u2026",
  "retry": "\u91cd\u8bd5\u540c\u6b65",
  "segment": "\u7ec6\u5206\u5e02\u573a",
  "solution": "\u4ea7\u54c1\u65b9\u6848",
  "strategy": "\u6218\u7565\u89c4\u5212",
  "sales_plan": "\u9500\u552e\u89c4\u5212"
} as const;

export const XIAOYU_HANDOFF = {
  failedTitle: "\u4fdd\u5b58\u672a\u5b8c\u6210",
  failedHint: "\u5df2\u786e\u8ba4\uff0c\u4f46\u5c1a\u672a\u4fdd\u5b58\u6210\u529f\u3002\u8bf7\u67e5\u770b\u4e0b\u65b9\u539f\u56e0\u540e\u7ee7\u7eed\uff1b\u5f53\u524d\u8349\u7a3f\u5df2\u4fdd\u7559\u3002",
  retrySave: "\u590d\u6838\u5e76\u91cd\u8bd5",
  item: (index: number) => `\u4fee\u6539 ${index}`,
  recoveryHint: "\u5df2\u4fdd\u5b58\u9879\u4ee5\u56de\u6267\u4e3a\u51c6\u3002\u4e1a\u52a1\u6765\u6e90\u5df2\u53d8\u5316\uff0c\u5269\u4f59\u9879\u9700\u91cd\u65b0\u590d\u6838\u540e\u7ee7\u7eed\u3002",
  label: "\u5f85\u4f60\u786e\u8ba4\u7684\u4fee\u6539",
  title: (count: number) => `\u8bf7\u786e\u8ba4\u8fd9 ${count} \u9879\u4fee\u6539`,
  awaitingHint: "\u5c0f\u807f\u5df2\u51c6\u5907\u597d\uff0c\u786e\u8ba4\u540e\u624d\u80fd\u4fdd\u5b58\u5e76\u7ee7\u7eed\u3002",
  complete: "\u4fee\u6539\u5df2\u5168\u90e8\u4fdd\u5b58",
  completeHint: "\u4fdd\u5b58\u7ed3\u679c\u5df2\u6838\u5b9e\uff0c\u53ef\u4ee5\u7ee7\u7eed\u4e0b\u4e00\u6b65\u3002",
  progress: (saved: number, total: number) => `\u5df2\u4fdd\u5b58 ${saved}/${total} \u9879\uff0c\u8bf7\u7ee7\u7eed\u786e\u8ba4\u5269\u4f59\u4fee\u6539\u3002`,
  saved: "\u5df2\u4fdd\u5b58",
  status: {checking:"\u6838\u5bf9\u4e2d",review:"\u5f85\u4f60\u786e\u8ba4",pending:"\u5f85\u4f60\u786e\u8ba4",failed:"\u9700\u8c03\u6574",saved:"\u5df2\u4fdd\u5b58",unavailable:"\u9700\u91cd\u65b0\u590d\u6838"},
  accept: "\u63a5\u53d7\u5e76\u4fdd\u5b58",
  redo: "\u91cd\u65b0\u8c03\u6574",
  check: "\u6211\u5df2\u4fdd\u5b58 \u00b7 \u68c0\u67e5",
  next: "\u7ee7\u7eed\u4e0b\u4e00\u6b65",
  preparing: "\u540c\u6b65\u4fee\u6539\u4e2d\u2026",
  saving: "\u6b63\u5728\u4fdd\u5b58\u2026",
  checkingShort: "\u68c0\u67e5\u4e2d\u2026",
  checking: "\u6b63\u5728\u68c0\u67e5\u771f\u5b9e\u4fdd\u5b58\u7ed3\u679c\u2026",
  checked: "\u5df2\u91cd\u65b0\u68c0\u67e5\u4fdd\u5b58\u7ed3\u679c\u3002\u672a\u6838\u5b9e\u7684\u9879\u76ee\u4ecd\u4fdd\u7559\u5f85\u786e\u8ba4\uff1b\u5982\u5728\u539f\u9875\u9762\u4fdd\u5b58\uff0c\u8bf7\u6253\u5f00\u4e1a\u52a1\u8bb0\u5f55\u6838\u5bf9\u3002",
  unavailable: "\u4fdd\u5b58\u72b6\u6001\u9700\u8981\u91cd\u65b0\u6838\u5b9e",
  changed: "\u8868\u5355\u6216\u4e1a\u52a1\u4fe1\u606f\u5df2\u53d8\u5316\uff0c\u8bf7\u91cd\u65b0\u67e5\u770b\u4fee\u6539\u540e\u518d\u786e\u8ba4\u3002",
  unknown: "\u6682\u65f6\u65e0\u6cd5\u6838\u5b9e\u4fdd\u5b58\u7ed3\u679c\uff0c\u8bf7\u70b9\u51fb\u68c0\u67e5\uff1b\u4e0d\u4f1a\u91cd\u590d\u63d0\u4ea4\u4fee\u6539\u3002",
  partial: "\u90e8\u5206\u4fee\u6539\u5c1a\u672a\u5b8c\u6210\uff0c\u8bf7\u5148\u68c0\u67e5\u7ed3\u679c\uff0c\u518d\u5904\u7406\u5269\u4f59\u9879\u76ee\u3002",
  reviewTitle: (count: number) => `\u786e\u8ba4\u4fdd\u5b58 ${count} \u9879\u4fee\u6539`,
  reviewHint: "\u8bf7\u67e5\u770b\u4fee\u6539\u5bf9\u7167\u3002\u63a5\u53d7\u540e\u5c06\u4fdd\u5b58\u5230\u4e1a\u52a1\u8bb0\u5f55\uff1b\u53d1\u5e03\u4ecd\u9700\u53e6\u884c\u786e\u8ba4\u3002",
  noChanges: "\u5f53\u524d\u8868\u5355\u6ca1\u6709\u5b57\u6bb5\u53d8\u5316\u3002",
  cancel: "\u8fd4\u56de\u67e5\u770b",
  redoHint: "\u544a\u8bc9\u5c0f\u807f\u54ea\u4e9b\u5730\u65b9\u9700\u8981\u8c03\u6574\uff0c\u4eba\u5de5\u4fee\u6539\u7684\u5b57\u6bb5\u4f1a\u7ee7\u7eed\u4fdd\u7559\u3002",
  feedback: "\u8c03\u6574\u8981\u6c42",
  feedbackPlaceholder: "\u4f8b\u5982\uff1a\u7b2c\u4e8c\u9879\u540d\u79f0\u518d\u7b80\u6d01\u4e00\u4e9b\uff0c\u5176\u4ed6\u5185\u5bb9\u4fdd\u6301\u4e0d\u53d8\u3002",
  unsent: "\u8f93\u5165\u6846\u4e2d\u6709\u672a\u53d1\u9001\u5185\u5bb9\uff0c\u8bf7\u5148\u5904\u7406\u540e\u518d\u53d1\u9001\u8c03\u6574\u8981\u6c42\u3002",
  sendRedo: "\u53d1\u9001\u8c03\u6574\u8981\u6c42",
  redoRequest: (titles: string, feedback: string) => `\u8bf7\u91cd\u65b0\u8c03\u6574\u5f53\u524d\u5f85\u786e\u8ba4\u8868\u5355\uff1a${titles}\u3002\u8c03\u6574\u8981\u6c42\uff1a${feedback}\u3002\u8bf7\u4fdd\u7559\u4eba\u5de5\u4fee\u6539\u7684\u5b57\u6bb5\uff0c\u66f4\u65b0\u8349\u7a3f\u4f9b\u6211\u786e\u8ba4\u3002`,
} as const;

export const XIAOYU_EXECUTION = {
  saveSelected: "\u4fdd\u5b58\u6240\u9009\u4fee\u6539",
  recordUpdated: "已保存，记录后续有更新",
  recordUpdatedHint: "此处保留原保存结果。请打开业务记录查看最新资料。",
  failureReasons:{
    segment_unknown: "\u7ec6\u5206\u5e02\u573a\u672a\u901a\u8fc7\u6821\u9a8c\uff0c\u5ba2\u6237\u5c1a\u672a\u767b\u8bb0\u3002\u8bf7\u590d\u6838\u540e\u91cd\u8bd5\uff1b\u82e5\u4ecd\u4e0d\u53ef\u7528\uff0c\u53ef\u6e05\u7a7a\u975e\u5fc5\u586b\u7684\u7ec6\u5206\u5e02\u573a\u540e\u4fdd\u5b58\u3002",
    region_unknown: "\u6240\u5c5e\u5927\u533a\u4e0d\u53ef\u7528\uff0c\u8bf7\u91cd\u65b0\u9009\u62e9\u6216\u7559\u7a7a\u540e\u4fdd\u5b58\u3002",
    name_required: "\u8bf7\u586b\u5199\u5ba2\u6237\u540d\u79f0\u540e\u4fdd\u5b58\uff1b\u672a\u77e5\u7684\u975e\u5fc5\u586b\u8d44\u6599\u53ef\u4ee5\u7559\u7a7a\u3002",
    native_creation_already_saved: "\u8fd9\u4efd\u4efb\u52a1\u8868\u5355\u5df2\u521b\u5efa\u8fc7\u8bb0\u5f55\uff0c\u8bf7\u67e5\u770b\u5df2\u4fdd\u5b58\u7ed3\u679c\uff0c\u518d\u4ece\u8be5\u8bb0\u5f55\u7ee7\u7eed\u4fee\u6539\u3002",
    native_form_changed: "\u9875\u9762\u5185\u5bb9\u4e0e\u5f53\u524d\u8349\u7a3f\u4e0d\u4e00\u81f4\uff0c\u8bf7\u91cd\u65b0\u6838\u5bf9\u540e\u4fdd\u5b58\u3002",
    native_batch_requires_review: "\u8fd9\u4efd\u8868\u5355\u5df2\u6709\u6279\u91cf\u6388\u6743\uff0c\u8bf7\u56de\u534f\u4f5c\u7a7a\u95f4\u6838\u5bf9\u5e76\u6267\u884c\u539f\u6279\u6b21\u3002",
    settlement_detail_unavailable: "\u5c65\u7ea6\u8d44\u6599\u6682\u65f6\u65e0\u6cd5\u8bfb\u53d6\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5\uff1b\u5f53\u524d\u8f93\u5165\u4ecd\u4fdd\u7559\u3002",
    visit_task_unavailable: "\u62dc\u8bbf\u8d44\u6599\u6682\u65f6\u65e0\u6cd5\u8bfb\u53d6\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5\uff1b\u5f53\u524d\u8f93\u5165\u4ecd\u4fdd\u7559\u3002",
    operation_not_registered: "\u6b64\u64cd\u4f5c\u9700\u8981\u4f7f\u7528\u5bf9\u5e94\u7684\u4fdd\u5b58\u6216\u53d1\u5e03\u6d41\u7a0b\uff0c\u8bf7\u91cd\u65b0\u590d\u6838\u3002",

    invalid_form_action: "\u8be5\u64cd\u4f5c\u6682\u672a\u5f00\u653e\uff0c\u8bf7\u91cd\u65b0\u9009\u62e9\u53d7\u652f\u6301\u7684\u64cd\u4f5c\u3002",
    form_action_fields_mixed: "\u4e0d\u540c\u64cd\u4f5c\u9700\u8981\u5206\u522b\u51c6\u5907\uff0c\u8bf7\u5c06\u8d44\u6599\u4fee\u6539\u3001\u63a8\u8fdb\u9636\u6bb5\u548c\u65b0\u589e\u7ea6\u5b9a\u5206\u5f00\u590d\u6838\u3002",
    form_action_changed: "\u8fd9\u4efd\u8349\u7a3f\u7684\u64cd\u4f5c\u7c7b\u578b\u5df2\u56fa\u5b9a\uff1b\u9700\u8981\u5176\u4ed6\u64cd\u4f5c\u65f6\uff0c\u8bf7\u53e6\u5efa\u8349\u7a3f\u3002",
    account_edit_field_not_registered: "\u672c\u6b21\u4ec5\u4fee\u6539\u5ba2\u6237\u57fa\u7840\u8d44\u6599\uff1b\u5206\u7ea7\u3001\u5f52\u5c5e\u4e0e\u7ecf\u8425\u8ba1\u5212\u8bf7\u4f7f\u7528\u5bf9\u5e94\u64cd\u4f5c\u3002",
    saved_target_required: "\u8bf7\u5148\u9009\u62e9\u5f53\u524d\u53ef\u8bbf\u95ee\u7684\u5ba2\u6237\u6216\u5546\u673a\u3002",
    stage_action_not_registered: "\u672c\u6b21\u4ec5\u652f\u6301\u63a8\u8fdb\u8fdb\u884c\u4e2d\u5546\u673a\u7684\u540e\u7eed\u9636\u6bb5\uff1b\u8bf7\u6838\u5bf9\u5f53\u524d\u9636\u6bb5\u3002",
    stage_check_unavailable: "\u6682\u65f6\u65e0\u6cd5\u6838\u5bf9\u9636\u6bb5\u6761\u4ef6\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5\u3002",
    exit_unmet_reason_required: "\u5f53\u524d\u9636\u6bb5\u4ecd\u6709\u5f85\u786e\u8ba4\u4e8b\u9879\uff0c\u8bf7\u8865\u5145\u7ee7\u7eed\u63a8\u8fdb\u7684\u8bf4\u660e\u3002",
    business_detail_unavailable: "\u4e1a\u52a1\u8be6\u60c5\u6682\u65f6\u65e0\u6cd5\u8bfb\u53d6\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5\uff1b\u5f53\u524d\u8349\u7a3f\u4ecd\u4fdd\u7559\u3002",
"unsupported_batch_dependency":"\u8fd9\u4e9b\u4fee\u6539\u76f8\u4e92\u5173\u8054\uff0c\u8bf7\u91cd\u65b0\u590d\u6838\u540e\u5206\u6b65\u5904\u7406\u3002","batch_incomplete":"\u672c\u6279\u5df2\u6709\u90e8\u5206\u9879\u76ee\u4fdd\u5b58\uff0c\u8bf7\u68c0\u67e5\u7ed3\u679c\u540e\u53ea\u5904\u7406\u5269\u4f59\u9879\u3002","execution_interrupted":"\u4fdd\u5b58\u7ed3\u679c\u5c1a\u672a\u6838\u5b9e\uff0c\u8bf7\u5148\u68c0\u67e5\u4fdd\u5b58\u72b6\u6001\u3002","invalid_form_relation":"\u5173\u8054\u5bf9\u8c61\u5df2\u5931\u6548\u6216\u4e0d\u5728\u5f53\u524d\u8303\u56f4\uff0c\u8bf7\u91cd\u65b0\u9009\u62e9\u3002","invalid_form_owner":"\u8d1f\u8d23\u4eba\u5df2\u4e0d\u53ef\u7528\uff0c\u8bf7\u9009\u62e9\u5728\u804c\u6210\u5458\u3002","lead_final":"\u7ebf\u7d22\u5df2\u7ed3\u675f\uff0c\u8bf7\u4fdd\u7559\u539f\u8bb0\u5f55\u3002","campaign_settled":"\u6d3b\u52a8\u5df2\u7ed3\u675f\uff0c\u4e0d\u80fd\u7ee7\u7eed\u4fee\u6539\u3002","campaign_completed":"\u6d3b\u52a8\u5df2\u5b8c\u6210\u6216\u53d6\u6d88\uff0c\u6267\u884c\u9879\u4e0d\u80fd\u7ee7\u7eed\u4fee\u6539\u3002","duplicate_customer": "\u5df2\u6709\u540c\u540d\u6216\u76f8\u540c\u4fe1\u7528\u4ee3\u7801\u7684\u5ba2\u6237\uff0c\u8bf7\u5148\u6838\u5bf9\u539f\u8bb0\u5f55\u3002", "invalid_form_configuration": "\u5206\u7c7b\u9009\u9879\u5df2\u53d8\u5316\uff0c\u8bf7\u91cd\u65b0\u6838\u5bf9\u8868\u5355\u3002", "invalid_form_fields": "\u8868\u5355\u5b57\u6bb5\u4e0d\u5b8c\u6574\u6216\u683c\u5f0f\u6709\u8bef\uff0c\u8bf7\u5148\u4fee\u6b63\u3002", "source_changed": "\u4e1a\u52a1\u6765\u6e90\u5df2\u53d8\u5316\uff0c\u8bf7\u91cd\u65b0\u6838\u5bf9\u540e\u51c6\u5907\u6267\u884c\u3002", "permission_denied": "\u5f53\u524d\u6743\u9650\u4e0d\u8db3\uff0c\u8bf7\u8054\u7cfb\u7ba1\u7406\u5458\u3002"},
  prepareAll:"\u51c6\u5907\u5168\u90e8\u4fdd\u5b58",selectAll:"\u9009\u4e2d\u6240\u6709\u5f85\u6267\u884c\u9879",
  "continue":"\u57fa\u4e8e\u56de\u6267\u7ee7\u7eed",
  "title": "\u6267\u884c\u6e05\u5355",
  "prepare": "\u51c6\u5907\u4fdd\u5b58",
  "publish": "\u51c6\u5907\u53d1\u5e03",
  "grant": "\u6388\u6743\u5e76\u6267\u884c",
  "execute": "\u6267\u884c\u5df2\u6388\u6743\u6b65\u9aa4",
  "confirm": "\u6211\u5df2\u68c0\u67e5\u6240\u9009\u8868\u5355\u53ca\u53d8\u66f4\uff0c\u786e\u8ba4\u8fd9\u4e9b\u6b65\u9aa4",
  "scope": "\u53ea\u5904\u7406\u6240\u9009\u5bf9\u8c61\u548c\u5f53\u524d\u5185\u5bb9\u3002\u4f60\u7684\u660e\u786e\u63d0\u4ea4\u5df2\u786e\u8ba4\u672c\u6b21\u64cd\u4f5c\uff1b\u672a\u6267\u884c\u9879\u6062\u590d\u540e\u4e0d\u4f1a\u81ea\u52a8\u4fdd\u5b58\u3002",
  "refresh": "\u6838\u5bf9\u6267\u884c\u7ed3\u679c",
  "revoke": "\u64a4\u9500\u6388\u6743",
  "failed": "\u6267\u884c\u53d7\u963b",
  "pending": "\u5f85\u6267\u884c",
  "succeeded": "\u5df2\u5b8c\u6210",
  "result_unavailable": "\u7ed3\u679c\u4e0d\u53ef\u8bfb\u53d6",
  "open": "\u67e5\u770b\u4e1a\u52a1\u8bb0\u5f55",
  "error": "\u63d0\u4ea4\u54cd\u5e94\u4e2d\u65ad\u3002\u8bf7\u4ee5\u6267\u884c\u6e05\u5355\u7684\u56de\u6267\u4e3a\u51c6\u3002",
  "save": "\u4fdd\u5b58",
  "publishing": "\u53d1\u5e03\u5c06\u6539\u53d8\u5f53\u524d\u6709\u6548\u4e1a\u52a1\u7248\u672c\uff0c\u8bf7\u590d\u6838\u540e\u786e\u8ba4\u3002",
  "confirmPublish": "\u786e\u8ba4\u53d1\u5e03",
  "unknown": "\u6682\u65f6\u65e0\u6cd5\u6838\u5bf9\u6267\u884c\u7ed3\u679c\u3002\u8bf7\u7a0d\u540e\u91cd\u65b0\u67e5\u8be2\u3002",
  "mode": "\u6388\u6743\u6a21\u5f0f",
  "ask_always": "\u9010\u9879\u786e\u8ba4",
  "ask_high_risk": "\u5e38\u89c4\u6388\u6743",
  "autonomous": "\u5145\u5206\u6388\u6743",
  "resume": "\u4e2d\u65ad\u540e\u53ef\u91cd\u65b0\u8bfb\u53d6\u6e05\u5355\uff0c\u6062\u590d\u5c1a\u672a\u5b8c\u6210\u7684\u6b65\u9aa4\u3002",
  "partial": "\u672c\u6279\u672a\u5168\u90e8\u5b8c\u6210\u3002\u8bf7\u6838\u5bf9\u56de\u6267\uff0c\u518d\u5904\u7406\u5269\u4f59\u6b65\u9aa4\u3002",
  "proposal_unavailable": "\u6b65\u9aa4\u5df2\u5931\u6548",
  "denied": "\u5f53\u524d\u65e0\u6cd5\u67e5\u770b\u8be5\u4efb\u52a1\u7684\u6267\u884c\u5185\u5bb9\u3002"
} as const;

export const XIAOYU_RESEARCH = {
  "incomplete": "\u672c\u8f6e\u672a\u5b8c\u6210\uff0c\u4fdd\u7559\u7528\u91cf\u8bb0\u5f55\uff0c\u4e0d\u4ea4\u4ed8\u672a\u590d\u6838\u5185\u5bb9\u3002",
  "limit_tokens": "\u6a21\u578b\u7528\u91cf\u8fbe\u5230\u9650\u989d\u3002",
  "deadline": "\u5904\u7406\u65f6\u95f4\u8fbe\u5230\u9650\u989d\u3002",
  "tool_calls": "\u5de5\u5177\u8c03\u7528\u6b21\u6570\u8fbe\u5230\u9650\u989d\u3002",
  "modelRequests": "\u6a21\u578b\u8bf7\u6c42",
  "toolCalls": "\u5de5\u5177\u8c03\u7528",
  "title": "\u7814\u7a76\u6765\u6e90\u4e0e\u7528\u91cf",
  "duration": "\u5206\u6790\u8017\u65f6",
  "tokens": "\u6a21\u578b\u7528\u91cf",
  "calls": "\u80fd\u529b\u8c03\u7528",
  "source": "\u67e5\u8be2\u6765\u6e90",
  "noExternal": "\u672c\u56de\u5408\u6ca1\u6709\u5916\u90e8\u67e5\u8be2\u6765\u6e90\uff0c\u4e0d\u80fd\u89c6\u4e3a\u5df2\u8054\u7f51\u6838\u67e5\u3002",
  "scope": "\u6765\u6e90\u6458\u5f55\u4ec5\u4f9b\u672c\u4eba\u5728\u5f53\u524d\u5de5\u4f5c\u7a7a\u95f4\u590d\u6838\uff1b\u5de5\u5177\u8c03\u7528\u4e0d\u7b49\u4e8e\u4e1a\u52a1\u4fdd\u5b58\u3002"
} as const;

/** CoSpace entry-kit v1.3.1, adapted to product admission. */
export const ENTRY_TEXT = {
  "previewNote": "\u6f14\u793a\u72b6\u6001\uff0c\u4e0d\u6267\u884c\u767b\u5f55\u6216\u6388\u6743\u64cd\u4f5c",
  "signin": "\u6b22\u8fce\u4f7f\u7528\u807f\u7b56",
  "restoring": "\u6b63\u5728\u6062\u590d\u767b\u5f55",
  "checking": "\u6b63\u5728\u786e\u8ba4\u4f7f\u7528\u6743\u9650",
  "unavailable": "\u6682\u65f6\u65e0\u6cd5\u786e\u8ba4\u4f7f\u7528\u6743\u9650",
  "recovery": "\u7b49\u5f85\u6062\u590d\u767b\u5f55",
  "signed-out": "\u5df2\u9000\u51fa\u767b\u5f55",
  "unassigned": "\u5c1a\u672a\u83b7\u51c6\u4f7f\u7528\u672c\u4ea7\u54c1",
  "no-roles": "\u5c1a\u672a\u5206\u914d\u4f7f\u7528\u89d2\u8272",
  "no-subscription": "\u5c1a\u672a\u5f00\u901a",
  "expired": "\u8ba2\u9605\u9700\u8981\u7eed\u8ba2",
  "recheck": "\u91cd\u65b0\u68c0\u67e5",
  "checkingLabel": "\u68c0\u67e5\u4e2d\u2026",
  "retryFailed": "\u68c0\u67e5\u5931\u8d25\uff0c\u8bf7\u7a0d\u540e\u91cd\u8bd5\u3002",
  "login": "\u91cd\u65b0\u767b\u5f55",
  "account": "\u8d26\u53f7\u4e2d\u5fc3",
  "subscribe": "\u524d\u5f80\u5f00\u901a",
  "renew": "\u524d\u5f80\u7eed\u8ba2",
  "roleFootnote": "\u8bf7\u8054\u7cfb\u7ba1\u7406\u5458\u4e3a\u4f60\u5206\u914d\u4f7f\u7528\u89d2\u8272\u3002",
  "assignmentFootnote": "\u8bf7\u8054\u7cfb\u7ba1\u7406\u5458\u5728\u5e73\u53f0\u4ea7\u54c1\u8ba2\u9605\u4e2d\u5206\u914d\u4f7f\u7528\u6743\u9650\u3002",
  "subscriptionFootnote": "\u8bf7\u8054\u7cfb\u7ba1\u7406\u5458\u5f00\u901a\uff0c\u6216\u7531\u6709\u6743\u9650\u7684\u4eba\u5458\u524d\u5f80\u5f00\u901a\u3002",
  "expiredFootnote": "\u8bf7\u524d\u5f80\u7eed\u8ba2\uff0c\u6216\u8054\u7cfb\u7ba1\u7406\u5458\u5904\u7406\u3002",
  "recoveryFootnote": "\u8bf7\u4fdd\u7559\u6b64\u9875\uff0c\u5728\u65b0\u6807\u7b7e\u9875\u767b\u5f55\u540e\u8fd4\u56de\u3002",
  "identity": "\u5f53\u524d\u8d26\u53f7\u4e0e\u7ec4\u7ec7",
  "unknownOrg": "\u7ec4\u7ec7\u4fe1\u606f\u5f85\u8865\u5168",
  "connecting": "\u6b63\u5728\u8fde\u63a5",
  "unavailableConnection": "\u6682\u65f6\u65e0\u6cd5\u8fde\u63a5"
} as const;

export const XIAOYU_INPUT = {"add": "\u6dfb\u52a0\u6750\u6599\u4e0e\u64cd\u4f5c", "upload": "\u4e0a\u4f20\u6587\u4ef6\uff08\u6587\u672c\u3001Markdown\u3001CSV\u3001JSON\uff0c24KB\u5185\uff09", "materialTask": "\u65b0\u534f\u4f5c\u4efb\u52a1", "failed": "\u64cd\u4f5c\u672a\u5b8c\u6210\uff0c\u8bf7\u91cd\u8bd5\u6216\u68c0\u67e5\u6587\u4ef6\u683c\u5f0f", "materialReady": "\u6750\u6599\u5df2\u89e3\u6790\uff0c\u4ec5\u4f9b\u672c\u6b21\u534f\u4f5c\u4f7f\u7528", "removeMaterial": "\u79fb\u9664\u4e00\u4efd\u6750\u6599", "skills": "\u6280\u80fd", "skillSelected": "\u5df2\u9009\u6280\u80fd", "searchSkills": "\u641c\u7d22\u5df2\u6388\u6743\u6280\u80fd", "search": "\u67e5\u627e", "automatic": "\u81ea\u52a8\u9009\u62e9", "more": "\u52a0\u8f7d\u66f4\u591a", "skillsUnavailable": "\u6280\u80fd\u76ee\u5f55\u6682\u4e0d\u53ef\u7528\uff0c\u53ef\u7ee7\u7eed\u81ea\u52a8\u8c03\u5ea6", "voice": "\u8bed\u97f3\u8f93\u5165", "stopVoice": "\u505c\u6b62\u8bed\u97f3\u8f93\u5165", "voiceHint": "\u6d4f\u89c8\u5668\u8bed\u97f3\u8f6c\u5199\uff0c\u6587\u5b57\u5148\u586b\u5165\u8f93\u5165\u6846\uff0c\u4e0d\u81ea\u52a8\u53d1\u9001", "voiceUnavailable": "\u5f53\u524d\u6d4f\u89c8\u5668\u4e0d\u652f\u6301\u8bed\u97f3\u8f93\u5165", "voiceFailed": "\u672a\u80fd\u5b8c\u6210\u8f6c\u5199\uff0c\u8bf7\u68c0\u67e5\u9ea6\u514b\u98ce\u6743\u9650\u6216\u7f51\u7edc", "listening": "\u6b63\u5728\u8046\u542c\uff0c\u518d\u6b21\u70b9\u51fb\u505c\u6b62"} as const;

export const PLANNING_COMMITMENT_TEXT = {
  "annual": "\u5e74\u5ea6\u8425\u6536\u627f\u8bfa",
  "draftAnnual": "\u5e74\u5ea6\u8425\u6536\u8349\u6848",
  "strategic": "\u6218\u7565\u627f\u63a5\u4efd\u989d",
  "other": "\u5176\u4ed6\u7ecf\u8425\u76ee\u6807",
  "excess": "\u627f\u63a5\u8d85\u51fa",
  "missing": "\u5f85\u6838\u5b9a",
  "reconcileHelp": "\u6218\u7565\u8425\u6536\u662f\u5e74\u5ea6\u627f\u8bfa\u4e2d\u7684\u4efd\u989d\uff0c\u4e24\u8005\u4e0d\u91cd\u590d\u76f8\u52a0\u3002\u5b63\u5ea6\u4e0e\u533a\u57df\u662f\u540c\u4e00\u76ee\u6807\u7684\u4e24\u79cd\u62c6\u5206\uff1b\u6e20\u9053\u3001\u6848\u4f8b\u3001\u65b0\u5ba2\u548c\u50a8\u5907\u5546\u673a\u4f5c\u4e3a\u652f\u6491\uff0c\u4e0d\u52a0\u5230\u8425\u6536\u4e0a\u3002",
  "countHelp": "\u540c\u4e00\u767b\u8bb0\u5bf9\u8c61\u91cd\u590d\u5f15\u7528\u53ea\u8ba1\u4e00\u6b21\u3002\u540c\u540d\u4f46\u5206\u522b\u767b\u8bb0\u7684\u5ba2\u6237\u6216\u4f19\u4f34\u89c6\u4e3a\u4e24\u4e2a\u5bf9\u8c61\uff1b\u672c\u8f6e\u4e0d\u6309\u540d\u79f0\u81ea\u52a8\u5408\u5e76\u3002\u8de8\u6218\u7565\u7684\u6e20\u9053\u4e0e\u6848\u4f8b\u76ee\u6807\u53ef\u80fd\u91cd\u53e0\uff0c\u6309\u9879\u5c55\u793a\uff0c\u4e0d\u5408\u6210\u4e3a\u516c\u53f8\u53bb\u91cd\u6570\u91cf\u3002",
  "special": "\u4e13\u9879\u627f\u8bfa",
  "targetUnit": "\u9879",
  "customers": "\u91cd\u70b9\u5ba2\u6237",
  "customerUnit": "\u5bb6",
  "newCustomers": "\u65b0\u5ba2\u76ee\u6807",
  "pipeline": "\u5546\u673a\u50a8\u5907\u76ee\u6807",
  "actions": "\u8282\u70b9\u5df2\u660e\u786e",
  "support": "\u76ee\u6807\u652f\u6491",
  "supportHelp": "\u8282\u70b9\u6bd4\u4f8b\u4e3a\u5df2\u660e\u786e\u8d1f\u8d23\u4eba\u53ca\u65e5\u671f\u7684\u884c\u52a8\u6570\uff0f\u5168\u90e8\u884c\u52a8\u6570\uff0c\u4e0d\u4ee3\u8868\u5b8c\u6210\u8fdb\u5ea6\u3002\u5ba2\u6237\u6570\u91cf\u6765\u81ea\u672c\u7248\u8d21\u732e\u4e0e\u884c\u52a8\u4e2d\u7684\u767b\u8bb0\u5bf9\u8c61\u3002\u65b0\u5ba2\u548c\u5546\u673a\u50a8\u5907\u4e3a\u8f85\u52a9\u76ee\u6807\uff1b\u5b9e\u9645\u6210\u4ea4\u548c\u5b8c\u6210\u60c5\u51b5\u5728\u627f\u8bfa\u8fbe\u6210\u6838\u5bf9\u3002\u4e13\u9879\u6309\u6218\u7565\u9010\u9879\u6838\u5b9a\u3002",
  "pendingAllocation": "\u542b\u5f85\u5206\u914d\u9879",
  "manage": "\u8c03\u6574\u627f\u63a5",
  "sourceSelection": "\u9009\u62e9\u627f\u63a5\u76ee\u6807",
  "sourceGoal": "\u6218\u7565\u9884\u671f",
  "annualGoal": "\u672c\u5e74\u627f\u8bfa",
  "annualRevenueInput": "\u8bf7\u5148\u6838\u5b9a\u540c\u5e01\u79cd\u7684\u516c\u53f8\u5e74\u5ea6\u8425\u6536\u76ee\u6807\uff0c\u518d\u5e94\u7528\u6218\u7565\u627f\u63a5\u3002",
  "annualInput": "\u8bf7\u6838\u5b9a\u672c\u5e74\u627f\u8bfa",
  "multiYear": "\u8de8\u5e74\u6218\u7565\uff0c\u8bf7\u660e\u786e\u672c\u5e74\u627f\u62c5\u503c",
  "withinYear": "\u672c\u5e74\u53ef\u8c03\u6574\u627f\u8bfa\u503c",
  "noAutomatic": "\u6218\u7565\u9884\u671f\u4ec5\u4f5c\u53c2\u8003\uff1b\u52fe\u9009\u540e\u6838\u5b9a\u672c\u5e74\u627f\u8bfa\uff0c\u5e94\u7528\u5230\u8349\u7a3f\uff0c\u518d\u7edf\u4e00\u4fdd\u5b58\u548c\u53d1\u5e03\u3002",
  "overAnnual": "\u6218\u7565\u627f\u63a5\u8d85\u8fc7\u5e74\u5ea6\u8425\u6536\u76ee\u6807\uff0c\u8bf7\u8c03\u6574\u627f\u63a5\u91d1\u989d\u6216\u516c\u53f8\u5e74\u5ea6\u76ee\u6807\u3002",
  "editTitle": "\u8c03\u6574\u6218\u7565\u627f\u63a5",
  "companyDraft": "\u7ee7\u7eed\u516c\u53f8\u8349\u7a3f",
  "regionDraft": "\u5f53\u524d\u6709\u533a\u57df\u8349\u7a3f",
  "regionConflict": "\u6218\u7565\u9009\u62e9\u4e0e\u516c\u53f8\u627f\u8bfa\u5c5e\u4e8e\u516c\u53f8\u7f16\u5236\u3002\u5f53\u524d\u533a\u57df\u8349\u7a3f\u4fdd\u7559\u516c\u53f8\u5df2\u53d1\u5e03\u57fa\u51c6\uff0c\u53ea\u80fd\u8c03\u6574\u533a\u57df\u548c\u5b63\u5ea6\u5206\u914d\u3002\u8bf7\u5148\u5b8c\u6210\u533a\u57df\u53d1\u5e03\uff0c\u6216\u660e\u786e\u653e\u5f03\u533a\u57df\u8349\u7a3f\uff0c\u518d\u8c03\u6574\u516c\u53f8\u627f\u63a5\u3002",
  "continueRegion": "\u7ee7\u7eed\u533a\u57df\u7f16\u5236",
  "versionManagement": "\u8349\u7a3f\u7ba1\u7406",
  "newCompany": "\u8fdb\u5165\u516c\u53f8\u7f16\u5236",
  "beginHelp": "\u5728\u516c\u53f8\u8349\u7a3f\u96c6\u4e2d\u9009\u62e9\u6218\u7565\u3001\u6838\u5b9a\u672c\u5e74\u627f\u8bfa\u548c\u8d1f\u8d23\u4eba\u3002\u4fdd\u5b58\u8349\u7a3f\u4fdd\u7559\u4fee\u6539\uff0c\u53d1\u5e03\u751f\u6548\u540e\u7528\u4e8e\u627f\u8bfa\u8fbe\u6210\uff1b\u539f\u53d1\u5e03\u7248\u4fdd\u6301\u4e0d\u53d8\u3002",
  "cancel": "\u8fd4\u56de",
  "acceptedAcrossYears": "\u5df2\u7eb3\u5165\u5e74\u5ea6\u89c4\u5212",
  "adoptionYearHelp": "\u6309\u6240\u9009\u5e74\u5ea6\u6838\u5bf9\u627f\u63a5\uff1b\u5168\u90e8\u5468\u671f\u6309\u6218\u7565\u53bb\u91cd\u7edf\u8ba1\u5df2\u7eb3\u5165\u5f53\u524d\u6709\u6548\u5e74\u5ea6\u89c4\u5212\u7684\u6218\u7565\uff0c\u4e0d\u8868\u793a\u67d0\u4e00\u5e74\u5ea6\u6216\u5168\u90e8\u6307\u6807\u5747\u5df2\u627f\u63a5\u3002",
  "countMetrics": "\u9879\u6307\u6807",
  "countsSeparate": "\u4e13\u9879\u6307\u6807\u9010\u9879\u6838\u5b9a\uff0c\u6570\u91cf\u4e0d\u8de8\u6218\u7565\u5408\u5e76\u3002",
  "savedNotCommitted": "\u8349\u7a3f\u5c1a\u672a\u5f62\u6210\u6b63\u5f0f\u627f\u8bfa",
  "publishedCommitment": "\u6b63\u5f0f\u627f\u8bfa",
  "evidenceCount": "\u51ed\u636e\u6570",
  "evidenceCountHelp": "\u4e13\u9879\u5f53\u524d\u6309\u6709\u6548\u51ed\u636e\u9010\u9879\u767b\u8bb0\uff0c\u4e0d\u4ee3\u8868\u5df2\u53bb\u91cd\u7684\u5ba2\u6237\u6216\u4f19\u4f34\u6570\u91cf\uff1b\u540c\u4e00\u4e1a\u52a1\u5bf9\u8c61\u53ef\u652f\u6491\u4e0d\u540c\u6218\u7565\uff0c\u8bf7\u52ff\u8de8\u6218\u7565\u76f8\u52a0\u3002",
  "axisHelp": "\u5b63\u5ea6\u4e0e\u533a\u57df\u5206\u522b\u62c6\u89e3\u540c\u4e00\u5e74\u5ea6\u76ee\u6807"
};


export const STRATEGY_CARD_TEXT = {
  "resourceTitle": "\u8d44\u6e90\u6295\u5165",
  "resourcePeople": "\u4eba\u529b",
  "resourceFunds": "\u8d44\u91d1",
  "resourceTechnology": "\u6280\u672f",
  "systemSettings": "\u7cfb\u7edf\u914d\u7f6e",
  "customerSizes": "\u5ba2\u6237\u89c4\u6a21",
  "segments": "\u7ec6\u5206\u5e02\u573a",
  "valueUnspecified": "\u672a\u8bbe\u4ef7\u503c\u4e3b\u5f20",
  "valueUnavailable": "\u4ef7\u503c\u4e3b\u5f20\u5f85\u6838\u5bf9",
  "companyPlan": "\u9500\u552e\u89c4\u5212",
  "strategyVersion": "\u6218\u7565",
  "adoption": {
    "accepted": "\u9500\u552e\u89c4\u5212\u5df2\u627f\u63a5",
    "scheduled": "\u9500\u552e\u89c4\u5212\u5f85\u751f\u6548",
    "draft": "\u9500\u552e\u627f\u63a5\u5f85\u53d1\u5e03",
    "previous": "\u9500\u552e\u89c4\u5212\u627f\u63a5\u65e7\u7248",
    "unpublished": "\u53d1\u5e03\u540e\u53ef\u627f\u63a5",
    "closed": "\u9500\u552e\u627f\u63a5\u5df2\u7ed3\u675f",
    "pending": "\u9500\u552e\u89c4\u5212\u5f85\u627f\u63a5",
    "restricted": "\u627f\u63a5\u72b6\u6001\u4e0d\u53ef\u89c1",
    "unavailable": "\u627f\u63a5\u72b6\u6001\u5f85\u67e5\u8be2"
  },
  "adoptionHint": {
    "accepted": "\u672c\u7248\u672c\u5df2\u6709\u76ee\u6807\u7eb3\u5165\u5f53\u524d\u6709\u6548\u7684\u516c\u53f8\u9500\u552e\u89c4\u5212\uff0c\u4e0d\u8868\u793a\u6240\u6709\u76ee\u6807\u5747\u5df2\u627f\u63a5\u3002",
    "scheduled": "\u672c\u7248\u672c\u5df2\u6709\u76ee\u6807\u7eb3\u5165\u5df2\u53d1\u5e03\u4f46\u5c1a\u672a\u751f\u6548\u7684\u516c\u53f8\u9500\u552e\u89c4\u5212\u3002",
    "draft": "\u672c\u7248\u672c\u4ec5\u5728\u9500\u552e\u89c4\u5212\u8349\u7a3f\u4e2d\u627f\u63a5\uff0c\u5c1a\u672a\u53d1\u5e03\u3002",
    "previous": "\u9500\u552e\u89c4\u5212\u4ecd\u627f\u63a5\u672c\u6218\u7565\u7684\u5176\u4ed6\u53d1\u5e03\u7248\u672c\uff0c\u672c\u7248\u672c\u5c1a\u672a\u7eb3\u5165\u6709\u6548\u89c4\u5212\u3002",
    "unpublished": "\u6218\u7565\u8349\u7a3f\u4e0d\u80fd\u7531\u9500\u552e\u89c4\u5212\u627f\u63a5\uff0c\u53d1\u5e03\u540e\u518d\u6838\u5bf9\u3002",
    "closed": "\u672c\u7248\u672c\u7684\u627f\u63a5\u6240\u5c5e\u9500\u552e\u89c4\u5212\u5df2\u7ed3\u675f\u3002",
    "pending": "\u5c1a\u672a\u5728\u5f53\u524d\u3001\u5f85\u751f\u6548\u6216\u53ef\u67e5\u770b\u7684\u9500\u552e\u89c4\u5212\u8349\u7a3f\u4e2d\u627f\u63a5\u672c\u7248\u672c\u3002",
    "restricted": "\u5f53\u524d\u6743\u9650\u6216\u6570\u636e\u8303\u56f4\u4e0d\u80fd\u67e5\u770b\u9500\u552e\u89c4\u5212\u627f\u63a5\u72b6\u6001\uff0c\u4e0d\u4ee3\u8868\u672a\u627f\u63a5\u3002",
    "unavailable": "\u6682\u65f6\u65e0\u6cd5\u8bfb\u53d6\u9500\u552e\u89c4\u5212\uff0c\u4e0d\u80fd\u636e\u6b64\u5224\u65ad\u662f\u5426\u5df2\u627f\u63a5\u3002"
  },
  "planState": {
    "current": "\u5f53\u524d\u6709\u6548",
    "scheduled": "\u5f85\u751f\u6548",
    "draft": "\u8349\u7a3f\u5f85\u53d1\u5e03",
    "closed": "\u5df2\u7ed3\u675f"
  }
};

export const PLANNING_SUMMARY_TEXT = {
  archivedLead: "\u5386\u53f2\u8bb0\u5f55",
  totalLead: "\u5171\u8ba1",
  itemUnit: "\u9879",
  currentTotalHint: "\u5f53\u524d\u6709\u6548\u8bb0\u5f55\uff0c\u4e0d\u542b\u5386\u53f2\u7248\u672c\u53ca\u5df2\u7ed3\u675f\u3001\u5f52\u6863\u8bb0\u5f55\u3002\u70b9\u51fb\u6062\u590d\u5168\u90e8\uff1b\u518d\u6b21\u70b9\u51fb\u5f53\u524d\u7b5b\u9009\u4e5f\u53ef\u590d\u4f4d\u3002",
  historyLead: "\u5386\u53f2\u7248\u672c",
  historyHint: "\u5386\u53f2\u53d1\u5e03\u7248\u672c\u53ca\u5df2\u7ed3\u675f\u3001\u5f52\u6863\u7684\u8bb0\u5f55\uff0c\u4ec5\u5728\u9875\u9762\u5185\u67e5\u770b\uff0c\u4e0d\u8ba1\u5165\u5165\u53e3\u6570\u5b57\u3002",
  otherProductsHint: "\u5f53\u524d\u4ea7\u54c1\u4e2d\u5728\u552e\u4ee5\u5916\u7684\u5728\u7814\u6216\u81ea\u5b9a\u4e49\u72b6\u6001\u4ea7\u54c1\u6570\uff0c\u4e0d\u542b\u5df2\u9000\u5e02\u8bb0\u5f55\u3002",
  otherProductsTail: "\u6b3e\u4ea7\u54c1\u672a\u5728\u552e",
  allOnSale: "\u5168\u90e8\u4e3a\u5728\u552e\u4ea7\u54c1",
  allQuotes: "\u65b9\u6848\u6784\u6210\u4e0e\u6807\u51c6\u4ef7\u5747\u5df2\u914d\u9f50",
  allOfferings: "\u5168\u90e8\u914d\u5907\u4e86\u4ea7\u54c1\u65b9\u6848",
  draftUnit: "\u9879",
  draftLead: "\u5f85\u53d1\u5e03",
  unknown: "\u5f85\u6838\u5bf9",
  noPublished: "\u6682\u65e0\u53d1\u5e03",
  noActive: "\u6682\u65e0\u5728\u552e",
  sourceUnavailable: "\u4e1a\u52a1\u6570\u636e\u6682\u4e0d\u5b8c\u6574\uff0c\u6982\u8981\u5f85\u6838\u5bf9",
  strategyLead: "\u6267\u884c\u4e2d",
  strategyUnit: "\u9879\u6218\u7565",
  strategyHint: "\u6bcf\u6761\u6218\u7565\u53ea\u8ba1\u6700\u65b0\u53d1\u5e03\u7248\u672c\uff0c\u5df2\u7ed3\u675f\u548c\u5df2\u5f52\u6863\u4e0d\u8ba1\u5165\u3002\u8ddf\u968f\u9875\u9762\u5468\u671f\u7b5b\u9009\uff0c\u4e0d\u53d7\u641c\u7d22\u6587\u5b57\u5f71\u54cd\u3002",
  adoptionLead: "\u9500\u552e\u89c4\u5212\u5df2\u627f\u63a5",
  adoptionHint: "\u5f53\u524d\u6709\u6548\u9500\u552e\u89c4\u5212\u5df2\u627f\u63a5\u7684\u6218\u7565\u6570 / \u5f53\u524d\u672a\u7ed3\u675f\u7684\u5df2\u53d1\u5e03\u6218\u7565\u6570\u3002\u6bcf\u6761\u53ea\u8ba1\u6700\u65b0\u7248\u672c\uff1b\u81f3\u5c11\u4e00\u4e2a\u76ee\u6807\u88ab\u627f\u63a5\uff0c\u4e0d\u4ee3\u8868\u5168\u90e8\u76ee\u6807\u5df2\u627f\u63a5\u3002\u8349\u7a3f\u548c\u5f85\u751f\u6548\u89c4\u5212\u4e0d\u8ba1\u5165\u5206\u5b50\u3002",
  draftHint: "\u5305\u542b\u53ef\u7ee7\u7eed\u53d1\u5e03\u7684\u9996\u6b21\u5236\u5b9a\u4e0e\u4fee\u8ba2\u8349\u7a3f\uff0c\u4e0d\u542b\u57fa\u7840\u7248\u672c\u5df2\u5931\u6548\u7684\u8349\u7a3f\u3002\u70b9\u51fb\u6570\u5b57\u67e5\u770b\u8fd9\u4e9b\u8349\u7a3f\uff1b\u4e0d\u66ff\u4ee3\u5df2\u53d1\u5e03\u6218\u7565\uff0c\u4e5f\u4e0d\u8ba1\u5165\u9500\u552e\u627f\u63a5\u5206\u6bcd\u3002",
  marketLead: "\u5df2\u542f\u7528",
  marketUnit: "\u4e2a\u7ec6\u5206\u5e02\u573a",
  marketHint: "\u4ec5\u7edf\u8ba1\u542f\u7528\u5e02\u573a\uff0c\u4e0d\u542b\u6682\u505c\u548c\u9000\u51fa\u3002\u4e3a\u5f53\u524d\u53ef\u89c1\u8303\u56f4\u7684\u6982\u89c8\uff0c\u4e0d\u53d7\u6e05\u5355\u641c\u7d22\u5f71\u54cd\u3002",
  matchedLead: "\u5339\u914d\u5ba2\u6237",
  customerUnit: "\u5bb6",
  matchedHint: "\u6ee1\u8db3\u5df2\u542f\u7528\u5e02\u573a\u5b9a\u4e49\u7684\u5ba2\u6237\u6309\u8eab\u4efd\u53bb\u91cd\u3002\u70b9\u51fb\u7b5b\u9009\u6709\u5339\u914d\u5ba2\u6237\u7684\u5e02\u573a\uff0c\u56e0\u6b64\u5217\u8868\u6570\u91cf\u662f\u5e02\u573a\u6570\uff1b\u518d\u6b21\u70b9\u51fb\u53d6\u6d88\u3002",
  offeringTail: "\u4e2a\u5e02\u573a\u5f85\u914d\u4ea7\u54c1\u65b9\u6848",
  offeringHint: "\u5df2\u542f\u7528\u5e02\u573a\u4e2d\u5c1a\u672a\u5173\u8054\u9ed8\u8ba4\u4ea7\u54c1\u6216\u89e3\u51b3\u65b9\u6848\u7684\u5e02\u573a\u6570\u3002\u5173\u8054\u5b58\u5728\u4e0d\u4ee3\u8868\u4ea7\u54c1\u5df2\u5b8c\u6210\u5b9a\u4ef7\u6216\u65b9\u6848\u5df2\u9a8c\u8bc1\u3002",
  solutionLead: "\u542f\u7528",
  solutionUnit: "\u5957\u89e3\u51b3\u65b9\u6848",
  solutionHint: "\u4ec5\u7edf\u8ba1\u5f53\u524d\u542f\u7528\u7684\u65b9\u6848\uff0c\u5df2\u505c\u7528\u65b9\u6848\u4e0d\u8ba1\u5165\u3002\u4e0d\u53d7\u6e05\u5355\u641c\u7d22\u548c\u7c7b\u578b\u7b5b\u9009\u5f71\u54cd\u3002",
  productCoverLead: "\u7ec4\u5408\u8986\u76d6",
  productUnit: "\u6b3e\u4ea7\u54c1",
  productCoverHint: "\u542f\u7528\u65b9\u6848\u4e2d\u6807\u51c6\u4e0e\u53ef\u9009\u4ea7\u54c1\u6309\u8eab\u4efd\u53bb\u91cd\u3002\u70b9\u51fb\u7b5b\u9009\u542b\u4ea7\u54c1\u5173\u8054\u7684\u65b9\u6848\uff0c\u56e0\u6b64\u5217\u8868\u6570\u91cf\u662f\u65b9\u6848\u6570\uff1b\u518d\u6b21\u70b9\u51fb\u53d6\u6d88\u3002",
  quoteUnknownLead: "\u6784\u6210\u4e0e\u6807\u51c6\u4ef7",
  quoteTail: "\u5957\u5f85\u8865\u6784\u6210\u6216\u6807\u51c6\u4ef7",
  quoteHint: "\u7f3a\u6807\u51c6\u4ea7\u54c1\u6784\u6210\u3001\u4ea7\u54c1\u8bb0\u5f55\u6216\u6807\u51c6\u4ea7\u54c1\u7f3a\u5de5\u4f5c\u533a\u5f53\u524d\u5e01\u79cd\u7684\u6709\u6548\u6807\u51c6\u4ef7\uff0c\u6bcf\u5957\u53ea\u8ba1\u4e00\u6b21\u3002\u4e0d\u68c0\u67e5\u53ef\u9009\u4ea7\u54c1\u4ef7\u683c\uff0c\u4e0d\u7b49\u4e8e\u5ba2\u6237\u62a5\u4ef7\u5df2\u5b8c\u6574\u3002",
  productLead: "\u5728\u552e",
  productHint: "\u4ee5\u72b6\u6001\u8bcd\u8868\u7684\u5728\u552e\u72b6\u6001\u4e3a\u51c6\uff0c\u4e0d\u542b\u5728\u7814\u548c\u9000\u5e02\u3002\u4e0d\u53d7\u6e05\u5355\u641c\u7d22\u548c\u7c7b\u578b\u7b5b\u9009\u5f71\u54cd\u3002",
  pricingLead: "\u6709\u6548\u6807\u51c6\u4ef7",
  pricingHint: "\u5de5\u4f5c\u533a\u5f53\u524d\u5e01\u79cd\u5df2\u6709\u751f\u6548\u6807\u51c6\u4ef7\u7684\u5728\u552e\u4ea7\u54c1\u6570 / \u5728\u552e\u4ea7\u54c1\u6570\u3002\u672a\u751f\u6548\u548c\u5176\u4ed6\u5e01\u79cd\u4e0d\u8ba1\u5165\uff0c\u5408\u6cd5\u96f6\u4ef7\u4ecd\u4e3a\u5df2\u5b9a\u4ef7\u3002\u4e0d\u4ee3\u8868\u5ba1\u6279\u4ef7\u548c\u4fdd\u5e95\u4ef7\u5b8c\u6574\u3002",
  developmentTail: "\u6b3e\u4ea7\u54c1\u5728\u7814",
  developmentHint: "\u6309\u72b6\u6001\u8bcd\u8868\u7684\u5728\u7814\u72b6\u6001\u7edf\u8ba1\uff0c\u72b6\u6001\u540d\u79f0\u4fee\u6539\u4e0d\u6539\u53d8\u8ba1\u6570\u53e3\u5f84\u3002",
};

export const PLANNING_WORKSPACE_TEXT = {
  pageActions: (name: string) => `${name}\u64cd\u4f5c`,
  listActions: (name: string) => `${name}\u6e05\u5355\u64cd\u4f5c`,
  pendingStrategies: "\u5f85\u53d1\u5e03\u6218\u7565",
  allStrategies: "\u5168\u90e8\u6218\u7565",
  pendingOnly: "\u5f85\u53d1\u5e03",
  systemSettings: "\u7cfb\u7edf\u914d\u7f6e",
};

export const DEPLOYMENT_SUMMARY_TEXT = {
  annualRevenue: "\u5e74\u5ea6\u8425\u6536\u76ee\u6807",
  regionsWithoutOwner: "\u533a\u57df\u5f85\u5b9a\u8d23",
  regionOwnersComplete: "\u533a\u57df\u8d1f\u8d23\u4eba\u5747\u5df2\u660e\u786e",
  ownerHint: "\u4ec5\u68c0\u67e5\u6240\u9009\u89c4\u5212\u7248\u672c\u4e2d\u5df2\u7eb3\u5165\u533a\u57df\u662f\u5426\u660e\u786e\u8d1f\u8d23\u4eba\uff0c\u4e0d\u4ee3\u8868\u5ba2\u6237\u884c\u52a8\u6216\u56e2\u961f\u6295\u5165\u5df2\u843d\u5b9e\u3002",
  scheduledVersion: "\u6b63\u5728\u67e5\u770b\u5f85\u751f\u6548\u7248\u672c",
  selectedReport: "\u6240\u9009\u62a5\u9001",
  completionRate: "\u8fbe\u6210\u7387",
  visibleRegions: "\u53ef\u89c1\u90e8\u7f72\u533a\u57df",
  regionsWithTarget: "\u533a\u57df\u76ee\u6807\u5df2\u6838\u5b9a",
  noPublication: "\u672c\u5e74\u5ea6\u5c1a\u65e0\u751f\u6548\u9500\u552e\u89c4\u5212",
  planningHint: "\u6309\u5f53\u524d\u6240\u9009\u89c4\u5212\u7248\u672c\u7684\u5e74\u5ea6\u516c\u53f8\u8425\u6536\u76ee\u6807\u548c\u539f\u5e01\u79cd\u5c55\u793a\uff1b\u660e\u786e0\u503c\u4fdd\u7559\uff0c\u5176\u4ed6\u6307\u6807\u4e0d\u6df7\u7b97\uff0c\u8349\u7a3f\u4e0d\u4ee3\u8868\u6b63\u5f0f\u627f\u8bfa\u3002",
  includedRegions: "\u7eb3\u5165\u533a\u57df",
  regionUnit: "\u4e2a",
  regionHint: "\u6309\u6240\u9009\u7248\u672c\u5df2\u7eb3\u5165\u7684\u533a\u57df\u7edf\u8ba1\u3002\u516c\u53f8\u53d1\u5e03\u4e0e\u533a\u57df\u53d1\u5e03\u5206\u522b\u751f\u6548\uff0c\u6cbf\u7528\u65e7\u533a\u57df\u7248\u672c\u4e0d\u4ee3\u8868\u672c\u8f6e\u91cd\u65b0\u53d1\u5e03\uff1b\u533a\u57df\u90e8\u7f72\u4e0d\u7b49\u4e8e\u76ee\u6807\u6216\u4eba\u5458\u5168\u90e8\u843d\u5b9e\u3002",
  regionsUnpublished: "\u533a\u57df\u90e8\u7f72\u5c1a\u672a\u53d1\u5e03",
  pendingDraft: "\u5f85\u53d1\u5e03\u8349\u7a3f",
  draftUnit: "\u4efd",
  draftHint: "\u672c\u5e74\u5ea6\u5c1a\u672a\u53d1\u5e03\u7684\u5171\u4eab\u8349\u7a3f\uff1b\u70b9\u51fb\u6570\u91cf\u7ee7\u7eed\u7f16\u8f91\u3002\u4fdd\u5b58\u3001\u9884\u89c8\u548c\u53d1\u5e03\u5206\u522b\u5904\u7406\uff0c\u8349\u7a3f\u4e0d\u66ff\u4ee3\u5f53\u524d\u751f\u6548\u7248\u672c\u3002",
  unsavedDraft: "\u6709\u672a\u4fdd\u5b58\u7684\u4fee\u6539",
  unpublishedDraft: "\u8349\u7a3f\u5c1a\u672a\u53d1\u5e03",
  historicalVersion: "\u6b63\u5728\u67e5\u770b\u5386\u53f2\u7248\u672c",
  historyHint: "\u6982\u8981\u4ee5\u6240\u9009\u5386\u53f2\u7248\u672c\u4e3a\u51c6\uff0c\u4e0d\u6539\u7528\u5f53\u524d\u7248\u672c\uff1b\u5386\u53f2\u76ee\u6807\u5bf9\u7167\u4e0d\u4ee3\u8868\u5386\u53f2\u7ecf\u8425\u5feb\u7167\u3002",
  deployedCustomers: "\u672c\u671f\u5df2\u90e8\u7f72",
  draftCustomers: "\u8349\u7a3f\u5df2\u7eb3\u5165",
  customerUnit: "\u5bb6\u5ba2\u6237",
  focusHint: "\u5f53\u524d\u671f\u95f4\u3001\u533a\u57df\u53ca\u6240\u9009\u89c4\u5212\u7248\u672c\u7684\u90e8\u7f72\u5ba2\u6237\uff0c\u6309\u5ba2\u6237\u53bb\u91cd\uff1b\u4e0d\u968f\u6e05\u5355\u641c\u7d22\u6216\u5173\u6ce8\u7b5b\u9009\u6539\u53d8\u3002\u957f\u671f\u5ba2\u6237\u7ea7\u522b\u4e0d\u4ee3\u8868\u672c\u671f\u90e8\u7f72\uff0c\u8349\u7a3f\u7eb3\u5165\u5c1a\u672a\u751f\u6548\u3002",
  missingRevenue: "\u8425\u6536\u8d21\u732e\u5f85\u6838\u5b9a",
  revenueComplete: "\u8425\u6536\u8d21\u732e\u5747\u5df2\u6838\u5b9a",
  revenueHint: "\u6709\u540c\u671f\u95f4\u3001\u540c\u8303\u56f4\u7684\u8425\u6536\u8d21\u732e\u624d\u8ba1\u5df2\u6838\u5b9a\uff0c\u660e\u786e0\u503c\u4fdd\u7559\uff1b\u4ec5\u6709\u884c\u52a8\u6216\u5176\u4ed6\u6307\u6807\u4e0d\u89c6\u4e3a\u5df2\u6709\u8425\u6536\u8d21\u732e\u3002",
  needsAttention: "\u9700\u5173\u6ce8",
  attentionHint: "\u8425\u6536\u8d21\u732e\u672a\u6838\u5b9a\uff0c\u6216\u53ef\u8bfb\u53d6\u7684\u5173\u952e\u4eba\uff0f\u51b3\u7b56\u94fe\u6709\u7f3a\u53e3\u7684\u5ba2\u6237\u3002\u6765\u6e90\u65e0\u6743\u9650\u6216\u4e0d\u53ef\u7528\u53e6\u5217\u5f85\u6838\u67e5\uff0c\u4e0d\u80fd\u5f53\u4f5c\u8986\u76d6\u5b8c\u6574\u3002",
  coverageUnknown: "\u8986\u76d6\u5f85\u6838\u67e5",
  unknownHint: "\u5173\u952e\u4eba\u6216\u51b3\u7b56\u94fe\u6765\u6e90\u65e0\u6743\u9650\u6216\u6682\u4e0d\u53ef\u8bfb\uff1b\u4e0d\u63a8\u65ad\u4e3a\u6ca1\u6709\u8986\u76d6\uff0c\u4e5f\u4e0d\u8ba1\u4e3a\u5168\u90e8\u5b8c\u6210\u3002",
  closedSamples: "\u672c\u671f\u5df2\u7ed3\u675f",
  undatedSamples: "\u5173\u95ed\u65e5\u671f\u5f85\u8865",
  sampleUnit: "\u7b14",
  registeredReviews: "\u5df2\u767b\u8bb0\u590d\u76d8",
  reviewHint: "\u6309\u6240\u9009\u671f\u95f4\u3001\u533a\u57df\u548c\u65e5\u671f\u8303\u56f4\u7edf\u8ba1\u5f53\u524d\u83b7\u6388\u6743\u7684\u5173\u95ed\u5546\u673a\uff1b\u4e0d\u968f\u6e05\u5355\u641c\u7d22\u3001\u7ed3\u679c\u3001\u539f\u56e0\u6216\u590d\u76d8\u72b6\u6001\u7b5b\u9009\u6539\u53d8\u3002\u767b\u8bb0\u8986\u76d6\u7387\u53ea\u8868\u793a\u5df2\u6709\u590d\u76d8\u8bb0\u5f55\uff0c\u4e0d\u8868\u793a\u539f\u56e0\u5df2\u586b\u9f50\u6216\u7ed3\u679c\u5df2\u6838\u5bf9\u3002",
  pendingReviews: "\u5f85\u590d\u76d8",
  pendingReviewHint: "\u5f53\u524d\u8303\u56f4\u5c1a\u65e0\u590d\u76d8\u8bb0\u5f55\u7684\u5546\u673a\uff1b\u70b9\u51fb\u6570\u91cf\u67e5\u770b\u3002\u7ed3\u679c\u5f85\u6838\u4e0e\u539f\u56e0\u672a\u586b\u4ecd\u5728\u6e05\u5355\u4e2d\u72ec\u7acb\u63d0\u793a\u3002",
  allReviewsRegistered: "\u672c\u671f\u590d\u76d8\u5747\u5df2\u767b\u8bb0",
  formalTarget: "\u6b63\u5f0f\u76ee\u6807",
  actualClosed: "\u5b9e\u9645\u5b8c\u6210",
  remainingGap: "\u76ee\u6807\u7f3a\u53e3",
  reachedTarget: "\u76ee\u6807\u5df2\u8fbe\u6210",
  targetMissing: "\u5c1a\u672a\u6838\u5b9a\u76ee\u6807",
  sourceUnknown: "\u6570\u636e\u5f85\u6838\u5bf9",
  attainmentHint: "\u540c\u4e00\u671f\u95f4\u3001\u6388\u6743\u8303\u56f4\u53ca\u5e01\u79cd\u7684\u8425\u6536\u76ee\u6807\u4e0e\u5b9e\u9645\u6210\u4ea4\uff1b\u6210\u4ea4\u6309\u5b9e\u9645\u6210\u4ea4\u65e5\u671f\u5f52\u671f\uff0c\u7f3a\u65e5\u671f\u3001\u7f3a\u91d1\u989d\u6216\u5e01\u79cd\u51b2\u7a81\u4e0d\u5f53\u4f5c0\u3002\u4e0d\u52a0\u603b\u516c\u53f8\u3001\u533a\u57df\u4e0e\u4e2a\u4eba\u76ee\u6807\u3002",
  attainmentActualHint: "\u5f53\u524d\u83b7\u6388\u6743\u5546\u673a\u7684\u5b9e\u9645\u6210\u4ea4\u91d1\u989d\uff1b\u4e0e\u6240\u9009\u7248\u672c\u76ee\u6807\u6bd4\u8f83\uff0c\u4e0d\u80fd\u5f53\u4f5c\u5386\u53f2\u4e1a\u52a1\u5feb\u7167\u3002",
  historicalReports: "\u5386\u53f2\u62a5\u9001",
  reportUnit: "\u6b21",
  latestReport: "\u6700\u8fd1\u62a5\u9001",
  reportHint: "\u4ec5\u7edf\u8ba1\u6240\u9009\u671f\u95f4\u548c\u6388\u6743\u8303\u56f4\u7684\u771f\u5b9e\u9884\u6d4b\u62a5\u9001\u8bb0\u5f55\uff1b\u6b64\u5904\u4e0d\u4f7f\u7528\u5f53\u524d\u7ecf\u8425\u6570\u5b57\u5192\u5145\u5386\u53f2\u62a5\u9001\u7ed3\u679c\u3002",
  noReports: "\u6682\u65e0\u5386\u53f2\u62a5\u9001",
  choosePeriod: "\u8bf7\u9009\u62e9\u660e\u786e\u671f\u95f4",
  teamMembers: "\u5f53\u524d\u56e2\u961f",
  memberUnit: "\u4eba",
  personalTargets: "\u5df2\u8bbe\u4e2a\u4eba\u76ee\u6807",
  teamHint: "\u5f53\u524d\u6709\u6743\u67e5\u770b\u7684\u56e2\u961f\u6210\u5458\u53ca\u540c\u671f\u95f4\u660e\u786e\u4e2a\u4eba\u8425\u6536\u76ee\u6807\uff1b\u4e0d\u6309\u4eba\u6570\u63a8\u7b97\u4e2a\u4eba\u76ee\u6807\uff0c\u4e0d\u5c06\u4e2a\u4eba\u4e0e\u516c\u53f8\u76ee\u6807\u91cd\u590d\u52a0\u603b\u3002",
};

export const LAUNCHER_DELIVERY_TEXT = {
  deliveryRatio: "\u672a\u5b8c\u6210\u9879\u76ee / \u6709\u6548\u9879\u76ee\u603b\u6570",
  collectionRatio: "\u5f85\u56de\u6b3e\u671f\u6b21 / \u6709\u6548\u56de\u6b3e\u671f\u6b21\u603b\u6570",
  deliveryRule: "\u672a\u5b8c\u6210\u542b\u7b79\u5907\u3001\u5b9e\u65bd\u3001\u6682\u505c\uff1b\u53d6\u6d88\u9879\u76ee\u4e0d\u8ba1\u5165\u3002",
  unfinished: "\u672a\u5b8c\u6210\u9879\u76ee",
  validProjects: "\u6709\u6548\u9879\u76ee\u603b\u6570",
  planning: "\u7b79\u5907",
  active: "\u5b9e\u65bd",
  onHold: "\u6682\u505c",
  delayed: "\u5ef6\u671f\u9879\u76ee",
  atRisk: "\u98ce\u9669\u9879\u76ee",
  deliveryNote: "\u5f53\u524d\u53ef\u89c1\u7d2f\u8ba1\u9879\u76ee\u3002\u5ef6\u671f\u770b\u91cc\u7a0b\u7891\uff0c\u98ce\u9669\u770b\u5b9e\u65f6\u5065\u5eb7\uff1b\u53ef\u91cd\u53e0\u3002",
  collectionRule: "\u6309\u671f\u6b21\u7edf\u8ba1\uff1b\u542b\u5df2\u7ed3\u6e05\uff0c\u4e0d\u542b\u6838\u9500\u3002",
  outstanding: "\u5f85\u56de\u6b3e\u671f\u6b21",
  validInstalments: "\u6709\u6548\u671f\u6b21\u603b\u6570",
  overdue: "\u903e\u671f\u671f\u6b21",
  outstandingAmount: "\u5f85\u6536\u91d1\u989d",
  overdueAmount: "\u903e\u671f\u91d1\u989d",
  undated: "\u672a\u586b\u5230\u671f\u65e5",
  collectionNote: "\u5f53\u524d\u53ef\u89c1\u7d2f\u8ba1\u671f\u6b21\u3002\u72b6\u6001\u6216\u5230\u671f\u65e5\u5224\u903e\u671f\uff1b\u7f3a\u65e5\u671f\u4e0d\u63a8\u65ad\uff0c\u5e01\u79cd\u5206\u5f00\u3002",
} as const;

export const LAUNCHER_TOOLTIP_TEXT = {
  pipelineAmount: "\u8fdb\u884c\u4e2d\u91d1\u989d",
  missingAmount: "\u91d1\u989d\u5f85\u8865\u9f50",
  "scope": "\u6309\u5f53\u524d\u53ef\u89c1\u6743\u9650\u7edf\u8ba1\u3002",
  "rules": {
    "strategy": "\u6bcf\u6761\u6218\u7565\u8ba1\u4e00\u4e2a\u5f53\u524d\u7248\u672c\uff0c\u5386\u53f2\u4e0d\u8ba1\u5165\u3002",
    "segment": "\u4ec5\u7edf\u8ba1\u4f7f\u7528\u4e2d\u5e02\u573a\u3002",
    "catalog": "\u5305\u542b\u5728\u552e\u3001\u7814\u53d1\u7b49\u5f53\u524d\u4ea7\u54c1\uff0c\u4e0d\u542b\u9000\u5e02\u3002",
    "solution": "\u4ec5\u7edf\u8ba1\u4f7f\u7528\u4e2d\u65b9\u6848\u3002",
    "planning": "\u5df2\u627f\u8bfa\u8425\u6536\u76ee\u6807\uff1b\u540c\u4e00\u5468\u671f\u3001\u540c\u4e00\u5c42\u7ea7\uff0c\u5e01\u79cd\u5206\u5f00\u3002",
    "namedAccount": "\u5168\u5c40\u91cd\u70b9\u5ba2\u6237\u540d\u5355\uff0c\u4e0d\u53d7\u5e74\u5ea6\u9650\u5236\u3002",
    "attainment": "\u6240\u793a\u5468\u671f\u5df2\u8d62\u8425\u6536 \u00f7 \u5df2\u627f\u8bfa\u76ee\u6807\u3002",
    "winLossReview": "\u5f85\u590d\u76d8\u6570 / \u5df2\u7ed3\u675f\u5546\u673a\u6570\u3002",
    "campaign": "\u8fdb\u884c\u4e2d\u6d3b\u52a8 / \u5168\u90e8\u6d3b\u52a8\u3002",
    "signal": "\u5f85\u5904\u7406\u5305\u542b\u65b0\u4fe1\u53f7\u548c\u5df2\u8bc4\u5206\u4fe1\u53f7\u3002",
    "lead": "\u8ddf\u8fdb\u4e2d / \u5168\u90e8\u7ebf\u7d22\uff1b\u5df2\u8f6c\u5316\u3001\u5df2\u6dd8\u6c70\u4e0d\u518d\u8ddf\u8fdb\u3002",
    "funnel": "\u5df2\u8f6c\u5316\u7ebf\u7d22 \u00f7 \u5168\u90e8\u7ebf\u7d22\u3002",
    "account": "\u53ef\u89c1\u5ba2\u6237\u603b\u6570\uff0c\u4e0d\u542b\u5df2\u5220\u9664\u5ba2\u6237\u3002",
    "pipeline": "\u8fdb\u884c\u4e2d / \u5168\u90e8\u5546\u673a\uff1b\u5df2\u5173\u95ed\u4e0d\u8ba1\u5165\u8fdb\u884c\u4e2d\u3002",
    "quote": "\u6709\u672a\u5ba1\u6279\u62a5\u4ef7\u7684\u5f00\u653e\u5546\u673a\uff0c\u540c\u4e00\u5546\u673a\u4ec5\u8ba1\u4e00\u6b21\u3002",
    "renewal": "\u5df2\u8fdb\u5165\u7eed\u7ea6\u7a97\u53e3\u3001\u5c1a\u672a\u7eed\u7ea6\u7684\u9879\u76ee\u3002",
    "territory": "\u5f53\u524d\u53ef\u89c1\u533a\u57df\u3002",
    "forecastRule": "\u89c4\u5219\u5efa\u8bae\u4e0e\u5f53\u524d\u9884\u6d4b\u4e0d\u4e00\u81f4\u7684\u5546\u673a\u3002",
    "routing": "\u8ddf\u8fdb\u4e2d\u4e14\u5c1a\u672a\u5206\u914d\u8d1f\u8d23\u4eba\u7684\u7ebf\u7d22\u3002"
  },
  "labels": {
    "strategy": "\u5f53\u524d\u6218\u7565",
    "segment": "\u4f7f\u7528\u4e2d\u5e02\u573a",
    "catalog": "\u5f53\u524d\u4ea7\u54c1",
    "solution": "\u4f7f\u7528\u4e2d\u65b9\u6848",
    "namedAccount": "\u91cd\u70b9\u5ba2\u6237",
    "campaign": "\u8fdb\u884c\u4e2d\u6d3b\u52a8",
    "signal": "\u5f85\u5904\u7406\u4fe1\u53f7",
    "lead": "\u8ddf\u8fdb\u4e2d\u7ebf\u7d22",
    "funnel": "\u7ebf\u7d22\u8f6c\u5316\u7387",
    "account": "\u5ba2\u6237\u603b\u6570",
    "pipeline": "\u8fdb\u884c\u4e2d\u5546\u673a",
    "quote": "\u5f85\u5ba1\u6279\u5546\u673a",
    "winLossReview": "\u5f85\u590d\u76d8\u5546\u673a",
    "renewal": "\u5f85\u7eed\u7ea6\u9879\u76ee",
    "territory": "\u533a\u57df\u603b\u6570",
    "forecastRule": "\u5f85\u6838\u5bf9\u5546\u673a",
    "routing": "\u5f85\u5206\u914d\u7ebf\u7d22"
  },
  "totals": {
    "campaign": "\u5168\u90e8\u6d3b\u52a8",
    "lead": "\u5168\u90e8\u7ebf\u7d22",
    "pipeline": "\u5168\u90e8\u5546\u673a",
    "winLossReview": "\u5df2\u7ed3\u675f\u5546\u673a"
  },
  "activeStrategies": "\u6267\u884c\u4e2d",
  "pendingStrategies": "\u5f85\u53d1\u5e03\u8349\u7a3f",
  "unreadyMarkets": "\u5f85\u914d\u4ea7\u54c1\u6216\u65b9\u6848",
  "linkedProducts": "\u5173\u8054\u4ea7\u54c1",
  "newSignals": "\u65b0\u4fe1\u53f7",
  "scoredSignals": "\u5df2\u8bc4\u5206\u5f85\u5904\u7406",
  "wonDeals": "\u5df2\u8d62\u5546\u673a",
  "lostDeals": "\u5df2\u4e22\u5546\u673a"
} as const;

export const LEAD_WORKSPACE_TEXT = {
  quickOptional: "\u8054\u7cfb\u4e0e\u8ddf\u8fdb\uff08\u53ef\u9009\uff09",
  quickHint: "\u8f93\u5165\u516c\u53f8\u548c\u9700\u6c42\u6982\u8981\uff0c\u5148\u586b\u8868\uff0c\u518d\u76f4\u63a5\u4fdd\u5b58\u3002\u8054\u7cfb\u4eba\u3001\u8d1f\u8d23\u4eba\u548c\u8ddf\u8fdb\u65e5\u671f\u53ef\u4ee5\u7a0d\u540e\u8865\u5145\u3002",
  quickExample: "\u4f8b\u5982\uff1a\u516c\u53f8\uff1a\u534e\u4e1c\u96f6\u552e\u96c6\u56e2\uff1b\u9700\u6c42\uff1a\u95e8\u5e97\u5de1\u68c0\u7cfb\u7edf\u5347\u7ea7\uff1b\u8054\u7cfb\u4eba\uff1a\u738b\u78ca",
  quickReady: "\u5df2\u586b\u5165\u8868\u5355\uff0c\u8bf7\u68c0\u67e5\u6216\u4fee\u6539\u540e\u4fdd\u5b58\u3002\u672a\u77e5\u4fe1\u606f\u53ef\u7559\u7a7a\u3002",
  quickPartial: "\u6682\u65f6\u65e0\u6cd5\u7ee7\u7eed\u6574\u7406\u3002\u5df2\u586b\u5199\u7684\u5185\u5bb9\u4fdd\u7559\uff0c\u53ef\u76f4\u63a5\u8865\u5145\u5e76\u4fdd\u5b58\u3002",
  quickWorking: "\u6b63\u5728\u6574\u7406\uff0c\u53ef\u968f\u65f6\u7f16\u8f91\u6216\u4fdd\u5b58\u8868\u5355\u3002",
  quickStop: "\u505c\u6b62\u6574\u7406",
  quickMissing: (fields: string) => `\u8bf7\u8865\u5145\uff1a${fields}`,
  quickSeparator: "\u3001",

  "demandMissing": "\u9700\u6c42\u5f85\u8865",
  "customerMissing": "\u5ba2\u6237\u5f85\u5173\u8054",
  "changed": "\u7ebf\u7d22\u5df2\u88ab\u66f4\u65b0\uff0c\u8bf7\u91cd\u65b0\u6253\u5f00\u540e\u4fdd\u5b58",
  "subject": "\u9700\u6c42\u4e3b\u9898",
  "summary": "\u9700\u6c42\u6458\u8981",
  "company": "\u5ba2\u6237\u540d\u79f0",
  "account": "\u5173\u8054\u5ba2\u6237",
  "contact": "\u5ba2\u6237\u8054\u7cfb\u4eba",
  "contactFree": "\u8054\u7cfb\u4eba\u8865\u5145",
  "owner": "\u8d1f\u8d23\u4eba",
  "followUp": "\u4e0b\u6b21\u8ddf\u8fdb",
  "none": "\u672a\u8bbe\u7f6e",
  "noAccount": "\u6682\u4e0d\u5173\u8054",
  "noContact": "\u6682\u4e0d\u9009\u62e9",
  "contactHint": "\u9009\u62e9\u5df2\u5173\u8054\u5ba2\u6237\u7684\u6709\u6548\u8054\u7cfb\u4eba\uff1b\u672a\u767b\u8bb0\u7684\u4eba\u53ef\u5148\u8865\u5145\u59d3\u540d\u3002",
  "createAccount": "\u65b0\u5efa\u5ba2\u6237",
  "creditCode": "\u7edf\u4e00\u793e\u4f1a\u4fe1\u7528\u4ee3\u7801\uff08\u53ef\u9009\uff09",
  "saveAccount": "\u4fdd\u5b58\u5ba2\u6237\u5e76\u5173\u8054",
  "accountSaved": "\u5ba2\u6237\u5df2\u5efa\u7acb\u5e76\u9009\u4e2d\uff1b\u8bf7\u4fdd\u5b58\u7ebf\u7d22\u5b8c\u6210\u5173\u8054\u3002",
  "accountSeparate": "\u6b64\u64cd\u4f5c\u72ec\u7acb\u4fdd\u5b58\u5ba2\u6237\uff0c\u4e0d\u4f1a\u81ea\u52a8\u4fdd\u5b58\u7ebf\u7d22\u3002",
  "subjectHint": "\u4f8b\u5982\uff1a\u95e8\u5e97\u5de1\u68c0\u7cfb\u7edf\u5347\u7ea7\uff1b\u540c\u4e00\u5ba2\u6237\u7684\u4e0d\u540c\u9700\u6c42\u5206\u522b\u767b\u8bb0\u3002",
  "summaryHint": "\u7b80\u8ff0\u9700\u6c42\u3001\u8303\u56f4\u4e0e\u5f85\u786e\u8ba4\u4e8b\u9879\uff0c\u6700\u591a500\u5b57\u3002",
  "save": "\u4fdd\u5b58\u7ebf\u7d22",
  "cancel": "\u53d6\u6d88",
  "loading": "\u8bfb\u53d6\u4e2d\u2026",
  "loadContactsFailed": "\u8054\u7cfb\u4eba\u8bfb\u53d6\u5931\u8d25\uff0c\u53ef\u91cd\u8bd5\uff1b\u5df2\u6709\u9009\u62e9\u4e0d\u4f1a\u88ab\u6e05\u7a7a\u3002",
  "retry": "\u91cd\u8bd5",
  "all": "\u5171\u8ba1",
  "open": "\u8ddf\u8fdb\u4e2d",
  "unowned": "\u5f85\u5206\u6d3e",
  "due": "\u5230\u671f\u5f85\u8ddf\u8fdb",
  "qualified": "\u5f85\u8f6c\u5546\u673a",
  "converted": "\u5df2\u8f6c\u5546\u673a",
  "ended": "\u5df2\u7ed3\u675f",
  "list": "\u9700\u6c42\u7ebf\u7d22",
  "search": "\u641c\u7d22\u9700\u6c42\u3001\u5ba2\u6237\u6216\u7f16\u53f7",
  "allStatus": "\u5168\u90e8\u72b6\u6001",
  "detail": "\u67e5\u770b\u7ebf\u7d22",
  "edit": "\u8865\u9f50\u8d44\u6599",
  "assign": "\u76f4\u63a5\u5206\u6d3e",
  "start": "\u5f00\u59cb\u8ddf\u8fdb",
  "qualify": "\u786e\u8ba4\u5408\u683c",
  "convert": "\u8f6c\u4e3a\u5546\u673a",
  "opportunity": "\u67e5\u770b\u5546\u673a",
  "end": "\u7ed3\u675f\u8ddf\u8fdb",
  "remove": "\u5220\u9664\u8bb0\u5f55",
  "deleteConfirm": "\u5220\u9664\u8bef\u5f55\u7ebf\u7d22\uff1f\u6b64\u64cd\u4f5c\u4e0d\u53ef\u6062\u590d\u3002",
  "source": "\u6765\u6e90",
  "manual": "\u81ea\u4e3b\u767b\u8bb0",
  "signal": "\u5546\u673a\u667a\u63a2",
  "campaign": "\u8425\u9500\u6d3b\u52a8",
  "unavailable": "\u65e0\u6743\u67e5\u770b\u6216\u5df2\u4e0d\u53ef\u7528",
  "missingSubject": "\u9700\u6c42\u5f85\u8865\u5145",
  "missingSummary": "\u5c1a\u672a\u8865\u5145\u9700\u6c42\u6458\u8981",
  "noOwner": "\u5c1a\u672a\u5206\u6d3e\u8d1f\u8d23\u4eba",
  "noDate": "\u5c1a\u672a\u7ea6\u5b9a\u8ddf\u8fdb\u65e5\u671f",
  "next": "\u4e0b\u4e00\u6b65",
  "needAccount": "\u5173\u8054\u5ba2\u6237\u540e\u53ef\u7ee7\u7eed\u8f6c\u5546\u673a",
  "needOwner": "\u9009\u62e9\u8d1f\u8d23\u4eba\uff0c\u660e\u786e\u8ddf\u8fdb\u8d23\u4efb",
  "needDemand": "\u8865\u9f50\u9700\u6c42\u4e3b\u9898\uff0c\u4fbf\u4e8e\u5224\u65ad\u548c\u4ea4\u63a5",
  "ready": "\u786e\u8ba4\u9700\u6c42\u540e\u8f6c\u4e3a\u5546\u673a",
  "working": "\u8054\u7cfb\u5ba2\u6237\uff0c\u786e\u8ba4\u9700\u6c42\u548c\u63a8\u8fdb\u65f6\u95f4",
  "final": "\u5df2\u7ed3\u675f\uff0c\u672c\u7ebf\u7d22\u4e0d\u518d\u5b89\u6392\u65b0\u8ddf\u8fdb",
  "sourceDerived": "\u4e3b\u9898\u6765\u81ea\u539f\u59cb\u4fe1\u53f7\uff0c\u53ef\u5728\u8865\u9f50\u8d44\u6599\u4e2d\u786e\u8ba4",
  "sourceEvidence": "\u539f\u59cb\u4fe1\u53f7",
  "sourceCampaign": "\u6765\u6e90\u6d3b\u52a8",
  "readMore": "\u67e5\u770b\u539f\u59cb\u6765\u6e90",
  "reason": "\u7ed3\u675f\u539f\u56e0",
  "note": "\u8865\u5145\u8bf4\u660e",
  "endConfirm": "\u786e\u8ba4\u7ed3\u675f",
  "convertConfirm": "\u786e\u8ba4\u8f6c\u5546\u673a",
  "opportunityName": "\u5546\u673a\u540d\u79f0",
  "requirement": "\u5ba2\u6237\u9700\u6c42",
  "convertHint": "\u5df2\u5e26\u5165\u5df2\u77e5\u9700\u6c42\uff0c\u8bf7\u6838\u5bf9\u540e\u786e\u8ba4\u3002\u6765\u6e90\u5f52\u56e0\u4fdd\u6301\u4e0d\u53d8\u3002",
  "created": "\u5546\u673a\u5df2\u5efa\u7acb",
  "saved": "\u7ebf\u7d22\u5df2\u4fdd\u5b58",
  "empty": "\u6682\u65e0\u7ebf\u7d22",
  "queryEmpty": "\u6ca1\u6709\u7b26\u5408\u6761\u4ef6\u7684\u7ebf\u7d22",
  "discuss": "\u56f4\u7ed5\u8fd9\u6761\u9700\u6c42\u5206\u6790\u8ddf\u8fdb\u98ce\u9669\u3001\u7f3a\u5931\u4fe1\u606f\u4e0e\u4e0b\u4e00\u6b65\uff1a",
  "age": "\u767b\u8bb0\u65e5\u671f",
  "score": "\u7ebf\u7d22\u8bc4\u5206",
  "sourceLocked": "\u6765\u6e90\u5728\u767b\u8bb0\u65f6\u786e\u8ba4\uff0c\u540e\u7eed\u4e0d\u968f\u5ba2\u6237\u8c03\u6574\u3002",
  "saveFailed": "\u4fdd\u5b58\u672a\u5b8c\u6210\uff0c\u8bf7\u68c0\u67e5\u8f93\u5165\u6216\u7a0d\u540e\u91cd\u8bd5\u3002",
  "subjectRequired": "\u8bf7\u586b\u5199\u9700\u6c42\u4e3b\u9898",
  "tooLong": "\u4e3b\u9898\u6700\u591a160\u5b57\uff0c\u6458\u8981\u6700\u591a500\u5b57",
  "dateInvalid": "\u8bf7\u9009\u62e9\u6709\u6548\u7684\u8ddf\u8fdb\u65e5\u671f",
  "memberUnavailable": "\u8d1f\u8d23\u4eba\u5df2\u4e0d\u53ef\u7528\uff0c\u8bf7\u91cd\u65b0\u9009\u62e9",
  "accountUnavailable": "\u5ba2\u6237\u4e0d\u53ef\u7528\u6216\u65e0\u6743\u67e5\u770b\uff0c\u8bf7\u91cd\u65b0\u9009\u62e9",
  "contactUnavailable": "\u8054\u7cfb\u4eba\u5df2\u53d8\u52a8\uff0c\u8bf7\u91cd\u65b0\u9009\u62e9",
  "finalError": "\u7ebf\u7d22\u5df2\u7ed3\u675f\uff0c\u4e0d\u80fd\u66f4\u6539\u627f\u63a5\u4fe1\u606f",
  "reset": "\u67e5\u770b\u5168\u90e8",
  "attribution": "\u8f6c\u5316\u5f52\u56e0",
  "rows": "\u6761",
  "confirmedSource": "\u786e\u8ba4\u8be5\u9700\u6c42\u6765\u81ea\u6b64\u6d3b\u52a8",
  "terminalHint": "\u7ebf\u7d22\u5df2\u7ed3\u675f\uff0c\u4ec5\u53ef\u66f4\u6b63\u9700\u6c42\u8d44\u6599\uff0c\u627f\u63a5\u4fe1\u606f\u4fdd\u6301\u4e0d\u53d8\u3002"
} as const;

export const FUNNEL_WORKSPACE_TEXT = {
  "cohort": "\u9700\u6c42\u6279\u6b21",
  "inventory": "\u5f53\u524d\u5b58\u91cf",
  "cohortHint": "\u6309\u7ebf\u7d22\u767b\u8bb0\u65e5\u671f\u9009\u53d6\u540c\u4e00\u6279\u9700\u6c42\uff0c\u8ffd\u8e2a\u622a\u81f3\u73b0\u5728\u7684\u53bb\u5411\uff1b\u4ea4\u4ed8\u4e0e\u56de\u6b3e\u5206\u522b\u7edf\u8ba1\uff0c\u9884\u4ed8\u6b3e\u4e5f\u53ef\u5148\u4e8e\u4ea4\u4ed8\u3002",
  "inventoryHint": "\u5f53\u524d\u6388\u6743\u8303\u56f4\u5185\u7684\u4e94\u6bb5\u72ec\u7acb\u5b58\u91cf\uff0c\u542b\u76f4\u63a5\u767b\u8bb0\u7684\u5546\u673a\uff0f\u9879\u76ee\uff1b\u4e0d\u540c\u5bf9\u8c61\u548c\u5355\u4f4d\u4e0d\u80fd\u76f8\u52a0\u6216\u76f8\u9664\u3002",
  "allTime": "\u5168\u90e8\u65f6\u95f4",
  "year": "\u5e74\u4efd",
  "period": "\u767b\u8bb0\u5468\u671f",
  "yearPeriod": "\u5168\u5e74",
  "source": "\u6765\u6e90",
  "allSources": "\u5168\u90e8\u6765\u6e90",
  "manual": "\u81ea\u4e3b\u767b\u8bb0",
  "signal": "\u4fe1\u53f7\u53d1\u73b0",
  "campaign": "\u8425\u9500\u6d3b\u52a8",
  "signal_campaign": "\u6d3b\u52a8\u5173\u8054\u4fe1\u53f7",
  "owner": "\u8d1f\u8d23\u4eba",
  "allOwners": "\u5168\u90e8\u8d1f\u8d23\u4eba",
  "unowned": "\u5f85\u5206\u6d3e",
  "noOwner": "\u672a\u8bb0\u5f55\u8d1f\u8d23\u4eba",
  "region": "\u533a\u57df",
  "allRegions": "\u5168\u90e8\u533a\u57df",
  "unknownRegion": "\u533a\u57df\u672a\u660e\u786e",
  "reset": "\u91cd\u7f6e\u7b5b\u9009",
  "batch": "\u672c\u6279\u9700\u6c42",
  "converted": "\u5df2\u8f6c\u5546\u673a",
  "won": "\u5f62\u6210\u8d62\u5355",
  "delivered": "\u5df2\u6709\u4ea4\u4ed8",
  "collected": "\u5df2\u6709\u56de\u6b3e",
  "rows": "\u6761\u9700\u6c42",
  "demand": "\u9700\u6c42",
  "noDemand": "\u9700\u6c42\u5f85\u8865\u5145",
  "customer": "\u5ba2\u6237",
  "followUp": "\u4e0b\u6b21\u8ddf\u8fdb",
  "registered": "\u767b\u8bb0\u65e5\u671f",
  "outcome": "\u5f53\u524d\u53bb\u5411",
  "noDate": "\u672a\u5b89\u6392",
  "empty": "\u672c\u6279\u6682\u65e0\u9700\u6c42",
  "emptyHint": "\u8c03\u6574\u767b\u8bb0\u5468\u671f\u6216\u6765\u6e90\uff0c\u6216\u5207\u6362\u5f53\u524d\u5b58\u91cf\u67e5\u770b\u5168\u90e8\u4e1a\u52a1\u3002",
  "list": "\u9700\u6c42\u53bb\u5411",
  "attention": "\u4f18\u5148\u5904\u7406",
  "due": "\u8ddf\u8fdb\u5230\u671f",
  "qualified": "\u5408\u683c\u5f85\u8f6c",
  "stalled": "\u5546\u673a\u505c\u7559",
  "stallUnknown": "\u505c\u7559\u65f6\u957f\u6682\u4e0d\u53ef\u7528",
  "clear": "\u5168\u90e8\u9700\u6c42",
  "record": "\u67e5\u770b\u8bb0\u5f55",
  "details": "\u5173\u8054\u8be6\u60c5",
  "openLead": "\u5904\u7406\u7ebf\u7d22",
  "openDeal": "\u67e5\u770b\u5546\u673a",
  "openProject": "\u67e5\u770b\u9879\u76ee",
  "discuss": "\u8bf7\u5206\u6790\u8fd9\u6279\u9700\u6c42\u7684\u53bb\u5411\u3001\u5f53\u524d\u95ee\u9898\uff0c\u5e76\u5efa\u8bae\u4e0b\u4e00\u6b65\u884c\u52a8\u3002",
  "readDenied": "\u65e0\u67e5\u770b\u6743\u9650",
  "readUpgrade": "\u5f53\u524d\u6863\u4f4d\u672a\u5f00\u653e",
  "readUnavailable": "\u8bfb\u53d6\u6682\u4e0d\u53ef\u7528",
  "partial": "\u90e8\u5206\u6570\u636e\u4e0d\u53ef\u7528\uff0c\u5df2\u4fdd\u7559\u53ef\u8bfb\u7ed3\u679c",
  "sourceUnknown": "\u539f\u59cb\u6765\u6e90\u4e0d\u53ef\u89c1",
  "linksUnknown": "\u5df2\u8f6c\u5316\u4f46\u4e0b\u6e38\u5173\u8054\u4e0d\u53ef\u786e\u8ba4",
  "sameDeal": "\u591a\u6761\u7ebf\u7d22\u5173\u8054\u540c\u4e00\u5546\u673a\uff0c\u5546\u673a\u4e0e\u91d1\u989d\u5df2\u53bb\u91cd",
  "missingAmounts": "\u90e8\u5206\u5546\u673a\u672a\u586b\u5199\u91d1\u989d",
  "amounts": "\u672c\u6279\u5173\u8054\u91d1\u989d",
  "openAmount": "\u5728\u624b\u91d1\u989d",
  "wonAmount": "\u8d62\u5355\u91d1\u989d",
  "receivedAmount": "\u5df2\u6536\u91d1\u989d",
  "amountHint": "\u6309\u5173\u8054\u5546\u673a\uff0f\u56de\u6b3e\u671f\u6b21\u53bb\u91cd\uff0c\u5206\u5e01\u79cd\u6c47\u603b\uff1b\u5546\u673a\u672a\u586b\u91d1\u989d\u4e0d\u8ba1\u5165\u91d1\u989d\u5408\u8ba1\u3002",
  "noAmount": "\u6682\u65e0\u91d1\u989d",
  "reasons": "\u5f53\u524d\u6d41\u5931\u539f\u56e0",
  "noExits": "\u672c\u6279\u6682\u65e0\u7ed3\u675f\u8bb0\u5f55",
  "noReasons": "\u7ed3\u675f\u539f\u56e0\u672a\u8bb0\u5f55",
  "reasonsHint": "\u4ec5\u7edf\u8ba1\u5f53\u524d\u7ed3\u675f\u5bf9\u8c61\u7684\u6700\u65b0\u539f\u56e0\uff1b\u7ebf\u7d22\u3001\u5546\u673a\u3001\u9879\u76ee\u548c\u56de\u6b3e\u5206\u522b\u8ba1\u6570\u3002",
  "stageList": "\u5206\u6bb5\u5b58\u91cf",
  "stageHint": "\u6df1\u84dd\u4e3a\u9636\u6bb5\u6210\u679c\uff0c\u6d45\u84dd\u4e3a\u5f85\u63a8\u8fdb\uff0c\u7070\u8272\u4e3a\u5df2\u7ed3\u675f\u3002\u6210\u679c\u6309\u5404\u6bb5\u4e1a\u52a1\u72b6\u6001\u5b9a\u4e49\uff0c\u4e0d\u4ee3\u8868\u4e0b\u4e00\u6bb5\u5df2\u6709\u8bb0\u5f55\u3002",
  "total": "\u5171\u8ba1",
  "open": "\u5f85\u63a8\u8fdb",
  "advanced": "\u9636\u6bb5\u6210\u679c",
  "exited": "\u5df2\u7ed3\u675f",
  "advanceRate": "\u6210\u679c\u5360\u6bd4",
  "noStageData": "\u672c\u6bb5\u6682\u65e0\u8bb0\u5f55",
  "noLink": "\u5c1a\u65e0\u5173\u8054\u8bb0\u5f55",
  "linkUnavailable": "\u5173\u8054\u8bb0\u5f55\u4e0d\u53ef\u89c1\u6216\u672a\u5b8c\u6574\u5173\u8054",
  "linkedObjects": "\u5173\u8054\u5bf9\u8c61",
  "deliveryUnavailable": "\u9879\u76ee\u6570\u636e\u4e0d\u53ef\u7528",
  "receiptsUnavailable": "\u56de\u6b3e\u6570\u636e\u4e0d\u53ef\u7528",
  "dueHint": "\u6309\u5df2\u5b89\u6392\u7684\u8ddf\u8fdb\u65e5\u671f\u5224\u65ad\uff0c\u542b\u4eca\u5929\uff1b\u672a\u5b89\u6392\u65e5\u671f\u4e0d\u63a8\u65ad\u903e\u671f\u3002",
  "stallHint": "\u6cbf\u7528\u5546\u673a\u5f53\u524d\u9636\u6bb5\u505c\u7559\u9608\u503c\uff1b\u65f6\u95f4\u53d6\u6700\u65b0\u9636\u6bb5\u4e8b\u4ef6\uff0c\u672a\u63a8\u8fdb\u8fc7\u53d6\u521b\u5efa\u65e5\u671f\u3002",
  "dateHint": "\u767b\u8bb0\u5468\u671f\u6309\u5317\u4eac\u65f6\u95f4\uff0c\u7ed3\u679c\u4e3a\u622a\u81f3\u5f53\u524d\u72b6\u6001\uff1b\u4e0d\u4ee3\u8868\u5386\u53f2\u671f\u672b\u5feb\u7167\u3002",
  "funnelTitle": "\u4ece\u9700\u6c42\u5230\u6210\u679c",
  "inventoryRecords": "\u672c\u6bb5\u8bb0\u5f55",
  "search": "\u641c\u7d22\u9700\u6c42\u3001\u5ba2\u6237\u6216\u7f16\u53f7",
  "coverage": "\u6570\u636e\u8986\u76d6",
  "sourceUnavailable": "\u6765\u6e90\u6d3b\u52a8\u6682\u4e0d\u53ef\u8bfb",
  "regionUnavailable": "\u533a\u57df\u8d44\u6599\u6682\u4e0d\u53ef\u8bfb",
  "unknownOwner": "\u6210\u5458\u8d44\u6599\u4e0d\u53ef\u7528",
  "asOf": "\u66f4\u65b0\u4e8e",
  "endedMissing": "\u672a\u8bb0\u5f55\u539f\u56e0",
  "stages": {
    "signal": "\u4fe1\u53f7",
    "lead": "\u7ebf\u7d22",
    "opportunity": "\u5546\u673a",
    "project": "\u9879\u76ee",
    "revenue": "\u56de\u6b3e"
  },
  "units": {
    "signal": "\u6761\u4fe1\u53f7",
    "lead": "\u6761\u7ebf\u7d22",
    "opportunity": "\u4e2a\u5546\u673a",
    "project": "\u4e2a\u9879\u76ee",
    "revenue": "\u4e2a\u671f\u6b21"
  },
  "fates": {
    "new": "\u5f85\u8ddf\u8fdb",
    "working": "\u8ddf\u8fdb\u4e2d",
    "qualified": "\u5408\u683c\u5f85\u8f6c",
    "ended": "\u7ebf\u7d22\u5df2\u7ed3\u675f",
    "openDeal": "\u5546\u673a\u63a8\u8fdb\u4e2d",
    "lostDeal": "\u5546\u673a\u5df2\u7ed3\u675f",
    "won": "\u5df2\u8d62\u5355",
    "delivering": "\u4ea4\u4ed8\u4e2d",
    "delivered": "\u5df2\u4ea4\u4ed8",
    "collected": "\u5df2\u6709\u56de\u6b3e",
    "downstreamUnknown": "\u4e0b\u6e38\u5f85\u6838\u5b9e"
  },
  "modules": {
    "campaign": "\u7ec4\u7ec7\u5e02\u573a\u884c\u52a8\uff0c\u67e5\u770b\u6267\u884c\u4e0e\u83b7\u5ba2\u6210\u679c",
    "signal": "\u5224\u65ad\u65b0\u4fe1\u53f7\uff0c\u6838\u5bf9\u8bc1\u636e\u5e76\u8f6c\u5165\u9700\u6c42",
    "lead": "\u8865\u9f50\u9700\u6c42\uff0c\u843d\u5b9e\u8d1f\u8d23\u4eba\u548c\u4e0b\u4e00\u6b65",
    "funnel": "\u8ffd\u8e2a\u9700\u6c42\u53bb\u5411\uff0c\u5b9a\u4f4d\u5f85\u63a8\u8fdb\u548c\u6d41\u5931\u73af\u8282"
  },
  "overviewTitle": "\u83b7\u5ba2\u4e0e\u63a8\u8fdb",
  "overviewBrief": "\u5148\u5224\u65ad\u673a\u4f1a\uff0c\u518d\u843d\u5b9e\u9700\u6c42\uff0c\u6cbf\u771f\u5b9e\u5173\u8054\u67e5\u770b\u6210\u679c\u3002",
  "overviewActions": "\u9700\u8981\u63a8\u8fdb",
  "pendingSignals": "\u5f85\u5224\u65ad\u4fe1\u53f7",
  "runningCampaigns": "\u8fdb\u884c\u4e2d\u6d3b\u52a8",
  "openLeads": "\u5728\u8ddf\u9700\u6c42",
  "newLead": "\u767b\u8bb0\u9700\u6c42",
  "viewFunnel": "\u5206\u6790\u53bb\u5411",
  "noAttention": "\u5f53\u524d\u6ca1\u6709\u5f85\u5206\u6d3e\u3001\u5230\u671f\u6216\u5408\u683c\u5f85\u8f6c\u9700\u6c42\u3002",
  "notQualifiedTime": "\u7ebf\u7d22\u672a\u8bb0\u5f55\u5408\u683c\uff0f\u8f6c\u5316\u65f6\u95f4\uff0c\u4e0d\u8ba1\u7b97\u865a\u6784\u7684\u9636\u6bb5\u8017\u65f6\u3002",
  "projectProgress": "\u4ea4\u4ed8\u8fdb\u5ea6",
  "receiptProgress": "\u56de\u6b3e\u671f\u6b21",
  "projects": "\u9879\u76ee",
  "instalments": "\u671f\u6b21",
  "settled": "\u5df2\u6536\u6b3e",
  "writtenOff": "\u5df2\u6838\u9500",
  "reasonUnavailable": "\u539f\u56e0\u6682\u4e0d\u53ef\u8bfb",
  "linkedCount": "\u5df2\u786e\u8ba4\u5173\u8054",
  "notNested": "\u5404\u9879\u5747\u4e3a\u672c\u6279\u9700\u6c42\u6570\uff1b\u4ea4\u4ed8\u4e0e\u56de\u6b3e\u5206\u522b\u8ba1\u6570\uff0c\u4e0d\u8981\u6c42\u5148\u4ea4\u4ed8\u540e\u56de\u6b3e\u3002",
  "selection": "\u5f53\u524d\u7b5b\u9009",
  "noRecords": "\u6682\u65e0\u8bb0\u5f55",
  "view": "\u67e5\u770b",
  "businessState": "\u4e1a\u52a1\u72b6\u6001",
  "knownOnly": "\u5df2\u786e\u8ba4\u6210\u679c",
  "invalidFilter": "\u7b5b\u9009\u6761\u4ef6\u4e0d\u53ef\u7528\uff0c\u8bf7\u91cd\u7f6e\u7b5b\u9009",
  "partialOutcome": "\u5b58\u5728\u65e0\u6cd5\u786e\u8ba4\u7684\u4e0b\u6e38\u5173\u8054\uff0c\u4ec5\u5c55\u793a\u5df2\u786e\u8ba4\u6210\u679c\u4e0b\u9650\u3002",
  "deliveredHint": "\u672c\u6279\u9700\u6c42\u4e2d\uff0c\u81f3\u5c11\u6709\u4e00\u4e2a\u5173\u8054\u9879\u76ee\u5df2\u4ea4\u4ed8\uff1b\u4e0d\u7b49\u4e8e\u6240\u6709\u9879\u76ee\u5747\u5df2\u5b8c\u6210\u3002",
  "collectedHint": "\u672c\u6279\u9700\u6c42\u4e2d\uff0c\u81f3\u5c11\u6709\u4e00\u671f\u5b9e\u9645\u6536\u6b3e\uff1b\u4e0d\u7b49\u4e8e\u6b3e\u9879\u5168\u90e8\u6536\u9f50\u3002",
  "wonHint": "\u672c\u6279\u9700\u6c42\u5173\u8054\u7684\u5546\u673a\u5f53\u524d\u4e3a\u8d62\u5355\uff1b\u5360\u6bd4\u4ee5\u672c\u6279\u5168\u90e8\u9700\u6c42\u4e3a\u5206\u6bcd\u3002",
  "convertedHint": "\u672c\u6279\u7ebf\u7d22\u5f53\u524d\u5df2\u8f6c\u5546\u673a\uff1b\u4e0b\u6e38\u4e0d\u53ef\u89c1\u65f6\u4fdd\u7559\u7ebf\u7d22\u8f6c\u5316\u4e8b\u5b9e\u3002",
  "sourceMissing": "\u539f\u59cb\u4fe1\u53f7\u6216\u6d3b\u52a8\u4e0d\u53ef\u89c1\uff0c\u4ec5\u4fdd\u7559\u5df2\u77e5\u6765\u6e90\u7c7b\u522b\u3002",
  "stageDays": "\u672c\u9636\u6bb5\u505c\u7559",
  "stallLimit": "\u505c\u7559\u9608\u503c",
  "days": "\u5929",
  "unlinkedProjects": "\u76f4\u63a5\u5efa\u7acb\u6216\u65e0\u5546\u673a\u5173\u8054\u7684\u9879\u76ee\u4ec5\u8ba1\u5165\u5f53\u524d\u5b58\u91cf\u3002"
} as const;

export const SIGNAL_DISCOVERY_TEXT = {
  "noticeTypes": "\u6293\u53d6\u4fe1\u606f\u7c7b\u578b",
  "noticeKinds": {"tender": "\u62db\u6807\u516c\u544a\uff0f\u62db\u6807\u516c\u793a\uff08\u542b\u62db\u6807\u6587\u4ef6\uff09", "intention": "\u91c7\u8d2d\u610f\u5411\uff0f\u9700\u6c42\u516c\u793a", "correction": "\u66f4\u6b63\uff0f\u53d8\u66f4\u516c\u544a", "award": "\u4e2d\u6807\uff0f\u6210\u4ea4\u516c\u544a", "termination": "\u7ec8\u6b62\uff0f\u5e9f\u6807\u516c\u544a", "other": "\u5176\u4ed6\u516c\u544a"},
  "noticeHint": "\u9ed8\u8ba4\u4ec5\u9009\u62db\u6807\u4fe1\u606f\uff0c\u5df2\u660e\u786e\u622a\u6b62\u7684\u4e0d\u518d\u6293\u53d6\u6216\u5c55\u793a\uff1b\u622a\u6b62\u65f6\u95f4\u672a\u77e5\u7684\u8bf7\u6838\u5b9e\u539f\u6587\u3002\u4e2d\u6807\u7b49\u516c\u544a\u53ef\u6309\u9700\u52fe\u9009\uff0c\u4ecd\u4e0d\u80fd\u4f5c\u4e3a\u65b0\u62db\u6807\u7ebf\u7d22\u3002\u5168\u90e8\u53d6\u6d88\u5219\u6682\u505c\u5b98\u65b9\u516c\u544a\u91c7\u96c6\u3002",

  "title": "\u83b7\u53d6\u8303\u56f4",
  "groups": {
    "account": "\u5ba2\u6237\u4fe1\u53f7",
    "market": "\u5e02\u573a\u4fe1\u53f7",
    "expansion": "\u62d3\u5c55\u4fe1\u53f7"
  },
  "basis": {
    "account": "\u5339\u914d\u6240\u9009\u5df2\u6709\u5ba2\u6237\uff1b\u5019\u9009\u5173\u8054\u9700\u786e\u8ba4\u3002",
    "market": "\u91c7\u8d2d\u65b9\u672a\u5339\u914d\u5df2\u6709\u5ba2\u6237\uff0c\u547d\u4e2d\u6240\u9009\u7ec6\u5206\u5e02\u573a\u5173\u952e\u8bcd\uff1b\u9002\u914d\u6027\u5f85\u6838\u5b9e\u3002",
    "expansion": "\u5c1a\u672a\u5f52\u5165\u524d\u4e24\u7c7b\u7684\u5f31\u76f8\u5173\u4fe1\u53f7\uff0c\u9650\u91cf\u5c55\u793a\uff0c\u5f85\u6838\u5b9e\u4ef7\u503c\u3002"
  },
  "enable": "\u542f\u7528",
  "preset": "\u5ba2\u6237\u9884\u7f6e",
  "priority": "\u91cd\u8981\u7ea7\u522b\u4e0e\u91cd\u70b9\u540d\u5355",
  "health": "\u6309\u5065\u5eb7\u5ea6",
  "all": "\u5168\u90e8\u5ba2\u6237",
  "minHealth": "\u5065\u5eb7\u5ea6\u4e0d\u4f4e\u4e8e",
  "priorityHint": "\u6309\u5ba2\u6237\u7ea7\u522b\u524d\u4e24\u6863\u53ca\u5168\u5c40\u91cd\u70b9\u540d\u5355\u53d6\u5e76\u96c6\uff1b\u5065\u5eb7\u5ea6\u672a\u77e5\u4e0d\u8ba1\u5165\u5065\u5eb7\u5ea6\u7b5b\u9009\u3002",
  "customerCount": "\u5339\u914d\u5ba2\u6237",
  "customerTotal": "\u5ba2\u6237\u603b\u6570",
  "marketKeywords": "\u516c\u5f00\u68c0\u7d22\u8bcd",
  "keywordPlaceholder": "\u591a\u4e2a\u8bcd\u7528\u9017\u53f7\u5206\u9694",
  "keywordHint": "\u6bcf\u4e2a\u5e02\u573a\u6700\u591a5\u8bcd\uff0c\u5408\u8ba1\u6700\u591a10\u8bcd\uff1b\u5ba2\u6237\u540d\u5355\u4e0e\u5065\u5eb7\u5ea6\u4ec5\u672c\u5730\u5339\u914d\u3002",
  "termsEmpty": "\u8bf7\u8865\u5145\u5173\u952e\u8bcd",
  "marketsEmpty": "\u6682\u65e0\u542f\u7528\u4e2d\u7684\u7ec6\u5206\u5e02\u573a",
  "limit": "\u6bcf\u6b21\u5c55\u793a",
  "items": "\u6761",
  "dedup": "\u5408\u5e76\u8f6c\u8f7d",
  "raw": "\u6765\u6e90\u516c\u544a",
  "outside": "\u8303\u56f4\u5916\u4fdd\u7559",
  "more": "\u66f4\u591a\u5f31\u76f8\u5173\u5019\u9009",
  "publicKeywords": "\u5f53\u524d\u516c\u5f00\u68c0\u7d22\u8bcd",
  "scopeNote": "\u8303\u56f4\u7528\u4e8e\u83b7\u53d6\u4e0e\u7b5b\u9009\uff0c\u539f\u59cb\u4fe1\u53f7\u4fdd\u7559\uff1b\u4e00\u4e2a\u4e8b\u4ef6\u53ea\u5728\u4e00\u4e2a\u677f\u5757\u51fa\u73b0\u3002",
  "save": "\u4fdd\u5b58\u8303\u56f4",
  "saveFetch": "\u4fdd\u5b58\u5e76\u83b7\u53d6",
  "fetch": "\u6309\u6b64\u8303\u56f4\u83b7\u53d6",
  "cancel": "\u53d6\u6d88",
  "readOnly": "\u6b64\u8303\u56f4\u7531\u5de5\u4f5c\u533a\u7ba1\u7406\u8005\u7ef4\u62a4\u3002",
  "unavailable": "\u5173\u8054\u6570\u636e\u6682\u4e0d\u53ef\u7528\uff0c\u5df2\u6682\u505c\u76f8\u5173\u5339\u914d\uff0c\u907f\u514d\u8bef\u5224\u65b0\u5ba2\u6237\u3002",
  "empty": "\u6b64\u8303\u56f4\u6682\u65e0\u4fe1\u53f7",
  "newCustomer": "\u6f5c\u5728\u5ba2\u6237",
  "matchBasis": "\u5339\u914d\u4f9d\u636e",
  "matchedMarket": "\u5339\u914d\u5e02\u573a",
  "exactBuyer": "\u91c7\u8d2d\u65b9\u540d\u79f0\u4e00\u81f4\uff0c\u5f85\u786e\u8ba4",
  "confirmed": "\u5ba2\u6237\u5173\u8054\u5df2\u786e\u8ba4",
  "copies": "\u4efd\u6765\u6e90\u8bb0\u5f55",
  "sourceEvidence": "\u6765\u6e90\u8bc1\u636e",
  "saved": "\u83b7\u53d6\u8303\u56f4\u5df2\u4fdd\u5b58",
  "invalid": "\u8bf7\u68c0\u67e5\u8303\u56f4\u8bbe\u7f6e\uff1a\u6bcf\u5e02\u573a\u6700\u591a5\u8bcd\u3001\u5408\u8ba1\u6700\u591a10\u8bcd\uff0c\u6bcf\u8bcd2\u81f340\u5b57\u3002",
  "changed": "\u8303\u56f4\u5df2\u88ab\u5176\u4ed6\u4eba\u66f4\u65b0\uff0c\u8bf7\u5237\u65b0\u540e\u91cd\u8bd5\u3002",
  "privateKeyword": "\u8bf7\u4f7f\u7528\u516c\u5f00\u5e02\u573a\u4e1a\u52a1\u8bcd\uff0c\u5ba2\u6237\u540d\u79f0\u4ec5\u5728\u5e73\u53f0\u5185\u5339\u914d\u3002",
  "alreadyPromoted": "\u6b64\u516c\u544a\u7684\u53e6\u4e00\u6765\u6e90\u5df2\u8f6c\u4e3a\u7ebf\u7d22\uff0c\u8bf7\u5237\u65b0\u67e5\u770b\u3002",
  "bootstrap": "\u5c1a\u672a\u8bbe\u7f6e\u5e02\u573a\u5173\u952e\u8bcd\u65f6\uff0c\u6cbf\u7528\u5df2\u6709\u516c\u5f00\u68c0\u7d22\u8bcd\u3002",
  "noExpansion": "\u672a\u5f00\u542f\u62d3\u5c55",
  "missingBuyer": "\u91c7\u8d2d\u65b9\u5f85\u6838\u5b9e",
  "edit": "\u8c03\u6574\u8303\u56f4",
  "viewRaw": "\u5019\u9009\u60c5\u51b5"
};

export const OFFICIAL_FEED_TEXT = {
  deferred: "\u5df2\u4fdd\u7559\u73b0\u6709\u7ed3\u679c\u3002\u5f53\u524d\u5904\u4e8e\u68c0\u67e5\u95f4\u9694\u6216\u9000\u907f\u671f\uff0c\u4e0b\u6b21\u65f6\u95f4\u53ef\u5728\u6765\u6e90\u4e2d\u67e5\u770b\u3002",
  publisher: "\u539f\u53d1\u5e03\u5e73\u53f0",
  nextAttempt: "\u4e0b\u6b21\u68c0\u67e5",
  hint: "\u6309\u8ba1\u5212\u91c7\u96c6\u6216\u624b\u52a8\u68c0\u67e5\uff0c\u6253\u5f00\u9875\u9762\u4e0d\u91cd\u590d\u91c7\u96c6\u3002",
  title: "\u56fd\u5bb6\u7ea7\u5b98\u65b9\u6765\u6e90", ccgp: "\u4e2d\u56fd\u653f\u5e9c\u91c7\u8d2d\u7f51", ggzy: "\u5168\u56fd\u516c\u5171\u8d44\u6e90\u4ea4\u6613\u5e73\u53f0",
  scope: "\u5168\u56fd\u653f\u5e9c\u91c7\u8d2d\u516c\u544a \u00b7 \u6309\u5df2\u914d\u7f6e\u5173\u952e\u8bcd\u91c7\u96c6", keyword: "\u5173\u952e\u8bcd", original: "\u67e5\u770b\u539f\u6587", budget: "\u9879\u76ee\u9884\u7b97", project: "\u9879\u76ee\u7f16\u53f7",
  states: { disabled: "\u672a\u542f\u7528", unknown: "\u5f85\u9996\u6b21\u91c7\u96c6", unavailable: "\u72b6\u6001\u6682\u4e0d\u53ef\u8bfb", queued: "\u7b49\u5f85\u7eed\u91c7", running: "\u6b63\u5728\u91c7\u96c6", updated: "\u5df2\u66f4\u65b0", empty: "\u672c\u8f6e\u65e0\u65b0\u589e", failed: "\u66f4\u65b0\u5931\u8d25", blocked: "\u91c7\u96c6\u5df2\u6682\u505c" },
  kinds: { tender: "\u62db\u6807\uff0f\u91c7\u8d2d\u516c\u544a", intention: "\u91c7\u8d2d\u610f\u5411", correction: "\u66f4\u6b63\u516c\u544a", award: "\u4e2d\u6807\uff0f\u6210\u4ea4\u516c\u544a", termination: "\u7ec8\u6b62\u516c\u544a", other: "\u5176\u4ed6\u516c\u544a" },
  errors: { internal_error: "\u91c7\u96c6\u5904\u7406\u5931\u8d25\uff0c\u7b49\u5f85\u91cd\u8bd5", robots_denied: "\u7ad9\u70b9\u7981\u6b62\u81ea\u52a8\u8bbf\u95ee", policy_unavailable: "\u8bbf\u95ee\u89c4\u5219\u6682\u65e0\u6cd5\u786e\u8ba4", captcha: "\u7ad9\u70b9\u8981\u6c42\u9a8c\u8bc1\u7801\uff0c\u5df2\u6682\u505c", rate_limited: "\u8bbf\u95ee\u53d7\u9650\uff0c\u5c06\u5ef6\u540e\u91cd\u8bd5", forbidden: "\u8bbf\u95ee\u88ab\u62d2\u7edd\uff0c\u5df2\u6682\u505c", network: "\u7f51\u7edc\u8fde\u63a5\u5931\u8d25\uff0c\u7b49\u5f85\u91cd\u8bd5", http_error: "\u6765\u6e90\u54cd\u5e94\u5f02\u5e38", structure_changed: "\u9875\u9762\u7ed3\u6784\u53d8\u5316\uff0c\u5f85\u4fee\u590d", page_limit: "\u8d85\u51fa\u672c\u8f6e\u9875\u6570\u9884\u7b97\uff0c\u4fdd\u7559\u7eed\u91c7\u4f4d\u7f6e", lease_lost: "\u4efb\u52a1\u5df2\u7531\u5176\u4ed6\u5b9e\u4f8b\u63a5\u7eed" },
  counts: (n: number, d: number) => `\u65b0\u589e ${n} \u00b7 \u91cd\u590d ${d}`,
  progress: (p: number, n: number | null) => n === null ? `\u7b2c ${p} \u9875` : `\u7b2c ${p} / ${n} \u9875`,
  lastSuccess: "\u6700\u8fd1\u5b8c\u6574\u91c7\u96c6", never: "\u5c1a\u672a\u5b8c\u6210", queued: "\u5df2\u5b89\u6392\u66f4\u65b0\uff0c\u91c7\u96c6\u671f\u95f4\u4ecd\u53ef\u67e5\u770b\u5df2\u6709\u7ed3\u679c\u3002",
  note: "\u6bcf\u6e90\u72ec\u7acb\u7eed\u91c7\uff1b\u5931\u8d25\u4fdd\u7559\u5df2\u6709\u7ed3\u679c\u3002\u624b\u52a8\u68c0\u67e5\u95f4\u969430\u5206\u949f\uff0c\u5b8c\u6210\u540e\u6bcf8\u5c0f\u65f6\u66f4\u65b0\uff1b\u9875\u9762\u6253\u5f00\u4e0d\u89e6\u53d1\u91c7\u96c6\u3002",
  disabled: "\u542f\u7528\u5b98\u65b9\u6765\u6e90\u5e76\u914d\u7f6e\u5173\u952e\u8bcd\u540e\uff0c\u5f00\u59cb\u4f4e\u9891\u91c7\u96c6\u3002\u9655\u897f\u5730\u65b9\u6765\u6e90\u3001\u5251\u9c7c\u5217\u5165\u7b2c\u4e8c\u6279\u3002",
  nonActionable: "\u6b64\u516c\u544a\u7528\u4e8e\u8ddf\u8fdb\u9879\u76ee\u53d8\u5316\uff0c\u4e0d\u4f5c\u4e3a\u65b0\u7ebf\u7d22", expired: "\u6295\u6807\u622a\u6b62\u5df2\u8fc7\uff0c\u8bf7\u6838\u5bf9\u6700\u65b0\u516c\u544a",
} as const;


export const XIAOYU_RESULT_TEXT = {
  partialReferences: "已读取部分参考资料，来源已保留，可在“研究来源与用量”中查看。本轮未完成全部分析；已有草稿保持不变，未保存或发布业务记录。",
  duplicateCheckUnavailable: "已保留客户基础草稿。本轮查重暂不可用，尚未确认是否已有同名客户；保存时会再次核对，当前尚未登记。",
  existingCustomer: "已找到已有客户，本次未重复登记。可打开原记录继续补充或修改：",
  existingCustomerChoice: "发现多条同名客户，本次未重复登记。请先选择要处理的原记录：",
  draftLimit: "当前任务草稿已满，请先处理已准备的项目，再继续添加。",
  evidenceGap: "部分资料的来源尚未核实，可先保留已知信息，未核实的可选资料留空后补。",
  preparedItem: (module: string, name: string) => `- ${module}${name ? `「${name}」` : ""}：草稿已准备，待复核。`,
  basicAftercare: "客户未填的可选资料可在登记后补充，不影响基础登记；主体名称仍需你核对。",
  continueLabel: "可继续处理：",
  reviewAndSave: "请在“待你确认的修改”中复核并确认保存。",
  contextUnavailable: (names: string) => `${names}本轮检索暂不可用；已继续处理当前信息，未使用未读取的资料。`,
  memoryLabel: "个人记忆",
  knowledgeLabel: "共享知识",
} as const;

export const CONTACT_CREATION_TEXT = {
  account: "\u6240\u5c5e\u5ba2\u6237",
  chooseAccount: "\u8bf7\u9009\u62e9\u5ba2\u6237",
  quickHint: "\u8f93\u5165\u5ba2\u6237\u3001\u59d3\u540d\u53ca\u5df2\u77e5\u8d44\u6599\uff0c\u5148\u586b\u5165\u8868\u5355\uff0c\u518d\u76f4\u63a5\u4fdd\u5b58\u3002\u804c\u52a1\u3001\u90e8\u95e8\u3001\u7535\u8bdd\u3001\u90ae\u7bb1\u548c\u5fae\u4fe1\u672a\u77e5\u65f6\u53ef\u4ee5\u7559\u7a7a\u3002",
  quickExample: "\u4f8b\u5982\uff1a\u5ba2\u6237\uff1a\u534e\u4e1c\u96f6\u552e\u96c6\u56e2\uff1b\u59d3\u540d\uff1a\u674e\u660e\uff1b\u804c\u52a1\uff1a\u91c7\u8d2d\u7ecf\u7406\uff1b\u90ae\u7bb1\uff1aliming@example.com",
  quickReady: "\u5df2\u6574\u7406\u5230\u8868\u5355\uff0c\u7f3a\u5c11\u7684\u4fe1\u606f\u53ef\u4ee5\u624b\u52a8\u9009\u62e9\u6216\u8865\u5145\u540e\u4fdd\u5b58\u3002",
  quickPartial: "\u6682\u65f6\u65e0\u6cd5\u7ee7\u7eed\u6574\u7406\u3002\u5df2\u586b\u5199\u8d44\u6599\u4fdd\u7559\uff0c\u53ef\u4ee5\u624b\u52a8\u8865\u5145\u5e76\u4fdd\u5b58\u3002",
  quickWorking: "\u6b63\u5728\u6574\u7406\uff0c\u53ef\u7ee7\u7eed\u7f16\u8f91\u6216\u4fdd\u5b58\u3002",
  quickStop: "\u505c\u6b62\u6574\u7406",
  separator: "\u3001",
  cancel: "\u53d6\u6d88",
  saveFailed: "\u4fdd\u5b58\u672a\u5b8c\u6210\uff0c\u5df2\u586b\u5199\u8d44\u6599\u4fdd\u7559\uff0c\u8bf7\u91cd\u8bd5\u3002",
  unavailable: "\u5ba2\u6237\u6216\u8054\u7cfb\u4eba\u4e0d\u53ef\u7528\uff0c\u8bf7\u8fd4\u56de\u5ba2\u6237\u6e05\u5355\u91cd\u65b0\u9009\u62e9\u3002",
  matchAccount: (name: string) => `\u672a\u5339\u914d\u5230\u552f\u4e00\u5ba2\u6237\u201c${name}\u201d\uff0c\u8bf7\u5728\u4e0a\u65b9\u9009\u62e9\u6240\u5c5e\u5ba2\u6237\u3002`,
  quickMissing: (fields: string) => `\u8bf7\u8865\u5145\uff1a${fields}`,
} as const;

export const PRODUCT_CREATION_TEXT = {
  hint: "输入产品名称和已知资料，先填表再保存。单位不确定可以手动选择，分类可以留空。",
  example: "例如：产品名称：门店巡检软件；单位：套；分类：软件",
  ready: "已填入表单，可修改并保存。缺少的必填项请在表单补充。",
  partial: "已填写的资料保留，可以直接补充并保存。",
  working: "正在整理，可继续编辑或保存。", stop: "停止整理",
  chooseUnit: "请选择计价单位", separator: "、", missing: (fields: string) => `请补充：${fields}`,
} as const;


export const OPPORTUNITY_CREATION_TEXT = {
  hint: "输入客户、商机名称和实际需求，先填表再保存。金额、预计成交日期和销售区域未知可以留空。",
  example: "例如：客户：华东零售集团；商机名称：门店巡检；需求：统一门店巡检记录",
  ready: "已填入表单，补齐必填项后可以直接保存。",
  partial: "已填写资料保留，可以手动补充并保存。",
  working: "正在整理，可继续编辑或保存。", stop: "停止整理", cancel: "取消",
  separator: "、", missing: (fields: string) => `请补充：${fields}`,
  matchAccount: (name: string) => `未唯一匹配“${name}”，请选择所属客户。`,
  invalidAmount: "金额请填写非负有效数字，未知可以留空。",
  unavailable: "客户选项暂不可用，请重新打开本页。",
} as const;


export const VISIT_CREATION_TEXT = {
  title: "新建拜访",
  hint: "输入客户、主题和已知安排，先填表再保存。时间、对象和地点未知可以留空。",
  example: "例如：客户：华东零售集团；主题：了解门店需求；时间：2027-01-15 14:00；对象：王磊",
  ready: "已填入表单，补齐客户和主题后可以保存草稿。",
  partial: "已填资料保留，未识别的信息可以在表单补充，也可先保存草稿。",
  working: "正在整理，可继续编辑或保存。",
  stop: "停止整理",
  account: "客户",
  subject: "拜访主题",
  chooseAccount: "请选择客户",
  mode: "协同方式",
  solo: "单独拜访",
  partner: "伙伴协同",
  time: "开始时间（可后补）",
  duration: "预计时长（分钟）",
  location: "地点／线上方式（可后补）",
  people: "拜访对象（可后补）",
  peopleHint: "多个姓名用顿号分隔，暂存为本次参与人；可在工作板关联联系人。",
  opportunity: "关联商机（可后补）",
  none: "暂不关联",
  goal: "本次目标（可后补）",
  draftHint: "先保存准备中的拜访。默认预计60分钟，伙伴及详细目标可在工作板补充；准备分析、确认安排和会后反馈分开进行。",
  save: "创建拜访草稿",
  cancel: "取消",
  saved: "拜访草稿已创建",
  savedHint: "已保存为准备中，可继续补充安排或进入工作板做准备。尚未确认时间或登记实际拜访。",
  open: "查看拜访",
  backAccount: "返回客户",
  saveFailed: "暂未完成保存",
  retained: "资料已保留，可以继续修改或重试保存。",
  invalidTime: "请选有效的日期和时间，未知可清空后保存。",
  invalidDuration: "预计时长为15到480分钟，留空按默认60分钟保存。",
  invalidPeople: "最多50位参与人，每个姓名不超过100字。",
  unavailable: "客户选项暂不可用，请重新打开本页。",
  separator: "、",
  missing: (fields: string) => `请补充：${fields}`,
  matchAccount: (name: string) => `未唯一匹配“${name}”，请选择所属客户。`,
} as const;

export const CAMPAIGN_CREATION_TEXT = {
  hint: "输入活动名称和已知信息，先填表再保存。渠道、负责人、预算、日期和关联可后补。",
  example: "例如：新增活动；名称：春季产品交流会；渠道：线上研讨会；开始日期：2027-03-10",
  ready: "已填入表单，可以直接检查并创建活动草稿。",
  partial: "已填资料保留，未知选填项可以留空，手动补充后即可保存。",
  working: "正在整理，可继续编辑或保存。", stop: "停止整理", cancel: "取消",
  optional: "暂不填写", numberHint: "已预填唯一编号，可修改，创建后固定。",
  draftHint: "先创建活动草稿；日期、预算和执行项可后补，排期与启动另行操作。",
  saved: "活动草稿已创建", savedHint: "已保存为草稿，可以在活动清单中继续补充信息。尚未排期或启动。",
  open: "查看活动", saveFailed: "暂未完成保存", retained: "资料已保留，可以继续修改或重试。若响应中断，请先按编号查看活动清单。",
  numberTaken: "该编号已有活动。请先在活动清单按编号核实，避免重复创建。",
  invalidBudget: "预算请填写非负有效数字，未知可留空。", invalidDates: "请检查日期，结束日不能早于开始日；未知可清空后保存。",
  separator: "、", missing: (fields: string) => `请补充：${fields}`,
  unresolved: (fields: string) => `尚未唯一匹配${fields}，可手动选择，也可暂不关联后保存。`,
} as const;

export const EXECUTION_CREATION_TEXT = {
  hint: "\u8f93\u5165\u6240\u5c5e\u6d3b\u52a8\u3001\u6267\u884c\u9879\u6807\u9898\u548c\u5df2\u77e5\u5b89\u6392\uff0c\u5148\u586b\u8868\u518d\u4fdd\u5b58\u3002\u8d1f\u8d23\u4eba\u548c\u622a\u6b62\u65e5\u671f\u53ef\u540e\u8865\u3002",
  example: "\u4f8b\u5982\uff1a\u65b0\u589e\u6267\u884c\u9879\uff1b\u6240\u5c5e\u6d3b\u52a8\uff1a\u6625\u5b63\u4ea4\u6d41\u4f1a\uff1b\u6807\u9898\uff1a\u6574\u7406\u9080\u8bf7\u540d\u5355\uff1b\u7c7b\u578b\uff1a\u5185\u5bb9",
  ready: "\u5df2\u586b\u5165\u8868\u5355\uff0c\u8865\u9f50\u6240\u5c5e\u6d3b\u52a8\u548c\u6807\u9898\u540e\u5373\u53ef\u521b\u5efa\u5f85\u529e\u3002",
  partial: "\u5df2\u586b\u8d44\u6599\u4fdd\u7559\uff0c\u672a\u77e5\u9009\u586b\u9879\u53ef\u7559\u7a7a\uff0c\u624b\u52a8\u8865\u5145\u540e\u5373\u53ef\u4fdd\u5b58\u3002",
  working: "\u6b63\u5728\u6574\u7406\uff0c\u53ef\u7ee7\u7eed\u7f16\u8f91\u6216\u4fdd\u5b58\u3002",
  stop: "\u505c\u6b62\u6574\u7406",
  cancel: "\u53d6\u6d88",
  create: "\u521b\u5efa\u6267\u884c\u9879",
  pendingHint: "\u4fdd\u5b58\u4e3a\u5f85\u529e\u6267\u884c\u9879\uff1b\u4e0d\u4f1a\u542f\u52a8\u6d3b\u52a8\u3001\u8054\u7cfb\u5ba2\u6237\u6216\u6807\u8bb0\u5b8c\u6210\u3002",
  saved: "\u6267\u884c\u9879\u5df2\u521b\u5efa",
  savedHint: "\u5df2\u4fdd\u5b58\u4e3a\u5f85\u529e\uff0c\u53ef\u5728\u6240\u5c5e\u6d3b\u52a8\u4e2d\u7ee7\u7eed\u8865\u5145\u5b89\u6392\u3002",
  open: "\u67e5\u770b\u6240\u5c5e\u6d3b\u52a8",
  saveFailed: "\u6682\u672a\u5b8c\u6210\u4fdd\u5b58",
  retained: "\u8d44\u6599\u5df2\u4fdd\u7559\u3002\u53ef\u7528\u539f\u5185\u5bb9\u91cd\u8bd5\u6838\u9a8c\u539f\u8bf7\u6c42\uff1b\u82e5\u5df2\u4fee\u6539\uff0c\u8bf7\u5148\u5230\u6240\u5c5e\u6d3b\u52a8\u68c0\u67e5\u539f\u6267\u884c\u9879\uff0c\u907f\u514d\u91cd\u590d\u521b\u5efa\u3002",
  invalidDate: "\u8bf7\u9009\u62e9\u6709\u6548\u65e5\u671f\uff0c\u672a\u77e5\u53ef\u6e05\u7a7a\u540e\u4fdd\u5b58\u3002",
  separator: "\u3001",
  unresolvedAssignee: "\u8d1f\u8d23\u4eba\u672a\u552f\u4e00\u5339\u914d\uff0c\u53ef\u624b\u52a8\u9009\u62e9\uff0c\u4e5f\u53ef\u7559\u7a7a\u540e\u4fdd\u5b58\u3002",
  missing: (fields: string) => `\u8bf7\u8865\u5145\uff1a${fields}`,
  matchCampaign: (name: string) => `\u672a\u552f\u4e00\u5339\u914d\u201c${name}\u201d\uff0c\u8bf7\u9009\u62e9\u6240\u5c5e\u6d3b\u52a8\u3002`,
} as const;

export const INSTALMENT_CREATION_TEXT = {
  title: "新增回款计划",
  hint: "填写项目、里程碑和明确计划金额即可登记。币种沿项目带入，日期未知可空。",
  example: "例如：新增回款计划；项目：门店巡检实施；里程碑：试点部署；金额：10000；日期：2027-01-15",
  ready: "已有信息已填入。补齐项目、里程碑、计划金额和币种即可登记，日期可后补。",
  partial: "已有资料已保留，可手动补齐并加入回款计划。",
  working: "正在整理，可继续编辑或保存。",
  stop: "停止整理",
  basics: "计划资料",
  plannedOnly: "只登记回款计划，不代表已开票或到账；不会自动完成或验收里程碑。",
  saved: "回款计划已创建",
  savedHint: "计划已保存，可在所属项目的回款清单继续维护。",
  open: "查看回款计划",
  create: "加入回款计划",
  cancel: "取消",
  failed: "暂未完成保存",
  retained: "资料已保留，可以修改或重试原请求。",
  invalidAmount: "计划金额请填写大于0的数字，最多两位小数。",
  invalidCurrency: "币种请填写三个英文字母，例如CNY或USD。",
  invalidDate: "请选择有效的到期日期，未知可清空后保存。",
  noProjects: "还没有可登记回款的项目，请先新建交付项目。",
  newProject: "新建项目",
  noGates: "当前项目还没有里程碑，请先登记明确的收款关口。",
  newMilestone: "新建里程碑",
  separator: "、",
  missing: (fields: string) => `请补充：${fields}`,
  unmatched: (name: string) => `未唯一匹配“${name}”，请手动选择。`,
  sequenceValue: (n: number) => `第 ${n} 期`,
} as const;

export const MILESTONE_CREATION_TEXT = {
    noProjects: "还没有可登记里程碑的项目，请先新建交付项目。", newProject: "新建项目",
    title: "新建里程碑",
    hint: "输入所属项目和里程碑名称即可登记。日期未知可留空，序号按项目当前顺序建议，可手动修改。",
    example: "例如：新增里程碑；项目：门店巡检实施；名称：试点部署；日期：2027-01-15",
    ready: "已填入表单。补齐所属项目和名称即可创建，日期可后补。",
    partial: "已有资料已保留，可以手动补齐并创建里程碑。",
    working: "正在整理，可继续编辑或保存。",
    stop: "停止整理",
    basics: "基本资料",
    manage: "管理已有里程碑",
    sequenceHint: "选择项目后建议现有最大序号加一，可手动修改；重复序号不会覆盖旧记录。",
    pendingOnly: "仅登记为未开始。日期未知可留空；不会自动记录完成、客户验收或生成回款计划。",
    saved: "里程碑已创建",
    savedHint: "已加入所属项目，可查看并继续维护交付计划。",
    open: "查看所属项目",
    create: "创建里程碑",
    cancel: "取消",
    failed: "暂未完成保存",
    retained: "资料已保留，可以修改或重试原请求。",
    invalidSequence: "序号请填0至2147483647的整数。",
    invalidDate: "请选择有效的计划日期，未知可清空后保存。",
    longName: "名称最多255个字符。",
    unavailable: "项目选项暂不可用，请重新打开本页。",
    separator: "、",
    missing: (fields: string) => `请补充：${fields}`,
    unmatched: (name: string) => `未唯一匹配“${name}”，请选择所属项目。`,
    sequenceValue: (n: number) => `序号 ${n}`,
} as const;

export const PROJECT_CREATION_TEXT = {
  hint:"输入客户、项目编号和名称，填写交付类型后即可登记。经理、金额和结束日期未知可留空。",
  example:"例如：新增交付项目；客户：华东零售集团；编号：PRJ-2027-001；名称：门店巡检实施；类型：一次性",
  ready:"已填入表单。补齐必填项即可登记，经理、金额和结束日期可后补。", partial:"已有资料已保留，可手动补齐并创建项目。", working:"正在整理，可继续编辑或保存。",stop:"停止整理",
  basics:"基本资料",details:"交付安排",planning:"筹备中",chooseType:"选择交付类型",frozen:"客户、项目编号和来源商机登记后固定，请在保存前核对。",optional:"金额、经理和日期未知可留空。登记后项目处于筹备中，不会自动生成里程碑、验收或回款计划。",
  saved:"交付项目已创建",savedHint:"基础资料已保存，可到项目中继续补充交付安排。",open:"查看交付项目",create:"创建交付项目",cancel:"取消",failed:"暂未完成保存",retained:"资料已保留，可以修改或重试原请求。",
  invalidAmount:"金额请填写非负数字，最多两位小数；未知可以留空。",invalidCurrency:"币种请填写三个英文字母，例如CNY或USD。",longNo:"项目编号最多64个字符。",longName:"项目名称最多255个字符。",unavailable:"客户选项暂不可用，请重新打开本页。",separator:"、",missing:(fields:string)=>`请补充：${fields}`,
  unmatched:(name:string)=>`未唯一匹配“${name}”，请选择所属客户。`,unmatchedOpportunity:(name:string)=>`未匹配当前客户的商机“${name}”，可手动选择或留空。`,unmatchedManager:(name:string)=>`未唯一匹配经理“${name}”，可手动选择或留空。`,
} as const;

export const CONTRACT_CREATION_TEXT = {
  title: "新建合同", hint: "输入客户、合同编号和名称，先填写并登记为草稿。金额、期限和签订日期未知可留空。",
  example: "例如：新增合同；客户：华东零售集团；编号：HT-2027-001；名称：门店巡检服务",
  ready: "已填入表单。补齐客户、合同编号和名称即可创建草稿，金额和日期可后补。",
  partial: "已填写的资料保留，可手动补齐必填项并保存草稿。", working: "正在整理，可继续编辑或保存。", stop: "停止整理",
  account: "所属客户", chooseAccount: "选择客户", basics: "基本资料", dates: "期限与通知",
  frozen: "客户、合同编号和来源商机在登记后固定，请在保存前核对。未填写的金额和日期不会自动补造。",
  defaults: "保存为草稿，不表示签署或生效。通知期沿用系统默认30天，可手动修改；未知日期可留空。",
  saved: "合同草稿已创建", savedHint: "可到客户的合同板块查看并继续补充资料。", open: "查看客户合同", create: "创建合同草稿", cancel: "取消",
  failed: "暂未完成保存", retained: "资料已保留，可以修改或重试原请求。",
  invalidAmount: "金额请填写非负数字，最多两位小数；未知可以留空。", invalidDates: "请使用有效日期，结束日不能早于开始日。",
  invalidCurrency: "币种请填写三个英文字母，例如CNY或USD。",
  unavailable: "客户选项暂不可用，请重新打开本页。", separator: "、", missing: (fields: string) => `请补充：${fields}`,
  unmatched: (name: string) => `未唯一匹配“${name}”，请选择所属客户。`,
  unmatchedOpportunity: (name: string) => `未匹配当前客户的商机“${name}”，可手动选择或保留为空。`,
} as const;

export const SOLUTION_CREATION_TEXT = {
  hint: "输入方案名称、明确的产品和数量，先填表再保存。摘要、场景和定制说明可以留空。",
  example: "例如：新增方案；名称：门店巡检组合；产品：巡检软件×2、培训服务×1",
  ready: "已填入表单。补齐方案名称、产品和正数量后即可创建，其他资料可后补。",
  partial: "已填写资料保留，可以手动选择产品、补充数量并保存。",
  working: "正在整理，可继续编辑或保存。", stop: "停止整理",
  saved: "方案已创建", savedHint: "已保存产品组合，可打开方案继续补充。", open: "查看方案",
  failed: "暂未完成保存", retained: "资料已保留，可以继续修改或重试保存。",
  changed: "原请求已创建且资料不同，请先在方案清单查看原记录，再继续编辑。",
  separator: "、", missing: (fields: string) => `请补充：${fields}`,
  unmatched: (name: string) => `未唯一匹配“${name}”，请选择当前目录中的产品，或移除此行。`,
} as const;

export const SEGMENT_CREATION_TEXT = {
  "hint": "\u8f93\u5165\u5e02\u573a\u540d\u79f0\u548c\u5df2\u77e5\u5ba2\u7fa4\u4fe1\u606f\uff0c\u5148\u586b\u8868\u518d\u4fdd\u5b58\u3002\u884c\u4e1a\u3001\u9500\u552e\u533a\u57df\u3001\u89c4\u6a21\u548c\u9700\u6c42\u53ef\u540e\u8865\u3002",
  "example": "\u4f8b\u5982\uff1a\u65b0\u589e\u7ec6\u5206\u5e02\u573a\uff1b\u540d\u79f0\uff1a\u8fde\u9501\u96f6\u552e\u5ba2\u6237\uff1b\u884c\u4e1a\uff1a\u96f6\u552e\uff1b\u5171\u6027\u9700\u6c42\uff1a\u51cf\u5c11\u95e8\u5e97\u91cd\u590d\u5f55\u5165",
  "ready": "\u5df2\u586b\u5165\u8868\u5355\uff0c\u586b\u5199\u5e02\u573a\u540d\u79f0\u540e\u5373\u53ef\u521b\u5efa\uff0c\u672a\u77e5\u9009\u586b\u9879\u53ef\u7559\u7a7a\u3002",
  "partial": "\u5df2\u6709\u8d44\u6599\u4fdd\u7559\uff0c\u672a\u5339\u914d\u7684\u6761\u4ef6\u53ef\u624b\u52a8\u9009\u62e9\uff0c\u4e5f\u53ef\u7559\u7a7a\u540e\u4fdd\u5b58\u3002",
  "working": "\u6b63\u5728\u6574\u7406\uff0c\u53ef\u7ee7\u7eed\u7f16\u8f91\u6216\u4fdd\u5b58\u3002",
  "stop": "\u505c\u6b62\u6574\u7406",
  "create": "\u521b\u5efa\u7ec6\u5206\u5e02\u573a",
  "saved": "\u7ec6\u5206\u5e02\u573a\u5df2\u521b\u5efa",
  "savedHint": "\u5df2\u4fdd\u5b58\uff0c\u53ef\u4ee5\u6253\u5f00\u5e02\u573a\u7ee7\u7eed\u8865\u5145\u8d44\u6599\u3002",
  "open": "\u67e5\u770b\u7ec6\u5206\u5e02\u573a",
  "failed": "\u6682\u672a\u5b8c\u6210\u4fdd\u5b58",
  "retained": "\u8d44\u6599\u5df2\u4fdd\u7559\uff0c\u53ef\u4ee5\u7ee7\u7eed\u4fee\u6539\u6216\u91cd\u8bd5\u4fdd\u5b58\u3002",
  "changed": "\u539f\u8bf7\u6c42\u5df2\u521b\u5efa\u4e14\u8d44\u6599\u4e0d\u540c\u3002\u8bf7\u5148\u5728\u7ec6\u5206\u5e02\u573a\u6e05\u5355\u67e5\u770b\u539f\u8bb0\u5f55\uff0c\u518d\u7ee7\u7eed\u7f16\u8f91\u3002"
} as const;

export const DIRECT_CREATION_TEXT = {
  "contractNo": "合同编号",
  "projectNo": "项目编号",
  "totalAmount": "合同金额",
  "contractAmount": "合同金额",
  "termStart": "生效日期",
  "termEnd": "到期日期",
  "signedAt": "签订日期",
  "noticeDays": "通知期（天）",
  "engagementType": "交付类型",
  "managerSub": "项目经理",
  "projectId": "所属项目",
  "milestoneId": "关联里程碑",
  "sequence": "序号",
  "plannedAmount": "计划回款金额",
  "oneOff": "一次性交付",
  "subscription": "订阅服务",
  "contractSaved": "合同档案已登记为草稿，可继续补充资料。",
  "projectSaved": "项目已创建为筹备中，其他资料可继续补充。",
  "milestoneSaved": "里程碑已加入计划，尚未开始。",
  "instalmentSaved": "回款计划已登记，尚未开票或实收。",
  "currencyMismatch": "回款计划的币种需与项目一致，请修改币种。",
  "numberTaken": "这个编号已被使用，请填写其他编号。",
  "sequenceTaken": "这个序号已被使用，请填写其他序号。",
  "correctFields": "请修改提示的资料后继续，已填写的其他内容会保留。",

  "executionTitle": "执行项标题",
  "visitSubject": "拜访主题",
  "requirement": "客户需求",
  "territoryId": "销售辖区",
  "amount": "商机金额",
  "expectedCloseAt": "预计成交",
  "plannedAt": "拜访时间（北京时间）",
  "durationMinutes": "时长（分钟）",
  "mode": "拜访方式",
  "attendeeNames": "拜访对象",
  "location": "地点",
  "goal": "拜访目标",
  "opportunityId": "关联商机",
  "campaignNo": "活动编号",
  "channel": "渠道",
  "budget": "预算",
  "currency": "币种",
  "startsAt": "开始日期",
  "endsAt": "结束日期",
  "planId": "关联战略",
  "segmentId": "目标市场",
  "ownerSub": "负责人",
  "campaignId": "所属活动",
  "actionType": "动作类型",
  "assigneeSub": "执行人",
  "dueAt": "截止日期",

  "quantity": "数量",
  "recordName": "名称",
  "accountId": "所属客户",
  "title": "职务",
  "department": "部门",
  "email": "邮箱",
  "mobile": "电话",
  "wechat": "微信",
  "unitId": "计价单位",
  "typeId": "产品分类",
  "novelty": "新旧属性",
  "industries": "行业",
  "regions": "销售区域",
  "sizes": "客户规模",
  "needSummary": "共性需求",
  "customerNeed": "客户痛点",
  "buyingScenario": "采购场景",
  "expectedOutcome": "预期成果",
  "entryBarrier": "进入门槛",
  "scenario": "适用场景",
  "items": "产品与数量",
  "choose": "请选择",
  "selected": "已选择",
  "compositionHint": "请按“产品名称或编号 × 数量”补充组合，多项用顿号分隔。",
  "availableProducts": "可用产品与编号",

  "working": "正在处理，请稍候…",
  "unknown": "\u767b\u8bb0\u7ed3\u679c\u6682\u672a\u6838\u5b9e\uff0c\u8d44\u6599\u5df2\u4fdd\u7559\u3002\u5148\u6838\u5bf9\u672c\u6b21\u7ed3\u679c\u3002",
  "check": "\u6838\u5bf9\u767b\u8bb0\u7ed3\u679c",
  "missing": "\u8bf7\u8865\u5145\uff1a",
  "separator": "\u3001",
  "draft": "\u8349\u7a3f\u5df2\u51c6\u5907\uff0c\u5c1a\u672a\u767b\u8bb0\u3002",
  "ready": "\u8d44\u6599\u5df2\u4fdd\u7559\uff0c\u53ef\u4ee5\u7ee7\u7eed\u767b\u8bb0\u3002",
  "saved": "\u5df2\u767b\u8bb0",
  "existing": "\u5ba2\u6237\u5df2\u5b58\u5728\uff0c\u5df2\u6253\u5f00\u539f\u8bb0\u5f55\u5165\u53e3\u3002",
  "cancelled": "\u5df2\u505c\u6b62\uff0c\u672a\u7ee7\u7eed\u767b\u8bb0\u3002",
  "open": "\u6253\u5f00\u8bb0\u5f55",
  "edit": "\u4fee\u6539\u8d44\u6599",
  "save": "\u4fdd\u5b58",
  "cancel": "\u53d6\u6d88",
  "stop": "\u505c\u6b62",
  "newRequest": "\u7ee7\u7eed\u5176\u4ed6\u5de5\u4f5c",
  "name": "\u5ba2\u6237\u540d\u79f0",
  "website": "\u5b98\u7f51",
  "employeeCount": "\u5458\u5de5\u4eba\u6570",
  "companyName": "\u516c\u53f8\u540d\u79f0",
  "subject": "\u9700\u6c42\u4e3b\u9898",
  "summary": "\u9700\u6c42\u8bf4\u660e",
  "contactName": "\u8054\u7cfb\u4eba",
  "nextFollowUpOn": "\u4e0b\u6b21\u8ddf\u8fdb",
  "sources": "\u8d44\u6599\u6765\u6e90",
  "optional": "\u5176\u4ed6\u672a\u77e5\u4fe1\u606f\u53ef\u5728\u8bb0\u5f55\u4e2d\u7ee7\u7eed\u8865\u5145\u3002"
} as const;

export const CATALOG_UPDATE_TEXT = {
  "deleted": "\u5df2\u5220\u9664",
  "back": "\u8fd4\u56de\u6e05\u5355",
  "deleteEffect": "\u4ec5\u5220\u9664\u8fd9\u4e00\u6761\u539f\u4e1a\u52a1\u89c4\u5219\u5141\u8bb8\u5220\u9664\u7684\u8bb0\u5f55\uff1b\u6709\u4f9d\u8d56\u65f6\u4f1a\u4fdd\u7559\u5e76\u8bf4\u660e\u539f\u56e0\u3002",
  "itemsHint": "\u6309\u4ea7\u54c1\u7f16\u53f7\u586b\u5199\u5b8c\u6574\u7ec4\u5408\uff0c\u4f8b\u5982 PRD-0001 \u00d7 2\u3001PRD-0002 \u00d7 1\uff08\u53ef\u9009\uff09\uff08\u5907\u6ce8\uff1a\u5907\u7528\uff09\u3002\u6570\u91cf\u5fc5\u987b\u660e\u786e\u3002",
  "priceHint": "\u586b\u5199\u5e01\u79cd\u3001\u76ee\u5f55\u4ef7\u548c\u5e95\u4ef7\uff0c\u4f8b\u5982\uff1a\u5e01\u79cd:CNY\uff0c\u76ee\u5f55\u4ef7:100\uff0c\u5e95\u4ef7:80\u3002\u6700\u4f4e\u4ef7\u3001\u751f\u6548\u65e5\u671f\u53ef\u9009\uff1b\u4e0d\u4fee\u6539\u5386\u53f2\u4ef7\u76ee\u3002",
  "errors": {"all_optional": "\u65b9\u6848\u81f3\u5c11\u9700\u8981\u4e00\u4e2a\u5fc5\u9009\u4ea7\u54c1\uff0c\u8bf7\u53bb\u6389\u5176\u4e2d\u4e00\u9879\u7684\u201c\u53ef\u9009\u201d\u6807\u8bb0\u3002", "definition_invalid": "\u8bf7\u4f7f\u7528\u73b0\u6709\u9009\u9879\u5e76\u8865\u9f50\u672c\u6b21\u5fc5\u8981\u4fe1\u606f\uff1b\u4e0d\u4f1a\u6539\u52a8\u5176\u4ed6\u8d44\u6599\u3002", "status_invalid": "\u8bf7\u9009\u62e9\u5f53\u524d\u5141\u8bb8\u7684\u72b6\u6001\uff1b\u4ea7\u54c1\u4e0d\u80fd\u9000\u56de\u5728\u7814\u3002", "development_is_birth_state": "\u5728\u7814\u53ea\u7528\u4e8e\u65b0\u4ea7\u54c1\uff0c\u73b0\u6709\u4ea7\u54c1\u8bf7\u9009\u62e9\u5176\u4ed6\u72b6\u6001\u3002", "product_not_selectable": "\u65b0\u589e\u5173\u8054\u53ea\u80fd\u9009\u62e9\u5f53\u524d\u53ef\u7528\u4ea7\u54c1\uff1b\u5df2\u6709\u7684\u5176\u4ed6\u5173\u8054\u4f1a\u4fdd\u7559\u3002", "solution_not_selectable": "\u65b0\u589e\u5173\u8054\u53ea\u80fd\u9009\u62e9\u5f53\u524d\u53ef\u7528\u65b9\u6848\u3002", "product_in_use": "\u4ea7\u54c1\u4ecd\u88ab\u5f15\u7528\uff0c\u4e0d\u80fd\u5220\u9664\uff1b\u53ef\u4ee5\u6539\u4e3a\u505c\u7528\u3002", "solution_in_use": "\u65b9\u6848\u4ecd\u88ab\u6218\u7565\u5f15\u7528\uff0c\u4e0d\u80fd\u5220\u9664\uff1b\u53ef\u4ee5\u6539\u4e3a\u505c\u7528\u3002", "segment_in_use": "\u5e02\u573a\u4ecd\u88ab\u5ba2\u6237\u3001\u6d3b\u52a8\u6216\u6218\u7565\u5f15\u7528\uff0c\u4e0d\u80fd\u5220\u9664\uff1b\u53ef\u4ee5\u6539\u4e3a\u505c\u7528\u3002", "referenced": "\u8bb0\u5f55\u4ecd\u88ab\u5f15\u7528\uff0c\u4e0d\u80fd\u5220\u9664\uff1b\u539f\u8bb0\u5f55\u5df2\u4fdd\u7559\u3002", "floor_above_list": "\u5e95\u4ef7\u4e0d\u80fd\u9ad8\u4e8e\u76ee\u5f55\u4ef7\uff0c\u8bf7\u4fee\u6b63\u91d1\u989d\u3002", "quantity_required": "\u8bf7\u586b\u5199\u660e\u786e\u7684\u4ea7\u54c1\u6570\u91cf\u3002"},
  "working": "正在保存修改…",
  "unknown": "修改结果暂未核实，内容已保留。请核对原请求。",
  "check": "核对修改结果",
  "saved": "已修改",
  "unchanged": "内容已一致，无需重复修改",
  "before": "保存前",
  "after": "保存后",
  "empty": "空",
  "receipt": "以上为本次请求核对的前后内容，当前资料可打开原记录查看。",
  "cancelled": "已取消，本次未保存修改。",
  "draft": "修改草稿已准备，尚未保存。",
  "needed": "只需补充以下信息，即可继续原修改。",
  "correct": "请更正此字段后继续，其他资料会保留。",
  "notFound": "未找到原记录，或该记录已不可访问。请更正名称／编号，不会另建记录。",
  "more": "同名记录较多，请使用准确编号，或选择下方记录。",
  "target": "记录名称或编号",
  "choose": "选择要修改的记录",
  "value": "新内容",
  "save": "保存修改",
  "onlyField": "仅修改上述字段；其他资料保持原值。",
  "statuses": { active: "\u542f\u7528", retired: "\u505c\u7528", paused: "\u6682\u505c" },
  "priceRemoved": "\u5df2\u79fb\u9664\u8fd9\u4e00\u6761\u4ef7\u76ee",
  "fields": {
    "priceRemoval": "\u8981\u79fb\u9664\u7684\u4ef7\u76ee",
    "unit": "\u8ba1\u4ef7\u5355\u4f4d",
    "category": "\u4ea7\u54c1\u5206\u7c7b",
    "items": "\u65b9\u6848\u7ec4\u6210",
    "industries": "\u76ee\u6807\u884c\u4e1a",
    "regions": "\u76ee\u6807\u533a\u57df",
    "sizes": "\u5ba2\u6237\u89c4\u6a21",
    "products": "\u5173\u8054\u4ea7\u54c1",
    "solutions": "\u5173\u8054\u65b9\u6848",
    "price": "\u9500\u552e\u4ef7\u76ee",
    "remove": "\u5220\u9664\u8bb0\u5f55",

    "status": "\u72b6\u6001",
    "name": "名称",
    "summary": "简介",
    "scenario": "适用场景",
    "needSummary": "共性需求",
    "customerNeed": "客户痛点",
    "buyingScenario": "采购场景",
    "expectedOutcome": "预期成果",
    "entryBarrier": "进入门槛"
  }
} as const;

export const BUSINESS_OPERATION_TEXT = {
  resultTitle: "操作结果",
  "working": "\u6b63\u5728\u5904\u7406\u2026",
  "check": "\u6838\u5bf9\u539f\u8bf7\u6c42\u7ed3\u679c",
  "unknown": "\u7ed3\u679c\u6682\u672a\u6838\u5b9e\uff0c\u5185\u5bb9\u5df2\u4fdd\u7559\u3002",
  "cancel": "\u53d6\u6d88",
  "save": "\u4fdd\u5b58",
  "choose": "\u8bf7\u9009\u62e9",
  "target": "\u5bf9\u8c61\u540d\u79f0\u6216\u7f16\u53f7",
  "needed": "\u8865\u9f50\u5fc5\u8981\u5185\u5bb9\u540e\u7ee7\u7eed\u539f\u64cd\u4f5c\u3002",
  "draft": "\u8349\u7a3f\u5df2\u4fdd\u7559\uff0c\u5c1a\u672a\u6267\u884c\u3002",
  "cancelled": "\u5df2\u53d6\u6d88\uff0c\u5c1a\u672a\u6267\u884c\u7684\u64cd\u4f5c\u4e0d\u4f1a\u7ee7\u7eed\u3002",
  "open": "\u6253\u5f00\u539f\u8bb0\u5f55",
  "empty": "\u672a\u586b\u5199",
  "detail": "\u672c\u6b21\u7ed3\u679c",
  "kept": "\u672c\u6b21\u672a\u5b8c\u6210\uff0c\u539f\u8d44\u6599\u5df2\u4fdd\u7559\u3002\u53ef\u66f4\u6b63\u5185\u5bb9\u6216\u6253\u5f00\u539f\u8bb0\u5f55\u5904\u7406\u3002",
  "before": "\u4fee\u6539\u524d",
  "after": "\u4fee\u6539\u540e",
  "titles": {
    "strategy.create": "\u6218\u7565\u8349\u7a3f\u5df2\u5efa\u7acb",
    "strategy.edit": "\u6218\u7565\u8349\u7a3f\u5df2\u66f4\u65b0",
    "strategy.revise": "\u4fee\u8ba2\u8349\u7a3f\u5df2\u5efa\u7acb",
    "strategy.publish": "\u6218\u7565\u5df2\u53d1\u5e03",
    "strategy.discard": "\u6218\u7565\u8349\u7a3f\u5df2\u653e\u5f03",
    "strategy.analyse": "\u6218\u7565\u8d44\u6599\u4e0e\u7ec4\u5408\u8bca\u65ad\u5df2\u5b8c\u6210",
    "sales_plan.draft": "\u9500\u552e\u89c4\u5212\u8349\u7a3f\u5df2\u4fdd\u5b58",
    "sales_plan.edit": "\u9500\u552e\u89c4\u5212\u8349\u7a3f\u5df2\u66f4\u65b0",
    "sales_plan.target": "\u89c4\u5212\u76ee\u6807\u5df2\u66f4\u65b0",
    "sales_plan.publish": "\u9500\u552e\u89c4\u5212\u5df2\u53d1\u5e03",
    "target.create": "\u9500\u552e\u76ee\u6807\u8349\u7a3f\u5df2\u5efa\u7acb",
    "target.edit": "\u9500\u552e\u76ee\u6807\u5df2\u66f4\u65b0",
    "target.delete": "\u9500\u552e\u76ee\u6807\u8349\u7a3f\u5df2\u5220\u9664",
    "account.designate": "\u5ba2\u6237\u7ecf\u8425\u5b89\u6392\u5df2\u66f4\u65b0",
    "forecast.prepare": "\u9500\u552e\u9884\u6d4b\u5df2\u6574\u7406",
    "forecast.submit": "\u9500\u552e\u9884\u6d4b\u5df2\u62a5\u9001",
    "win_loss.record": "\u5546\u673a\u590d\u76d8\u5df2\u767b\u8bb0",
    "campaign.edit": "\u6d3b\u52a8\u5b89\u6392\u5df2\u66f4\u65b0",
    "campaign.transition": "\u6d3b\u52a8\u72b6\u6001\u5df2\u66f4\u65b0",
    "campaign.analyse": "\u6d3b\u52a8\u6210\u6548\u5df2\u6574\u7406",
    "execution.edit": "\u6267\u884c\u9879\u5df2\u66f4\u65b0",
    "execution.delete": "\u6267\u884c\u9879\u5df2\u5220\u9664",
    "signal.register": "\u4fe1\u53f7\u5df2\u767b\u8bb0",
    "signal.score": "\u4fe1\u53f7\u8bc4\u5206\u5df2\u66f4\u65b0",
    "signal.dismiss": "\u4fe1\u53f7\u5df2\u5ffd\u7565",
    "signal.duplicate": "\u4fe1\u53f7\u5df2\u6807\u8bb0\u91cd\u590d",
    "signal.match": "\u4fe1\u53f7\u5df2\u5173\u8054\u5ba2\u6237",
    "signal.promote": "\u4fe1\u53f7\u5df2\u8f6c\u4e3a\u7ebf\u7d22",
    "lead.edit": "\u7ebf\u7d22\u5df2\u66f4\u65b0",
    "lead.assign": "\u7ebf\u7d22\u5df2\u5206\u914d",
    "lead.advance": "\u7ebf\u7d22\u72b6\u6001\u5df2\u66f4\u65b0",
    "lead.convert": "\u7ebf\u7d22\u5df2\u8f6c\u4e3a\u5546\u673a",
    "lead.close": "\u7ebf\u7d22\u5df2\u5173\u95ed",
    "lead.delete": "\u7ebf\u7d22\u5df2\u5220\u9664",
    "account.profile": "客户资料已更新",
    "account.edit": "\u5ba2\u6237\u8d44\u6599\u5df2\u66f4\u65b0",
    "account.parent": "\u5ba2\u6237\u7ec4\u7ec7\u5173\u7cfb\u5df2\u66f4\u65b0",
    "account.assign": "\u5ba2\u6237\u8d1f\u8d23\u4eba\u5df2\u8f6c\u79fb",
    "account.collaborator_add": "\u5ba2\u6237\u534f\u4f5c\u8005\u5df2\u6dfb\u52a0",
    "account.collaborator_remove": "\u5ba2\u6237\u534f\u4f5c\u8005\u5df2\u79fb\u9664",
    "account.health": "\u5ba2\u6237\u5065\u5eb7\u5ea6\u5df2\u91cd\u7b97",
    "account.plan_close": "\u5ba2\u6237\u7ecf\u8425\u8ba1\u5212\u5df2\u5173\u95ed",
    "account.plan_reopen": "\u5ba2\u6237\u7ecf\u8425\u8ba1\u5212\u5df2\u91cd\u5f00",
    "account.delete": "\u7a7a\u5ba2\u6237\u5df2\u5220\u9664",
    "contact.edit": "\u8054\u7cfb\u4eba\u8d44\u6599\u5df2\u66f4\u65b0",
    "contact.link": "\u5df2\u6709\u8054\u7cfb\u4eba\u5df2\u5173\u8054",
    "contact.unlink": "\u8054\u7cfb\u4eba\u4efb\u804c\u5df2\u89e3\u9664",
    "opportunity.edit": "\u5546\u673a\u8d44\u6599\u5df2\u66f4\u65b0",
    "opportunity.category": "\u5546\u673a\u9884\u6d4b\u7c7b\u522b\u5df2\u66f4\u65b0",
    "opportunity.stage": "\u5546\u673a\u9636\u6bb5\u5df2\u66f4\u65b0",
    "opportunity.abandon": "\u5546\u673a\u5df2\u653e\u5f03",
    "buying_role.set": "\u672c\u5355\u91c7\u8d2d\u89d2\u8272\u5df2\u4fdd\u5b58",
    "buying_role.remove": "\u672c\u5355\u91c7\u8d2d\u89d2\u8272\u5df2\u79fb\u9664",
    "evidence.record": "\u5546\u673a\u8bc1\u636e\u5df2\u767b\u8bb0",
    "competition.record": "\u672c\u5355\u7ade\u4e89\u4fe1\u606f\u5df2\u767b\u8bb0",
    "criterion.save": "\u51b3\u7b56\u6807\u51c6\u5df2\u4fdd\u5b58",
    "interaction.record": "\u5ba2\u6237\u8ddf\u8fdb\u5df2\u8bb0\u5f55",
    "commitment.arrange": "\u5ba2\u6237\u7ea6\u5b9a\u5df2\u767b\u8bb0",
    "commitment.outcome": "\u7ea6\u5b9a\u7ed3\u679c\u5df2\u767b\u8bb0",
    "visit.edit": "\u62dc\u8bbf\u5b89\u6392\u5df2\u66f4\u65b0",
    "visit.confirm": "\u62dc\u8bbf\u8ba1\u5212\u5df2\u786e\u8ba4",
    "visit.feedback": "\u62dc\u8bbf\u53cd\u9988\u5df2\u8bb0\u5f55",
    "visit.action": "\u62dc\u8bbf\u884c\u52a8\u5df2\u5b89\u6392",
    "visit.action_result": "\u62dc\u8bbf\u884c\u52a8\u7ed3\u679c\u5df2\u8bb0\u5f55",
    "quote.line": "\u62a5\u4ef7\u6761\u76ee\u5df2\u4fdd\u5b58",
    "quote.approve": "\u6298\u6263\u5ba1\u6279\u5df2\u8bb0\u5f55",
    "contract.edit": "\u5408\u540c\u8d44\u6599\u5df2\u66f4\u65b0",
    "contract.line": "\u5408\u540c\u6761\u76ee\u5df2\u4fdd\u5b58",
    "contract.line_remove": "\u5408\u540c\u6761\u76ee\u5df2\u5220\u9664",
    "contract.delete": "\u5408\u540c\u8349\u7a3f\u5df2\u5220\u9664",
    "contract.renew": "\u540e\u7ee7\u5408\u540c\u8349\u7a3f\u5df2\u5efa\u7acb",
    "contract.renewal_outcome": "\u7eed\u7ea6\u7ed3\u679c\u5df2\u767b\u8bb0",
    "project.edit": "\u4ea4\u4ed8\u9879\u76ee\u5df2\u66f4\u65b0",
    "project.cancel": "\u4ea4\u4ed8\u9879\u76ee\u5df2\u53d6\u6d88",
    "milestone.edit": "\u91cc\u7a0b\u7891\u5df2\u66f4\u65b0",
    "milestone.delete": "\u91cc\u7a0b\u7891\u5df2\u5220\u9664",
    "instalment.transition": "\u56de\u6b3e\u72b6\u6001\u5df2\u66f4\u65b0",
    "instalment.delete": "\u56de\u6b3e\u8ba1\u5212\u5df2\u5220\u9664",
    "renewal.prepare": "\u7eed\u7ea6\u8d44\u6599\u5df2\u6574\u7406"
  },
  "fields": {
    "name": "\u540d\u79f0",
    "period": "\u5468\u671f",
    "objective": "\u6218\u7565\u76ee\u6807",
    "changeReason": "\u4fee\u8ba2\u539f\u56e0",
    "status": "\u72b6\u6001",
    "version": "\u7248\u672c",
    "owner": "\u8d1f\u8d23\u4eba",
    "targetMarkets": "\u5df2\u9009\u76ee\u6807\u5e02\u573a\u6570",
    "analysisBasis": "\u5206\u6790\u4f9d\u636e",
    "year": "\u5e74\u5ea6",
    "value": "\u6570\u503c",
    "currency": "\u5e01\u79cd",
    "scopeType": "\u8d23\u4efb\u8303\u56f4",
    "territoryName": "\u9500\u552e\u533a\u57df",
    "metric": "\u6307\u6807",
    "tier": "\u5ba2\u6237\u7ea7\u522b",
    "targetAmount": "\u7ecf\u8425\u76ee\u6807\u91d1\u989d",
    "contactCadenceDays": "\u56de\u8bbf\u95f4\u9694\uff08\u5929\uff09",
    "execCadenceDays": "\u6267\u884c\u95f4\u9694\uff08\u5929\uff09",
    "reason": "\u539f\u56e0\uff0f\u8bf4\u660e",
    "effectiveAt": "\u751f\u6548\u65e5\u671f",
    "assumptions": "\u89c4\u5212\u5047\u8bbe",
    "allocationNote": "\u5206\u914d\u8bf4\u660e",
    "capacityNote": "\u4ea7\u80fd\u8bf4\u660e",
    "lessons": "\u590d\u76d8\u5185\u5bb9",
    "competitor": "\u7ade\u4e89\u5bf9\u624b",
    "reasonName": "\u4e3b\u8981\u539f\u56e0",
    "callAmount": "\u4e3b\u7ba1\u9884\u4f30\u91d1\u989d",
    "closedAmount": "\u5df2\u6210\u4ea4\u91d1\u989d",
    "commitAmount": "\u627f\u8bfa\u7c7b\u91d1\u989d",
    "bestCaseAmount": "\u6700\u4f73\u60c5\u51b5\u7c7b\u91d1\u989d",
    "pipelineAmount": "\u50a8\u5907\u7c7b\u91d1\u989d",
    "newLogoCount": "\u6838\u5b9e\u65b0\u589e\u5ba2\u6237\u6570",
    "campaignRef": "\u6240\u5c5e\u6d3b\u52a8",
    "subject": "\u9700\u6c42\u4e3b\u9898",
    "companyName": "\u5ba2\u6237\u540d\u79f0",
    "summary": "\u9700\u6c42\u6458\u8981",
    "signalType": "\u4fe1\u53f7\u7c7b\u578b",
    "detectedAt": "\u53d1\u73b0\u65e5\u671f",
    "sourceUrl": "\u6765\u6e90\u7f51\u5740",
    "reasonCode": "\u5904\u7f6e\u539f\u56e0",
    "note": "\u8bf4\u660e",
    "requirement": "\u9700\u6c42",
    "amount": "\u91d1\u989d",
    "ownerName": "\u8d1f\u8d23\u4eba",
    "startsAt": "\u5f00\u59cb\u65e5\u671f",
    "endsAt": "\u7ed3\u675f\u65e5\u671f",
    "title": "\u6807\u9898",
    "budgetAmount": "\u9884\u7b97",
    "dueAt": "\u622a\u6b62\u65e5\u671f",
    "assigneeName": "\u6267\u884c\u4eba",
    "actionType": "\u6267\u884c\u7c7b\u578b",
    "contactName": "\u8054\u7cfb\u4eba",
    "nextFollowUpOn": "\u4e0b\u6b21\u8ddf\u8fdb\u65e5\u671f",
    "executionCount": "\u6267\u884c\u9879\u6570",
    "executionDone": "\u5df2\u5b8c\u6210\u9879\u6570",
    "attributedCount": "\u5f52\u56e0\u5546\u673a\u6570",
    "wonCount": "\u8d62\u5355\u6570",
    "attributedAmount": "\u5f52\u56e0\u5546\u673a\u91d1\u989d",
    "wonAmount": "\u8d62\u5355\u91d1\u989d",
    "score": "\u8bc4\u5206",
    "access": "\u8bbf\u95ee\u8303\u56f4",
    "website": "\u5b98\u7f51",
    "creditCode": "\u4fe1\u7528\u4ee3\u7801",
    "province": "\u7701\u4efd",
    "region": "\u533a\u57df",
    "employeeCount": "\u5458\u5de5\u4eba\u6570",
    "personRef": "\u8054\u7cfb\u4eba\u59d3\u540d\u6216\u8bb0\u5f55\u7f16\u53f7",
    "department": "\u90e8\u95e8",
    "email": "\u90ae\u7bb1",
    "mobile": "\u624b\u673a",
    "wechat": "\u5fae\u4fe1",
    "forecastCategory": "\u9884\u6d4b\u7c7b\u522b",
    "stage": "\u76ee\u6807\u9636\u6bb5",
    "reopen": "\u660e\u786e\u91cd\u5f00",
    "buyingRole": "\u672c\u5355\u91c7\u8d2d\u89d2\u8272",
    "influence": "\u5f71\u54cd\u529b",
    "stance": "\u7acb\u573a",
    "slot": "\u8bc1\u636e\u7c7b\u578b",
    "statement": "\u5185\u5bb9",
    "interactionId": "\u8ddf\u8fdb\u8bc1\u636e\u8bb0\u5f55\u7f16\u53f7",
    "present": "\u4ecd\u5728\u7ade\u4e89",
    "isIncumbent": "\u73b0\u6709\u4f9b\u5e94\u5546",
    "shapedBy": "\u6807\u51c6\u7531\u8c01\u5f71\u54cd",
    "fit": "\u5339\u914d\u60c5\u51b5",
    "fitNote": "\u5339\u914d\u8bf4\u660e",
    "rawNote": "\u5b9e\u9645\u8ddf\u8fdb\u539f\u6587",
    "occurredAt": "\u5b9e\u9645\u53d1\u751f\u65f6\u95f4\uff08\u542b\u65f6\u533a\uff09",
    "channel": "\u6c9f\u901a\u6e20\u9053",
    "direction": "\u65b9\u5411",
    "commitmentRef": "\u7ea6\u5b9a\u5185\u5bb9\u6216\u8bb0\u5f55\u7f16\u53f7",
    "plannedAt": "\u8ba1\u5212\u65f6\u95f4\uff08\u542b\u65f6\u533a\uff09",
    "location": "\u5730\u70b9",
    "durationMinutes": "\u65f6\u957f\uff08\u5206\u949f\uff09",
    "actionRef": "\u884c\u52a8\u5185\u5bb9\u6216\u8bb0\u5f55\u7f16\u53f7",
    "result": "\u5b9e\u9645\u7ed3\u679c",
    "productRef": "\u4ea7\u54c1\u540d\u79f0\u6216\u7f16\u53f7",
    "quantity": "\u6570\u91cf",
    "unitPrice": "\u5355\u4ef7",
    "totalAmount": "\u5408\u540c\u91d1\u989d",
    "contractAmount": "\u5408\u540c\u91d1\u989d",
    "termStart": "\u5408\u540c\u8d77\u59cb\u65e5\u671f",
    "termEnd": "\u5408\u540c\u5230\u671f\u65e5\u671f",
    "signedAt": "\u7b7e\u7f72\u65e5\u671f",
    "noticeDays": "\u5230\u671f\u901a\u77e5\u5929\u6570",
    "managerName": "\u4ea4\u4ed8\u8d1f\u8d23\u4eba",
    "engagementType": "\u4ea4\u4ed8\u7c7b\u578b",
    "projectRef": "\u6240\u5c5e\u9879\u76ee\u540d\u79f0\u6216\u7f16\u53f7",
    "acceptedAt": "\u5ba2\u6237\u9a8c\u6536\u65e5\u671f",
    "acceptedBy": "\u5ba2\u6237\u9a8c\u6536\u4eba",
    "completedAt": "\u5b9e\u9645\u5b8c\u6210\u65e5\u671f",
    "actualAmount": "\u5b9e\u9645\u5230\u8d26\u91d1\u989d",
    "successor": "\u540e\u7ee7\u5408\u540c",
    "eventType": "\u7eed\u7ea6\u7ed3\u679c",
    "contractNo": "\u540e\u7ee7\u5408\u540c\u7f16\u53f7",
    "needsApproval": "\u9700\u8981\u5ba1\u6279\u7684\u62a5\u4ef7\u9879\u6570",
    "customerBudget": "\u5ba2\u6237\u9884\u7b97",
    "selectedProducts": "\u5df2\u9009\u4ea7\u54c1\u6570",
    "selectedSolutions": "\u5df2\u9009\u65b9\u6848\u6570",
    "productInspection": "\u4ea7\u54c1\u5f53\u524d\u72b6\u6001",
    "solutionInspection": "\u65b9\u6848\u5f53\u524d\u72b6\u6001",
    "portfolioGap": "\u7ec4\u5408\u8d44\u6599\u7f3a\u53e3",
    "uninspectedCount": "\u672a\u5728\u672c\u6b21\u9010\u9879\u68c0\u67e5\u7684\u6570\u91cf",
    "marketSampleDate": "\u6700\u8fd1\u5df2\u767b\u8bb0\u5e02\u573a\u6837\u672c\u65f6\u95f4",
    "matchedAccountCount": "\u6837\u672c\u5339\u914d\u5ba2\u6237\u6570",
    "openPipelineAmount": "\u6837\u672c\u5728\u9014\u5546\u673a\u91d1\u989d",
    "plannedAmount": "\u8ba1\u5212\u91d1\u989d"
  },
  "values": {
    "draft": "\u8349\u7a3f",
    "approved": "\u5df2\u6279\u51c6",
    "active": "\u6267\u884c\u4e2d",
    "closed": "\u5df2\u7ed3\u675f",
    "archived": "\u5df2\u5f52\u6863",
    "specified": "\u5df2\u6307\u5b9a",
    "missing": "\u672a\u6307\u5b9a",
    "registeredSnapshot": "\u5f53\u524d\u5df2\u767b\u8bb0\u8d44\u6599\uff1b\u672a\u8fdb\u884c\u5916\u90e8\u7814\u7a76",
    "workspace": "\u5168\u516c\u53f8",
    "owner": "\u6211\u8d1f\u8d23\u7684\u8303\u56f4",
    "territory": "\u6307\u5b9a\u9500\u552e\u533a\u57df",
    "revenue": "\u6536\u5165",
    "new_logo": "\u65b0\u589e\u5ba2\u6237\u6570",
    "pipeline": "\u5546\u673a\u50a8\u5907",
    "margin": "\u6bdb\u5229",
    "standard": "\u666e\u901a",
    "key": "\u5173\u952e",
    "strategic": "\u6218\u7565",
    "committed": "\u5df2\u627f\u8bfa",
    "sealed": "\u5df2\u53d1\u5e03",
    "abandoned": "\u5df2\u653e\u5f03",
    "scheduled": "\u5df2\u6392\u671f",
    "running": "\u8fdb\u884c\u4e2d",
    "paused": "\u5df2\u6682\u505c",
    "completed": "\u5df2\u5b8c\u6210",
    "cancelled": "\u5df2\u53d6\u6d88",
    "pending": "\u5f85\u6267\u884c",
    "in_progress": "\u8fdb\u884c\u4e2d",
    "done": "\u5df2\u5b8c\u6210",
    "skipped": "\u5df2\u8df3\u8fc7",
    "new": "\u65b0\u7ebf\u7d22",
    "working": "\u8ddf\u8fdb\u4e2d",
    "qualified": "\u5df2\u5408\u683c",
    "outreach": "\u89e6\u8fbe",
    "content": "\u5185\u5bb9",
    "event": "\u6d3b\u52a8",
    "nurture": "\u57f9\u80b2",
    "handoff": "\u4ea4\u63a5",
    "tender": "\u62db\u6295\u6807",
    "compliance": "\u5408\u89c4",
    "intent": "\u9700\u6c42\u610f\u5411",
    "hiring": "\u62db\u8058",
    "funding": "\u878d\u8d44",
    "tech_change": "\u6280\u672f\u53d8\u5316",
    "engagement": "\u4e92\u52a8",
    "referral": "\u8f6c\u4ecb\u7ecd",
    "other": "\u5176\u4ed6",
    "not_a_fit": "\u4e0d\u5339\u914d",
    "no_budget": "\u65e0\u9884\u7b97",
    "customer_withdrew": "\u5ba2\u6237\u64a4\u56de",
    "unreachable": "\u65e0\u6cd5\u8054\u7cfb",
    "duplicate": "\u91cd\u590d",
    "transferred": "\u5df2\u5206\u914d\uff0c\u540e\u7eed\u5185\u5bb9\u6309\u5f53\u524d\u6743\u9650\u67e5\u770b",
    "left": "\u5df2\u79bb\u804c",
    "invalid": "\u65e0\u6548",
    "economic": "\u7ecf\u6d4e\u51b3\u7b56\u4eba",
    "technical": "\u6280\u672f\u51b3\u7b56\u4eba",
    "user": "\u4f7f\u7528\u8005",
    "coach": "\u5185\u7ebf",
    "blocker": "\u963b\u788d\u8005",
    "unknown": "\u672a\u77e5",
    "champion": "\u62e5\u62a4",
    "supporter": "\u652f\u6301",
    "neutral": "\u4e2d\u7acb",
    "antagonist": "\u53cd\u5bf9",
    "inbound": "\u5bf9\u65b9\u8054\u7cfb\u6211\u65b9",
    "outbound": "\u6211\u65b9\u8054\u7cfb\u5bf9\u65b9",
    "we_owe": "\u6211\u65b9\u627f\u8bfa",
    "they_owe": "\u5bf9\u65b9\u627f\u8bfa",
    "met": "\u5df2\u5151\u73b0",
    "missed": "\u672a\u5151\u73b0",
    "waived": "\u5df2\u8c41\u514d",
    "true": "\u662f",
    "false": "\u5426",
    "one_off": "\u4e00\u6b21\u6027\u4ea4\u4ed8",
    "subscription": "\u8ba2\u9605",
    "planned": "\u8ba1\u5212\u4e2d",
    "invoiced": "\u5df2\u5f00\u7968",
    "settled": "\u5df2\u5b9e\u6536",
    "overdue": "\u5df2\u903e\u671f",
    "written_off": "\u5df2\u6838\u9500",
    "terminated": "\u5df2\u7ec8\u6b62",
    "in_force": "\u751f\u6548\u4e2d",
    "lapsed": "\u5df2\u5230\u671f",
    "renewed": "\u5df2\u7eed\u7ea6",
    "lost": "\u5df2\u6d41\u5931",
    "downgraded": "\u5df2\u964d\u7ea7",
    "phone": "\u7535\u8bdd",
    "email": "\u90ae\u4ef6",
    "meeting": "\u4f1a\u8bae",
    "chat": "\u5373\u65f6\u6c9f\u901a",
    "visit": "\u62dc\u8bbf",
    "strong": "\u8f83\u5f3a",
    "partial": "\u90e8\u5206\u5339\u914d",
    "weak": "\u8f83\u5f31",
    "yes": "\u662f",
    "no": "\u5426",
    "us": "\u6211\u65b9",
    "customer": "\u5ba2\u6237",
    "competitor": "\u5bf9\u624b",
    "registeredEvidence": "\u5f53\u524d\u5df2\u767b\u8bb0\u8d44\u6599\u4e0e\u5173\u8054\u7ec4\u5408\uff1b\u5e02\u573a\u6570\u503c\u4e3a\u6700\u8fd1\u5df2\u6709\u6837\u672c\uff0c\u672a\u5f00\u5c55\u5916\u90e8\u7814\u7a76",
    "unavailable": "\u5f53\u524d\u4e0d\u53ef\u8bfb\uff0c\u5176\u4ed6\u5df2\u77e5\u7ed3\u679c\u4fdd\u7559",
    "no_scenario": "\u65b9\u6848\u672a\u767b\u8bb0\u9002\u7528\u573a\u666f",
    "no_target_market": "\u5c1a\u672a\u6307\u5b9a\u76ee\u6807\u5e02\u573a",
    "call": "\u7535\u8bdd",
    "im": "\u5373\u65f6\u6c9f\u901a",
    "best_case": "\u6700\u4f73\u60c5\u51b5",
    "commit": "\u627f\u8bfa",
    "omitted": "\u6392\u9664",
    "lost_to_competitor": "\u8f93\u7ed9\u7ade\u4e89\u5bf9\u624b",
    "no_decision": "\u672a\u4f5c\u91c7\u8d2d\u51b3\u5b9a",
    "timing": "\u65f6\u673a\u4e0d\u5408\u9002",
    "pain": "\u5ba2\u6237\u75db\u70b9",
    "metrics": "\u91cf\u5316\u4ef7\u503c",
    "status_quo": "\u73b0\u72b6\u4e0e\u66ff\u4ee3\u65b9\u5f0f",
    "decision_process": "\u51b3\u7b56\u6d41\u7a0b",
    "paper_process": "\u91c7\u8d2d\u7b7e\u7ea6\u6d41\u7a0b",
    "buyer": "\u4e70\u65b9\u63d0\u51fa",
    "rfp": "\u62db\u6807\u6587\u4ef6\u8981\u6c42",
    "unmet": "\u672a\u6ee1\u8db3"
  },
  "errors": {
    "province_unknown": "请填写有效的省份全称，例如陕西省；其他已填资料会保留。",
    "employee_count_invalid": "员工数请填写不小于0的整数，未知可清空。",
    "unknown_tier": "请选择普通级、关键级或战略级。",
    "plan_period_invalid": "经营周期请填写有效年度、季度或月份，例如2027或2027-Q1。",
    "plan_target_invalid": "经营目标金额请填写有效的非负数字。",
    "credit_code_taken": "这个信用代码已有客户使用，请核对客户名称或打开已有客户。",
    "operation_target_missing": "\u672a\u627e\u5230\u53ef\u8bbf\u95ee\u7684\u539f\u5bf9\u8c61\uff0c\u8bf7\u66f4\u6b63\u540d\u79f0\u6216\u7f16\u53f7\u3002",
    "operation_choose_target": "\u5b58\u5728\u540c\u540d\u6216\u591a\u4e2a\u7248\u672c\uff0c\u8bf7\u9009\u62e9\u51c6\u786e\u5bf9\u8c61\u3002",
    "strategy_draft_conflict": "\u8349\u7a3f\u5df2\u53d1\u751f\u53d8\u5316\uff0c\u8bf7\u5148\u6253\u5f00\u5f53\u524d\u7248\u672c\u6838\u5bf9\uff1b\u4e0d\u4f1a\u53d1\u5e03\u65e7\u8d44\u6599\u3002",
    "strategy_reason_required": "\u8bf7\u5148\u8865\u5145\u672c\u6b21\u4fee\u8ba2\u539f\u56e0\uff0c\u518d\u4fdd\u5b58\u6216\u53d1\u5e03\u3002",
    "strategy_incomplete": "\u53d1\u5e03\u6240\u9700\u5185\u5bb9\u5c1a\u672a\u9f50\u5168\uff0c\u8349\u7a3f\u5df2\u4fdd\u7559\uff0c\u8bf7\u6253\u5f00\u539f\u8bb0\u5f55\u8865\u9f50\u3002",
    "plan_settled": "\u5df2\u53d1\u5e03\u7248\u672c\u4e0d\u80fd\u76f4\u63a5\u4fee\u6539\uff0c\u8bf7\u521b\u5efa\u4fee\u8ba2\u8349\u7a3f\u3002",
    "period_invalid": "\u8bf7\u586b\u5199\u5408\u6cd5\u5468\u671f\uff0c\u4f8b\u5982 2027 \u6216 2027-Q1\u3002",
    "draft_required": "\u6b64\u64cd\u4f5c\u53ea\u80fd\u7528\u4e8e\u8349\u7a3f\uff1b\u5df2\u53d1\u5e03\u7248\u672c\u4fdd\u6301\u4e0d\u53d8\u3002",
    "text_invalid": "\u5185\u5bb9\u8fc7\u957f\uff0c\u8bf7\u7f29\u77ed\u540e\u7ee7\u7eed\u3002",
    "saved_draft_required": "\u5c1a\u65e0\u53ef\u64cd\u4f5c\u7684\u89c4\u5212\u8349\u7a3f\uff0c\u8bf7\u5148\u5efa\u7acb\u8349\u7a3f\uff1b\u5df2\u53d1\u5e03\u7248\u672c\u4fdd\u6301\u539f\u6837\u3002",
    "managed_by_sales_plan": "\u8fd9\u4e2a\u76ee\u6807\u7531\u5df2\u53d1\u5e03\u89c4\u5212\u7ba1\u7406\u3002\u8bf7\u8c03\u6574\u89c4\u5212\u8349\u7a3f\u540e\u53d1\u5e03\uff0c\u4e0d\u80fd\u5355\u72ec\u6539\u5199\u3002",
    "target_not_draft": "\u53ea\u6709\u8349\u7a3f\u76ee\u6807\u53ef\u4ee5\u5220\u9664\uff0c\u5df2\u627f\u8bfa\u6216\u5173\u95ed\u7684\u76ee\u6807\u4f1a\u4fdd\u7559\u3002",
    "definition_invalid": "\u8bf7\u66f4\u6b63\u8fd9\u6b21\u5fc5\u8981\u4fe1\u606f\uff0c\u539f\u8d44\u6599\u548c\u5176\u4ed6\u5df2\u5b8c\u6210\u5185\u5bb9\u4f1a\u4fdd\u7559\u3002",
    "plan_conflict": "\u89c4\u5212\u7248\u672c\u5df2\u53d8\u5316\uff0c\u8bf7\u6253\u5f00\u539f\u8bb0\u5f55\u6838\u5bf9\u5f53\u524d\u8349\u7a3f\u540e\u7ee7\u7eed\u3002",
    "currency_mismatch": "\u5e01\u79cd\u4e0e\u5f53\u524d\u4e1a\u52a1\u53e3\u5f84\u4e0d\u4e00\u81f4\uff0c\u8bf7\u6838\u5bf9\u914d\u7f6e\u5e01\u79cd\u540e\u7ee7\u7eed\u3002",
    "not_closed": "\u8fd9\u7b14\u5546\u673a\u5c1a\u672a\u5173\u5355\uff0c\u53ef\u5148\u4fdd\u7559\u590d\u76d8\u6587\u5b57\uff1b\u767b\u8bb0\u6b63\u5f0f\u8d62\u4e22\u590d\u76d8\u4e0d\u4f1a\u66ff\u4f60\u5173\u5355\u3002",
    "region_unknown": "\u672a\u627e\u5230\u552f\u4e00\u4e14\u53ef\u7528\u7684\u9500\u552e\u533a\u57df\uff0c\u8bf7\u4f7f\u7528\u73b0\u6709\u533a\u57df\u3002",
    "plan_required": "\u6218\u7565\u5ba2\u6237\u9700\u8981\u7ecf\u8425\u5468\u671f\u548c\u76ee\u6807\u91d1\u989d\uff0c\u8bf7\u8865\u5145\u8fd9\u4e24\u9879\u3002",
    "cadence_positive": "\u8bf7\u586b\u5199\u672c\u6b21\u7ecf\u8425\u8ba1\u5212\u7684\u56de\u8bbf\u548c\u6267\u884c\u95f4\u9694\uff08\u6b63\u6574\u6570\u5929\u6570\uff09\u3002",
    "start_required": "\u8bf7\u8865\u5145\u6d3b\u52a8\u5f00\u59cb\u65e5\u671f\uff0c\u968f\u540e\u7ee7\u7eed\u542f\u52a8\u3002",
    "date_invalid": "\u8bf7\u586b\u5199\u6709\u6548\u65e5\u671f\uff08YYYY-MM-DD\uff09\u3002",
    "amount_invalid": "\u8bf7\u586b\u5199\u6709\u6548\u7684\u975e\u8d1f\u91d1\u989d\u3002",
    "member_unavailable": "\u672a\u627e\u5230\u552f\u4e00\u53ef\u7528\u7684\u6210\u5458\uff0c\u8bf7\u66f4\u6b63\u59d3\u540d\u3002",
    "account_unavailable": "\u672a\u627e\u5230\u552f\u4e00\u53ef\u8bbf\u95ee\u5ba2\u6237\uff0c\u8bf7\u66f4\u6b63\u540d\u79f0\u6216\u7f16\u53f7\u3002",
    "unknown_status": "\u8bf7\u9009\u62e9\u6b64\u64cd\u4f5c\u652f\u6301\u7684\u72b6\u6001\u3002",
    "unknown_exit_reason": "\u8bf7\u9009\u62e9\u5904\u7f6e\u539f\u56e0\u3002",
    "campaign_not_editable": "\u5f53\u524d\u6d3b\u52a8\u72b6\u6001\u4e0d\u5141\u8bb8\u6b64\u4fee\u6539\uff0c\u8bf7\u6253\u5f00\u6d3b\u52a8\u67e5\u770b\u3002",
    "account_not_empty": "\u8fd9\u4e2a\u5ba2\u6237\u5df2\u6709\u4e1a\u52a1\u8bb0\u5f55\uff0c\u4e0d\u80fd\u5220\u9664\u3002\u53ef\u6253\u5f00\u539f\u8bb0\u5f55\u7ee7\u7eed\u7ecf\u8425\u3002",
    "person_unavailable": "\u672a\u627e\u5230\u552f\u4e00\u53ef\u7528\u8054\u7cfb\u4eba\uff0c\u8bf7\u66f4\u6b63\u59d3\u540d\u6216\u9009\u62e9\u539f\u8bb0\u5f55\u3002",
    "product_unavailable": "\u672a\u627e\u5230\u552f\u4e00\u53ef\u7528\u4ea7\u54c1\uff0c\u8bf7\u66f4\u6b63\u540d\u79f0\u6216\u7f16\u53f7\u3002",
    "actual_amount_required": "\u8bf7\u586b\u5199\u771f\u5b9e\u5230\u8d26\u91d1\u989d\u540e\u7ee7\u7eed\uff0c\u4e0d\u4f1a\u4ee5\u8ba1\u5212\u91d1\u989d\u4ee3\u586b\u3002",
    "completion_required": "\u8bf7\u586b\u5199\u5b9e\u9645\u5b8c\u6210\u65e5\u671f\u540e\u7ee7\u7eed\u3002",
    "acceptor_required": "\u8bf7\u586b\u5199\u5ba2\u6237\u4fa7\u5b9e\u9645\u9a8c\u6536\u4eba\u3002",
    "reason_required": "\u8bf7\u8865\u5145\u672c\u6b21\u53d8\u66f4\u7684\u4e1a\u52a1\u539f\u56e0\u540e\u7ee7\u7eed\u3002",
    "evidence_required": "\u8bf7\u586b\u5199\u8bc1\u660e\u5151\u73b0\u7684\u539f\u8ddf\u8fdb\u8bb0\u5f55\u7f16\u53f7\u3002",
    "visit_plan_changed": "\u62dc\u8bbf\u8ba1\u5212\u5df2\u53d8\u5316\uff0c\u8bf7\u6253\u5f00\u5f53\u524d\u8ba1\u5212\u540e\u7ee7\u7eed\u3002",
    "visit_confirmation_incomplete": "\u8ba1\u5212\u8fd8\u7f3a\u5177\u4f53\u76ee\u6807\u3001\u53c2\u4e0e\u4eba\u6216\u65f6\u95f4\uff0c\u8bf7\u5728\u539f\u62dc\u8bbf\u8ba1\u5212\u8865\u9f50\u540e\u786e\u8ba4\u3002",
    "contract_closed": "\u6b64\u5408\u540c\u5df2\u7ec8\u6b62\uff0c\u539f\u5386\u53f2\u8bb0\u5f55\u4fdd\u6301\u4e0d\u53d8\u3002",
    "change_reason_required": "\u8bf7\u8865\u5145\u53d8\u66f4\u539f\u56e0\u540e\u7ee7\u7eed\u3002"
  }
} as const;
