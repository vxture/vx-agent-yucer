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
  const value = (text: string) => Object.hasOwn(T.values, text) ? T.values[text as keyof typeof T.values] : (readableText(text) || T.empty);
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
interface ReceiptProps { readonly state: DirectCreation | null; readonly busy?: boolean; readonly failed?: boolean }
function SavedReceipt({ state, result }: { readonly state: DirectCreation; readonly result: CreationResult }) {
  const { BUSINESS_OPERATION_TEXT: T, DIRECT_CREATION_TEXT: C } = useMessages();
  let label: string = C.saved;
  if (state.businessOperation) label = T.titles[state.businessOperation.key];
  else if (state.status === "existing") label = C.existing;
  return <>
    <StatusBadge tone="success">{label}</StatusBadge>
    <p className="break-words text-label-medium">{readableText(result.name)} {readableBusinessNumber(result.number)}</p>
    <XiaoyuResultChanges result={result}/>
    <Button render={<Link href={result.href} />} nativeButton={false} variant="secondary" className="self-start">{T.open}</Button>
  </>;
}
function ReceiptContent({ state, busy, failed }: ReceiptProps) {
  const { BUSINESS_OPERATION_TEXT: T } = useMessages();
  if (busy) return <output>{T.working}</output>;
  if (failed) return <StatusBadge tone="warning">{T.unknown}</StatusBadge>;
  if (state?.result) return <SavedReceipt state={state} result={state.result}/>;
  let label: string = T.needed;
  if (state?.status === "cancelled") label = T.cancelled;
  if (state?.status === "draft") label = T.draft;
  return <p>{label}</p>;
}
export function XiaoyuOperationReceipt(props: ReceiptProps) {
  const { BUSINESS_OPERATION_TEXT: T } = useMessages();
  return <Card className="gap-md p-lg" data-xiaoyu-operation-summary>
    <h2 className="text-heading-3">{T.resultTitle}</h2>
    <ReceiptContent {...props}/>
  </Card>;
}
