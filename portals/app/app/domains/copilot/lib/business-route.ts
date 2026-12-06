import { reconPageHref } from "./recon-form";

/** Registered business pages, shared by tool navigation and execution results.
 * Product has no detail route; its readable destination is the catalog. */
export function businessPageHref(
  module: string,
  id?: string,
  options: { create?: boolean; year?: unknown } = {},
): string | null {
  const key = id === undefined ? undefined : encodeURIComponent(id);
  if(module==="visit_report")return null;
  if(module==="visit")return key?`/copilot?visit=${key}`:"/copilot";
  if(module==="contract")return "/account";
  if(module==="project")return key?`/delivery?project=${key}`:options.create?"/delivery/project":"/delivery";
  if(module==="instalment")return options.create?"/collection/instalment":"/collection";
  const recon = reconPageHref(module, key, !!options.create);
  if (recon) return recon;
  const route = ({
    account: "/account",
    opportunity: "/pipeline",
    strategy: "/strategy",
    segment: "/segment",
    product: "/catalog",
    solution: "/solution",
    sales_plan: "/planning",
  } as Record<string, string>)[module];
  if (!route) return null;
  if (options.create) return `${route}/new`;
  if (module === "solution") return key ? `${route}?solution=${key}` : route;
  if (module === "product") return route;
  if (module === "sales_plan")
    return /^\d{4}$/.test(String(options.year ?? ""))
      ? `${route}?year=${options.year}` : route;
  return key ? `${route}/${key}` : route;
}
