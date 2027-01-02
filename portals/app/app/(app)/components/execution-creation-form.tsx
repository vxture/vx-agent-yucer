"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { Banner, Button, Field, FieldLabel, Input, NativeSelect } from "@vxture/design-ui";
import { useMessages } from "../lib/i18n/provider";
import { useMemberDirectory } from "../lib/member-names";
import { MemberPicker } from "./member-picker";
import { FormActions, FormFields, FormPage } from "./form-page";
import { StrategyInfoCard, StrategyInfoContent } from "./strategy-info-card";
import { NativeCreationAssistant } from "./native-creation-assistant";
import { clearExecutionCreation, readExecutionCreation, requestExecutionDraft } from "../lib/execution-creation";
import { emptyExecutionCreation, executionDraftFromInput, mergeExecutionSuggestions, type ExecutionChoices, type ExecutionCreationField, type ExecutionCreationInput, type ExecutionCreationResult } from "../../domains/campaign/lib/execution-creation";
import { validCampaignDay } from "../../domains/campaign/lib/creation";
import type { NativeExecutionInput } from "../../domains/campaign/native-execution-service";

export type ExecutionCreationSaved = { ok: boolean; error?: string; execution?: { id: string; campaignId: string; title: string } };
export function ExecutionCreationForm({ campaigns, initialCampaignId, draftScope, canAssist, onCreate, onAssist = requestExecutionDraft }: {
  readonly campaigns: ExecutionChoices["campaigns"]; readonly initialCampaignId?: string; readonly draftScope: string; readonly canAssist: boolean;
  readonly onCreate: (input: NativeExecutionInput) => Promise<ExecutionCreationSaved>;
  readonly onAssist?: (input: ExecutionCreationInput, signal?: AbortSignal) => Promise<ExecutionCreationResult>;
}) {
  const { EXECUTION_CREATION_TEXT: T, CAMPAIGN_TEXT: C, EXECUTION_ERROR: E } = useMessages();
  const router = useRouter(), params = useSearchParams(), members = useMemberDirectory();
  const choices = { campaigns, members };
  const [form, setForm] = useState(() => ({ ...emptyExecutionCreation, campaignId: initialCampaignId ?? "", campaignName: campaigns.find(c => c.id === initialCampaignId)?.name ?? "" }));
  const [pending, setPending] = useState(false), [error, setError] = useState<string | null>(null), [saved, setSaved] = useState<ExecutionCreationSaved["execution"]>();
  const createId = useRef<string | null>(null), locked = useRef(false), controller = useRef<AbortController | null>(null);
  const edited = useRef(new Set<ExecutionCreationField>()), manual = useRef(new Set<ExecutionCreationField>());
  const set = (key: ExecutionCreationField, value: string) => {
    edited.current.add(key); manual.current.add(key);
    const label = key === "campaignId" ? "campaignName" : key === "assigneeSub" ? "assigneeName" : null;
    if (label) { edited.current.add(label); manual.current.add(label); }
    setForm(current => ({ ...current, [key]: value, ...(key === "campaignId" ? { campaignName: campaigns.find(c => c.id === value)?.name ?? "" } : key === "assigneeSub" ? { assigneeName: members.find(m => m.sub === value)?.name ?? "" } : {}) }));
  };
  const missing = [!form.campaignId && C.executionCampaign, !form.title.trim() && C.executionTitle].filter(Boolean);
  const invalidDate = !!form.dueAt && !validCampaignDay(form.dueAt);
  const ready = !missing.length && !invalidDate && form.title.length <= 255 && form.actionType in C.executionTypeLabel;
  const href = form.campaignId ? `/campaign?focus=${encodeURIComponent(form.campaignId)}` : "/campaign";
  async function save() {
    if (!ready || locked.current) return;
    locked.current = true; controller.current?.abort(); setPending(true); setError(null);
    createId.current ??= crypto.randomUUID();
    try {
      const result = await onCreate({ createId: createId.current, campaignId: form.campaignId, title: form.title.trim(), actionType: form.actionType, assigneeSub: form.assigneeSub || null, dueAt: form.dueAt || null });
      if (!result.ok || !result.execution) { setError(E[result.error ?? "save_failed"] ?? T.retained); locked.current = false; return; }
      setSaved(result.execution); clearExecutionCreation(draftScope, params.get("start"));
    } catch { locked.current = false; setError(T.retained); }
    finally { setPending(false); }
  }
  if (saved) return <div className="flex flex-col gap-lg"><Banner tone="success" title={T.saved} description={T.savedHint}/>
    <StrategyInfoCard><StrategyInfoContent><p className="break-words text-body">{saved.title}</p><p className="text-body-small text-muted-foreground">{campaigns.find(c => c.id === saved.campaignId)?.name}</p></StrategyInfoContent></StrategyInfoCard>
    <div className="flex justify-end"><Button render={<Link href={`/campaign?focus=${encodeURIComponent(saved.campaignId)}`} />} nativeButton={false}>{T.open}</Button></div></div>;
  return <FormPage form={<div className="flex flex-col gap-xl">
    {canAssist ? <NativeCreationAssistant directModule="execution" value={form} scope={draftScope} disabled={pending} controller={controller} edited={edited} manual={manual}
      id="execution-creation-input" dataAttribute="data-execution-assistant" labels={T} readSeed={readExecutionCreation} onAssist={onAssist}
      parse={text => { const local = executionDraftFromInput(text); return { patch: local.patch, reply: local.literalOnly ? local.unresolved ? T.partial : T.ready : undefined }; }}
      merge={(current, patch, fields) => mergeExecutionSuggestions(current, patch, fields, choices)} onPatch={patch => setForm(current => mergeExecutionSuggestions(current, patch, edited.current, choices))}/> : null}
    <StrategyInfoCard><StrategyInfoContent><FormFields>
      <Field><FieldLabel htmlFor="execution-create-campaign">{C.executionCampaign} <span aria-hidden="true">*</span></FieldLabel><NativeSelect id="execution-create-campaign" aria-required="true" value={form.campaignId} disabled={pending} onChange={e => set("campaignId", e.target.value)}><option value="">{C.executionPickCampaign}</option>{campaigns.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</NativeSelect></Field>
      <Field><FieldLabel htmlFor="execution-create-title">{C.executionTitle} <span aria-hidden="true">*</span></FieldLabel><Input id="execution-create-title" aria-required="true" maxLength={255} value={form.title} disabled={pending} onChange={e => set("title", e.target.value)}/></Field>
      <Field><FieldLabel htmlFor="execution-create-type">{C.executionType}</FieldLabel><NativeSelect id="execution-create-type" value={form.actionType} disabled={pending} onChange={e => set("actionType", e.target.value)}>{Object.entries(C.executionTypeLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</NativeSelect></Field>
      <Field><FieldLabel htmlFor="execution-create-assignee">{C.executionAssignee}</FieldLabel><MemberPicker id="execution-create-assignee" value={form.assigneeSub} onValueChange={v => set("assigneeSub", v)} label={C.executionAssignee} disabled={pending}/></Field>
      <Field><FieldLabel htmlFor="execution-create-due">{C.executionDue}</FieldLabel><Input id="execution-create-due" type="date" value={form.dueAt} disabled={pending} onInput={e => set("dueAt", e.currentTarget.value)} onChange={e => set("dueAt", e.target.value)}/>{invalidDate ? <p className="text-body-small text-danger">{T.invalidDate}</p> : null}</Field>
    </FormFields>{missing.length ? <output className="text-body-small text-muted-foreground">{T.missing(missing.join(T.separator))}</output> : null}
    {form.campaignName && !form.campaignId ? <p className="text-body-small text-muted-foreground">{T.matchCampaign(form.campaignName)}</p> : null}
    {form.assigneeName && !form.assigneeSub ? <p className="text-body-small text-muted-foreground">{T.unresolvedAssignee}</p> : null}
    <p className="text-body-small text-muted-foreground">{T.pendingHint}</p></StrategyInfoContent></StrategyInfoCard>
    <FormActions saveLabel={T.create} discardLabel={T.cancel} pending={pending} saveDisabled={!ready} onSave={() => void save()} onDiscard={() => { controller.current?.abort(); router.push(href); }}/>
    {error ? <Banner tone="danger" title={T.saveFailed} description={<>{error} <Link href={href}>{T.open}</Link></>}/> : null}
  </div>}/>;
}
