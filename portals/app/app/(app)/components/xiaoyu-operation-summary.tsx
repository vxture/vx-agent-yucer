"use client";
import Link from "next/link";
import { Button, Card, StatusBadge } from "@vxture/design-ui";
import { useMessages } from "../lib/i18n/provider";
import { useXiaoyu } from "./xiaoyu-provider";
import { readableText, readableBusinessNumber } from "../../domains/copilot/lib/form-review";
import type { CreationResult, DirectCreation } from "../../domains/copilot/lib/direct-creation";

export function XiaoyuResultChanges({ result }: { readonly result: CreationResult }) {
  const { BUSINESS_OPERATION_TEXT: T } = useMessages();
  const changes = result.changes ?? (result.change ? [result.change] : []);
  const value = (text: string) => T.values[text as keyof typeof T.values] ?? (readableText(text) || T.empty);
  return <dl className="flex min-w-0 flex-col gap-sm">{changes.map(change => <div key={change.field} className="min-w-0 border-t border-border pt-sm">
    <dt className="text-body-small text-muted-foreground">{T.fields[change.field as keyof typeof T.fields] ?? T.detail}</dt>
    <dd className="flex min-w-0 flex-wrap gap-x-md gap-y-xs whitespace-pre-wrap break-words"><span>{T.before}: {value(change.before)}</span><span>{T.after}: {value(change.after)}</span></dd>
  </div>)}</dl>;
}

/** The original authorized receipt, not an empty analysis placeholder. All
 * editable controls stay in the conversation so there is only one form. */
export function XiaoyuOperationSummary() {
  const { direct: state, busy, directError } = useXiaoyu();
  return <XiaoyuOperationReceipt state={state ?? null} busy={busy} failed={directError}/>;
}
export function XiaoyuOperationReceipt({ state, busy = false, failed = false }: { readonly state: DirectCreation | null; readonly busy?: boolean; readonly failed?: boolean }) {
  const { BUSINESS_OPERATION_TEXT: T, DIRECT_CREATION_TEXT: C } = useMessages();
  const result = state?.result;
  return <Card className="gap-md p-lg" data-xiaoyu-operation-summary>
    <h2 className="text-heading-3">{T.resultTitle}</h2>
    {busy ? <p role="status">{T.working}</p> : failed ? <StatusBadge tone="warning">{T.unknown}</StatusBadge> : result ? <>
      <StatusBadge tone="success">{state.businessOperation ? T.titles[state.businessOperation.key] : state.status === "existing" ? C.existing : C.saved}</StatusBadge>
      <p className="break-words text-label-medium">{readableText(result.name)} {readableBusinessNumber(result.number)}</p>
      <XiaoyuResultChanges result={result}/>
      <Button asChild variant="secondary" className="self-start"><Link href={result.href}>{T.open}</Link></Button>
    </> : <p>{state?.status === "cancelled" ? T.cancelled : state?.status === "draft" ? T.draft : T.needed}</p>}
  </Card>;
}
