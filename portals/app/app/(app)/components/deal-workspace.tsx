"use client";

import { useCallback, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Button, Icon, NativeSelect, Tabs, TabsContent, TabsTrigger } from "@vxture/design-ui";
import { TabsList } from "./business-controls";
import { DealCommandSummary } from "./deal-command-summary";
import { SectionHeader } from "./help-section";
import { DealContentCard } from "./deal-content-section";
import { useLocale } from "../lib/i18n/provider";
import {
  dealWorkspaceAnchorFromLocation, dealWorkspaceFromLocation, dealWorkspaceHashTarget, dealWorkspaceHref, normalizedDealWorkspaceAnchor,
  WORKSPACE_VIEWS, type DealWorkspaceLocation, type WorkspaceStep, type WorkspaceView,
} from "../lib/deal-workspace";
import styles from "./deal-workspace.module.css";

const COPY = {
  "zh-CN": {
    views: "\u5546\u673a\u4f5c\u6218\u677f\u5757",
    analysis: "\u5546\u673a\u603b\u89c8", discovery: "\u9700\u6c42\u65b9\u6848", strategy: "\u51b3\u7b56\u7b56\u7565",
    progress: "\u63a8\u8fdb\u534f\u540c", business: "\u5546\u52a1\u4ea4\u63a5",
    record: "\u8bb0\u5f55\u8ddf\u8fdb", collapse: "\u6536\u8d77\uff08\u4fdd\u7559\u8349\u7a3f\uff09",
  },
  "en-US": {
    views: "Opportunity workspace sections",
    analysis: "Opportunity overview", discovery: "Needs and solution", strategy: "Decision strategy",
    progress: "Progress and collaboration", business: "Commercial handoff",
    record: "Record follow-up", collapse: "Collapse (keep draft)",
  },
} as const;

type Selection = DealWorkspaceLocation & { hash: string; scroll: "none" | "top" | "target" };

