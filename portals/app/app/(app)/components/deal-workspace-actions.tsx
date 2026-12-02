"use client";

import { Button, Icon, Tooltip, TooltipTrigger, type IconName } from "@vxture/design-ui";
import { useRouter } from "next/navigation";
import { useLocale, useMessages } from "../lib/i18n/provider";
import { ActionMenu } from "./business-controls";
import { BusinessTooltipContent } from "./business-tooltip";
import { useDealEdit, type DealEditor } from "./deal-edit-context";
import { useDealFeedback } from "./deal-feedback-context";
import styles from "./deal-workspace-actions.module.css";

export interface DealWorkspaceActionProps {
  readonly opportunityId: string;
  readonly accountId: string;
  readonly open: boolean;
  /** Supplied only when the current deal may edit its priced lines. */
  readonly linesHref: string | null;
  readonly canRecord: boolean;
  readonly canAsk: boolean;
  readonly canVisit: boolean;
  readonly canViewAccount: boolean;
}

const COPY = {
  "zh-CN": {
    label: "\u5546\u673a\u64cd\u4f5c", record: "\u8bb0\u5f55\u8ddf\u8fdb", visit: "\u51c6\u5907\u62dc\u8bbf", advance: "\u63a8\u8fdb\u9636\u6bb5",
    details: "\u7f16\u8f91\u8d44\u6599", terms: "\u4ea4\u6613\u6761\u4ef6", roles: "\u51b3\u7b56\u89d2\u8272", importance: "\u5546\u673a\u7b49\u7ea7", lines: "\u4ea7\u54c1\u4e0e\u62a5\u4ef7",
    customer: "\u67e5\u770b\u5ba2\u6237", ask: "\u672c\u5355\u534f\u4f5c\u5206\u6790", rehearse: "\u672c\u5355\u6c9f\u901a\u9884\u6f14", changes: "\u53d8\u66f4\u8bb0\u5f55", stage: "\u9636\u6bb5\u4e0e\u7ed3\u5c40",
    noRecord: "\u9700\u8981\u8bb0\u5f55\u8ddf\u8fdb\u6743\u9650", noEdit: "\u5f53\u524d\u6ca1\u6709\u6b64\u9879\u7ef4\u62a4\u6743\u9650", noAsk: "\u9700\u8981\u534f\u4f5c\u7a7a\u95f4\u6743\u9650",
    noVisit: "\u9700\u8981\u62dc\u8bbf\u8bb0\u5f55\u548c\u534f\u4f5c\u7a7a\u95f4\u6743\u9650", noCustomer: "\u5ba2\u6237\u8d44\u6599\u5f53\u524d\u4e0d\u53ef\u8bfb", closedVisit: "\u5df2\u5173\u5355\uff0c\u5982\u9700\u7ee7\u7eed\u63a8\u8fdb\u8bf7\u5148\u5728\u9636\u6bb5\u4e0e\u7ed3\u5c40\u4e2d\u91cd\u5f00", closedLines: "\u5df2\u5173\u5355\uff0c\u4ea7\u54c1\u62a5\u4ef7\u4fdd\u7559\u4e3a\u5386\u53f2\u8bb0\u5f55",
  },
  "en-US": {
    label: "Opportunity actions", record: "Record follow-up", visit: "Prepare visit", advance: "Advance stage",
    details: "Edit details", terms: "Commercial terms", roles: "Decision roles", importance: "Opportunity level", lines: "Products and pricing",
    customer: "View customer", ask: "Analyze this opportunity", rehearse: "Rehearse this opportunity", changes: "Change history", stage: "Stage and outcome",
    noRecord: "Follow-up recording permission required", noEdit: "You cannot maintain this information", noAsk: "Collaboration space access required",
    noVisit: "Visit recording and collaboration space permissions required", noCustomer: "Customer information is not readable", closedVisit: "This opportunity is closed. Reopen it under Stage and outcome before continuing the pursuit.", closedLines: "This opportunity is closed; priced lines remain a historical record.",
  },
};

function targets(props: DealWorkspaceActionProps) {
  const account = encodeURIComponent(props.accountId), opportunity = encodeURIComponent(props.opportunityId);
  return {
    visit: `/copilot?visit=new&account=${account}&opportunity=${opportunity}`,
    customer: `/account/${account}`,
    ask: `/copilot?opportunity=${opportunity}`,
    rehearse: `/copilot?opportunity=${opportunity}&mode=rehearsal`,
    lines: `/pipeline/${opportunity}/lines`,
  };
}

