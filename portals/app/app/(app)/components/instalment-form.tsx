"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Banner, Button, Field, FieldDescription, FieldLabel, Input, NativeSelect } from "@vxture/design-ui";
import { useMessages } from "../lib/i18n/provider";
import { FormActions, FormFields, FormPage } from "./form-page";
import { Section } from "./help-section";
import { StrategyInfoCard, StrategyInfoContent } from "./strategy-info-card";
import { NativeCreationAssistant } from "./native-creation-assistant";
import { clearInstalmentCreation, instalmentCreationValidation, readInstalmentCreation, requestInstalmentDraft } from "../lib/instalment-creation";
import { emptyInstalmentCreation, mergeInstalmentSuggestions, instalmentDraftFromInput, type InstalmentChoices, type InstalmentCreationField, type InstalmentCreationInput, type InstalmentCreationResult, type InstalmentCreationValues } from "../../domains/delivery/lib/instalment-creation";
import type { NativeInstalmentInput } from "../../domains/delivery/native-instalment-service";
type Saved = { id: string; projectId: string; milestoneId: string; sequence: number };
export function InstalmentForm({ choices, initialProjectId, scope, canAssist, returnHref = "/collection", accountId, scopeLabel, onCreate, onAssist = requestInstalmentDraft }: {
  readonly choices: InstalmentChoices; readonly initialProjectId?: string; readonly scope: string; readonly canAssist: boolean; readonly returnHref?: string; readonly accountId?: string; readonly scopeLabel?: string;
  readonly onCreate: (input: NativeInstalmentInput) => Promise<{ ok: boolean; error?: string; instalment?: Saved }>;
  readonly onAssist?: (input: InstalmentCreationInput, signal?: AbortSignal) => Promise<InstalmentCreationResult>;
}) {
  const { INSTALMENT_CREATION_TEXT: T, INSTALMENT_FORM_ERROR: E, DELIVERY_TEXT: D } = useMessages();
  const router = useRouter(), params = useSearchParams(), lock = useRef(false), id = useRef<string | null>(null), controller = useRef<AbortController | null>(null);
  const edited = useRef(new Set<InstalmentCreationField>()), manual = useRef(new Set<InstalmentCreationField>());
  const [form, setForm] = useState<InstalmentCreationValues>(() => {
    const project = choices.projects.find(p => p.id === initialProjectId);
    return { ...emptyInstalmentCreation, projectId: project?.id ?? "", projectRef: project?.name ?? "", currency: project?.currency ?? "" };
  });
  const [pending, setPending] = useState(false), [error, setError] = useState<string | null>(null), [saved, setSaved] = useState<Saved>();
  function set(key: InstalmentCreationField, value: string) {
    edited.current.add(key); manual.current.add(key);
    if (key === "projectId") {
      for (const field of ["projectRef", "milestoneId", "milestoneRef"] as const) { edited.current.add(field); manual.current.add(field); }
      const project = choices.projects.find(p => p.id === value);
      setForm(current => ({ ...current, projectId: value, projectRef: project?.name ?? "", milestoneId: "", milestoneRef: "", currency: manual.current.has("currency") ? current.currency : project?.currency ?? "" }));
    } else if (key === "milestoneId") {
      for (const field of ["projectId", "projectRef", "milestoneRef"] as const) { edited.current.add(field); manual.current.add(field); }
      setForm(current => ({ ...current, milestoneId: value, milestoneRef: choices.milestones.find(m => m.id === value)?.name ?? "" }));
    } else setForm(current => ({ ...current, [key]: value }));
  }
  const validation = instalmentCreationValidation(form), labels = { projectId: D.instalmentProject, milestoneId: D.instalmentGate, plannedAmount: D.instalmentAmount, currency: D.formCurrency };
  const gates = choices.milestones.filter(m => m.projectId === form.projectId);
  const savedHref = saved ? `/collection?${new URLSearchParams({ ...(accountId ? { account: accountId } : {}), project: saved.projectId })}` : returnHref;
  async function save() {
    if (lock.current || !validation.ready) return;
    lock.current = true; controller.current?.abort(); setPending(true); setError(null); id.current ??= crypto.randomUUID();
    try {
      const result = await onCreate({ createId: id.current, projectId: form.projectId, milestoneId: form.milestoneId, plannedAmount: Number(form.plannedAmount), currency: form.currency.trim().toUpperCase(), dueAt: form.dueAt || null });
      if (!result.ok || !result.instalment) { setError(E[result.error ?? "save_failed"] ?? T.retained); lock.current = false; return; }
      setSaved(result.instalment); clearInstalmentCreation(scope, params.get("start"));
    } catch { lock.current = false; setError(T.retained); }
    finally { setPending(false); }
  }
  if (saved) return <div className="flex flex-col gap-lg"><Banner tone="success" title={T.saved} description={T.savedHint}/><StrategyInfoCard><StrategyInfoContent><p>{choices.projects.find(p => p.id === saved.projectId)?.name}</p><p className="text-body-small text-muted-foreground">{T.sequenceValue(saved.sequence)}</p></StrategyInfoContent></StrategyInfoCard><div className="flex justify-end"><Button render={<Link href={savedHref} />} nativeButton={false}>{T.open}</Button></div></div>;
  return <FormPage form={<div className="flex flex-col gap-xl">
    {canAssist ? <NativeCreationAssistant directModule="instalment" directContext={accountId ? { accountId } : undefined} value={form} scope={scope} disabled={pending} edited={edited} manual={manual} controller={controller} id="instalment-creation-input" dataAttribute="data-instalment-assistant" labels={T} readSeed={readInstalmentCreation} onAssist={onAssist}
      parse={text => { const local = instalmentDraftFromInput(text); return { patch: local.patch, reply: local.literalOnly ? T.ready : undefined }; }}
      merge={(current, patch, touched) => mergeInstalmentSuggestions(current, patch, touched, choices)} onPatch={patch => setForm(current => mergeInstalmentSuggestions(current, patch, edited.current, choices))}/> : null}
    <Section title={T.basics}><StrategyInfoCard><StrategyInfoContent>{scopeLabel ? <p className="text-body-small text-muted-foreground">{scopeLabel}</p> : null}
    {!choices.projects.length ? <p className="text-body-small text-muted-foreground">{T.noProjects} <Link className="text-primary-text hover:underline" href="/delivery/project">{T.newProject}</Link></p> : null}
    <FormFields>
      <Field><FieldLabel htmlFor="instalment-create-project" required>{D.instalmentProject}</FieldLabel><NativeSelect id="instalment-create-project" aria-required value={form.projectId} disabled={pending} onChange={event => set("projectId", event.target.value)}><option value="">{D.instalmentPickProject}</option>{choices.projects.map(p => <option key={p.id} value={p.id}>{p.name}{" \u00b7 "}{p.projectNo}</option>)}</NativeSelect>{form.projectRef && !form.projectId ? <FieldDescription>{T.unmatched(form.projectRef)}</FieldDescription> : null}</Field>
      <Field><FieldLabel htmlFor="instalment-create-gate" required>{D.instalmentGate}</FieldLabel><NativeSelect id="instalment-create-gate" aria-required value={form.milestoneId} disabled={pending || !form.projectId} onChange={event => set("milestoneId", event.target.value)}><option value="">{D.instalmentPickGate}</option>{gates.map(m => <option key={m.id} value={m.id}>{m.sequence}. {m.name}</option>)}</NativeSelect>{form.milestoneRef && !form.milestoneId ? <FieldDescription>{T.unmatched(form.milestoneRef)}</FieldDescription> : null}{form.projectId && !gates.length ? <FieldDescription>{T.noGates} <Link className="text-primary-text hover:underline" href={`/delivery/new?project=${encodeURIComponent(form.projectId)}`}>{T.newMilestone}</Link></FieldDescription> : null}</Field>
      <Field><FieldLabel htmlFor="instalment-create-amount" required>{D.instalmentAmount}</FieldLabel><Input id="instalment-create-amount" aria-required type="number" min="0" step="0.01" value={form.plannedAmount} disabled={pending} onInput={event => set("plannedAmount", event.currentTarget.value)} onChange={event => set("plannedAmount", event.target.value)}/></Field>
      <Field><FieldLabel htmlFor="instalment-create-currency" required>{D.formCurrency}</FieldLabel><Input id="instalment-create-currency" aria-required maxLength={3} value={form.currency} disabled={pending} onInput={event => set("currency", event.currentTarget.value)} onChange={event => set("currency", event.target.value)}/></Field>
      <Field><FieldLabel htmlFor="instalment-create-due">{D.instalmentDue}</FieldLabel><Input id="instalment-create-due" type="date" value={form.dueAt} disabled={pending} onInput={event => set("dueAt", event.currentTarget.value)} onChange={event => set("dueAt", event.target.value)}/></Field>
    </FormFields><p className="text-body-small text-muted-foreground">{T.plannedOnly}</p>
    {validation.missing.length ? <output className="text-body-small text-muted-foreground">{T.missing(validation.missing.map(key => labels[key]).join(T.separator))}</output> : null}
    {form.plannedAmount && validation.invalidAmount ? <p role="alert" className="text-body-small text-destructive-text">{T.invalidAmount}</p> : null}
    {form.currency && validation.invalidCurrency ? <p role="alert" className="text-body-small text-destructive-text">{T.invalidCurrency}</p> : null}
    {validation.invalidDate ? <p role="alert" className="text-body-small text-destructive-text">{T.invalidDate}</p> : null}
    </StrategyInfoContent></StrategyInfoCard></Section>
    <FormActions saveLabel={T.create} discardLabel={T.cancel} onSave={() => void save()} onDiscard={() => { controller.current?.abort(); router.push(returnHref); }} pending={pending} saveDisabled={!validation.ready}/>
    {error ? <Banner tone="danger" title={T.failed} description={error}/> : null}
  </div>}/>;
}
