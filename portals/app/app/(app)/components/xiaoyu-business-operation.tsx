"use client";

import { useState } from "react";
import Link from "next/link";
import { readableText, readableBusinessNumber } from "../../domains/copilot/lib/form-review";
import { Button, Field, FieldLabel, Input, NativeSelect, StatusBadge, Textarea } from "@vxture/design-ui";
import { useLocale, useMessages } from "../lib/i18n/provider";
import { useXiaoyu } from "./xiaoyu-provider";
import { AssistantMessage } from "./assistant-conversation";
import { XiaoyuResultChanges } from "./xiaoyu-operation-summary";
import { operationDefinition, type BusinessOperation } from "../../domains/copilot/lib/business-operation";
import { operationOptions } from "../../domains/copilot/lib/operation-options";
import type { DirectCreation } from "../../domains/copilot/lib/direct-creation";
import { businessOperationInputPatch } from "../lib/business-operation-input";

function Outcome() {
  const locale = useLocale();
  const s = useXiaoyu(), { BUSINESS_OPERATION_TEXT: T } = useMessages(), state = s.direct, result = state?.result, op = state?.businessOperation;
  if (s.busy) return <><p>{T.working}</p><Button variant="secondary" onClick={s.client.stopDirectCreation}>{T.cancel}</Button></>;
  if (s.directError) return <><StatusBadge tone="warning">{T.unknown}</StatusBadge><Button variant="secondary" onClick={() => void s.client.checkDirectCreation()}>{T.check}</Button></>;
  if (result && op) return <>
    <StatusBadge tone="success">{T.titles[op.key]}</StatusBadge><p className="break-words">{readableText(result.name)} {readableBusinessNumber(result.number)}</p>
    <XiaoyuResultChanges result={result}/>
    {result.details ? <dl className="flex min-w-0 flex-col gap-sm">{result.details.map((row, i) => <div key={i}><dt className="text-body-small text-muted-foreground">{T.fields[row.key as keyof typeof T.fields] ?? T.detail}{row.subject ? ` / ${row.subject}` : ""}</dt><dd className="whitespace-pre-wrap break-words">{row.value === null ? T.empty : row.key === "objective" ? row.value : typeof row.value === "number" ? row.value.toLocaleString(locale) : T.values[row.value as keyof typeof T.values] ?? row.value}{row.currency ? ` ${row.currency}` : ""}</dd></div>)}</dl> : null}
    <Button render={<Link href={result.href} />} nativeButton={false}>{T.open}</Button>
  </>;
  if (state?.status === "cancelled") return <p>{T.cancelled}</p>;
  return null;
}

export function XiaoyuBusinessOperation() {
  const s = useXiaoyu(), state = s.direct;
  return <section className="flex min-w-0 flex-col gap-md" data-xiaoyu-business-operation>
    <AssistantMessage role="user"><p className="whitespace-pre-wrap break-words">{readableText(state?.command ?? s.directQuestion ?? "")}</p></AssistantMessage>
    {state?.answers.map((answer, i) => <AssistantMessage role="user" key={`${answer}:${i}`}><p className="whitespace-pre-wrap break-words">{readableText(answer)}</p></AssistantMessage>)}
    <div role="status" className="flex min-w-0 flex-col items-start gap-sm"><Outcome/></div>
    {!s.busy && !s.directError && state?.businessOperation && !state.result && state.status !== "cancelled" ? <OperationInput key={`${state.requestId}:${state.revision}`} state={state as DirectCreation & { businessOperation: BusinessOperation }}/>:null}
  </section>;
}

function operationInputKeys(state: DirectCreation & { businessOperation: BusinessOperation }, missing: readonly string[]): readonly string[] {
  const op = state.businessOperation;
  if (op.fields) return [...new Set([...op.fields, ...missing])];
  if (op.field) return [...new Set([op.field, ...missing])];
  if (state.status === "draft" || state.error && !missing.length && !state.missing.length) return operationDefinition(op).fields;
  return missing;
}

