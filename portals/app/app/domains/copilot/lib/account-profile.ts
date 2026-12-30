export const ACCOUNT_PROFILE_FIELDS = ["name", "website", "creditCode", "province", "region", "employeeCount", "tier", "period", "targetAmount", "contactCadenceDays", "execCadenceDays"] as const;
const labels: Record<string, string> = { \u540d\u79f0: "name", \u5b98\u7f51: "website", \u4fe1\u7528\u4ee3\u7801: "creditCode", \u7701\u4efd: "province", \u533a\u57df: "region", \u5458\u5de5\u4eba\u6570: "employeeCount", \u7ea7\u522b: "tier", \u5ba2\u6237\u7ea7\u522b: "tier", \u5468\u671f: "period", \u7ecf\u8425\u76ee\u6807\u91d1\u989d: "targetAmount", \u56de\u8bbf\u5929\u6570: "contactCadenceDays", \u6267\u884c\u5929\u6570: "execCadenceDays" };
export const currentAccountReference = (value: string) => /^(?:\u5f53\u524d|\u8fd9\u4e2a|\u8fd9\u5bb6|\u672c\u5ba2\u6237|\u6b64\u5ba2\u6237|current|this)$/i.test(value);

/** Parse each bounded clause once, instead of backtracking over the full input. */
function profileClause(input: string) {
  let clause = input.trim();
  if (clause.startsWith("\u5e76\u4e14")) clause = clause.slice(2).trimStart();
  else if (clause.startsWith("\u5e76")) clause = clause.slice(1).trimStart();
  const verb = /\u4fee\u6539\u4e3a|\u586b\u5199\u4e3a|\u8865\u5145\u4e3a|\u66f4\u65b0\u4e3a|\u6539\u4e3a|\u6539\u6210|\u8bbe\u4e3a|\u586b\u5165|\u586b\u5199/.exec(clause);
  if (!verb) return null;
  const label = clause.slice(0, verb.index).trim();
  const field = Object.hasOwn(labels, label) ? labels[label] : undefined;
  const value = clause.slice(verb.index + verb[0].length).trim();
  if (!field || !value || /\u7136\u540e|\u540c\u65f6|\u4e0d\u8981|\u65b0\u589e|\u5220\u9664|\u53d1\u5e03|\band\b|\bthen\b/i.test(value)) return null;
  return { field, value };
}
function profileTarget(input: string) {
  let subject = input.trim();
  if (subject.startsWith("\u628a") || subject.startsWith("\u5c06")) subject = subject.slice(1).trimStart();
  if (["\u5f53\u524d\u5ba2\u6237", "\u8fd9\u4e2a\u5ba2\u6237", "\u8fd9\u5bb6\u5ba2\u6237"].includes(subject)) return subject.slice(0, -2);
  if (subject.startsWith("\u5ba2\u6237")) return subject.slice(2).trim();
  return "";
}
export function accountProfileIntent(input: string, perform: boolean) {
  const boundary = input.indexOf("\u7684");
  if (boundary < 0) return null;
  const target = profileTarget(input.slice(0, boundary));
  if (!target || target.length > 255 || /[,;?\uff1f\n]|\u7136\u540e|\u540c\u65f6|\band\b/i.test(target)) return null;
  let content = input.slice(boundary + 1).trim();
  while (content.length && "\u3002.!".includes(content.at(-1)!)) content = content.slice(0, -1);
  const fields: Record<string, string> = {};
  for (const clause of content.split(/[,;\uff0c\uff1b\n]/)) {
    const pair = profileClause(clause);
    if (!pair || Object.hasOwn(fields, pair.field)) return null;
    fields[pair.field] = pair.value;
  }
  const keys = Object.keys(fields);
  const hasPlan = keys.some(key => ["period", "targetAmount", "contactCadenceDays", "execCadenceDays"].includes(key));
  if (hasPlan && !["strategic", "\u6218\u7565\u7ea7"].includes(fields.tier ?? "")) return null;

  if (!keys.length || keys.length === 1 && !fields.tier && !currentAccountReference(target)) return null;
  return { module: "account" as const, perform,
    businessOperation: { key: "account.profile" as const, originalTarget: target, fields: keys },
    fields: { ...fields, targetRef: target } };
}
