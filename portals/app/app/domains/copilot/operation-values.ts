import type { AppSession } from "../../(app)/lib/session";
import { getAuthzStore } from "../../authz/store";
import { readOperationLookup } from "./operation-lookup";

export const operationNumber = (value: string | undefined): number | null => value !== undefined && /^\d+(?:\.\d+)?$/.test(value) && Number.isFinite(Number(value)) && Number(value) <= Number.MAX_SAFE_INTEGER ? Number(value) : null;
export const operationText = (value: string | undefined): string | null => !value || /^(?:\u6e05\u7a7a|\u7559\u7a7a|\u7f6e\u7a7a|empty|blank)$/i.test(value) ? null : value;
export function operationDay(value: string | undefined): Date | null | undefined {
  const text = operationText(value);
  if (text === null) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return undefined;
  const date = new Date(text);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === text ? date : undefined;
}
export async function operationMember(s: AppSession, reference: string): Promise<string | null> {
  if (/^(?:\u6211|\u672c\u4eba|me|myself)$/i.test(reference)) return s.user.sub;
  const rows = await getAuthzStore().listMembers(s.workspaceId);
  const matches = rows.filter(row => row.status === "active" && (row.sub === reference || row.displayName === reference));
  return matches.length === 1 ? matches[0]!.sub : null;
}
export async function operationAccount(s: AppSession, reference: string): Promise<string | null> {
  const read = await readOperationLookup(s, { kind: "account", term: reference });
  return read.ok && read.result.state === "found" ? read.result.record.id : null;
}