// Mount a section on its first visit, then keep its unsaved editors mounted.
// Native history changes the working context without another server render.
export function DealWorkspace({ opportunityId, initialView, initialStep, summary, children, discovery, strategy, progress, feedback, business, canRecord }: {
  readonly opportunityId: string;
  readonly initialView: WorkspaceView;
  readonly initialStep: WorkspaceStep | null;
  readonly summary: Omit<ComponentProps<typeof DealCommandSummary>, "navigation">;
  readonly children: ReactNode;
  readonly discovery: ReactNode;
  readonly strategy: ReactNode;
  readonly progress: ReactNode;
  readonly feedback: ReactNode;
  readonly business: ReactNode;
  readonly canRecord: boolean;
}) {
  const text = COPY[useLocale()];
  const root = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<Selection>({ view: initialView, step: initialStep, hash: "", scroll: "none" });
  const [visited, setVisited] = useState<ReadonlySet<WorkspaceView>>(() => new Set([initialView]));
  const [feedbackOpen, setFeedbackOpen] = useState(initialView === "progress" && initialStep === "feedback");
  const activate = useCallback((next: Selection) => {
    setVisited(previous => previous.has(next.view) ? previous : new Set([...previous, next.view]));
    setFeedbackOpen(next.view === "progress" && next.step === "feedback");
    setSelection(next);
  }, []);

  useEffect(() => {
    const read = () => {
      const next = dealWorkspaceFromLocation(window.location.search, window.location.hash);
      const anchor = dealWorkspaceAnchorFromLocation(window.location.search, window.location.hash);
      const hash = anchor ? `#${anchor}` : window.location.hash;
      const href = `${dealWorkspaceHref(opportunityId, next.view, next.step === "feedback" ? "feedback" : undefined, window.location.search)}${hash}`;
      if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== href) window.history.replaceState(null, "", href);
      activate({ ...next, hash, scroll: hash ? "target" : "none" });
    };
    const followHash = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!anchor || anchor.hasAttribute("download") || (anchor.target && anchor.target !== "_self")) return;
      const target = new URL(anchor.href, window.location.href);
      if (target.origin !== window.location.origin || target.pathname !== window.location.pathname) return;
      const next = dealWorkspaceHashTarget(target.hash);
      if (!next) return;
      event.preventDefault();
      event.stopPropagation();
      const hash = `#${normalizedDealWorkspaceAnchor(target.hash)}`;
      const href = `${dealWorkspaceHref(opportunityId, next.view, next.step === "feedback" ? "feedback" : undefined, window.location.search)}${hash}`;
      if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== href) window.history.pushState(null, "", href);
      activate({ ...next, hash, scroll: "target" });
    };
    read();
    window.addEventListener("popstate", read);
    window.addEventListener("hashchange", read);
    document.addEventListener("click", followHash, true);
    return () => {
      window.removeEventListener("popstate", read);
      window.removeEventListener("hashchange", read);
      document.removeEventListener("click", followHash, true);
    };
  }, [opportunityId, activate]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (selection.scroll === "target") {
        const id = normalizedDealWorkspaceAnchor(selection.hash);
        if (!id) return;
        const target = document.getElementById(id);
        target?.scrollIntoView({ block: "start" });
        const focus = target?.querySelector<HTMLElement>("h2, h3") ?? target;
        if (focus) {
          if (!focus.hasAttribute("tabindex")) focus.tabIndex = -1;
          focus.focus({ preventScroll: true });
        }
      } else if (selection.scroll === "top") {
        const scroller = root.current?.closest<HTMLElement>('[data-workspace-scroll="content"]');
        if (scroller) scroller.scrollTo({ top: 0, behavior: "auto" });
        else root.current?.scrollIntoView({ block: "start" });
      }
      // A history traversal can hide the input that still owned keyboard focus.
      // Move only that stranded focus; keep ordinary typing and nav focus intact.
      const active = document.activeElement;
      if (active instanceof HTMLElement && root.current?.contains(active) && active.closest("[hidden], [inert]")) {
        [...root.current.querySelectorAll<HTMLElement>('[role="tab"][data-state="active"], select')]
          .find(control => control.getClientRects().length > 0)?.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [selection]);

  const navigate = (view: WorkspaceView) => {
    const href = dealWorkspaceHref(opportunityId, view, undefined, window.location.search);
    if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== href) window.history.pushState(null, "", href);
    activate({ view, step: null, hash: "", scroll: "top" });
  };
  const toggleFeedback = () => {
    const open = !feedbackOpen;
    const href = dealWorkspaceHref(opportunityId, "progress", open ? "feedback" : undefined, window.location.search);
    // Collapsing ends only the editing action; the mounted form keeps its draft.
    if (open) window.history.pushState(null, "", href);
    else window.history.replaceState(null, "", href);
    activate({ view: "progress", step: open ? "feedback" : null, hash: open ? "#deal-feedback" : "", scroll: open ? "target" : "none" });
  };
  const panels = { analysis: children, discovery, strategy, progress, business };
  return <Tabs ref={root} value={selection.view} onValueChange={value => navigate(value as WorkspaceView)} className={styles.root}>
    <DealCommandSummary {...summary} navigation={<div className={styles.navigation} data-control-size="preserve">
      <TabsList aria-label={text.views} className={styles.primaryTabs}>
        {WORKSPACE_VIEWS.map(key => <TabsTrigger key={key} value={key}>{text[key]}</TabsTrigger>)}
      </TabsList>
      <div className={styles.compact}><NativeSelect aria-label={text.views} value={selection.view} onChange={event => navigate(event.target.value as WorkspaceView)}>
        {WORKSPACE_VIEWS.map(key => <option key={key} value={key}>{text[key]}</option>)}
      </NativeSelect></div>
    </div>}/>
    {WORKSPACE_VIEWS.map(key => visited.has(key) ? <TabsContent key={key} value={key} forceMount hidden={selection.view !== key} inert={selection.view !== key} className={styles.panel}>
      {key === "progress" ? <>
        <section id="deal-feedback" className={styles.feedback}>
          <SectionHeader title={text.record} level={2} action={<Button variant={feedbackOpen ? "ghost" : "outline"} size="default" disabled={!feedbackOpen && !canRecord} onClick={toggleFeedback} aria-expanded={feedbackOpen} aria-controls={`deal-feedback-body-${opportunityId}`}>
              <Icon name={feedbackOpen ? "chevron-up" : "clipboard"} size="sm" aria-hidden="true"/>{feedbackOpen ? text.collapse : text.record}
            </Button>}/>
          <div id={`deal-feedback-body-${opportunityId}`} hidden={!feedbackOpen} inert={!feedbackOpen} className={styles.feedbackBody}><DealContentCard>{feedback}</DealContentCard></div>
        </section>
        {progress}
      </> : panels[key]}
    </TabsContent> : null)}
  </Tabs>;
}
