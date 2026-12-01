export const ACCOUNT_OPPORTUNITY_COPY = {
  "zh-CN": {
    title: "\u5ba2\u6237\u5546\u673a", close: "\u5173\u95ed", retry: "\u91cd\u65b0\u8bfb\u53d6",
    unavailable: "\u5546\u673a\u6682\u4e0d\u53ef\u67e5\u770b", loading: "\u6b63\u5728\u8bfb\u53d6\u5546\u673a",
    empty: "\u6682\u65e0\u5546\u673a", ended: "\u5df2\u7ed3\u675f", open: "\u8fdb\u884c\u4e2d",
    basis: "\u4ec5\u7edf\u8ba1\u5f53\u524d\u53ef\u89c1\u3001\u76f4\u63a5\u5173\u8054\u8be5\u5ba2\u6237\u7684\u5546\u673a\uff1b\u5168\u90e8\u5305\u542b\u5df2\u6210\u4ea4\u3001\u4e22\u5355\u548c\u653e\u5f03\u7684\u5386\u53f2\u5546\u673a\u3002",
    total: (n: number) => `\u5171 ${n}`,
    summary: (open: number, total: number) => `\u8fdb\u884c\u4e2d ${open}\uff0c\u5171 ${total} \u4e2a\u5546\u673a\uff0c\u67e5\u770b\u660e\u7ec6`,
    status: { open: "\u8fdb\u884c\u4e2d", won: "\u5df2\u6210\u4ea4", lost: "\u5df2\u4e22\u5355", abandoned: "\u5df2\u653e\u5f03" },
  },
  "en-US": {
    title: "Customer opportunities", close: "Close", retry: "Retry",
    unavailable: "Opportunities unavailable", loading: "Loading opportunities",
    empty: "No opportunities", ended: "Closed", open: "In progress",
    basis: "Only visible opportunities directly linked to this customer are counted. The total includes won, lost and abandoned opportunities.",
    total: (n: number) => `${n} total`,
    summary: (open: number, total: number) => `${open} in progress, ${total} total opportunities, view details`,
    status: { open: "In progress", won: "Won", lost: "Lost", abandoned: "Abandoned" },
  },
};
