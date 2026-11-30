"use client";

import { useRef, type ReactNode } from "react";
import { ShellDock } from "@vxture/design-system";
import { Button, Icon } from "@vxture/design-ui";
import type { AssistantWidth } from "../lib/shell-cookies";
import { useDockSize } from "./use-dock-size";
import { WorkspaceContent } from "./workspace-layout";
import styles from "./xiaoyu-workspace.module.css";

export type CollaborationMobileView = "chat" | "board";

/** Shared collaboration layout; task services and page-specific work stay in its slots. */
export function CollaborationFrame({
  board, conversation, width, mobileView, onMobileViewChange, conversationOpen,
  onOpenConversation, labels, hasOutput = false, taskId = "",
}: {
  readonly board: ReactNode;
  readonly conversation: ReactNode;
  readonly width: AssistantWidth;
  readonly mobileView: CollaborationMobileView;
  readonly onMobileViewChange: (view: CollaborationMobileView) => void;
  readonly conversationOpen: boolean;
  readonly onOpenConversation: () => void;
  readonly labels: { readonly title: string; readonly conversation: string; readonly boardLabel: string; readonly name: string };
  readonly hasOutput?: boolean;
  readonly taskId?: string;
}) {
  const dockRef = useRef<HTMLDivElement>(null);
  useDockSize(dockRef);
  const openConversation = () => { onOpenConversation(); onMobileViewChange("chat"); };
  return <div className={styles.full} data-xiaoyu-surface="full" data-task-id={taskId}
    data-conversation-width={width} data-conversation-open={conversationOpen}>
    <div className={styles.mobileSwitch} role="group" aria-label={labels.title}>
      <Button size="md" variant={mobileView === "chat" ? "secondary" : "ghost"}
        aria-pressed={mobileView === "chat"} onClick={openConversation}>
        <Icon name="chat-circle" size="sm" />{labels.conversation}
      </Button>
      <Button size="md" variant={mobileView === "board" ? "secondary" : "ghost"}
        aria-pressed={mobileView === "board"} onClick={() => onMobileViewChange("board")}>
        <Icon name="clipboard" size="sm" />{labels.boardLabel}
        {hasOutput ? <span className={styles.resultDot} aria-hidden="true" /> : null}
      </Button>
    </div>
    <div className={styles.panes} data-mobile-view={mobileView}>
      <WorkspaceContent canvas>
        {board}
        {!conversationOpen ? <Button variant="secondary" size="md" className={styles.reopenConversation}
          onClick={openConversation}><Icon name="chat-circle" size="sm" />{labels.name}</Button> : null}
      </WorkspaceContent>
      <div ref={dockRef} className={styles.conversationDock} data-pane-open={conversationOpen}
        aria-hidden={!conversationOpen} inert={!conversationOpen}>
        <ShellDock mode={width} className={`${styles.conversationPane} shadow-none`}>{conversation}</ShellDock>
      </div>
    </div>
  </div>;
}
