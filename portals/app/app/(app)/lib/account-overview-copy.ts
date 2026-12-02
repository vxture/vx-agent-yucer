export const ACCOUNT_SORT_COPY = {
  "zh-CN": {
    label: "\u5ba2\u6237\u6392\u5e8f",
    basis: "\u5546\u673a\u6570\u91cf\u4ec5\u7edf\u8ba1\u8fdb\u884c\u4e2d\u5546\u673a\uff1b\u672a\u77e5\u503c\u59cb\u7ec8\u6392\u5728\u6700\u540e\u3002\u5ba2\u6237\u540d\u79f0\u6309\u62fc\u97f3\u6392\u5e8f\u3002",
    options: [
      { value: "health:asc", label: "\u5065\u5eb7\u8bc4\u5206\uff1a\u4f4e\u2192\u9ad8" },
      { value: "health:desc", label: "\u5065\u5eb7\u8bc4\u5206\uff1a\u9ad8\u2192\u4f4e" },
      { value: "recent:asc", label: "\u6700\u8fd1\u8054\u7cfb\uff1a\u4e45\u2192\u8fd1" },
      { value: "recent:desc", label: "\u6700\u8fd1\u8054\u7cfb\uff1a\u8fd1\u2192\u4e45" },
      { value: "opportunities:desc", label: "\u5546\u673a\u6570\u91cf\uff1a\u591a\u2192\u5c11" },
      { value: "opportunities:asc", label: "\u5546\u673a\u6570\u91cf\uff1a\u5c11\u2192\u591a" },
      { value: "name:asc", label: "\u5ba2\u6237\u540d\u79f0\uff1aA\u2192Z" },
      { value: "name:desc", label: "\u5ba2\u6237\u540d\u79f0\uff1aZ\u2192A" },
    ],
  },
  "en-US": {
    label: "Sort customers",
    basis: "Opportunity count includes open opportunities only. Unknown values stay last. Customer names use Chinese pinyin order.",
    options: [
      { value: "health:asc", label: "Health score: low to high" },
      { value: "health:desc", label: "Health score: high to low" },
      { value: "recent:asc", label: "Last contact: old to new" },
      { value: "recent:desc", label: "Last contact: new to old" },
      { value: "opportunities:desc", label: "Opportunities: most to fewest" },
      { value: "opportunities:asc", label: "Opportunities: fewest to most" },
      { value: "name:asc", label: "Customer name: A-Z" },
      { value: "name:desc", label: "Customer name: Z-A" },
    ],
  },
};

export const ACCOUNT_OPPORTUNITY_COPY = {
  "zh-CN": {
    title: "\u5ba2\u6237\u5546\u673a", close: "\u5173\u95ed", retry: "\u91cd\u65b0\u8bfb\u53d6",
    unavailable: "\u5546\u673a\u6682\u4e0d\u53ef\u67e5\u770b", loading: "\u6b63\u5728\u8bfb\u53d6\u5546\u673a",
    empty: "\u6682\u65e0\u5546\u673a", ended: "\u5df2\u7ed3\u675f", open: "\u8fdb\u884c\u4e2d",
    basis: "\u4ec5\u7edf\u8ba1\u5f53\u524d\u53ef\u89c1\u3001\u76f4\u63a5\u5173\u8054\u8be5\u5ba2\u6237\u7684\u5546\u673a\uff1b\u5168\u90e8\u5305\u542b\u5df2\u6210\u4ea4\u3001\u4e22\u5355\u548c\u653e\u5f03\u7684\u5386\u53f2\u5546\u673a\u3002",
    total: (n: number) => `\u5171 ${n}`,
    amount: "\u5546\u673a\uff1a", known: "\u5df2\u77e5", amountUnknown: "\u91d1\u989d\u5f85\u8865", multipleCurrencies: "\u591a\u5e01\u79cd",
    amountBasis: "\u4ec5\u5408\u8ba1\u8fdb\u884c\u4e2d\u5546\u673a\u5df2\u767b\u8bb0\u7684\u91d1\u989d\uff0c\u4e0d\u540c\u5e01\u79cd\u5206\u5f00\u663e\u793a\u3002",
    missingAmount: (n: number) => `${n} \u4e2a\u8fdb\u884c\u4e2d\u5546\u673a\u91d1\u989d\u5f85\u8865\uff0c\u5df2\u77e5\u91d1\u989d\u4e0d\u4ee3\u8868\u5b8c\u6574\u5408\u8ba1\u3002`,
    summary: (open: number, total: number) => `\u8fdb\u884c\u4e2d ${open}\uff0c\u5171 ${total} \u4e2a\u5546\u673a\uff0c\u67e5\u770b\u660e\u7ec6`,
    status: { open: "\u8fdb\u884c\u4e2d", won: "\u5df2\u6210\u4ea4", lost: "\u5df2\u4e22\u5355", abandoned: "\u5df2\u653e\u5f03" },
  },
  "en-US": {
    title: "Customer opportunities", close: "Close", retry: "Retry",
    unavailable: "Opportunities unavailable", loading: "Loading opportunities",
    empty: "No opportunities", ended: "Closed", open: "In progress",
    basis: "Only visible opportunities directly linked to this customer are counted. The total includes won, lost and abandoned opportunities.",
    total: (n: number) => `${n} total`,
    amount: "Pipeline: ", known: "Known ", amountUnknown: "Amount missing", multipleCurrencies: "Multiple currencies",
    amountBasis: "Recorded amounts for in-progress opportunities only. Currencies are shown separately.",
    missingAmount: (n: number) => `${n} in-progress opportunities have no amount; known amounts are a partial total.`,
    summary: (open: number, total: number) => `${open} in progress, ${total} total opportunities, view details`,
    status: { open: "In progress", won: "Won", lost: "Lost", abandoned: "Abandoned" },
  },
};