function OperationInput({ state }: { readonly state: DirectCreation & { businessOperation: BusinessOperation } }) {
  const s = useXiaoyu(), { BUSINESS_OPERATION_TEXT: T } = useMessages(), op = state.businessOperation, spec = operationDefinition(op);
  const [fields, setFields] = useState({ ...state.fields });
  const missing = state.missing.filter(key => (spec.fields as readonly string[]).includes(key));
  const keys = operationInputKeys(state, missing);
  const patch = () => businessOperationInputPatch(op, fields, keys, spec.target);
  return <form className="flex min-w-0 flex-col gap-md" onSubmit={event => { event.preventDefault(); void s.client.sendDirectCreation(T.save, patch()); }}>
    <p>{state.status === "draft" ? T.draft : T.needed}</p>
    {state.error ? <p role="alert" className="text-body-small text-warning-text">{T.errors[state.error as keyof typeof T.errors] ?? T.kept}</p> : null}
    {spec.target ? <Field><FieldLabel htmlFor="business-operation-target">{T.target}</FieldLabel><Input id="business-operation-target" value={fields.targetRef ?? ""} maxLength={200} onChange={event => setFields(p => ({ ...p, targetRef: event.target.value }))}/></Field> : null}
    {state.missing.some(key => key === "targetId" || key === "parentId") && Object.values(state.choices ?? {}).some(rows => rows.length) ? <Field><FieldLabel htmlFor="business-operation-choice">{T.choose}</FieldLabel><NativeSelect id="business-operation-choice" value="" onChange={event => { if (event.target.value) void s.client.sendDirectCreation(T.choose, { ...patch(), [state.missing.includes("parentId") ? "parentId" : "targetId"]: event.target.value }); }}><option value="">{T.choose}</option>{(state.choices?.[state.missing.includes("parentId") ? "parentId" : "targetId"] ?? []).map(row => <option key={row.value} value={row.value}>{T.values[row.label as keyof typeof T.values] ?? row.label}</option>)}</NativeSelect></Field> : null}
    {keys.map(key => <Field key={key}><FieldLabel htmlFor={`business-operation-${key}`}>{T.fields[key as keyof typeof T.fields] ?? T.detail}</FieldLabel>{(state.choices?.[key]?.length || operationOptions(op, key)) ? <NativeSelect id={`business-operation-${key}`} value={fields[key] ?? ""} onChange={event => setFields(p => ({ ...p, [key]: event.target.value }))}><option value="">{T.choose}</option>{(state.choices?.[key] ?? (operationOptions(op, key) ?? []).map(value => ({value,label:T.values[value as keyof typeof T.values] ?? value}))).map(row => <option key={row.value} value={row.value}>{T.values[row.label as keyof typeof T.values] ?? row.label}</option>)}</NativeSelect> : ["objective", "changeReason", "assumptions", "allocationNote", "capacityNote", "lessons"].includes(key) ? <Textarea id={`business-operation-${key}`} value={fields[key] ?? ""} maxLength={4000} onChange={event => setFields(p => ({ ...p, [key]: event.target.value }))}/> : <Input id={`business-operation-${key}`} value={fields[key] ?? ""} maxLength={key === "name" ? 200 : 4000} onChange={event => setFields(p => ({ ...p, [key]: event.target.value }))}/>}</Field>)}
    <div className="flex flex-wrap justify-end gap-sm"><Button type="button" variant="ghost" onClick={() => void s.client.sendDirectCreation(T.cancel)}>{T.cancel}</Button>{state.fields.targetId ? <Button type="button" variant="secondary" render={<Link href={state.fields.targetHref ?? `/strategy/${state.fields.targetId}`} />} nativeButton={false}>{T.open}</Button> : null}<Button type="submit">{T.save}</Button></div>
  </form>;
}
