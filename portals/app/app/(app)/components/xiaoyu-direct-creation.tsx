"use client";

import { businessOperationIntent } from "../../domains/copilot/lib/business-operation";
import { XiaoyuBusinessOperation } from "./xiaoyu-business-operation";

import { catalogUpdateIntent } from "../../domains/copilot/lib/catalog-update";
import { XiaoyuCatalogUpdate } from "./xiaoyu-catalog-update";
import { useState } from "react";
import Link from "next/link";
import { readableText, readableBusinessNumber } from "../../domains/copilot/lib/form-review";
import { Button, Field, FieldLabel, Input, NativeSelect, StatusBadge, Textarea } from "@vxture/design-ui";
import { useMessages } from "../lib/i18n/provider";
import { useXiaoyu } from "./xiaoyu-provider";
import { AssistantMessage } from "./assistant-conversation";
import { CREATION_FIELDS, creationFieldLimit } from "../../domains/copilot/lib/direct-creation";
import { isSettlementCreation, settlementCreationPatch } from "../../domains/copilot/lib/settlement-creation";
import { creationItemsText } from "../../domains/copilot/lib/reference-creation";

/** The existing Xiaoyu conversation hosts this short business workflow.
 * There is no second agent, extra confirmation screen or required navigation. */
export function XiaoyuDirectCreation() {
  const s = useXiaoyu(), { DIRECT_CREATION_TEXT: T, VISIT_CREATION_TEXT: V, CAMPAIGN_TEXT: C } = useMessages();
  const [editing, setEditing] = useState(false), [fields, setFields] = useState<Record<string, string>>({});
  const state = s.direct;
  if (!state && !s.directRequestId) return null;
  if (state?.businessOperation || !state && businessOperationIntent(s.directQuestion ?? "")) return <XiaoyuBusinessOperation key={s.directRequestId}/>;
  if (state?.catalogUpdate || !state && catalogUpdateIntent(s.directQuestion ?? "")) return <XiaoyuCatalogUpdate key={s.directRequestId}/>;
  const saved = state?.result;
  const keys: readonly string[] = state?.module === "account" ? ["name", "website", "employeeCount"]
    : state ? CREATION_FIELDS[state.module].filter(key => !["quantity", "companyName", "productIds", "solutionIds", "territoryName", "opportunityName", "planName", "segmentName", "ownerName", "campaignName", "assigneeName", "managerName", "projectRef", "milestoneRef"].includes(key) || state.module === "lead").filter(key => state.module !== "instalment" || key !== "accountId") : [];
  const referenceNames: Record<string, string> = { accountId: "companyName", territoryId: "territoryName", opportunityId: "opportunityName", planId: "planName", segmentId: "segmentName", ownerSub: "ownerName", campaignId: "campaignName", assigneeSub: "assigneeName", managerSub: "managerName", projectId: "projectRef", milestoneId: "milestoneRef" };
  const selection = (key: string, value: string) => {
    const patch = { [key]: value, ...(referenceNames[key] ? { [referenceNames[key]!]: "" } : {}) };
    return state && isSettlementCreation(state.module) ? settlementCreationPatch(state.module, editing ? fields : state.fields, patch) : patch;
  };
  const label = (key: string) => key === "title" && state?.module === "execution" ? T.executionTitle : key === "subject" && state?.module === "visit" ? T.visitSubject : key === "name" && state?.module !== "account" ? state?.module === "contact" ? T.contactName : T.recordName : T[key as keyof typeof T] ?? T.recordName;
  const options = (key: string) => state?.choices?.[key] ?? (key === "engagementType" ? [{ value: "one_off", label: T.oneOff }, { value: "subscription", label: T.subscription }] : key === "mode" ? [{ value: "solo", label: V.solo }, { value: "partner", label: V.partner }] : key === "actionType" ? Object.entries(C.executionTypeLabel).map(([value, label]) => ({ value, label })) : key === "channel" && state?.module === "campaign" ? Object.entries(C.channelLabel).map(([value, label]) => ({ value, label })) : undefined);
  const display = (key: string, value: string) => key === "items" ? creationItemsText(value) : options(key)?.find(row => row.value === value)?.label ?? readableText(value);
  const startEditing = () => { if (!state) return; s.client.stopDirectCreation(); setFields({ ...state.fields, ...(state.module === "solution" ? { items: creationItemsText(state.fields.items) } : {}) }); setEditing(true); };
  return <section className="flex flex-col gap-sm" data-xiaoyu-direct-creation>
    {!state && s.directQuestion ? <AssistantMessage role="user"><p className="whitespace-pre-wrap break-words">{readableText(s.directQuestion)}</p></AssistantMessage> : null}
    {state ? <AssistantMessage role="user"><p className="whitespace-pre-wrap break-words">{readableText(state.command)}</p></AssistantMessage> : null}
    {state?.answers.map((answer, i) => <AssistantMessage role="user" key={`${answer}:${i}`}><p className="whitespace-pre-wrap break-words">{readableText(answer)}</p></AssistantMessage>)}
    <div role="status" className="flex flex-col items-start gap-sm">
      {s.busy ? <p className="text-body-small text-muted-foreground">{T.working}</p> : null}
      {s.directError ? <><StatusBadge tone="warning">{T.unknown}</StatusBadge><Button size="default" variant="secondary" disabled={s.busy} onClick={() => void s.client.checkDirectCreation()}>{T.check}</Button></> : null}
      {!s.busy && !s.directError && saved ? <>
        <StatusBadge tone="success">{state?.status === "existing" ? T.existing : T.saved}</StatusBadge>
        <p className="text-body">{readableText(saved.name)}{readableBusinessNumber(saved.number) ? ` \u00b7 ${readableBusinessNumber(saved.number)}` : ""}</p>
        <p className="text-body-small text-muted-foreground">{state && isSettlementCreation(state.module) ? T[`${state.module}Saved` as const] : T.optional}</p>
        <Button render={<Link href={saved.href} />} nativeButton={false} size="default">{T.open}</Button>
      </> : null}
      {!s.busy && !s.directError && state && !saved ? <>
        {state.status === "cancelled" ? <p>{T.cancelled}</p> : <>
          <p className="text-body">{state.missing.length ? `${T.missing}${state.missing.map(label).join(T.separator)}` : state.status === "draft" ? T.draft : T.ready}</p>
          {state.error ? <p role="alert" className="text-body-small text-destructive-text">{state.error === "currency_mismatch" ? T.currencyMismatch : ["contract_no_taken", "project_no_taken"].includes(state.error) ? T.numberTaken : state.error === "sequence_taken" ? T.sequenceTaken : T.correctFields}</p> : null}
          {state.missing.filter(key => key !== "items" && options(key)).map(key => <Field key={key}><FieldLabel htmlFor={`creation-choice-${key}`}>{label(key)}</FieldLabel>
            <NativeSelect id={`creation-choice-${key}`} value="" onChange={event => {
              if (event.target.value) void s.client.sendDirectCreation(T.selected, selection(key, event.target.value));
            }}><option value="">{T.choose}</option>{options(key)!.map(row => <option key={row.value} value={row.value}>{row.label}</option>)}</NativeSelect>
          </Field>)}
          {state.candidates?.map(row => <Button key={row.id} variant="secondary" size="default" onClick={() => void s.client.sendDirectCreation(row.number)}>{readableText(row.name)}{readableBusinessNumber(row.number) ? ` · ${readableBusinessNumber(row.number)}` : ""}</Button>)}
          {Object.entries(state.fields).filter(([key, value]) => keys.includes(key) && value).map(([key, value]) => <p key={key} className="text-body-small"><span className="text-muted-foreground">{label(key)}: </span>{display(key, value)}</p>)}
          {state.missing.includes("items") ? <p className="text-body-small text-muted-foreground">{T.compositionHint}</p> : null}
          {state.missing.includes("items") && state.choices?.items?.length ? <details className="text-body-small"><summary>{T.availableProducts}</summary>{state.choices.items.map(row => <p key={row.value}>{row.label}</p>)}</details> : null}
          {!editing ? <div className="flex flex-wrap gap-xs">
            <Button size="default" variant="secondary" onClick={startEditing}>{T.edit}</Button>
            {!state.missing.length ? <Button size="default" onClick={() => void s.client.sendDirectCreation(T.save)}>{T.save}</Button> : null}
            <Button size="default" variant="ghost" onClick={() => void s.client.sendDirectCreation(T.cancel)}>{T.cancel}</Button>
          </div> : null}
        </>}
      </> : null}
      {s.busy ? <Button size="default" variant="secondary" onClick={s.client.stopDirectCreation}>{T.stop}</Button> : null}
    </div>
    {editing && state && !saved ? <form className="flex flex-col gap-sm" onSubmit={e => { e.preventDefault(); setEditing(false); void s.client.sendDirectCreation(T.save, fields); }}>
      {keys.map(key => <Field key={key}><FieldLabel htmlFor={`creation-${key}`}>{label(key)}</FieldLabel>
        {options(key) && key !== "items" ? <NativeSelect id={`creation-${key}`} value={fields[key] ?? ""} disabled={s.busy} onChange={e => setFields(previous => ({ ...previous, ...selection(key, e.target.value) }))}>
          <option value="">{T.choose}</option>{options(key)!.map(row => <option key={row.value} value={row.value}>{row.label}</option>)}</NativeSelect>
          : ["items", "requirement", "goal"].includes(key) ? <Textarea id={`creation-${key}`} value={fields[key] ?? ""} maxLength={creationFieldLimit(key)} disabled={s.busy} onChange={e => setFields(previous => ({ ...previous, [key]: e.target.value }))}/>
          : <Input id={`creation-${key}`} type={["nextFollowUpOn", "expectedCloseAt", "startsAt", "endsAt", "dueAt", "termStart", "termEnd", "signedAt"].includes(key) ? "date" : key === "plannedAt" ? "datetime-local" : "text"} value={fields[key] ?? ""} maxLength={creationFieldLimit(key)} disabled={s.busy} onChange={e => setFields(previous => ({ ...previous, [key]: e.target.value }))} />}
      </Field>)}
      <div className="flex justify-end gap-xs"><Button type="button" size="default" variant="ghost" disabled={s.busy} onClick={() => setEditing(false)}>{T.cancel}</Button><Button size="default" type="submit" disabled={s.busy}>{T.save}</Button></div>
    </form> : null}
    {state?.sources.length ? <details className="text-body-small text-muted-foreground"><summary>{T.sources}</summary>{state.sources.map(url => <p key={url}><a href={url} target="_blank" rel="noreferrer" className="break-all underline">{url}</a></p>)}</details> : null}
  </section>;
}
