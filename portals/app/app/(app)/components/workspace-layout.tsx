"use client";

import { createContext, useContext, useRef, type ReactNode } from "react";
import { ContentWidthContainer, ContentWidthProvider, ShellSidebarFrame } from "@vxture/design-system";
import type { ContentWidth } from "../lib/content-width";
import styles from "./workspace-insets.module.css";
import { useDockSize } from "./use-dock-size";

const Context = createContext<{ readonly width: ContentWidth; readonly leftOpen: boolean } | null>(null);

export function WorkspaceLayoutProvider({ width, leftOpen, children }: {
  readonly width: ContentWidth;
  readonly leftOpen: boolean;
  readonly children: ReactNode;
}) {
  return <ContentWidthProvider value={width}><Context.Provider value={{ width, leftOpen }}>{children}</Context.Provider></ContentWidthProvider>;
}

function useWorkspaceLayout() {
  const value = useContext(Context);
  if (!value) throw new Error("WorkspaceLayoutProvider is required");
  return value;
}

/** One DS container for lists, forms, details and administration.
 * The permanent top clearance sits OUTSIDE the scrolling viewport.
 * A canvas owns its internal scroll regions and end clearance instead.
 */
export function WorkspaceContent({ children, canvas = false }: {
  readonly children: ReactNode;
  readonly canvas?: boolean;
}) {
  return <div className={`${styles.contentPane} vx-page-viewport`} data-workspace-content={canvas ? "canvas" : "page"}>
    <div className={canvas ? styles.canvasViewport : styles.contentScroll} data-workspace-scroll={canvas ? undefined : "content"}>
      <ContentWidthContainer gutter="page" blockInset="none"
        className={`${styles.contentContainer} ${canvas ? styles.canvasContainer : ""}`}>
        {children}
      </ContentWidthContainer>
    </div>
  </div>;
}

/** Dossiers can use the DS compact sidebar or the wider detail composition.
 * Hiding a pane preserves local editors, scroll state and unsaved changes.
 */
export function WorkspaceSidebar({ children, size = "compact" }: { readonly children: ReactNode; readonly size?: "compact" | "detail" }) {
  const { leftOpen } = useWorkspaceLayout();
  const frame = useRef<HTMLDivElement>(null);
  useDockSize(frame);
  return <div ref={frame} role="complementary" className={styles.leftPane} aria-hidden={!leftOpen} inert={!leftOpen} data-workspace-left data-sidebar-size={size} data-pane-open={leftOpen}>
    <ShellSidebarFrame mode="expanded" className={styles.leftDock}>
      <div className={styles.leftScroll} data-workspace-scroll="left">{children}</div>
    </ShellSidebarFrame>
  </div>;
}
