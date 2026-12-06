import { resolveFreshAppSession, type AppSession } from "../../(app)/lib/session";
import { visitContext } from "../../api/visits/context";
import type { VisitContext } from "../account/visit-service";
import type { VisitStore } from "../account/visit-store";
import type { FieldStore } from "../account/field-store";
import { getCopilotStore, getVisitAdviceReportStore } from "../shared/registry";
import type { CopilotStore } from "./store";
import type { VisitAdviceReportStore } from "./visit-advice-store";
import type { VisitAdviceContext } from "./visit-advice-service";

/** Server-owned adapters only. Callers cannot inject workspace/actor authority. */
export interface VisitTaskDependencies {
  visits?: VisitStore;
  field?: FieldStore;
  reports?: VisitAdviceReportStore;
  copilot?: CopilotStore;
  members?: VisitContext["members"];
  refresh?: () => Promise<AppSession | null>;
}
export function visitTaskContext(session: AppSession, deps: VisitTaskDependencies = {}): VisitContext {
  const context = visitContext(session);
  return { ...context, store: deps.visits ?? context.store, fieldStore: deps.field ?? context.fieldStore, members: deps.members ?? context.members };
}
export function visitTaskAdviceContext(session: AppSession, deps: VisitTaskDependencies = {}): VisitAdviceContext {
  const reports = deps.reports ?? getVisitAdviceReportStore();
  const context: VisitAdviceContext = { ...visitTaskContext(session, deps), copilotStore: deps.copilot ?? getCopilotStore(), reportStore: reports,
    tenantId: session.user.activeOrg ?? "", scope: session.scope };
  // Persistent business reports always re-resolve the authenticated session.
  // The in-memory domain harness retains its existing no-refresh behavior.
  if (reports.persisted || deps.refresh) context.refresh = async () => {
    const fresh = await (deps.refresh ?? resolveFreshAppSession)();
    if (!fresh || fresh.workspaceId !== session.workspaceId || fresh.user.sub !== session.user.sub || fresh.user.activeOrg !== session.user.activeOrg) return null;
    return visitTaskAdviceContext(fresh, deps);
  };
  return context;
}
