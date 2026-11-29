"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";

type PageToolsRequest = { readonly path: string; readonly tool: "lead-routing"; readonly subjectId?: string };
type Visibility = {
  readonly open: () => void;
  readonly close: () => void;
  readonly isOpen: boolean;
  readonly pageToolsRequest: PageToolsRequest | null;
  readonly openPageTools: (tool: PageToolsRequest["tool"], subjectId?: string) => void;
};
const Context = createContext<Visibility | null>(null);

/** Shared shell state reaches both the page and its parallel-route tools. */
export function AssistantVisibilityProvider({ children, ...value }: {
  readonly children: ReactNode;
  readonly open: () => void;
  readonly close: () => void;
  readonly isOpen: boolean;
}) {
  const pathname = usePathname();
  const [pageToolsRequest, setRequest] = useState<PageToolsRequest | null>(null);
  useEffect(() => { setRequest(previous => previous?.path === pathname ? previous : null); }, [pathname]);
  return <Context.Provider value={{ ...value, pageToolsRequest,
    openPageTools: (tool, subjectId) => { setRequest({ path: pathname, tool, subjectId }); value.open(); },
  }}>{children}</Context.Provider>;
}

export function useAssistantVisibility() {
  const value = useContext(Context);
  if (!value) throw new Error("AssistantVisibilityProvider is required");
  return value;
}
