import { namedOperationIntent, targetOperation } from "./named-operation";
import { ACCOUNT_PROFILE_FIELDS } from "./account-profile";
export const FIELD_OPERATIONS = {
  "account.profile": targetOperation("account", "account.upsert", ACCOUNT_PROFILE_FIELDS, []),
  "account.edit": targetOperation("account", "account.upsert", ["name", "website", "creditCode", "province", "region", "employeeCount"], []),
  "account.parent": targetOperation("account", "account.upsert", ["companyName"], ["companyName"]),
  "account.assign": targetOperation("account", "account.upsert", ["ownerName"], ["ownerName"]),
  "account.collaborator_add": targetOperation("account", "account.collaborator.manage", ["ownerName"], ["ownerName"]),
  "account.collaborator_remove": targetOperation("account", "account.collaborator.manage", ["ownerName"], ["ownerName"]),
  "account.health": targetOperation("account", "account.upsert", [], []),
  "account.plan_close": targetOperation("account", "account.upsert", ["period", "reason"], ["period", "reason"]),
  "account.plan_reopen": targetOperation("account", "account.upsert", ["period"], ["period"]),
  "account.delete": targetOperation("account", "account.upsert", [], []),
  "contact.edit": targetOperation("contact", "account.contact.upsert", ["companyName", "name", "title", "department", "email", "mobile", "wechat", "status"], ["companyName"]),
  "contact.link": targetOperation("account", "account.contact.upsert", ["personRef"], ["personRef"]),
  "contact.unlink": targetOperation("account", "account.contact.upsert", ["personRef"], ["personRef"]),
  "opportunity.edit": targetOperation("opportunity", "pipeline.opportunity.update", ["name", "requirement", "amount", "expectedCloseAt", "probability", "ownerName", "customerBudget"], []),
  "opportunity.category": targetOperation("opportunity", "pipeline.forecast.categorize", ["forecastCategory", "reason"], ["forecastCategory"]),
  "opportunity.stage": targetOperation("opportunity", "pipeline.opportunity.advance", ["stage", "reason", "reasonCode", "reopen"], ["stage"]),
  "opportunity.abandon": targetOperation("opportunity", "pipeline.opportunity.abandon", ["reasonCode", "note"], ["reasonCode"]),
  "buying_role.set": targetOperation("opportunity", "account.contact.upsert", ["personRef", "buyingRole", "influence", "stance"], ["personRef", "buyingRole"]),
  "buying_role.remove": targetOperation("opportunity", "account.contact.upsert", ["personRef"], ["personRef"]),
  "evidence.record": targetOperation("opportunity", "pipeline.evidence.record", ["slot", "statement", "interactionId"], ["slot", "statement"]),
  "competition.record": targetOperation("opportunity", "pipeline.competition.record", ["competitor", "present", "isIncumbent", "interactionId"], ["competitor"]),
  "criterion.save": targetOperation("opportunity", "pipeline.competition.record", ["statement", "shapedBy", "fit", "fitNote"], ["statement"]),
  "interaction.record": targetOperation("account", "account.interaction.record", ["rawNote", "occurredAt", "channel", "direction"], ["rawNote", "occurredAt", "channel"]),
  "commitment.arrange": targetOperation("account", "account.commitment.upsert", ["statement", "dueAt", "direction", "personRef"], ["statement", "dueAt", "direction"]),
  "commitment.outcome": targetOperation("account", "account.commitment.settle", ["commitmentRef", "status", "interactionId", "reason", "occurredAt"], ["commitmentRef", "status"]),
  "visit.edit": targetOperation("visit", "account.interaction.record", ["location", "plannedAt", "durationMinutes"], []),
  "visit.confirm": targetOperation("visit", "account.interaction.record", [], []),
  "visit.feedback": targetOperation("visit", "account.interaction.record", ["rawNote", "occurredAt", "channel", "personRef"], ["rawNote", "occurredAt", "channel", "personRef"]),
  "visit.action": targetOperation("visit", "account.interaction.record", ["statement", "ownerName", "dueAt"], ["statement", "ownerName", "dueAt"]),
  "visit.action_result": targetOperation("visit", "account.interaction.record", ["actionRef", "result", "occurredAt"], ["actionRef", "result", "occurredAt"]),
  "quote.line": targetOperation("opportunity", "pipeline.opportunity.update", ["productRef", "quantity", "unitPrice"], ["productRef", "quantity", "unitPrice"]),
  "quote.approve": targetOperation("opportunity", "pipeline.discount.approve", ["productRef", "reason"], ["productRef", "reason"]),
} as const;
const phrases = {"\u5ba2\u6237\u8bbe\u7f6e\u4e0a\u7ea7": "account.parent", "\u8f6c\u79fb\u5ba2\u6237": "account.assign", "\u6dfb\u52a0\u5ba2\u6237\u534f\u4f5c\u8005": "account.collaborator_add", "\u79fb\u9664\u5ba2\u6237\u534f\u4f5c\u8005": "account.collaborator_remove", "\u91cd\u7b97\u5ba2\u6237\u5065\u5eb7\u5ea6": "account.health", "\u5173\u95ed\u5ba2\u6237\u7ecf\u8425\u8ba1\u5212": "account.plan_close", "\u91cd\u5f00\u5ba2\u6237\u7ecf\u8425\u8ba1\u5212": "account.plan_reopen", "\u5220\u9664\u5ba2\u6237": "account.delete", "\u5173\u8054\u5df2\u6709\u8054\u7cfb\u4eba": "contact.link", "\u89e3\u9664\u8054\u7cfb\u4eba\u4efb\u804c": "contact.unlink", "\u8c03\u6574\u5546\u673a\u9884\u6d4b\u7c7b\u522b": "opportunity.category", "\u63a8\u8fdb\u5546\u673a": "opportunity.stage", "\u653e\u5f03\u5546\u673a": "opportunity.abandon", "\u8bbe\u7f6e\u91c7\u8d2d\u89d2\u8272": "buying_role.set", "\u79fb\u9664\u91c7\u8d2d\u89d2\u8272": "buying_role.remove", "\u767b\u8bb0\u5546\u673a\u8bc1\u636e": "evidence.record", "\u767b\u8bb0\u5546\u673a\u7ade\u4e89": "competition.record", "\u767b\u8bb0\u51b3\u7b56\u6807\u51c6": "criterion.save", "\u8bb0\u5f55\u5ba2\u6237\u8ddf\u8fdb": "interaction.record", "\u767b\u8bb0\u5ba2\u6237\u7ea6\u5b9a": "commitment.arrange", "\u8ba4\u5b9a\u5ba2\u6237\u7ea6\u5b9a": "commitment.outcome", "\u786e\u8ba4\u62dc\u8bbf\u8ba1\u5212": "visit.confirm", "\u8bb0\u5f55\u62dc\u8bbf\u53cd\u9988": "visit.feedback", "\u5b89\u6392\u62dc\u8bbf\u884c\u52a8": "visit.action", "\u8bb0\u5f55\u62dc\u8bbf\u884c\u52a8\u7ed3\u679c": "visit.action_result", "\u8c03\u6574\u62a5\u4ef7\u6761\u76ee": "quote.line", "\u6279\u51c6\u62a5\u4ef7\u6298\u6263": "quote.approve"} as const;
const edits = {"\u5ba2\u6237": ["account.edit", {"\u540d\u79f0": "name", "\u5b98\u7f51": "website", "\u4fe1\u7528\u4ee3\u7801": "creditCode", "\u7701\u4efd": "province", "\u533a\u57df": "region", "\u5458\u5de5\u4eba\u6570": "employeeCount"}], "\u8054\u7cfb\u4eba": ["contact.edit", {"\u59d3\u540d": "name", "\u804c\u52a1": "title", "\u90e8\u95e8": "department", "\u90ae\u7bb1": "email", "\u624b\u673a": "mobile", "\u5fae\u4fe1": "wechat", "\u72b6\u6001": "status"}], "\u5546\u673a": ["opportunity.edit", {"\u540d\u79f0": "name", "\u9700\u6c42": "requirement", "\u91d1\u989d": "amount", "\u9884\u8ba1\u6210\u4ea4\u65e5\u671f": "expectedCloseAt", "\u6982\u7387": "probability", "\u8d1f\u8d23\u4eba": "ownerName", "\u5ba2\u6237\u9884\u7b97": "customerBudget"}], "\u62dc\u8bbf": ["visit.edit", {"\u5730\u70b9": "location", "\u8ba1\u5212\u65f6\u95f4": "plannedAt", "\u65f6\u957f": "durationMinutes"}]} as const;
export const fieldOperationIntent = (text: string, perform: boolean) => namedOperationIntent(text,perform,FIELD_OPERATIONS,phrases,edits);
