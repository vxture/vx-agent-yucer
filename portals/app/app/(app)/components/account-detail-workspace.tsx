"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Tabs, TabsContent, TabsTrigger } from "@vxture/design-ui";
import { TabsList } from "./business-controls";
import { useLocale } from "../lib/i18n/provider";
import styles from "./account-detail-workspace.module.css";

const SECTIONS = ["overview", "business", "engagement", "advice"] as const;
type Section = typeof SECTIONS[number];
const COPY = {
  "zh-CN": { navigation: "\u5ba2\u6237\u5de5\u4f5c\u533a", overview: "\u7ecf\u8425\u603b\u89c8", business: "\u4e1a\u52a1\u53f0\u8d26", engagement: "\u62dc\u8bbf\u8ddf\u8fdb", advice: "\u667a\u80fd\u5efa\u8bae" },
  "en-US": { navigation: "Customer workspace", overview: "Overview", business: "Business", engagement: "Visits and follow-up", advice: "Recommendations" },
};

/** Server-rendered, authorized business slots. Once visited, retain local
 * drafts across navigation. The hash restores the working section after
 * returning from the existing decision-chain detail, without a new read. */
export function AccountDetailWorkspace({ overview, business, engagement, advice }: Readonly<Record<Section, ReactNode>>) {
  const text = COPY[useLocale()];
  const navigation = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<Section>("overview");
  const [visited, setVisited] = useState<readonly Section[]>(["overview"]);
  useEffect(() => {
    const restore = () => {
      const requested = window.location.hash.replace("#account-", "");
      if (!SECTIONS.includes(requested as Section)) return;
      const key = requested as Section;
      setActive(key);
      setVisited(previous => previous.includes(key) ? previous : [...previous, key]);
    };
    restore();
    window.addEventListener("hashchange", restore);
    return () => window.removeEventListener("hashchange", restore);
  }, []);
  const panels = { overview, business, engagement, advice };
  return <Tabs value={active} onValueChange={value => {
    if (!SECTIONS.includes(value as Section)) return;
    const key = value as Section;
    setActive(key);
    setVisited(previous => previous.includes(key) ? previous : [...previous, key]);
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${window.location.search}#account-${key}`);
    navigation.current?.closest('[data-workspace-scroll="content"]')?.scrollTo({ top: 0 });
  }} className={styles.workspace}>
    <div ref={navigation} className={styles.navigation}>
      <TabsList aria-label={text.navigation} className={styles.tabs}>
        {SECTIONS.map(key => <TabsTrigger key={key} value={key} className={styles.trigger}>{text[key]}</TabsTrigger>)}
      </TabsList>
    </div>
    {SECTIONS.map(key => <TabsContent key={key} value={key} keepMounted hidden={active !== key} className={active === key ? styles.panel : "hidden"}>
      {visited.includes(key) ? panels[key] : null}
    </TabsContent>)}
  </Tabs>;
}
