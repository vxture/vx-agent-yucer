"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { isLookupPage } from "../../domains/copilot/lib/basic-lookup";
import { isInstalmentCreationPage } from "../lib/instalment-creation";
import { isMilestoneCreationPage } from "../lib/milestone-creation";
import { isProjectCreationPage } from "../lib/project-creation";
import { isExecutionCreationPage } from "../lib/execution-creation";
import { isCampaignCreationPage } from "../lib/campaign-creation";
import { isVisitCreationPage } from "../lib/visit-creation";
import { isOpportunityCreationPage } from "../lib/opportunity-creation";
import { isProductCreationPage } from "../lib/product-creation";
import { isContactCreationPage } from "../lib/contact-creation";
import { isLeadCreationPage } from "../lib/lead-creation";
import { createContext, useContext, useEffect, useId, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";

// Where a form page's 智能填写 renders (owner 2026-09-28): in 栏3, under the
// 记一笔 box, not as a second column squeezed into the centre pane.
//
// A SLOT, NOT A COPY. The suggestions read the form's unsaved state and
// 采用 fills its fields, so they have to stay part of the form's React tree.
// The shell provides one DOM node in the deck; FormPage portals its assist
// into it. The deck is a parallel route, but it renders inside AppShell like
// the page does, so both sit under this one provider.

interface AssistSlots {
  slot: HTMLElement | null;
  setSlot: (el: HTMLElement | null) => void;
  conversationSlot: HTMLElement | null;
  setConversationSlot: (el: HTMLElement | null) => void;
  conversationOwner: string | null;
  setConversationOwner: Dispatch<SetStateAction<string | null>>;
}
const SlotContext = createContext<AssistSlots | null>(null);

export function FormAssistSlotProvider({ children }: { readonly children: ReactNode }) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [conversationSlot, setConversationSlot] = useState<HTMLElement | null>(null);
  const [conversationOwner, setConversationOwner] = useState<string | null>(null);
  return <SlotContext.Provider value={{ slot, setSlot, conversationSlot, setConversationSlot, conversationOwner, setConversationOwner }}>{children}</SlotContext.Provider>;
}

/** The node in the deck. Empty - and so hidden, taking no gap - on every page without a form. */
export function FormAssistSlot() {
  const ctx = useContext(SlotContext);
  return <div ref={ctx?.setSlot} className="flex flex-col gap-sm empty:hidden" />;
}

/** The deck's slot, or null when the deck is shut (or there is no shell). */
export function useFormAssistSlot(): HTMLElement | null {
  return useContext(SlotContext)?.slot ?? null;
}


/** A page keeps its draft and conversation state; only the rendering moves. */
export function usePageAssistantSlot(): HTMLElement | null {
  const ctx = useContext(SlotContext);
  const owner = useId();
  const setOwner = ctx?.setConversationOwner;
  useEffect(() => {
    if (!setOwner) return;
    setOwner(owner);
    return () => setOwner(current => current === owner ? null : current);
  }, [owner, setOwner]);
  return ctx?.conversationSlot ?? null;
}

/** Replace the generic capture surface only while its business page is mounted. */
export function PageAssistantOutlet({ children }: { readonly children: ReactNode }) {
  const ctx = useContext(SlotContext);
  const pathname = usePathname();
  const params = useSearchParams();
  // This route's form owns the conversation, including its server render.
  // Waiting for its registration effect would flash the generic capture first.
  const ownsConversation = isLookupPage(pathname, params) || isInstalmentCreationPage(pathname,params) || isMilestoneCreationPage(pathname,params) || isProjectCreationPage(pathname,params) || pathname === "/account/new" || isLeadCreationPage(pathname, params) || isContactCreationPage(pathname, params) || isProductCreationPage(pathname, params) || isOpportunityCreationPage(pathname, params) || isVisitCreationPage(pathname, params) || isCampaignCreationPage(pathname, params) || isExecutionCreationPage(pathname, params) || pathname === "/segment/new" || pathname === "/strategy/new" || !!ctx?.conversationOwner;
  if (!ctx || !ownsConversation) return children;
  return <div ref={ctx.setConversationSlot} className="flex min-h-0 flex-1 flex-col" data-page-assistant-slot />;
}

export function usePageAssistantAvailable(): boolean {
  const ctx = useContext(SlotContext);
  const path = usePathname();
  const params = useSearchParams();
  return isLookupPage(path, params) || isInstalmentCreationPage(path,params) || isMilestoneCreationPage(path,params) || isProjectCreationPage(path,params) || path === "/account/new" || isLeadCreationPage(path, params) || isContactCreationPage(path, params) || isProductCreationPage(path, params) || isOpportunityCreationPage(path, params) || isVisitCreationPage(path, params) || isCampaignCreationPage(path, params) || isExecutionCreationPage(path, params) || path === "/segment/new" || path === "/strategy/new" || !!ctx?.conversationOwner;
}
