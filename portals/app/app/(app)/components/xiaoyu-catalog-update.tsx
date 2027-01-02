"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button, Field, FieldLabel, Input, NativeSelect, StatusBadge, Textarea } from "@vxture/design-ui";
import { useMessages } from "../lib/i18n/provider";
import { useXiaoyu } from "./xiaoyu-provider";
import { AssistantMessage } from "./assistant-conversation";
import { catalogUpdateLimit, type CatalogUpdate, type CatalogUpdateModule } from "../../domains/copilot/lib/catalog-update";
import type { DirectCreation, CreationResult } from "../../domains/copilot/lib/direct-creation";

function CorrectionReceipt({ result, field }: { readonly result: CreationResult; readonly field: CatalogUpdate["field"] }) {
  const { CATALOG_UPDATE_TEXT: T, DIRECT_CREATION_TEXT: D } = useMessages(), change = result.change;
  return <>
    <StatusBadge tone="success">{result.removed ? T.deleted : field === "priceRemoval" ? T.priceRemoved : change?.before === change?.after ? T.unchanged : T.saved}</StatusBadge>
    <p className="break-words text-body">{result.name}{result.number ? ` \u00b7 ${result.number}` : ""}</p>
    {change ? <dl className="flex w-full min-w-0 flex-col gap-sm">
      <div><dt className="text-body-small text-muted-foreground">{T.before} {T.fields[field]}</dt><dd className="whitespace-pre-wrap break-words text-body">{(field === "status" ? T.statuses[change.before as keyof typeof T.statuses] ?? change.before : change.before) || T.empty}</dd></div>
      <div><dt className="text-body-small text-muted-foreground">{T.after} {T.fields[field]}</dt><dd className="whitespace-pre-wrap break-words text-body">{(field === "status" ? T.statuses[change.after as keyof typeof T.statuses] ?? change.after : change.after) || T.empty}</dd></div>
    </dl> : null}
    <p className="text-body-small text-muted-foreground">{T.receipt}</p>
    <Button render={<Link href={result.href} />} nativeButton={false}>{result.removed ? T.back : D.open}</Button>
  </>;
}
function CorrectionStatus() {
  const s = useXiaoyu(), { CATALOG_UPDATE_TEXT: T, DIRECT_CREATION_TEXT: D } = useMessages(), state = s.direct;
  if (s.busy) return <><p className="text-body-small text-muted-foreground">{T.working}</p><Button variant="secondary" onClick={s.client.stopDirectCreation}>{D.stop}</Button></>;
  if (s.directError) return <><StatusBadge tone="warning">{T.unknown}</StatusBadge><Button variant="secondary" onClick={() => void s.client.checkDirectCreation()}>{T.check}</Button></>;
  if (state?.result && state.catalogUpdate) return <CorrectionReceipt result={state.result} field={state.catalogUpdate.field}/>;
  if (state?.status === "cancelled") return <p>{T.cancelled}</p>;
  return null;
}

/** The same Xiaoyu conversation only asks for an ambiguous target or genuinely
 * missing replacement text. The original command remains the authority. */
export function XiaoyuCatalogUpdate() {
  const s = useXiaoyu(), state = s.direct;
  const editable = !s.busy && !s.directError && state?.catalogUpdate && !state.result && state.status !== "cancelled";
  return <section className="flex min-w-0 flex-col gap-md" data-xiaoyu-catalog-update>
    {state?.command || s.directQuestion ? <AssistantMessage role="user"><p className="whitespace-pre-wrap break-words">{state?.command ?? s.directQuestion}</p></AssistantMessage> : null}
    {state?.answers.map((answer, i) => <AssistantMessage role="user" key={i}><p className="whitespace-pre-wrap break-words">{answer}</p></AssistantMessage>)}
    <div role="status" className="flex flex-col items-start gap-sm"><CorrectionStatus/></div>
    {editable ? <CorrectionForm key={`${state.requestId}:${state.revision}`} state={state as DirectCreation & { catalogUpdate: CatalogUpdate }}/>:null}
  </section>;
}

