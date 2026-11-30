"use server";

import { revalidatePath } from "next/cache";
import { resolveAppSession } from "../lib/session";
import { createAccount, getAccountDetail } from "../../domains/account/service";

export async function leadContacts(accountId: string): Promise<{ ok: boolean; error?: string; contacts?: { id: string; name: string; title: string | null }[] }> {
  const session = await resolveAppSession();
  if (!session) return { ok: false, error: "not_authenticated" };
  try {
    const result = await getAccountDetail({ workspaceId: session.workspaceId, sub: session.user.sub,
      holder: session.authz, entitlement: session.entitlement, store: session.stores.account() }, accountId);
    if (!result.ok) return { ok: false, error: result.violations[0]?.code ?? "denied" };
    return { ok: true, contacts: result.value.contacts.filter(c => c.status === "active").map(c => ({ id: c.id, name: c.name, title: c.title })) };
  } catch { return { ok: false, error: "save_failed" }; }
}

/** Explicit customer creation, separate from the subsequent lead save. */
export async function createLeadCustomer(input: { name: string; creditCode: string | null }): Promise<{ ok: boolean; error?: string; account?: { id: string; name: string } }> {
  const session = await resolveAppSession();
  if (!session) return { ok: false, error: "not_authenticated" };
  try {
    const result = await createAccount({ workspaceId: session.workspaceId, sub: session.user.sub,
      holder: session.authz, entitlement: session.entitlement, store: session.stores.account() }, {
      name: input.name, creditCode: input.creditCode, region: null, province: null, industryId: null, segmentId: null,
      customerTypeId: null, customerSizeId: null, customerNatureId: null, website: null, employeeCount: null,
    });
    if (!result.ok) return { ok: false, error: result.violations[0]?.code ?? "denied" };
    for (const path of ["/account", "/lead"]) revalidatePath(path);
    return { ok: true, account: { id: result.value.id, name: result.value.name } };
  } catch { return { ok: false, error: "save_failed" }; }
}
