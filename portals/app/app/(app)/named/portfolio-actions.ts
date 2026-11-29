"use server";
import { revalidatePath } from "next/cache";
import { resolveAppSession } from "../lib/session";
import { changeGlobalFocusAccounts } from "../../domains/account/focus-service";

export async function setGlobalFocusAccounts(ids: readonly string[], active: boolean) {
  const session = await resolveAppSession();
  if (!session) return {ok:false as const};
  try {
    const result = await changeGlobalFocusAccounts({workspaceId:session.workspaceId,sub:session.user.sub,holder:session.authz,entitlement:session.entitlement,scope:session.scope,store:session.stores.account()},ids,active);
    if (!result.ok) return {ok:false as const};
    revalidatePath("/", "layout");
    return {ok:true as const};
  } catch { return {ok:false as const}; }
}
