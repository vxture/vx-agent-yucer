import { namedOperationIntent, targetOperation } from "./named-operation";
export const DELIVERY_OPERATIONS = {
  "contract.edit": targetOperation("contract", "delivery.contract.upsert", ["name", "totalAmount", "currency", "termStart", "termEnd", "noticeDays", "status", "signedAt"], []),
  "contract.line": targetOperation("contract", "delivery.contract.upsert", ["productRef", "quantity", "unitPrice", "termEnd"], ["productRef", "quantity", "unitPrice"]),
  "contract.line_remove": targetOperation("contract", "delivery.contract.upsert", ["productRef"], ["productRef"]),
  "contract.delete": targetOperation("contract", "delivery.contract.upsert", [], []),
  "project.edit": targetOperation("project", "delivery.project.upsert", ["name", "managerName", "contractAmount", "currency", "endsAt", "engagementType"], []),
  "project.cancel": targetOperation("project", "delivery.project.upsert", [], []),
  "milestone.edit": targetOperation("milestone", "delivery.milestone.upsert", ["projectRef", "name", "dueAt", "status", "acceptedAt", "acceptedBy", "completedAt", "reason"], ["projectRef"]),
  "milestone.delete": targetOperation("milestone", "delivery.milestone.upsert", ["projectRef"], ["projectRef"]),
  "instalment.transition": targetOperation("instalment", "delivery.revenue.upsert", ["projectRef", "status", "actualAmount", "occurredAt"], ["projectRef", "status"]),
  "instalment.delete": targetOperation("instalment", "delivery.revenue.upsert", ["projectRef"], ["projectRef"]),
  "renewal.prepare": targetOperation("contract", "delivery.contract.view", [], []),
  "contract.renew": targetOperation("contract", "delivery.contract.renew", ["contractNo", "name", "termStart", "termEnd", "totalAmount"], ["contractNo", "name", "termStart", "termEnd", "totalAmount"]),
  "contract.renewal_outcome": targetOperation("contract", "delivery.contract.renew", ["eventType", "reason"], ["eventType", "reason"]),
} as const;
const phrases = {"\u7eed\u8ba2\u5408\u540c":"contract.renew", "\u8ba4\u5b9a\u5408\u540c\u7eed\u7ea6\u7ed3\u679c":"contract.renewal_outcome","\u8c03\u6574\u5408\u540c\u6761\u76ee": "contract.line", "\u5220\u9664\u5408\u540c\u6761\u76ee": "contract.line_remove", "\u5220\u9664\u5408\u540c": "contract.delete", "\u53d6\u6d88\u4ea4\u4ed8\u9879\u76ee": "project.cancel", "\u5220\u9664\u91cc\u7a0b\u7891": "milestone.delete", "\u66f4\u65b0\u56de\u6b3e\u72b6\u6001": "instalment.transition", "\u5220\u9664\u56de\u6b3e\u8ba1\u5212": "instalment.delete", "\u51c6\u5907\u5408\u540c\u7eed\u7ea6": "renewal.prepare"} as const;
const edits = {"\u5408\u540c": ["contract.edit", {"\u540d\u79f0": "name", "\u91d1\u989d": "totalAmount", "\u5e01\u79cd": "currency", "\u5f00\u59cb\u65e5\u671f": "termStart", "\u7ed3\u675f\u65e5\u671f": "termEnd", "\u901a\u77e5\u5929\u6570": "noticeDays", "\u72b6\u6001": "status", "\u7b7e\u7ea6\u65e5\u671f": "signedAt"}], "\u4ea4\u4ed8\u9879\u76ee": ["project.edit", {"\u540d\u79f0": "name", "\u8d1f\u8d23\u4eba": "managerName", "\u5408\u540c\u91d1\u989d": "contractAmount", "\u5e01\u79cd": "currency", "\u7ed3\u675f\u65e5\u671f": "endsAt", "\u4ea4\u4ed8\u7c7b\u578b": "engagementType"}], "\u91cc\u7a0b\u7891": ["milestone.edit", {"\u540d\u79f0": "name", "\u8ba1\u5212\u65e5\u671f": "dueAt", "\u72b6\u6001": "status", "\u9a8c\u6536\u65e5\u671f": "acceptedAt"}]} as const;
export const deliveryOperationIntent = (text: string, perform: boolean) => namedOperationIntent(text,perform,DELIVERY_OPERATIONS,phrases,edits);
