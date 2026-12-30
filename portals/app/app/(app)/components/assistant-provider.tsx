import type { ReactNode } from "react";
import { resolveAppSession } from "../lib/session";
import { memberDelegationView } from "../../domains/copilot/member-delegation";
import { AssistantModeProvider } from "./assistant-mode";

export async function AssistantProvider({ children }: { readonly children: ReactNode }) {
  const session = await resolveAppSession();
  if (!session) return null;
  const delegation = await memberDelegationView({ workspaceId: session.workspaceId, sub: session.user.sub, holder: session.authz, entitlement: session.entitlement }).catch(() => null);
  return <AssistantModeProvider key={`${session.workspaceId}:${session.user.sub}`} delegation={delegation ?? undefined}>
    {children}
  </AssistantModeProvider>;
}