export const ACCOUNT_ROW_ACTION_COPY = {
  "zh-CN": {
    edit: "\u7f16\u8f91\u5ba2\u6237\u8d44\u6599", owner: "\u8c03\u6574\u8d1f\u8d23\u4eba", tier: "\u8c03\u6574\u7ea7\u522b\u4e0e\u8ba1\u5212",
    contact: "\u6dfb\u52a0\u8054\u7cfb\u4eba", deal: "\u521b\u5efa\u5546\u673a", record: "\u8bb0\u5f55\u8ddf\u8fdb", visit: "\u51c6\u5907\u62dc\u8bbf",
    editDenied: "\u9700\u8981\u5ba2\u6237\u7ba1\u7406\u6743\u9650", contactDenied: "\u9700\u8981\u8054\u7cfb\u4eba\u7ef4\u62a4\u6743\u9650",
    dealDenied: "\u9700\u8981\u521b\u5efa\u5546\u673a\u6743\u9650", recordDenied: "\u9700\u8981\u8bb0\u5f55\u8ddf\u8fdb\u6743\u9650",
    visitDenied: "\u9700\u8981\u8bb0\u5f55\u8ddf\u8fdb\u548c\u534f\u4f5c\u7a7a\u95f4\u6743\u9650",
  },
  "en-US": {
    edit: "Edit customer", owner: "Change owner", tier: "Set level and plan",
    contact: "Add contact", deal: "Create opportunity", record: "Record follow-up", visit: "Prepare visit",
    editDenied: "Customer management permission required", contactDenied: "Contact maintenance permission required",
    dealDenied: "Opportunity creation permission required", recordDenied: "Follow-up recording permission required",
    visitDenied: "Follow-up recording and collaboration space permissions required",
  },
};

export const ACCOUNT_CONDITION_COPY = {
  "zh-CN": {
    recent: "\u6700\u8fd1\u8054\u7cfb", today: "\u4eca\u5929", yesterday: "\u6628\u5929", noRecord: "\u6682\u65e0\u8bb0\u5f55", unavailable: "\u6682\u4e0d\u53ef\u7528",
    daysAgo: (n: number) => `${n}\u5929\u524d`, health: "\u5065\u5eb7\u5ea6", details: "\u67e5\u770b\u72b6\u6001\u4e0e\u5173\u6ce8\u8bf4\u660e",
    healthBasis: "\u5f53\u524d\u4fdd\u5b58\u7684\u5065\u5eb7\u8bc4\u5206\uff0c\u4e0d\u4ee3\u8868\u672c\u6b21\u5df2\u91cd\u65b0\u8bc4\u4f30\u3002",
    recentBasis: "\u53d6\u5f53\u524d\u53ef\u89c1\u3001\u5df2\u5b9e\u9645\u53d1\u751f\u7684\u6700\u8fd1\u4e00\u6b21\u8ddf\u8fdb\uff0c\u6309\u5317\u4eac\u65f6\u95f4\u65e5\u5386\u8ba1\u7b97\u3002",
    noRecordBasis: "\u5f53\u524d\u53ef\u89c1\u8303\u56f4\u5185\u6682\u65e0\u6709\u6548\u8054\u7cfb\u8bb0\u5f55\u3002",
    noAdditional: "\u6682\u65e0\u53ef\u5c55\u793a\u7684\u5176\u4ed6\u5173\u6ce8\u63d0\u793a\u3002",
    statusBasis: "\u5ba2\u6237\u4e1a\u52a1\u72b6\u6001\u7531\u5f53\u524d\u53ef\u8bfb\u7684\u5546\u673a\u3001\u5408\u540c\u4e0e\u9879\u76ee\u4e8b\u5b9e\u6d3e\u751f\u3002",
  },
  "en-US": {
    recent: "Last contact", today: "Today", yesterday: "Yesterday", noRecord: "No record", unavailable: "Unavailable",
    daysAgo: (n: number) => `${n} days ago`, health: "Health", details: "View status and attention details",
    healthBasis: "The stored health score; it has not been recalculated for this page view.",
    recentBasis: "The latest visible activity that actually occurred, using the Beijing business calendar.",
    noRecordBasis: "No effective contact record in the current visible scope.",
    noAdditional: "No additional attention details available.",
    statusBasis: "Customer status is derived from readable opportunity, contract and project facts.",
  },
};
