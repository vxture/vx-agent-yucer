"use client";

import { createContext, useContext, type ReactNode } from "react";

// Presentation state only. Server authorization remains mandatory for writes.
const SurfaceReady = createContext(true);

export function SessionSurface({ ready, children }: { readonly ready: boolean; readonly children: ReactNode }) {
  return <SurfaceReady.Provider value={ready}>{children}</SurfaceReady.Provider>;
}

export function useSessionSurfaceReady(): boolean {
  return useContext(SurfaceReady);
}
