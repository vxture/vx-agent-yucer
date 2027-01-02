"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { Banner, Button, Field, FieldLabel, Input, NativeSelect, Textarea } from "@vxture/design-ui";
import { useMessages } from "../lib/i18n/provider";
import { FormActions, FormFields, FormFieldWide, FormPage } from "./form-page";
import { StrategyInfoCard, StrategyInfoContent } from "./strategy-info-card";
import { NativeCreationAssistant } from "./native-creation-assistant";
import { clearVisitCreation, readVisitCreation, requestVisitDraft } from "../lib/visit-creation";
import { emptyVisitCreation, mergeVisitSuggestions, validVisitLocal, visitCreationPlan, visitDraftFromInput, type VisitCreationField, type VisitCreationInput, type VisitCreationResult, type VisitCreationValues } from "../../domains/account/lib/visit-draft";
import type { VisitPlanContent } from "../../domains/account/lib/visit";
import { VisitTransport } from "./visit-workspace/client";

type VisitSaved = { visit: { id: string; visitNo: string; subject: string; accountId: string } };
type VisitCreate = { accountId: string; subject: string; plan: VisitPlanContent };
export function VisitCreationForm({ accounts, initialAccountId, initialOpportunity, draftScope, canAssist, onAssist = requestVisitDraft, onCreate }: {
  readonly accounts: readonly { id: string; name: string }[];
  readonly initialAccountId?: string;
  readonly initialOpportunity?: { id: string; accountId: string; name: string };
  readonly draftScope: string; readonly canAssist: boolean;
  readonly onAssist?: (input: VisitCreationInput, signal?: AbortSignal) => Promise<VisitCreationResult>;
  readonly onCreate?: (input: VisitCreate) => Promise<VisitSaved>;
}) {
  const { VISIT_CREATION_TEXT: T } = useMessages();
  const params = useSearchParams(), router = useRouter();
  const [transport] = useState(() => new VisitTransport());
  const [form, setForm] = useState<VisitCreationValues>(() => {
    const account = accounts.find(row => row.id === initialAccountId);
    return { ...emptyVisitCreation, accountId: account?.id ?? "", companyName: account?.name ?? "" };
  });
  const [pending, setPending] = useState(false), [error, setError] = useState(false), [saved, setSaved] = useState<VisitSaved["visit"] | null>(null);
  const [linkedOpportunity, setLinkedOpportunity] = useState(initialOpportunity?.id ?? "");
  const goalId = useRef(crypto.randomUUID()), locked = useRef(false);
  const controller = useRef<AbortController | null>(null), edited = useRef(new Set<VisitCreationField>()), manual = useRef(new Set<VisitCreationField>());
  const set = (field: VisitCreationField, value: string) => {
    edited.current.add(field); manual.current.add(field);
    if (field === "accountId") { edited.current.add("companyName"); manual.current.add("companyName"); setLinkedOpportunity(""); }
    setForm(current => ({ ...current, [field]: value, ...(field === "accountId" ? { companyName: accounts.find(a => a.id === value)?.name ?? "" } : {}) }));
  };
  const missing = [!form.accountId && T.account, !form.subject.trim() && T.subject].filter(Boolean);
  const duration = Number(form.durationMinutes || 60);
  const invalidTime = !!form.plannedAt && !validVisitLocal(form.plannedAt);
  const invalidDuration = !Number.isSafeInteger(duration) || duration < 15 || duration > 480;
  const people = form.attendeeNames.split(/[,\uff0c\u3001;\uff1b\n]/).map(name => name.trim()).filter(Boolean);
  const invalidPeople = people.length > 50 || people.some(name => name.length > 100);
  const ready = !missing.length && !invalidTime && !invalidDuration && !invalidPeople && form.subject.length <= 255 && form.goal.length <= 1000 && form.location.length <= 500;
  const cancelHref = form.accountId ? `/account/${form.accountId}` : "/account";
  async function save() {
    if (locked.current || !ready) return;
    locked.current = true; controller.current?.abort(); setPending(true); setError(false);
    try {
      const input = { accountId: form.accountId, subject: form.subject.trim(), plan: visitCreationPlan(form, goalId.current, initialOpportunity?.accountId === form.accountId ? linkedOpportunity : undefined) };
      const result = onCreate ? await onCreate(input) : await transport.mutation<VisitSaved>("/api/visits", "create", input);
      setSaved(result.visit); clearVisitCreation(draftScope, params.get("start"));
    } catch { locked.current = false; setError(true); }
    finally { setPending(false); }
  }
  if (saved) return <div className="flex flex-col gap-lg">
    <Banner tone="success" title={T.saved} description={T.savedHint}/>
    <StrategyInfoCard><StrategyInfoContent><p className="break-words text-body">{saved.subject}</p><p className="break-all text-body-small text-muted-foreground">{saved.visitNo}</p></StrategyInfoContent></StrategyInfoCard>
    <div className="flex flex-wrap justify-end gap-sm"><Button render={<Link href={`/account/${saved.accountId}`} />} nativeButton={false} variant="secondary">{T.backAccount}</Button><Button render={<Link href={`/copilot?visit=${saved.id}&account=${saved.accountId}`} />} nativeButton={false}>{T.open}</Button></div>
  </div>;
  return <FormPage form={<div className="flex flex-col gap-xl">
    {canAssist ? <NativeCreationAssistant directModule="visit" value={form} directContext={{ opportunityId: initialOpportunity?.accountId === form.accountId ? linkedOpportunity : "" }} scope={draftScope} disabled={pending} edited={edited} manual={manual} controller={controller}
      id="visit-creation-input" dataAttribute="data-visit-assistant" labels={T}
      readSeed={readVisitCreation} onAssist={onAssist}
      parse={text => { const draft = visitDraftFromInput(text, accounts); return { patch: draft.patch, reply: draft.literalOnly ? draft.unresolved ? T.partial : T.ready : undefined }; }}
      merge={(current, patch, fields) => mergeVisitSuggestions(current, patch, fields, accounts)}
      onPatch={patch => setForm(current => mergeVisitSuggestions(current, patch, edited.current, accounts))}/> : null}
    <StrategyInfoCard><StrategyInfoContent><FormFields>
      <Field><FieldLabel htmlFor="visit-create-account">{T.account} <span aria-hidden="true">*</span></FieldLabel><NativeSelect id="visit-create-account" aria-required="true" value={form.accountId} disabled={pending} onChange={e => set("accountId", e.target.value)}><option value="">{T.chooseAccount}</option>{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</NativeSelect>{form.companyName && !form.accountId ? <p className="text-body-small text-muted-foreground">{T.matchAccount(form.companyName)}</p> : null}</Field>
      <Field><FieldLabel htmlFor="visit-create-subject">{T.subject} <span aria-hidden="true">*</span></FieldLabel><Input id="visit-create-subject" aria-required="true" maxLength={255} value={form.subject} disabled={pending} onChange={e => set("subject", e.target.value)}/></Field>
      <Field><FieldLabel htmlFor="visit-create-mode">{T.mode}</FieldLabel><NativeSelect id="visit-create-mode" value={form.mode} disabled={pending} onChange={e => set("mode", e.target.value)}><option value="solo">{T.solo}</option><option value="partner">{T.partner}</option></NativeSelect></Field>
      <Field><FieldLabel htmlFor="visit-create-time">{T.time}</FieldLabel><Input id="visit-create-time" type="datetime-local" value={form.plannedAt} disabled={pending} onChange={e => set("plannedAt", e.target.value)}/>{invalidTime ? <p className="text-body-small text-danger">{T.invalidTime}</p> : null}</Field>
      <Field><FieldLabel htmlFor="visit-create-duration">{T.duration}</FieldLabel><Input id="visit-create-duration" type="number" min={15} max={480} step={1} placeholder="60" value={form.durationMinutes} disabled={pending} onChange={e => set("durationMinutes", e.target.value)}/>{invalidDuration ? <p className="text-body-small text-danger">{T.invalidDuration}</p> : null}</Field>
      <Field><FieldLabel htmlFor="visit-create-location">{T.location}</FieldLabel><Input id="visit-create-location" maxLength={500} value={form.location} disabled={pending} onChange={e => set("location", e.target.value)}/></Field>
      <Field><FieldLabel htmlFor="visit-create-people">{T.people}</FieldLabel><Input id="visit-create-people" maxLength={4000} value={form.attendeeNames} disabled={pending} onChange={e => set("attendeeNames", e.target.value)}/><p className="text-body-small text-muted-foreground">{invalidPeople ? T.invalidPeople : T.peopleHint}</p></Field>
      {initialOpportunity?.accountId === form.accountId ? <Field><FieldLabel htmlFor="visit-create-opportunity">{T.opportunity}</FieldLabel><NativeSelect id="visit-create-opportunity" value={linkedOpportunity} disabled={pending} onChange={e => setLinkedOpportunity(e.target.value)}><option value="">{T.none}</option><option value={initialOpportunity.id}>{initialOpportunity.name}</option></NativeSelect></Field> : null}
      <FormFieldWide><Field><FieldLabel htmlFor="visit-create-goal">{T.goal}</FieldLabel><Textarea id="visit-create-goal" maxLength={1000} rows={2} value={form.goal} disabled={pending} onChange={e => set("goal", e.target.value)}/></Field></FormFieldWide>
    </FormFields>{missing.length ? <output className="text-body-small text-muted-foreground">{T.missing(missing.join(T.separator))}</output> : null}<p className="text-body-small text-muted-foreground">{T.draftHint}</p></StrategyInfoContent></StrategyInfoCard>
    <FormActions saveLabel={T.save} discardLabel={T.cancel} onSave={() => void save()} onDiscard={() => { controller.current?.abort(); router.push(cancelHref); }} pending={pending} saveDisabled={!ready}/>
    {error ? <Banner tone="danger" title={T.saveFailed} description={T.retained}/> : null}
  </div>}/>;
}
