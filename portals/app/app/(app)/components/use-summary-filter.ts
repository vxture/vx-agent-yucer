"use client";

import { usePathname, useSearchParams } from "next/navigation";

/** Native history keeps in-memory filtering local and supports back/forward. */
export function useSummaryFilter() {
  const params = useSearchParams(), pathname = usePathname();
  const value = params.get("summary") ?? "all";
  const select = (next: string) => {
    const query = new URLSearchParams(params);
    if (next === "all" || next === value) query.delete("summary");
    else query.set("summary", next);
    query.delete("status");
    query.delete("sel");
    query.delete("product");
    const search = query.toString();
    const destination = search ? pathname + "?" + search : pathname;
    window.history.replaceState(null, "", destination);
  };
  return { value, select };
}
