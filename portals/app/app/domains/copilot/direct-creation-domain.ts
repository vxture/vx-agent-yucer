import { writeBusinessOperation, readBusinessOperationResult } from "./business-operation-domain";
import { writeCatalogUpdate } from "./catalog-update-domain";
import { isSettlementCreation } from "./lib/settlement-creation";
import { writeSettlementCreation, readSettlementCreationResult } from "./settlement-creation-domain";
import { isSalesCreation } from "./lib/sales-creation";
import { writeSalesCreation, readSalesCreationResult } from "./sales-creation-domain";
import { can } from "../../authz/decide";
import type { AppSession } from "../../(app)/lib/session";
import { createAccount, getAccountDetail, listAccounts } from "../account/service";
import { createLead, listLeads } from "../signal/service";
import { getStrategyStore } from "../shared/registry";
import { getPrismaClient } from "../../lib/db";
import { lockKey } from "../shared/allocate";
import type { CreationResult, DirectCreation } from "./lib/direct-creation";
import { writeReferenceCreation, readReferenceCreationResult } from "./reference-creation-domain";

function base(session: AppSession) {
  return { workspaceId: session.workspaceId, sub: session.user.sub, holder: session.authz, entitlement: session.entitlement };
}
function result(kind: "account" | "lead", row: { id: string; name?: string; subject?: string | null; companyName?: string; accountNo?: string; leadNo?: string }): CreationResult {
  return { kind, id: row.id, name: row.name ?? row.subject ?? row.companyName ?? "", number: row.accountNo ?? row.leadNo ?? "", href: kind === "account" ? `/account/${row.id}` : `/lead?focus=${row.id}` };
}
const sameName = (a: string, b: string) => a.normalize("NFKC").trim().toLowerCase() === b.normalize("NFKC").trim().toLowerCase();

/** The same registered services used by native forms own all business writes.
 * Caller owns the transaction that also appends the durable request result. */
export async function writeDirectCreation(session: AppSession, state: DirectCreation): Promise<{ result: CreationResult; existing?: boolean } | { issue: string; field?: string; candidates?: CreationResult[] }> {
  if (state.businessOperation) return writeBusinessOperation(session, state);
  if (state.catalogUpdate) return writeCatalogUpdate(session, state);
  if (isSettlementCreation(state.module)) return writeSettlementCreation(session, state);
  if (isSalesCreation(state.module)) return writeSalesCreation(session, state);
  if (state.module !== "account" && state.module !== "lead") return writeReferenceCreation(session, state);
  const ctx = base(session), f = state.fields;
  if (state.module === "account") {
    const db = await getPrismaClient();
    // Share the native allocation lock so concurrent form/dialogue requests
    // cannot both pass the known-customer check before account numbering.
    await db.$executeRaw`SELECT pg_advisory_xact_lock(${lockKey("account_no")}::int, hashtext(${session.workspaceId})::int)`;
    const context = { ...ctx, store: session.stores.account(), strategy: getStrategyStore() };
    const known = await listAccounts(context);
    if (!known.ok) throw Error("creation_denied");
    const matches = known.value.filter(row => sameName(row.name, f.name!) || !!f.creditCode && row.creditCode === f.creditCode);
    if (matches.length > 1) return { issue: "creation_ambiguous_customer", field: "name", candidates: matches.slice(0, 20).map(row => result("account", row)) };
    if (matches[0]) return { result: result("account", matches[0]), existing: true };
    const saved = await createAccount(context, { name: f.name!, region: f.region || null, province: f.province || null,
      industryId: f.industryId || null, segmentId: f.segmentId || null, customerTypeId: f.customerTypeId || null,
      customerSizeId: f.customerSizeId || null, customerNatureId: f.customerNatureId || null,
      creditCode: f.creditCode || null, website: f.website || null, employeeCount: f.employeeCount ? Number(f.employeeCount) : null });
    if (!saved.ok) return { issue: saved.violations[0]?.code ?? "creation_refused", field: saved.violations[0]?.field };
    return { result: result("account", saved.value) };
  }
  const accounts = can(ctx.holder, ctx.entitlement, "account.view", "data").allowed
    ? await listAccounts({ ...ctx, store: session.stores.account() }) : null;
  const matches = accounts?.ok ? accounts.value.filter(row => sameName(row.name, f.companyName!)) : [];
  // Customer association is optional for a lead. An ambiguous existing name
  // must not block recording an otherwise explicit, usable buyer demand.
  const saved = await createLead({ ...ctx, store: session.stores.signal(), accounts: session.stores.account() }, {
    companyName: f.companyName!, subject: f.subject!, summary: f.summary || null, contactName: f.contactName || null,
    nextFollowUpOn: f.nextFollowUpOn || null, accountId: matches.length === 1 ? matches[0]!.id : null, contactId: null, ownerSub: null,
  });
  if (!saved.ok) return { issue: saved.violations[0]?.code ?? "creation_refused", field: saved.violations[0]?.field };
  return { result: result("lead", saved.value) };
}

export async function readDirectCreationResult(session: AppSession, receipt: CreationResult): Promise<CreationResult | null> {
  if (receipt.operation || receipt.kind === "strategy") return readBusinessOperationResult(session, receipt);
  if (receipt.removed) {
    const action = receipt.kind === "product" ? "catalog.product.view" : receipt.kind === "solution" ? "catalog.solution.view" : receipt.kind === "segment" ? "strategy.segment.view" : null;
    return action && session.entitlement.workspace_id === session.workspaceId && can(session.authz, session.entitlement, action, "data").allowed ? receipt : null;
  }
  if (isSettlementCreation(receipt.kind)) return readSettlementCreationResult(session, receipt);
  if (isSalesCreation(receipt.kind)) return readSalesCreationResult(session, receipt);
  if (receipt.kind !== "account" && receipt.kind !== "lead") return readReferenceCreationResult(session, receipt);
  const ctx = base(session);
  if (receipt.kind === "account") {
    const row = await getAccountDetail({ ...ctx, store: session.stores.account() }, receipt.id);
    return row.ok ? { ...receipt, name: row.value.account.name, number: row.value.account.accountNo } : null;
  }
  const rows = await listLeads({ ...ctx, store: session.stores.signal() });
  const row = rows.ok ? rows.value.find(row => row.id === receipt.id) : null;
  return row ? { ...receipt, name: row.subject || row.companyName, number: row.leadNo } : null;
}
