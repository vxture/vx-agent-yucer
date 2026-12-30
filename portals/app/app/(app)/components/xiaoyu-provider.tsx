"use client";

import { stageBasicLookup } from "../lib/basic-lookup";
import { isLookupPage } from "../../domains/copilot/lib/basic-lookup";
import { stageInstalmentCreation } from "../lib/instalment-creation";
import { stageMilestoneCreation } from "../lib/milestone-creation";

import { stageProjectCreation } from "../lib/project-creation";
import { stageContractCreation } from "../lib/contract-creation";
import { stageSolutionCreation } from "../lib/solution-creation";
import { stageSegmentCreation } from "../lib/segment-creation";
import { stageCustomerCreation, stageCustomerEnrichment } from "../lib/customer-creation";
import { stageExecutionCreation } from "../lib/execution-creation";
import { stageCampaignCreation } from "../lib/campaign-creation";
import { stageVisitCreation } from "../lib/visit-creation";
import { stageOpportunityCreation } from "../lib/opportunity-creation";
import { stageProductCreation } from "../lib/product-creation";
import { stageContactCreation } from "../lib/contact-creation";
import { stageLeadCreation } from "../lib/lead-creation";

import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { XiaoyuClient, pointerKey, workspaceHref, type XiaoyuState } from "../lib/xiaoyu-client";
import { XiaoyuConversationSessions } from "../lib/xiaoyu-conversation-sessions";
import { conversationRoute, conversationSelectionHref, withoutConversationTask } from "../lib/xiaoyu-conversation-route";
import { routePageContext } from "../../domains/copilot/lib/page-context";
import { UUID } from "../../domains/copilot/lib/task-contract";
import { XiaoyuExecutionProvider } from "./xiaoyu-execution-provider";
import { XiaoyuCatalogProvider } from "./use-xiaoyu-catalog";

