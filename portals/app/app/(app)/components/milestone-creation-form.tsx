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
import { clearMilestoneCreation, milestoneCreationValidation, readMilestoneCreation, requestMilestoneDraft } from "../lib/milestone-creation";
import { emptyMilestoneCreation, mergeMilestoneSuggestions, milestoneDraftFromInput, type MilestoneChoice, type MilestoneCreationField, type MilestoneCreationInput, type MilestoneCreationResult, type MilestoneCreationValues } from "../../domains/delivery/lib/milestone-creation";
import type { NativeMilestoneInput } from "../../domains/delivery/native-milestone-service";
import { businessPageHref } from "../../domains/copilot/lib/business-route";
type SavedMilestone = { id: string; projectId: string; name: string; sequence: number };
export function MilestoneCreationForm({ projects, initialProjectId, scope, canAssist, onCreate, onAssist = requestMilestoneDraft }: {
  readonly projects: readonly MilestoneChoice[]; readonly initialProjectId?: string; readonly scope: string; readonly canAssist: boolean;
  readonly onCreate: (input: NativeMilestoneInput) => Promise<{ ok: boolean; error?: string; milestone?: SavedMilestone }>;
  readonly onAssist?: (input: MilestoneCreationInput, signal?: AbortSignal) => Promise<MilestoneCreationResult>;
}) {
  const { MILESTONE_CREATION_TEXT: T, MILESTONE_ERROR: E, DELIVERY_TEXT: D } = useMessages();
  const router = useRouter(), params = useSearchParams(), lock = useRef(false), id = useRef<string | null>(null), controller = useRef<AbortController | null>(null);
  const edited = useRef(new Set<MilestoneCreationField>()), manual = useRef(new Set<MilestoneCreationField>());
  const [form, setForm] = useState<MilestoneCreationValues>(() => {
    const project = projects.find(p => p.id === initialProjectId);
    return { ...emptyMilestoneCreation, projectId: project?.id ?? "", projectRef: project?.name ?? "", sequence: project ? String(project.nextSequence) : "" };
  });
  const [pending, setPending] = useState(false), [error, setError] = useState<string | null>(null), [saved, setSaved] = useState<SavedMilestone>();
  function set(key: MilestoneCreationField, value: string) {
    edited.current.add(key); manual.current.add(key);
    if (key !== "projectId") { setForm(current => ({ ...current, [key]: value })); return; }
    for (const field of ["projectRef", "sequence"] as const) { edited.current.add(field); manual.current.add(field); }
    const project = projects.find(p => p.id === value);
    setForm(current => ({ ...current, projectId: value, projectRef: project?.name ?? "", sequence: project ? String(project.nextSequence) : "" }));
  }
  const validation = milestoneCreationValidation(form), labels = { projectId: D.milestoneProject, name: D.milestoneName, sequence: D.milestoneSequence };
  const projectHref = (projectId: string) => businessPageHref("project", projectId) ?? "/delivery";
  async function save() {
    if (lock.current || !validation.ready) return;
    lock.current = true; controller.current?.abort(); setPending(true); setError(null); id.current ??= crypto.randomUUID();
    try {
      const result = await onCreate({ createId: id.current, projectId: form.projectId, sequence: Number(form.sequence), name: form.name.trim(), dueAt: form.dueAt || null });
      if (!result.ok || !result.milestone) { setError(E[result.error ?? "save_failed"] ?? T.retained); lock.current = false; return; }
      setSaved(result.milestone); clearMilestoneCreation(scope, params.get("start"));
    } catch { lock.current = false; setError(T.retained); }
    finally { setPending(false); }
  }
  if (saved) return <div className="flex flex-col gap-lg"><Banner tone="success" title={T.saved} description={T.savedHint}/><StrategyInfoCard><StrategyInfoContent><p>{saved.name}</p><p className="text-body-small text-muted-foreground">{T.sequenceValue(saved.sequence)}</p></StrategyInfoContent></StrategyInfoCard><div className="flex justify-end"><Button render={<Link href={projectHref(saved.projectId)} />} nativeButton={false}>{T.open}</Button></div></div>;
  return <FormPage form={<div className="flex flex-col gap-xl">
    {canAssist ? <NativeCreationAssistant directModule="milestone" value={form} scope={scope} disabled={pending} edited={edited} manual={manual} controller={controller} id="milestone-creation-input" dataAttribute="data-milestone-assistant" labels={T} readSeed={readMilestoneCreation} onAssist={onAssist}
      parse={text => { const local = milestoneDraftFromInput(text); return { patch: local.patch, reply: local.literalOnly ? T.ready : undefined }; }}
      merge={(current, patch, touched) => mergeMilestoneSuggestions(current, patch, touched, projects)} onPatch={patch => setForm(current => mergeMilestoneSuggestions(current, patch, edited.current, projects))}/> : null}
    <Section title={T.basics} action={<Button render={<Link href={`/delivery/new?edit=1${form.projectId ? `&project=${encodeURIComponent(form.projectId)}` : ""}`} />} nativeButton={false} size="sm" variant="ghost">{T.manage}</Button>}><StrategyInfoCard><StrategyInfoContent>{!projects.length ? <p className="text-body-small text-muted-foreground">{T.noProjects} <Link className="text-primary-text hover:underline" href="/delivery/project">{T.newProject}</Link></p> : null}<FormFields>
      <Field><FieldLabel htmlFor="milestone-create-project" required>{D.milestoneProject}</FieldLabel><NativeSelect id="milestone-create-project" aria-required value={form.projectId} disabled={pending} onChange={event => set("projectId", event.target.value)}><option value="">{D.milestonePickProject}</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}{" \u00b7 "}{p.projectNo}</option>)}</NativeSelect>{form.projectRef && !form.projectId ? <FieldDescription>{T.unmatched(form.projectRef)}</FieldDescription> : null}</Field>
      <Field><FieldLabel htmlFor="milestone-create-name" required>{D.milestoneName}</FieldLabel><Input id="milestone-create-name" aria-required maxLength={255} value={form.name} disabled={pending} onInput={event => set("name", event.currentTarget.value)} onChange={event => set("name", event.target.value)}/></Field>
      <Field><FieldLabel htmlFor="milestone-create-sequence" required>{D.milestoneSequence}</FieldLabel><Input id="milestone-create-sequence" type="number" min="0" step="1" aria-required value={form.sequence} disabled={pending} onInput={event => set("sequence", event.currentTarget.value)} onChange={event => set("sequence", event.target.value)}/><FieldDescription>{T.sequenceHint}</FieldDescription></Field>
      <Field><FieldLabel htmlFor="milestone-create-due">{D.milestoneDue}</FieldLabel><Input id="milestone-create-due" type="date" value={form.dueAt} disabled={pending} onInput={event => set("dueAt", event.currentTarget.value)} onChange={event => set("dueAt", event.target.value)}/></Field>
    </FormFields><p className="text-body-small text-muted-foreground">{T.pendingOnly}</p>
    {validation.missing.length ? <output className="text-body-small text-muted-foreground">{T.missing(validation.missing.map(key => labels[key]).join(T.separator))}</output> : null}
    {form.sequence && validation.invalidSequence ? <p role="alert" className="text-body-small text-destructive-text">{T.invalidSequence}</p> : null}
    {validation.invalidDate ? <p role="alert" className="text-body-small text-destructive-text">{T.invalidDate}</p> : null}
    {validation.longName ? <p role="alert" className="text-body-small text-destructive-text">{T.longName}</p> : null}
    </StrategyInfoContent></StrategyInfoCard></Section>
    <FormActions saveLabel={T.create} discardLabel={T.cancel} onSave={() => void save()} onDiscard={() => { controller.current?.abort(); router.push(form.projectId ? projectHref(form.projectId) : "/delivery"); }} pending={pending} saveDisabled={!validation.ready}/>
    {error ? <Banner tone="danger" title={T.failed} description={error}/> : null}
  </div>}/>;
}