function CorrectionForm({ state }: { readonly state: DirectCreation & { catalogUpdate: CatalogUpdate } }) {
  const s = useXiaoyu(), { CATALOG_UPDATE_TEXT: T, DIRECT_CREATION_TEXT: D } = useMessages(), update = state.catalogUpdate;
  const [target, setTarget] = useState(state.fields.targetRef ?? ""), [value, setValue] = useState(state.fields.value ?? "");
  const [hasValue, setHasValue] = useState(Object.hasOwn(state.fields, "value"));
  useEffect(() => {
    setTarget(state.fields.targetRef ?? ""); setValue(state.fields.value ?? "");
    setHasValue(Object.hasOwn(state.fields, "value"));
  }, [state.requestId, state.revision]);
  const field = T.fields[update.field];
  const patch = () => ({ targetRef: target, ...(hasValue ? { value } : {}) });
  const limit = catalogUpdateLimit(state.module as CatalogUpdateModule, update.field) ?? 1000;
  let issue: string = T.errors[state.error as keyof typeof T.errors] ?? T.correct;
  if (state?.error === "update_target_missing") issue = T.notFound;
  else if (state?.error === "update_more_targets") issue = T.more;
  return <form className="flex min-w-0 flex-col gap-md" onSubmit={event => { event.preventDefault(); void s.client.sendDirectCreation(T.save, patch()); }}>
      <p className="text-body">{state.status === "draft" ? T.draft : T.needed}</p>
      {state.error ? <p role="alert" className="text-body-small text-warning-text">{issue}</p> : null}
      <Field><FieldLabel htmlFor="catalog-update-target">{T.target}</FieldLabel><Input id="catalog-update-target" value={target} maxLength={200} onChange={event => setTarget(event.target.value)}/></Field>
      {state.choices?.targetId && state.choices.targetId.length > 1 && target === state.fields.targetRef ? <Field>
        <FieldLabel htmlFor="catalog-update-choice">{T.choose}</FieldLabel>
        <NativeSelect id="catalog-update-choice" value="" onChange={event => { if (event.target.value) void s.client.sendDirectCreation(D.selected, { ...patch(), targetId: event.target.value }); }}>
          <option value="">{D.choose}</option>{state.choices.targetId.map(row => <option key={row.value} value={row.value}>{row.label}</option>)}
        </NativeSelect>
      </Field> : null}
      {update.field !== "remove" ? <Field><FieldLabel htmlFor="catalog-update-value">{field}</FieldLabel>
        {["status", "unit", "category", "priceRemoval"].includes(update.field) ? <NativeSelect id="catalog-update-value" value={value} onChange={event => { setValue(event.target.value); setHasValue(true); }}><option value="">{D.choose}</option>{state.choices?.value?.map(row => <option key={row.value} value={row.value}>{T.statuses[row.value as keyof typeof T.statuses] ?? row.label}</option>)}</NativeSelect> : <Textarea id="catalog-update-value" value={value} maxLength={limit} onChange={event => { setValue(event.target.value); setHasValue(true); }}/>}
      </Field> : <p>{T.deleteEffect}</p>}
      {update.field === "items" ? <p className="text-body-small text-muted-foreground">{T.itemsHint}</p> : null}
      {update.field === "price" ? <p className="text-body-small text-muted-foreground">{T.priceHint}</p> : null}
      <p className="text-body-small text-muted-foreground">{T.onlyField}</p>
      <div className="flex flex-wrap justify-end gap-sm"><Button type="button" variant="ghost" onClick={() => void s.client.sendDirectCreation(D.cancel)}>{D.cancel}</Button><Button type="submit" disabled={!target.trim() || !hasValue || update.field === "name" && !value.trim()}>{T.save}</Button></div>
    </form>;
}
