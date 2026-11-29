"use client";

import { useTaskFormReview } from "./xiaoyu-form-review";
import { useXiaoyuForm, XiaoyuFormNotice } from "./use-xiaoyu-form";
import { useState } from "react";
import { Button, Field, FieldLabel, NativeSelect, Section, StatusBadge } from "@vxture/design-ui";
import { useMessages } from "../lib/i18n/provider";
import { FormPage, useFormSubmit } from "./form-page";
import { LeadFields, blankLead, useLeadError, type LeadDraft } from "./lead-fields";
import type { LeadDetails } from "../../domains/signal/lib/lead-workspace";

export function LeadForm({ accounts, campaign, campaigns = [], initial, canCreateAccount = false, onSave }: {
  readonly initial?: LeadDraft & {id:string};
  readonly campaigns?: readonly {id:string;name:string}[];
  readonly campaign?: { id: string; name: string };
  readonly canCreateAccount?: boolean;
  readonly accounts: readonly { id: string; name: string }[];
  readonly onSave: (input: LeadDetails & { campaignId?: string | null }) => Promise<{ ok: boolean; error?: string; leadId?: string; leadNo?: string }>;
}) {
  const { LEAD_WORKSPACE_TEXT: T } = useMessages(), errorText = useLeadError();
  const review = useTaskFormReview();
  const [form, setForm] = useState<LeadDraft>(()=>Object.fromEntries(Object.entries(blankLead).map(([key,value])=>[key,initial?.[key as keyof LeadDraft]??value])) as unknown as LeadDraft), [confirmed, setConfirmed] = useState(false);
  const [campaignId,setCampaignId] = useState(campaign?.id??"");
  const choices = campaign && !campaigns.some(c=>c.id===campaign.id) ? [campaign,...campaigns] : campaigns;
  const binding = useXiaoyuForm("lead",initial?.id??null,{...Object.fromEntries(Object.entries(form).filter(([key])=>key!=="id")),campaignId:campaignId||null},fields=>{
    const {campaignId:source,...patch}=fields;
    setForm(previous=>({...previous,...patch} as LeadDraft));
    if (source !== undefined) {setCampaignId(String(source??""));setConfirmed(false);}
  });
  const submit = useFormSubmit(`/lead?search=${encodeURIComponent(form.subject?.trim() ?? "")}`);
  return <FormPage form={<Section icon="target"><div className="flex flex-col gap-xl">
    <XiaoyuFormNotice binding={binding}/>
    <Field><FieldLabel>{T.sourceCampaign}</FieldLabel><NativeSelect aria-label={T.sourceCampaign} value={campaignId} disabled={!!initial} onChange={e=>{setCampaignId(e.target.value);setConfirmed(false);}}><option value="">{T.none}</option>{choices.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</NativeSelect></Field>
    {campaignId && !initial ? <Field><label className="flex items-center gap-xs text-body-small"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)}/>{T.confirmedSource}</label></Field> : null}
    <LeadFields accounts={accounts} value={form} onChange={setForm} canCreateAccount={canCreateAccount && !review}/>
    <div className="flex items-center gap-md"><Button disabled={submit.pending || !form.subject?.trim() || !form.companyName.trim() || !!campaignId && !initial && !confirmed} onClick={() => submit.run(() => onSave({ ...form, campaignId: campaignId || null }), errorText)}>{T.save}</Button>{submit.err ? <StatusBadge tone="danger">{submit.err}</StatusBadge> : null}</div>
  </div></Section>}/>;
}