const Context = createContext<XiaoyuClient | null>(null);
interface ContinuityControls {
  carried: boolean;
  scope: string;
  carry: () => void;
  returnToBoard: () => void;
  clearCarry: () => void;
  newTask: () => void;
  selectTask: (id: string) => void;
}
const ContinuityContext = createContext<ContinuityControls | null>(null);
export function useXiaoyuContinuity() { return useContext(ContinuityContext); }
export function XiaoyuProvider({ workspaceId, actorSub, enabled: permitted, children }: {
  readonly workspaceId: string; readonly actorSub: string; readonly enabled: boolean; readonly children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname(), search = useSearchParams().toString();
  const enabled = permitted && !isLookupPage(pathname, new URLSearchParams(search));
  const visible = useRef<XiaoyuClient | null>(null);
  const [selectionRevision, setSelectionRevision] = useState(0);
  const [sessions] = useState(() => new XiaoyuConversationSessions({
    create: (remember, open, selected, conversationScope) => {
      const client = new XiaoyuClient((path, init) => fetch(path, init), remember, {
        sync: async () => {
          if (visible.current !== client) return;
          const pending: Promise<void>[] = [];
          window.dispatchEvent(new CustomEvent("xiaoyu:sync-forms", {detail: pending}));
          await Promise.all(pending);
          return pending.length > 0;
        },
        lookup: text => {
          if (visible.current !== client) return false;
          router.push(stageBasicLookup(`${workspaceId}:${actorSub}`, text)); return true;
        },
        createCustomer: text => {
          if (visible.current !== client) return false;
          router.push(stageCustomerCreation(`${workspaceId}:${actorSub}`, text));
          return true;
        },
        createInstalment: (text, projectId, accountId) => {
          if (visible.current !== client) return false;
          router.push(stageInstalmentCreation(`${workspaceId}:${actorSub}`, text, projectId, accountId)); return true;
        },
        createMilestone: (text, projectId) => {
          if (visible.current !== client) return false;
          router.push(stageMilestoneCreation(`${workspaceId}:${actorSub}`, text, projectId)); return true;
        },
        createProject: (text, accountId, opportunityId) => {
          if (visible.current !== client) return false;
          router.push(stageProjectCreation(`${workspaceId}:${actorSub}`, text, accountId, opportunityId)); return true;
        },
        createContract: (text, accountId, opportunityId) => {
          if (visible.current !== client) return false;
          router.push(stageContractCreation(`${workspaceId}:${actorSub}`, text, accountId, opportunityId)); return true;
        },
        createSolution: text => {
          if (visible.current !== client) return false;
          router.push(stageSolutionCreation(`${workspaceId}:${actorSub}`, text)); return true;
        },
        createSegment:text=>{
          if(visible.current!==client)return false;
          router.push(stageSegmentCreation(`${workspaceId}:${actorSub}`,text));return true;
        },
        createExecution: (text, campaignId) => {
          if (visible.current !== client) return false;
          router.push(stageExecutionCreation(`${workspaceId}:${actorSub}`, text, campaignId));
          return true;
        },
        createCampaign: text => {
          if (visible.current !== client) return false;
          router.push(stageCampaignCreation(`${workspaceId}:${actorSub}`, text));
          return true;
        },
        createVisit: (text, accountId, opportunityId) => {
          if (visible.current !== client) return false;
          router.push(stageVisitCreation(`${workspaceId}:${actorSub}`, text, accountId, opportunityId));
          return true;
        },
        createOpportunity: (text, accountId) => {
          if (visible.current !== client) return false;
          router.push(stageOpportunityCreation(`${workspaceId}:${actorSub}`, text, accountId));
          return true;
        },
        createProduct: text => {
          if (visible.current !== client) return false;
          router.push(stageProductCreation(`${workspaceId}:${actorSub}`, text));
          return true;
        },
        createContact: (text, accountId) => {
          if (visible.current !== client) return false;
          router.push(stageContactCreation(`${workspaceId}:${actorSub}`, text, accountId));
          return true;
        },
        createLead: text => {
          if (visible.current !== client) return false;
          router.push(stageLeadCreation(`${workspaceId}:${actorSub}`, text));
          return true;
        },
        editCustomer: (id, text) => {
          if (visible.current !== client) return false;
          router.push(stageCustomerEnrichment(`${workspaceId}:${actorSub}`, id, text));
          return true;
        },
        open: href => { if (visible.current === client) open(href); },
        selected,
      }, {
        read: () => { try { return sessionStorage.getItem(`${pointerKey(workspaceId, actorSub, conversationScope)}:creation`); } catch { return null; } },
        write: id => { try { const key = `${pointerKey(workspaceId, actorSub, conversationScope)}:creation`; if (id) sessionStorage.setItem(key, id); else sessionStorage.removeItem(key); } catch { /* Only an opaque request pointer is stored. */ } },
      });
      return client;
    },
    readPointer: scope => {
      try {
        const key = pointerKey(workspaceId, actorSub, scope);
        let id = sessionStorage.getItem(key);
        // The old workspace-wide pointer belongs only to the general workspace.
        // Never infer a business module from a task's title or linked objects.
        if (id === null && scope === "copilot") {
          const legacy = pointerKey(workspaceId, actorSub);
          id = sessionStorage.getItem(legacy);
          sessionStorage.removeItem(legacy);
          if (id && UUID.test(id)) sessionStorage.setItem(key, id);
        }
        return id && UUID.test(id) ? id : null;
      } catch { return null; }
    },
    writePointer: (scope, id) => {
      try {
        const key = pointerKey(workspaceId, actorSub, scope);
        if (id && UUID.test(id)) sessionStorage.setItem(key, id);
        else sessionStorage.removeItem(key);
      } catch { /* Private content is never written to browser storage. */ }
    },
    open: href => { window.dispatchEvent(new Event("xiaoyu:refresh-forms")); router.push(href); },
    selected: id => {
      const href = conversationSelectionHref(window.location.pathname, window.location.search, id);
      if (href) router.replace(`${href}${window.location.hash}`, { scroll: false });
    },
  }));
  // Resolve explicit task links only on navigation. Selecting a different task
  // from history must not immediately reapply the URL on a client update.
  const route = useMemo(() => conversationRoute(pathname, search), [pathname, search]);
  const session = useMemo(() => sessions.get(route), [route, sessions, selectionRevision, enabled]);
  const client = session.client;
  visible.current = enabled ? client : null;
  useLayoutEffect(() => () => sessions.suspendAll(), [enabled, sessions]);
  useLayoutEffect(() => {
    if (!enabled) return;
    client.setPageContext(routePageContext(pathname, search));
    void sessions.activate(session, route.scope);
    return () => sessions.deactivate(session);
  }, [client, enabled, session, sessions, selectionRevision, route.scope]);
  useEffect(() => {
    if (!enabled) return;
    const refresh = () => { if (document.visibilityState === "visible") void visible.current?.refresh(); };
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void visible.current?.refresh(false); }, 30000);
    const beforeUnload = (event: BeforeUnloadEvent) => { if (sessions.hasUnsaved()) event.preventDefault(); };
    window.addEventListener("beforeunload", beforeUnload);
    return () => { window.removeEventListener("focus", refresh); window.clearInterval(timer); window.removeEventListener("beforeunload", beforeUnload); };
  }, [enabled, sessions]);
  useEffect(() => { if (enabled) client.setPageContext(routePageContext(pathname, search)); }, [client, enabled, pathname, search]);
  const state = useSyncExternalStore(client.subscribe, client.getSnapshot, client.getSnapshot);
  useLayoutEffect(() => {
    const carriedId = sessions.carriedTaskId();
    if (!carriedId) return;
    if ((route.explicit && route.taskId !== carriedId) ||
      (!state.loading && state.bundle && state.bundle.task.id !== carriedId && !route.scope.startsWith("visit:")) ||
      (!state.loading && state.error && !state.bundle && !state.recoveryTaskId && !route.scope.startsWith("visit:"))) {
      sessions.clearCarry(); setSelectionRevision(value => value + 1);
    }
  }, [route, sessions, state.loading, state.bundle?.task.id, state.recoveryTaskId, state.error]);
  const continuity: ContinuityControls = {
    carried: !!sessions.carriedTaskId() && sessions.carriedTaskId() === (state.bundle?.task.id ?? state.direct?.taskId),
    scope: route.scope,
    carry: () => { if (sessions.carry(session)) setSelectionRevision(value => value + 1); },
    clearCarry: () => { sessions.clearCarry(); setSelectionRevision(value => value + 1); },
    selectTask: id => {
      if (sessions.carriedTaskId()) {
        sessions.deactivate(session); sessions.clearCarry(); setSelectionRevision(value => value + 1); router.push(workspaceHref(id));
      } else void client.select(id);
    },
    newTask: () => {
      const location = `${window.location.pathname}${window.location.search}`;
      const currentLocation = () => location === `${window.location.pathname}${window.location.search}`;
      void sessions.newTask(session, route.scope, currentLocation).then(destination => {
        if (!destination || !currentLocation() || !sessions.isForeground(destination) || visible.current !== client) return;
        const href = withoutConversationTask(pathname, search);
        if (href !== `${pathname}${search ? `?${search}` : ""}`) router.replace(`${href}${window.location.hash}`, { scroll: false });
        else setSelectionRevision(value => value + 1);
      });
    },
    returnToBoard: () => {
      sessions.deactivate(session); sessions.clearCarry(); setSelectionRevision(value => value + 1);
      if (route.explicit) {
        const params = new URLSearchParams(search);
        for (const key of ["task", "form", "xyTask", "xyForm"]) params.delete(key);
        router.push(`${pathname}${params.size ? `?${params}` : ""}`);
      }
    },
  };
  useEffect(() => {
    if (!enabled || !state.bundle || !state.inputDirty || state.busy || state.loading || state.pending || client.getSnapshot().inputSaving) return;
    const timer = window.setTimeout(() => { void client.persistInput(); }, 750);
    return () => window.clearTimeout(timer);
  }, [client, enabled, state.bundle?.task.id, state.input, state.inputDirty, state.busy, state.loading, state.pending]);
  // Only the conversation client changes on module navigation. Keep the entire
  // business-page subtree mounted, including form inputs and list filters.
  return <Context.Provider value={enabled ? client : null}><ContinuityContext.Provider value={enabled ? continuity : null}><XiaoyuCatalogProvider><XiaoyuExecutionProvider client={enabled ? client : null}>{children}</XiaoyuExecutionProvider></XiaoyuCatalogProvider></ContinuityContext.Provider></Context.Provider>;
}
export function useOptionalXiaoyuClient() { return useContext(Context); }
const emptySubscribe = () => () => {};
const emptySnapshot = () => null;
function visibleState(state: XiaoyuState): XiaoyuState {
  return state.loading || state.revalidating ? {...state, tasks: [], bundle: null, recoveryTaskId: null, notes: "", input: "", pending: null, creation: null, forkPending: null, error: state.loading ? null : state.error} : state;
}
export function useOptionalXiaoyu() {
  const client = useContext(Context);
  const state = useSyncExternalStore(client?.subscribe ?? emptySubscribe, client?.getSnapshot ?? emptySnapshot, emptySnapshot);
  return state ? visibleState(state) : null;
}
export function useXiaoyu() {
  const client = useContext(Context);
  if (!client) throw new Error("xiaoyu_not_available");
  const state = useSyncExternalStore(client.subscribe, client.getSnapshot, client.getSnapshot);
  return { client, ...visibleState(state) };
}
