export const WORKSPACE_VIEWS = ["analysis", "discovery", "plan", "competition", "progress", "business"] as const;
export const WORKSPACE_STEPS = ["prepare", "feedback", "history"] as const;
export type WorkspaceStep = (typeof WORKSPACE_STEPS)[number];
export type WorkspaceView = (typeof WORKSPACE_VIEWS)[number];
export type DealWorkspaceLocation = { view: WorkspaceView; step: WorkspaceStep };

type Query = { view?: string | string[]; step?: string | string[] };
const HASH_VIEWS: Readonly<Record<string, DealWorkspaceLocation>> = {
  reasons: { view: "discovery", step: "prepare" },
  process: { view: "discovery", step: "prepare" },
  "buying-roles-panel": { view: "discovery", step: "prepare" },
  progress: { view: "plan", step: "prepare" },
  "deal-commitments": { view: "plan", step: "prepare" },
  competition: { view: "competition", step: "prepare" },
  comms: { view: "progress", step: "history" },
  "deal-roster": { view: "business", step: "prepare" },
  "deal-history": { view: "business", step: "prepare" },
  verdict: { view: "analysis", step: "prepare" },
  "deal-review": { view: "analysis", step: "prepare" },
};
const HASH_ALIASES: Readonly<Record<string, string>> = { quote: "deal-roster", "change-history": "deal-commitments" };

/** Normalize legacy links to the actual content anchor, not only its view. */
export function normalizedDealWorkspaceAnchor(hash: string): string | null {
  let key: string;
  try { key = decodeURIComponent(hash.replace(/^#/, "")); }
  catch { return null; }
  if (Object.hasOwn(HASH_ALIASES, key)) key = HASH_ALIASES[key]!;
  return Object.hasOwn(HASH_VIEWS, key) ? key : null;
}

/** Old evidence and action links still open the business section they name. */
export function dealWorkspaceHashTarget(hash: string): DealWorkspaceLocation | null {
  const key = normalizedDealWorkspaceAnchor(hash);
  const target = key ? HASH_VIEWS[key] : null;
  return target ? { ...target } : null;
}

export function resolveDealWorkspace(query: Query, hash = ""): DealWorkspaceLocation {
  const target = dealWorkspaceHashTarget(hash);
  if (target) return target;
  const view = WORKSPACE_VIEWS.includes(query.view as WorkspaceView) ? query.view as WorkspaceView : "analysis";
  const step = WORKSPACE_STEPS.includes(query.step as WorkspaceStep) ? query.step as WorkspaceStep : "prepare";
  // The former first progress step now has its own main navigation item.
  return { view: view === "progress" && query.step === "plan" ? "plan" : view, step };
}

/** Keep repeated routing values invalid, matching server searchParams. */
export function dealWorkspaceFromLocation(search: string, hash = ""): DealWorkspaceLocation {
  const params = new URLSearchParams(search);
  const value = (key: string) => {
    const values = params.getAll(key);
    return values.length > 1 ? values : values[0];
  };
  return resolveDealWorkspace({ view: value("view"), step: value("step") }, hash);
}

export function dealWorkspaceHref(
  id: string,
  view: WorkspaceView,
  step: WorkspaceStep | "plan" = "plan",
  search = "",
): string {
  const query = new URLSearchParams(search);
  query.delete("view");
  query.delete("step");
  const nextView = view === "progress" && step === "plan" ? "plan" : view;
  if (nextView !== "analysis") query.set("view", nextView);
  if (nextView === "progress") query.set("step", WORKSPACE_STEPS.includes(step as WorkspaceStep) ? step : "prepare");
  const suffix = query.toString();
  return `/pipeline/${encodeURIComponent(id)}${suffix ? `?${suffix}` : ""}`;
}