/** Explicit user actions only: navigation and shared editors never save on mount. */
export function DealWorkspaceActions(props: DealWorkspaceActionProps) {
  const text = COPY[useLocale()], edit = useDealEdit(), router = useRouter(), links = targets(props);
  const feedback = useDealFeedback();
  const actions: { key: string; label: string; icon: IconName; blocked: string | null; run: () => void; primary?: boolean }[] = [
    { key: "record", label: text.record, icon: "clipboard", blocked: props.canRecord ? null : text.noRecord, run: () => { if (feedback) feedback.requestOpen(); else window.location.hash = "deal-feedback"; }, primary: true },
    { key: "visit", label: text.visit, icon: "calendar", blocked: !props.open ? text.closedVisit : !props.canVisit ? text.noVisit : null, run: () => router.push(links.visit) },
    { key: "advance", label: text.advance, icon: "arrow-right", blocked: !props.open ? text.closedVisit : !edit?.can.stage ? text.noEdit : null, run: () => edit?.open("stage") },
  ];
  return <div className={styles.actions} role="group" aria-label={text.label}>
    {actions.map(action => <Tooltip key={action.key}>
      <TooltipTrigger asChild><span className={styles.trigger} tabIndex={action.blocked ? 0 : undefined} aria-label={action.blocked ? `${action.label}: ${action.blocked}` : undefined}>
        <Button size="default" variant={action.primary ? "default" : "outline"} disabled={Boolean(action.blocked)} onClick={action.run}>
          <Icon name={action.icon} size="sm" aria-hidden="true"/>{action.label}
        </Button>
      </span></TooltipTrigger>
      <BusinessTooltipContent>{action.blocked ?? action.label}</BusinessTooltipContent>
    </Tooltip>)}
    <DealWorkspaceMenu {...props}/>
  </div>;
}

/** One complete menu, reused by the working toolbar and existing page header. */
export function DealWorkspaceMenu(props: DealWorkspaceActionProps) {
  const text = COPY[useLocale()], { DS_LABELS } = useMessages(), edit = useDealEdit(), router = useRouter(), links = targets(props);
  const feedback = useDealFeedback();
  const editor = (which: DealEditor, label: string, icon: IconName) => ({
    id: which, label, icon, disabled: !edit?.can[which], hint: !edit?.can[which] ? text.noEdit : undefined,
    onSelect: () => edit?.open(which),
  });
  const visitBlocked = !props.open ? text.closedVisit : !props.canVisit ? text.noVisit : undefined;
  return <ActionMenu label={DS_LABELS.actionMenu} items={[
    editor("details", text.details, "edit"), editor("terms", text.terms, "receipt"),
    editor("roles", text.roles, "users"), editor("importance", text.importance, "target"),
    { id: "lines", label: text.lines, icon: "kanban", disabled: !props.linesHref, hint: !props.open ? text.closedLines : !props.linesHref ? text.noEdit : undefined, onSelect: () => { if (props.linesHref) router.push(links.lines); } },
    { ...editor("stage", text.stage, "arrow-right"), separatorBefore: true },
    { id: "record", label: text.record, icon: "clipboard", disabled: !props.canRecord, hint: !props.canRecord ? text.noRecord : undefined, onSelect: () => { if (feedback) feedback.requestOpen(); else window.location.hash = "deal-feedback"; } },
    { id: "visit", label: text.visit, icon: "calendar", disabled: Boolean(visitBlocked), hint: visitBlocked, onSelect: () => router.push(links.visit) },
    { id: "ask", label: text.ask, icon: "sparkles", separatorBefore: true, disabled: !props.canAsk, hint: !props.canAsk ? text.noAsk : undefined, onSelect: () => router.push(links.ask) },
    { id: "rehearse", label: text.rehearse, icon: "chat-circle", disabled: !props.open || !props.canAsk, hint: !props.open ? text.closedVisit : !props.canAsk ? text.noAsk : undefined, onSelect: () => router.push(links.rehearse) },
    { id: "customer", label: text.customer, icon: "buildings", separatorBefore: true, disabled: !props.canViewAccount, hint: !props.canViewAccount ? text.noCustomer : undefined, onSelect: () => router.push(links.customer) },
    { id: "changes", label: text.changes, icon: "clock-counter-clockwise", onSelect: () => { window.location.hash = "deal-history"; } },
  ]}/>;
}
