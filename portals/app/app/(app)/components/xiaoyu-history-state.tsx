"use client";

import { Button, Icon } from "@vxture/design-ui";
import { useMessages } from "../lib/i18n/provider";
import type { HistoryReadStatus } from "../lib/xiaoyu-client";

export function historyDisplayStatus(state: {
  readonly historyStatus: HistoryReadStatus;
  readonly loading: boolean;
  readonly revalidating: boolean;
} | null): HistoryReadStatus {
  if (!state) return "error";
  if (state.loading || state.revalidating) return "loading";
  return state.historyStatus;
}

/** Only a completed, authorized empty read may use the empty-history copy. */
export function XiaoyuHistoryState({ status, onRetry, disabled = false }: {
  readonly status: HistoryReadStatus;
  readonly onRetry?: () => void;
  readonly disabled?: boolean;
}) {
  const { XIAOYU_TEXT: T } = useMessages();
  if (status === "ready") return <p role="status" className="text-body-small text-muted-foreground" data-xiaoyu-history-state={status}>{T.emptyTasks}</p>;
  if (status === "loading") return <p role="status" aria-live="polite" className="flex items-center gap-xs text-body-small text-muted-foreground" data-xiaoyu-history-state={status}>
    <Icon name="spinner" size="sm" className="animate-spin" />{T.historyLoading}
  </p>;
  return <div role={status === "error" ? "alert" : "status"} className="space-y-sm" data-xiaoyu-history-state={status}>
    <p className="text-body-small text-muted-foreground">{status === "error" ? T.historyUnavailable : T.historyNotLoaded}</p>
    {onRetry ? <Button type="button" size="default" variant="outline" disabled={disabled} onClick={onRetry}>{T.retryHistory}</Button> : null}
  </div>;
}
