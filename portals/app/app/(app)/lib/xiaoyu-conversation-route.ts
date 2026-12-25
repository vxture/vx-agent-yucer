import { isInstalmentCreationPage } from "./instalment-creation";
import { isMilestoneCreationPage } from "./milestone-creation";
import { isProjectCreationPage } from "./project-creation";
import { isExecutionCreationPage } from "./execution-creation";
import { routePageContext } from "../../domains/copilot/lib/page-context";
import { PAGE_SURFACES } from "../../domains/copilot/lib/page-surfaces";
import { UUID } from "../../domains/copilot/lib/task-contract";
import { activeDomainFromPath } from "./functional-domains";
import { copilotRoute } from "./copilot-route";

const taskBindings = ["task", "form", "xyTask", "xyForm"] as const;
/** Starting a conversation never reuses a former task's editable form key. */
export function withoutConversationTask(pathname: string, search = ""): string {
  const params = new URLSearchParams(search);
  for (const key of taskBindings) params.delete(key);
  return `${pathname}${params.size ? `?${params}` : ""}`;
}
/** Display metadata only. Ordinary business modules keep their own pointers;
 * changing tasks on a bound native form opens the task without rebinding it. */
export function conversationSelectionHref(pathname: string, search: string, id: string): string | null {
  if (!UUID.test(id)) return null;
  const route = conversationRoute(pathname, search);
  if (route.scope.startsWith("visit:")) return null;
  if (pathname.replace(/\/$/, "") === "/copilot" && copilotRoute("/copilot", new URLSearchParams(search)) === "workspace") {
    if (route.explicit && route.taskId === id.toLowerCase()) return null;
    const params = new URLSearchParams(search);
    for (const key of taskBindings) params.delete(key);
    params.set("task", id.toLowerCase());
    return `${pathname}?${params}`;
  }
  return route.explicit && route.taskId !== id.toLowerCase() ? `/copilot?task=${encodeURIComponent(id.toLowerCase())}` : null;
}

export interface ConversationRoute {
  readonly scope: string;
  readonly taskId: string | null;
  readonly explicit: boolean;
}

const formKey = /^[a-zA-Z0-9_-]{1,64}$/;
function one(params: URLSearchParams, key: string): string | null {
  const values = params.getAll(key);
  return values.length === 1 ? values[0]! : null;
}
function uuid(params: URLSearchParams, key: string): string | null {
  const value = one(params, key);
  return value && UUID.test(value) ? value.toLowerCase() : null;
}

/** Display routing only. A task pointer never establishes read/write authority.
 * Explicit editor links use their task without replacing the module's default. */
export function conversationRoute(path: string, search = ""): ConversationRoute {
  const pathname = path.length > 1 ? path.replace(/\/$/, "") : path;
  const params = new URLSearchParams(search);
  const page = routePageContext(pathname, search);
  let scope: string = page?.module ?? "global";
  if (/^\/domain\/[^/]+$/.test(pathname)) {
    const domain = activeDomainFromPath(pathname);
    if (domain) scope = `domain:${domain}`;
  }
  if (isInstalmentCreationPage(pathname, params)) return { scope: `instalment:new:${uuid(params, "project") ?? "none"}:${uuid(params, "account") ?? "none"}`, taskId: null, explicit: false };
  if (isMilestoneCreationPage(pathname, params)) return { scope: `milestone:new:${uuid(params, "project") ?? "none"}`, taskId: null, explicit: false };
  if (isProjectCreationPage(pathname, params)) return { scope: `project:new:${uuid(params, "account") ?? "none"}`, taskId:null, explicit:false };
  if (isExecutionCreationPage(pathname, params)) return { scope: `execution:new:${uuid(params, "campaign") ?? "none"}`, taskId: null, explicit: false };
  if (pathname === "/campaign/create" && !["no", "id", "xyTask", "xyForm"].some(k => params.has(k))) return { scope: "campaign:new", taskId: null, explicit: false };
  if (pathname === "/account/contract/new") return { scope: `contract:new:${uuid(params, "account") ?? "none"}`, taskId: null, explicit: false };
  if (pathname === "/account/visit/new") {
    return { scope: `visit:new:${uuid(params, "account") ?? "none"}:${uuid(params, "opportunity") ?? "none"}`, taskId: null, explicit: false };
  }
  const scene = copilotRoute(pathname, params);
  if (scene === "visit") {
    const visit = uuid(params, "visit");
    if (visit) scope = `visit:${visit}`;
    else if (one(params, "visit") === "new") {
      scope = `visit:new:${uuid(params, "account") ?? "none"}:${uuid(params, "opportunity") ?? "none"}`;
    }
    return { scope, taskId: null, explicit: false };
  }
  if (pathname === "/copilot" && scene === "workspace") {
    const taskId = uuid(params, "task"), form = one(params, "form");
    const validForm = !params.has("form") || (form !== null && formKey.test(form));
    if (taskId && validForm) return { scope, taskId, explicit: true };
  }
  const native = PAGE_SURFACES.find(surface => surface.route === page?.surface && surface.form !== null);
  if (native) {
    const nativeModule = native.form === "sales_plan" ? "planning" : native.form === "execution" ? "campaign" : native.form;
    const taskId = uuid(params, "xyTask"), key = one(params, "xyForm");
    if (nativeModule === page?.module && taskId && key && formKey.test(key)) return { scope, taskId, explicit: true };
  }
  return { scope, taskId: null, explicit: false };
}
