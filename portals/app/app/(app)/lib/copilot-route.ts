export type CopilotRoute = "workspace" | "visit" | "legacy" | "today" | "other";

/** One ordering for the page and shell: a formal visit owns its conversation. */
export function copilotRoute(pathname: string, query: { get(key: string): string | null }): CopilotRoute {
  if (pathname === "/copilot/today") return "today";
  if (pathname !== "/copilot") return "other";
  if (query.get("view") === "judgements") return "today";
  if (query.get("visit")) return "visit";
  if (query.get("view") === "proposals" || ["account", "opportunity", "thread", "ask", "mode"].some(key => !!query.get(key))) return "legacy";
  return "workspace";
}
