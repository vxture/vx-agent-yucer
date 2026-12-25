"use client";

import Link from "next/link";
import { useEffect, useState, type ComponentProps } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { isLookupPage } from "../../domains/copilot/lib/basic-lookup";
import { isInstalmentCreationPage } from "../lib/instalment-creation";
import { isMilestoneCreationPage } from "../lib/milestone-creation";
import { isProjectCreationPage } from "../lib/project-creation";
import { isContractCreationPage } from "../lib/contract-creation";
import { isSolutionCreationPage } from "../lib/solution-creation";
import { isSegmentCreationPage } from "../lib/segment-creation";
import { isExecutionCreationPage } from "../lib/execution-creation";
import { isCampaignCreationPage } from "../lib/campaign-creation";
import { isVisitCreationPage } from "../lib/visit-creation";
import { isOpportunityCreationPage } from "../lib/opportunity-creation";
import { isProductCreationPage } from "../lib/product-creation";
import { isContactCreationPage } from "../lib/contact-creation";
import { isLeadCreationPage } from "../lib/lead-creation";
import { Button, Icon } from "@vxture/design-ui";
import { useAssistantVisibility } from "./assistant-visibility";
import { AssistantPanel, AssistantPanelControls } from "./assistant-panel";
import { XiaoyuSurface } from "./xiaoyu-workspace";
import { usePageAssistantAvailable } from "./form-assist-slot";
import { useMessages } from "../lib/i18n/provider";

export function XiaoyuDock({ children, ...frame }: ComponentProps<typeof AssistantPanel>) {
  const { XIAOYU_TEXT: T } = useMessages();
  const pathname = usePathname();
  const params = useSearchParams();
  const lookup = isLookupPage(pathname, params);
  const ownsConversation = lookup || isInstalmentCreationPage(pathname,params) || isMilestoneCreationPage(pathname, params) || isProjectCreationPage(pathname, params) || isContractCreationPage(pathname, params) || isSolutionCreationPage(pathname, params) || isSegmentCreationPage(pathname,params) || pathname === "/account/new" || isLeadCreationPage(pathname, params) || isContactCreationPage(pathname, params) || isProductCreationPage(pathname, params) || isOpportunityCreationPage(pathname, params) || isVisitCreationPage(pathname, params) || isCampaignCreationPage(pathname, params) || isExecutionCreationPage(pathname, params);
  const { pageToolsRequest } = useAssistantVisibility();
  const pageAssist = usePageAssistantAvailable();
  const [selectedPage, setSelectedPage] = useState<string | null>(() => ownsConversation ? pathname : null);
  // Simple creation owns its short conversation. Other routes keep the
  // shared task; both panes stay mounted so switching preserves the draft.
  const pageActive = selectedPage === pathname;
  useEffect(() => {
    setSelectedPage(ownsConversation || pageToolsRequest?.path === pathname ? pathname : null);
  }, [pageToolsRequest, pathname, ownsConversation]);
  return <AssistantPanel {...frame}>
    <div className={pageActive ? "hidden" : "flex min-h-0 flex-1 flex-col"} hidden={pageActive} inert={pageActive}>
      {!lookup ? <XiaoyuSurface controls={<AssistantPanelControls {...frame} closeOnly />}
        pageTools={{ label: pageAssist ? T.pageAssist : T.pageTools, open: () => setSelectedPage(pathname) }} /> : null}
    </div>
    <div className={pageActive ? "flex min-h-0 flex-1 flex-col gap-sm" : "hidden"} hidden={!pageActive} inert={!pageActive} data-xiaoyu-page-tools>
      <header className="flex h-header-lg shrink-0 items-center gap-xs border-b border-border px-md" data-assistant-header>
        <Button variant="ghost" size="md" asChild={lookup} onClick={lookup ? undefined : () => setSelectedPage(null)}>{lookup ? <Link href="/copilot"><Icon name="arrow-left" size="sm" />{T.name}</Link> : <><Icon name="arrow-left" size="sm" />{T.name}</>}</Button>
        <span className="ml-auto"><AssistantPanelControls {...frame} /></span>
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-sm overflow-hidden px-md pb-md">
        {pathname !== "/lead" && !ownsConversation ? <p className="shrink-0 text-body-small text-muted-foreground">{T.legacyPageHint}</p> : null}
        {children}
      </div>
    </div>
  </AssistantPanel>;
}
