export const WORKSPACE_VIEWS = ["analysis", "discovery", "strategy", "progress", "business"] as const;
// Legacy steps remain valid deep-link actions, not another navigation level.
export const WORKSPACE_STEPS = ["prepare", "feedback", "history", "plan"] as const;
export type WorkspaceStep = (typeof WORKSPACE_STEPS)[number];
export type WorkspaceView = (typeof WORKSPACE_VIEWS)[number];
export type DealWorkspaceLocation = { view: WorkspaceView; step: WorkspaceStep | null };

type Query = { view?: string | string[]; step?: string | string[] };
type ViewInput = WorkspaceView | "plan" | "competition";
const HASH_VIEWS: Readonly<Record<string, WorkspaceView>> = {
  reasons: "discovery", "deal-solution": "discovery",
  process: "strategy", "buying-roles-panel": "strategy", competition: "strategy",
  progress: "progress", "deal-commitments": "progress", "deal-visits": "progress", comms: "progress", "deal-feedback": "progress",
  "deal-roster": "business", "deal-history": "business", "deal-handoff": "business", "deal-terms": "business",
  verdict: "analysis", "deal-review": "analysis",
};
const HASH_ALIASES: Readonly<Record<string, string>> = { quote: "deal-roster", "change-history": "deal-commitments" };
const STEP_ANCHORS: Readonly<Partial<Record<WorkspaceStep, string>>> = { prepare: "deal-visits", history: "comms", plan: "progress" };

/** Normalize old links to real content, not only a destination view. */
export function normalizedDealWorkspaceAnchor(hash: string): string | null {
  let key: string;
  try { key = decodeURIComponent(hash.replace(/^#/, "")); }
  catch { return null; }
  if (Object.hasOwn(HASH_ALIASES, key)) key = HASH_ALIASES[key]!;
  return Object.hasOwn(HASH_VIEWS, key) ? key : null;
}

export function dealWorkspaceHashTarget(hash: string): DealWorkspaceLocation | null {
  const key = normalizedDealWorkspaceAnchor(hash);
  const view = key ? HASH_VIEWS[key] : null;
  return view ? { view, step: key === "deal-feedback" ? "feedback" : null } : null;
}

export function resolveDealWorkspace(query: Query, hash = ""): DealWorkspaceLocation {
  const target = dealWorkspaceHashTarget(hash);
  if (target) return target;
  if (query.view === "plan") return { view: "progress", step: "plan" };
  if (query.view === "competition") return { view: "strategy", step: null };
  const view = WORKSPACE_VIEWS.includes(query.view as WorkspaceView) ? query.view as WorkspaceView : "analysis";
  const step = view === "progress" && WORKSPACE_STEPS.includes(query.step as WorkspaceStep) ? query.step as WorkspaceStep : null;
  return { view, step };
}

function queryFromSearch(search: string): Query {
  const params = new URLSearchParams(search);
  const value = (key: string) => {
    const values = params.getAll(key);
    return values.length > 1 ? values : values[0];
  };
  return { view: value("view"), step: value("step") };
}

/** Repeated routing values stay invalid, matching server searchParams. */
export function dealWorkspaceFromLocation(search: string, hash = ""): DealWorkspaceLocation {
  return resolveDealWorkspace(queryFromSearch(search), hash);
}

/** A legacy workflow URL reveals a section or an explicit editing action. */
export function dealWorkspaceAnchorFromLocation(search: string, hash = ""): string | null {
  const anchor = normalizedDealWorkspaceAnchor(hash);
  if (anchor) return anchor;
  const query = queryFromSearch(search);
  if (query.view === "plan") return "progress";
  if (query.view === "competition") return "competition";
  const location = resolveDealWorkspace(query);
  return location.step ? STEP_ANCHORS[location.step] ?? (location.step === "feedback" ? "deal-feedback" : null) : null;
}

export function dealWorkspaceHref(
  id: string,
  view: ViewInput,
  step?: WorkspaceStep | null,
  search = "",
): string {
  const query = new URLSearchParams(search);
  query.delete("view");
  query.delete("step");
  const nextView = view === "plan" ? "progress" : view === "competition" ? "strategy" : view;
  if (nextView !== "analysis") query.set("view", nextView);
  // Feedback is an explicit editor action. Normal section navigation has no step.
  if (nextView === "progress" && step === "feedback") query.set("step", "feedback");
  const anchor = view === "plan" ? "progress" : view === "competition" ? "competition" : nextView === "progress" && step ? STEP_ANCHORS[step] : null;
  const suffix = query.toString();
  return `/pipeline/${encodeURIComponent(id)}${suffix ? `?${suffix}` : ""}${anchor ? `#${anchor}` : ""}`;
}
