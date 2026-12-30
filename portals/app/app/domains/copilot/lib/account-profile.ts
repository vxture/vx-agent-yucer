export const ACCOUNT_PROFILE_FIELDS = ["name", "website", "creditCode", "province", "region", "employeeCount", "tier", "period", "targetAmount", "contactCadenceDays", "execCadenceDays"] as const;
const labels: Record<string, string> = { \u540d\u79f0: "name", \u5b98\u7f51: "website", \u4fe1\u7528\u4ee3\u7801: "creditCode", \u7701\u4efd: "province", \u533a\u57df: "region", \u5458\u5de5\u4eba\u6570: "employeeCount", \u7ea7\u522b: "tier", \u5ba2\u6237\u7ea7\u522b: "tier", \u5468\u671f: "period", \u7ecf\u8425\u76ee\u6807\u91d1\u989d: "targetAmount", \u56de\u8bbf\u5929\u6570: "contactCadenceDays", \u6267\u884c\u5929\u6570: "execCadenceDays" };
export const currentAccountReference = (value: string) => /^(?:\u5f53\u524d|\u8fd9\u4e2a|\u8fd9\u5bb6|\u672c\u5ba2\u6237|\u6b64\u5ba2\u6237|current|this)$/i.test(value);

/** One named customer, with every supplied field represented. Never truncate a
 * second clause into the first field's value or execute quoted/advice text. */
export function accountProfileIntent(input: string, perform: boolean) {
  const match = /^(?:\u628a|\u5c06)?(?:(\u5f53\u524d|\u8fd9\u4e2a|\u8fd9\u5bb6)\u5ba2\u6237|\u5ba2\u6237\s*(.+?))\s*\u7684\s*([\s\S]+)$/.exec(input);
  if (!match) return null;
  const target = (match[1] ?? match[2]!).trim(), fields: Record<string, string> = {};
  if (!target || target.length > 255 || /[,;?\uff1f\n]|\u7136\u540e|\u540c\u65f6|\band\b/i.test(target)) return null;
  for (const clause of match[3]!.replace(/[\u3002.!]+$/, "").split(/[,;\uff0c\uff1b\n]/)) {
    const pair = /^(?:\u5e76|\u5e76\u4e14)?\s*(.+?)\s*(?:\u4fee\u6539\u4e3a|\u586b\u5199\u4e3a|\u8865\u5145\u4e3a|\u66f4\u65b0\u4e3a|\u6539\u4e3a|\u6539\u6210|\u8bbe\u4e3a|\u586b\u5165|\u586b\u5199)\s*([\s\S]*)$/.exec(clause.trim());
    const field = pair && labels[pair[1]!.trim()];
    if (!pair || !field || Object.hasOwn(fields, field) || !pair[2]!.trim()) return null;
    const value = pair[2]!.trim();
    if (/\u7136\u540e|\u540c\u65f6|\u4e0d\u8981|\u65b0\u589e|\u5220\u9664|\u53d1\u5e03|\band\b|\bthen\b/i.test(value)) return null;
    fields[field] = value;
  }
  const keys = Object.keys(fields);
  if (!keys.length || keys.length === 1 && !fields.tier && !currentAccountReference(target)) return null;
  return { module: "account" as const, perform,
    businessOperation: { key: "account.profile" as const, originalTarget: target, fields: keys },
    fields: { ...fields, targetRef: target } };
}
