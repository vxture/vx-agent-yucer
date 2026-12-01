"use client";

import { useCallback, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { NativeSelect, Tabs, TabsContent, TabsTrigger } from "@vxture/design-ui";
import { TabsList } from "./business-controls";
import { DealCommandSummary } from "./deal-command-summary";
import { useLocale } from "../lib/i18n/provider";
import {
  dealWorkspaceFromLocation, dealWorkspaceHashTarget, dealWorkspaceHref, normalizedDealWorkspaceAnchor,
  WORKSPACE_STEPS, WORKSPACE_VIEWS, type DealWorkspaceLocation, type WorkspaceStep, type WorkspaceView,
} from "../lib/deal-workspace";
import styles from "./deal-workspace.module.css";

const COPY = {
  "zh-CN": {
    views: "\u5546\u673a\u4f5c\u6218\u677f\u5757", steps: "\u62dc\u8bbf\u8ddf\u8fdb\u73af\u8282",
    analysis: "\u4f5c\u6218\u603b\u89c8", discovery: "\u9700\u6c42\u51b3\u7b56", plan: "\u63a8\u8fdb\u8ba1\u5212",
    competition: "\u7ade\u4e89\u7b56\u7565", progress: "\u62dc\u8bbf\u8ddf\u8fdb", business: "\u4ea4\u6613\u53f0\u8d26",
    prepare: "\u62dc\u8bbf\u51c6\u5907", feedback: "\u53cd\u9988\u8bb0\u5f55", history: "\u8ddf\u8fdb\u8bb0\u5f55",
  },
  "en-US": {
    views: "Opportunity workspace sections", steps: "Visit follow-up steps",
    analysis: "Overview", discovery: "Needs and decisions", plan: "Action plan", competition: "Competition",
    progress: "Visit follow-up", business: "Deal records", prepare: "Visit preparation", feedback: "Record feedback", history: "Contact history",
  },
} as const;

type Selection = DealWorkspaceLocation & { hash: string; scroll: "none" | "top" | "target" };

// Mount a section on its first visit, then keep its unsaved editors mounted.
// Native history changes the working context without another server render.
export function DealWorkspace({ opportunityId, initialView, initialStep, summary, children, discovery, plan, competition, prepare, feedback, history, business }: {
  readonly opportunityId: string;
  readonly initialView: WorkspaceView;
  readonly initialStep: WorkspaceStep;
  readonly summary: Omit<ComponentProps<typeof DealCommandSummary>, "navigation">;
  readonly children: ReactNode;
  readonly discovery?: ReactNode;
  readonly plan: ReactNode;
  readonly competition?: ReactNode;
  readonly prepare: ReactNode;
  readonly feedback: ReactNode;
  readonly history: ReactNode;
  readonly business?: ReactNode;
}) {
  const text = COPY[useLocale()];
  const root = useRef<HTMLDivElement>(null);
  const [selection, setSelection] = useState<Selection>({ view: initialView, step: initialStep, hash: "", scroll: "none" });
  const [visited, setVisited] = useState<ReadonlySet<WorkspaceView>>(() => new Set([initialView]));
  const [visitedSteps, setVisitedSteps] = useState<ReadonlySet<WorkspaceStep>>(() => new Set([initialStep]));
  const activate = useCallback((next: Selection) => {
    setVisited(previous => previous.has(next.view) ? previous : new Set([...previous, next.view]));
    if (next.view === "progress") setVisitedSteps(previous => previous.has(next.step) ? previous : new Set([...previous, next.step]));
    setSelection(next);
  }, []);

  useEffect(() => {
    const read = () => {
      const next = dealWorkspaceFromLocation(window.location.search, window.location.hash);
      const hash = window.location.hash;
      if (dealWorkspaceHashTarget(hash)) {
        const href = `${dealWorkspaceHref(opportunityId, next.view, next.step, window.location.search)}${hash}`;
        if (`${window.location.pathname}${window.location.search}${hash}` !== href) window.history.replaceState(null, "", href);
      }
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
      const href = `${dealWorkspaceHref(opportunityId, next.view, next.step, window.location.search)}${target.hash}`;
      if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== href) window.history.pushState(null, "", href);
      activate({ ...next, hash: target.hash, scroll: "target" });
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

  const navigate = (view: WorkspaceView, step = selection.step) => {
    const href = dealWorkspaceHref(opportunityId, view, step, window.location.search);
    if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== href) window.history.pushState(null, "", href);
    activate({ view, step, hash: "", scroll: "top" });
  };
  const panels = { analysis: children, discovery, plan, competition, business };
  const steps = { prepare, feedback, history };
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
      {key === "progress" ? <Tabs value={selection.step} onValueChange={value => navigate("progress", value as WorkspaceStep)} className={styles.followup}>
        <div className={styles.stepHeader}>
          <h2>{text.progress}</h2>
          <div className={styles.stepNavigation} data-control-size="preserve">
            <TabsList aria-label={text.steps} className={styles.stepTabs}>
              {WORKSPACE_STEPS.map(step => <TabsTrigger key={step} value={step}>{text[step]}</TabsTrigger>)}
            </TabsList>
            <div className={styles.stepCompact}><NativeSelect aria-label={text.steps} value={selection.step} onChange={event => navigate("progress", event.target.value as WorkspaceStep)}>
              {WORKSPACE_STEPS.map(step => <option key={step} value={step}>{text[step]}</option>)}
            </NativeSelect></div>
          </div>
        </div>
        {WORKSPACE_STEPS.map(step => visitedSteps.has(step) ? <TabsContent key={step} value={step} forceMount hidden={selection.step !== step} inert={selection.step !== step} className={styles.panel}>{steps[step]}</TabsContent> : null)}
      </Tabs> : panels[key]}
    </TabsContent> : null)}
  </Tabs>;
}
