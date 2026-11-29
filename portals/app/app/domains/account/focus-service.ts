import { can } from "../../authz/decide";
import type { DataScope } from "../../authz/scope";
import type { AccountRecord } from "./store";
import { fail, ok, violation, type RuleResult } from "../shared/result";
import { listAccounts, type AccountContext } from "./service";

export async function readGlobalFocusAccounts(ctx: AccountContext): Promise<RuleResult<AccountRecord[]>> {
  if (!can(ctx.holder, ctx.entitlement, "planning.target.view", "data").allowed)
    return fail(violation("permission_denied", "focus roster denied"));
  const accounts = await listAccounts(ctx);
  if (!accounts.ok) return accounts;
  const selected = new Set(await ctx.store.listFocusAccountIds(ctx.workspaceId));
  return ok(accounts.value.filter(a=>selected.has(a.id)));
}

/** A membership edit never changes any plan, contribution, action or tier. */
export async function changeGlobalFocusAccounts(ctx: AccountContext & { scope: DataScope }, ids: readonly string[], active: boolean): Promise<RuleResult<boolean>> {
  if (ctx.scope.kind !== "workspace" || !can(ctx.holder, ctx.entitlement, "planning.target.update", "data").allowed)
    return fail(violation("permission_denied", "focus roster maintenance denied"));
  if (typeof active !== "boolean" || !Array.isArray(ids) || !ids.length || ids.length > 200 || ids.some(id=>typeof id !== "string" || !id))
    return fail(violation("invalid_input", "select customers"));
  const visible = await listAccounts(ctx);
  if (!visible.ok) return visible;
  const allowed = new Set(visible.value.map(a=>a.id));
  if (ids.some(id=>!allowed.has(id))) return fail(violation("account_unknown", "customer unavailable"));
  await ctx.store.setFocusAccounts(ctx.workspaceId, [...new Set(ids)], active);
  return ok(true);
}
