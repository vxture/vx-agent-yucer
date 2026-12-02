"use client";

import { createContext, useContext, type ReactNode } from "react";
import { Icon } from "@vxture/design-ui";
import { SectionActionButton } from "./section-actions";
import { useLocale } from "../lib/i18n/provider";

interface FeedbackContext {
  readonly open: boolean;
  readonly canRecord: boolean;
  readonly bodyId: string;
  readonly revealVersion: number;
  readonly requestOpen: () => void;
  readonly toggle: () => void;
  readonly content: ReactNode;
}
const Context = createContext<FeedbackContext | null>(null);
export const DealFeedbackProvider = Context.Provider;
export const useDealFeedback = () => useContext(Context);

export function DealFeedbackAction() {
  const feedback = useDealFeedback(), locale = useLocale();
  if (!feedback) return null;
  const text = locale === "en-US"
    ? { record: "Record follow-up", collapse: "Collapse (keep draft)" }
    : { record: "\u8bb0\u5f55\u8ddf\u8fdb", collapse: "\u6536\u8d77\uff08\u4fdd\u7559\u8349\u7a3f\uff09" };
  return <SectionActionButton intent="primary" disabled={!feedback.open && !feedback.canRecord} onClick={feedback.toggle} aria-expanded={feedback.open} aria-controls={feedback.bodyId}>
    <Icon name={feedback.open ? "chevron-up" : "clipboard"} size="sm" aria-hidden="true"/>{feedback.open ? text.collapse : text.record}
  </SectionActionButton>;
}

/** Remains mounted inside the owning panel, including while its draft is hidden. */
export function DealFeedbackBody() {
  const feedback = useDealFeedback();
  if (!feedback) return null;
  return <div id="deal-feedback" hidden={!feedback.open} inert={!feedback.open} className={feedback.open ? "flex min-w-0 flex-col gap-md border-b border-dashed border-border pb-md" : "hidden"}>
    <div id={feedback.bodyId} className="flex min-w-0 flex-col gap-md">{feedback.content}</div>
  </div>;
}
