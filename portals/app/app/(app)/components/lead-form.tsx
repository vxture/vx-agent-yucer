"use client";

import { useTaskFormReview } from "./xiaoyu-form-review";
import { useXiaoyuForm, XiaoyuFormNotice } from "./use-xiaoyu-form";
import { useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button, Field, FieldLabel, NativeSelect, Section, StatusBadge } from "@vxture/design-ui";
import { useMessages } from "../lib/i18n/provider";
import { FormPage, useFormSubmit } from "./form-page";
import { LeadFields, blankLead, useLeadError, type LeadDraft } from "./lead-fields";
import type { LeadDetails } from "../../domains/signal/lib/lead-workspace";
import { mergeLeadSuggestions, type LeadDraftField, type LeadDraftInput, type LeadDraftResult } from "../../domains/signal/lib/lead-draft";
import { LeadCreationAssistant } from "./lead-creation-assistant";
import { clearLeadCreation } from "../lib/lead-creation";

export function LeadForm({ accounts, campaign, campaigns = [], initial, canCreateAccount = false, canAssist = false, draftScope = "", onSave, onAssist }: {
  readonly initial?: LeadDraft & {id:string};
  readonly campaigns?: readonly {id:string;name:string}[];
  readonly campaign?: { id: string; name: string };
  readonly canCreateAccount?: boolean;
  readonly canAssist?: boolean;
  readonly draftScope?: string;
  readonly onAssist?: (input: LeadDraftInput, signal?: AbortSignal) => Promise<LeadDraftResult>;
  readonly accounts: readonly { id: string; name: string }[];
  readonly onSave: (input: LeadDetails & { campaignId?: string | null }) => Promise<{ ok: boolean; error?: string; leadId?: string; leadNo?: string }>;
}) {
  const { LEAD_WORKSPACE_TEXT: T } = useMessages(), errorText = useLeadError();
  const review = useTaskFormReview();
  const params = useSearchParams();
  const simple = !initial && !review && !params.has("xyTask") && !params.has("xyForm");
  const edited = useRef(new Set<LeadDraftField>()), manual = useRef(new Set<LeadDraftField>()), extraction = useRef<AbortController | null>(null);
  const [form, setForm] = useState<LeadDraft>(()=>Object.fromEntries(Object.entries(blankLead).map(([key,value])=>[key,initial?.[key as keyof LeadDraft]??value])) as unknown as LeadDraft), [confirmed, setConfirmed] = useState(false);
  const [campaignId,setCampaignId] = useState(campaign?.id??"");
  const choices = campaign && !campaigns.some(c=>c.id===campaign.id) ? [campaign,...campaigns] : campaigns;
  const binding = useXiaoyuForm("lead",initial?.id??null,{...Object.fromEntries(Object.entries(form).filter(([key])=>key!=="id")),campaignId:campaignId||null},fields=>{
    const {campaignId:source,...patch}=fields;
    setForm(previous=>({...previous,...patch} as LeadDraft));
    if (source !== undefined) {setCampaignId(String(source??""));setConfirmed(false);}
  });
  const submit = useFormSubmit(`/lead?search=${encodeURIComponent(form.subject?.trim() ?? "")}`);
  const missing = [!form.companyName.trim() && T.company, !form.subject?.trim() && T.subject, campaignId && !initial && !confirmed && T.confirmedSource].filter(Boolean);
  const update = (next: LeadDraft) => {
    for (const key of Object.keys(blankLead) as LeadDraftField[]) if (form[key] !== next[key]) { edited.current.add(key); manual.current.add(key); }
    setForm(next);
  };
  const source = <Field><FieldLabel>{T.sourceCampaign}</FieldLabel><NativeSelect aria-label={T.sourceCampaign} value={campaignId} disabled={!!initial || submit.pending} onChange={e=>{setCampaignId(e.target.value);setConfirmed(false);}}><option value="">{T.none}</option>{choices.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</NativeSelect></Field>;
  return <FormPage form={<Section icon="target"><div className="flex flex-col gap-xl">
    {simple && canAssist ? <LeadCreationAssistant value={form} directLead={!campaignId && !form.ownerSub && !form.contactId} accounts={accounts} scope={draftScope} disabled={submit.pending} edited={edited} manual={manual} controller={extraction} onAssist={onAssist}
      onPatch={patch => setForm(previous => mergeLeadSuggestions(previous, patch, edited.current, accounts))}/> : null}
    <XiaoyuFormNotice binding={binding}/>
    <LeadFields accounts={accounts} value={form} onChange={update} compact={!!simple} disabled={submit.pending} canCreateAccount={canCreateAccount && !review}/>
    {simple && !campaignId ? <details><summary className="cursor-pointer text-label-medium">{T.sourceCampaign}</summary><div className="pt-md">{source}</div></details> : source}
    {campaignId && !initial ? <Field><label className="flex items-center gap-xs text-body-small"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)}/>{T.confirmedSource}</label></Field> : null}
    {missing.length ? <p role="status" className="text-body-small text-muted-foreground">{T.quickMissing(missing.join(T.quickSeparator))}</p> : null}
    <div className="flex items-center justify-end gap-md"><Button disabled={submit.pending || !!missing.length} onClick={() => {
      extraction.current?.abort();
      submit.run(async () => { const result = await onSave({ ...form, campaignId: campaignId || null }); if (result.ok) clearLeadCreation(draftScope, params.get("start")); return result; }, errorText);
    }}>{T.save}</Button>{submit.err ? <StatusBadge tone="danger">{submit.err}</StatusBadge> : null}</div>
  </div></Section>}/>;
}
