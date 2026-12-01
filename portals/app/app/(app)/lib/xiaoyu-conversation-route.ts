import { routePageContext } from "../../domains/copilot/lib/page-context";
import { PAGE_SURFACES } from "../../domains/copilot/lib/page-surfaces";
import { UUID } from "../../domains/copilot/lib/task-contract";
import { activeDomainFromPath } from "./functional-domains";
import { copilotRoute } from "./copilot-route";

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
