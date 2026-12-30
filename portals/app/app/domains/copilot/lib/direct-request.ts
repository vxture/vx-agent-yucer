import { creationFields, directBusinessIntent } from "./direct-creation";
import { currentAccountReference } from "./account-profile";
import type { TaskObject } from "./task-contract";

/** The same native defaults for the conversation, task endpoint and sidebar. */
export interface DirectStartRequest { action: "start"; requestId: string; text: string; fields?: Record<string, string>; target?: { kind: "account"; id: string } }
export function directStartRequest(text: string, requestId: string, page?: TaskObject | null, supplied?: Record<string, string>): DirectStartRequest | null {
  const intent = directBusinessIntent(text);
  if (!intent) return null;
  const module = intent.module, fields = { ...supplied };
  if (intent.businessOperation || intent.catalogUpdate) return { action: "start", requestId, text,
    ...(intent.businessOperation?.key === "account.profile" && currentAccountReference(intent.businessOperation.originalTarget) && page?.kind === "account" ? { target: { kind: "account" as const, id: page.id } } : {}) };
  if (["milestone", "instalment"].includes(module) && page?.kind === "project" && !Object.hasOwn(fields, "projectId")) fields.projectId = page.id;
  if (module === "execution" && page?.kind === "campaign" && !Object.hasOwn(fields, "campaignId")) fields.campaignId = page.id;
  if (["visit", "contract", "project"].includes(module) && page?.kind === "opportunity" && !Object.hasOwn(fields, "opportunityId") && !Object.hasOwn(fields, "accountId") && !creationFields(module, text).companyName) fields.opportunityId = page.id;
  if (["contact", "opportunity", "visit", "contract", "project", "instalment"].includes(module) && page?.kind === "account" && !Object.hasOwn(fields, "accountId") && !(module === "instalment" && (fields.projectId || creationFields(module, text).projectRef))) fields.accountId = page.id;
  return { action: "start", requestId, text, ...(Object.keys(fields).length ? { fields } : {}) };
}
