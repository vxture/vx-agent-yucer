"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { Banner, Button, Field, FieldLabel, Input, NativeSelect } from "@vxture/design-ui";
import { useMessages } from "../lib/i18n/provider";
import { useMemberDirectory } from "../lib/member-names";
import { MemberPicker } from "./member-picker";
import { DateRangeField } from "./date-range-field";
import { FormActions, FormFields, FormPage } from "./form-page";
import { StrategyInfoCard, StrategyInfoContent } from "./strategy-info-card";
import { NativeCreationAssistant } from "./native-creation-assistant";
import { clearCampaignCreation, readCampaignCreation, requestCampaignDraft } from "../lib/campaign-creation";
import { campaignDraftFromInput, emptyCampaignCreation, mergeCampaignSuggestions, validCampaignDay, type CampaignChoices, type CampaignCreationField, type CampaignCreationInput, type CampaignCreationResult } from "../../domains/campaign/lib/creation";
import type { CampaignFormInput } from "./campaign-form";

export type CampaignCreationSaved = { ok: boolean; error?: string; campaign?: { id: string; name: string; campaignNo: string } };
export function CampaignCreationForm({ plans, segments, initialPlanId, initialSegmentId, initialNumber, defaultCurrency, draftScope, canAssist, onCreate, onAssist = requestCampaignDraft }: {
  readonly plans: CampaignChoices["plans"]; readonly segments: CampaignChoices["segments"];
  readonly initialPlanId?: string; readonly initialSegmentId?: string; readonly initialNumber: string;
  readonly defaultCurrency: string; readonly draftScope: string; readonly canAssist: boolean;
  readonly onCreate: (input: CampaignFormInput & { campaignNo: string }) => Promise<CampaignCreationSaved>;
  readonly onAssist?: (input: CampaignCreationInput, signal?: AbortSignal) => Promise<CampaignCreationResult>;
}) {
  const { CAMPAIGN_CREATION_TEXT: T, CAMPAIGN_TEXT: C, CAMPAIGN_FORM_ERROR: E } = useMessages();
  const router = useRouter(), params = useSearchParams(), members = useMemberDirectory();
  const choices = { plans, segments, members };
  const [form, setForm] = useState(() => ({ ...emptyCampaignCreation, campaignNo: initialNumber, currency: defaultCurrency,
    planId: initialPlanId ?? "", planName: plans.find(p => p.id === initialPlanId)?.name ?? "",
    segmentId: initialSegmentId ?? "", segmentName: segments.find(s => s.id === initialSegmentId)?.name ?? "" }));
  const [pending, setPending] = useState(false), [error, setError] = useState<string | null>(null), [saved, setSaved] = useState<CampaignCreationSaved["campaign"]>();
  const locked = useRef(false), controller = useRef<AbortController | null>(null);
  const edited = useRef(new Set<CampaignCreationField>()), manual = useRef(new Set<CampaignCreationField>());
  const set = (key: CampaignCreationField, value: string) => {
    edited.current.add(key); manual.current.add(key);
    const label = ({ planId: "planName", segmentId: "segmentName", ownerSub: "ownerName" } as const)[key as "planId" | "segmentId" | "ownerSub"];
    if (label) { edited.current.add(label); manual.current.add(label); }
    setForm(current => {
      const next = { ...current, [key]: value };
      if (key === "planId") { next.planName = plans.find(p => p.id === value)?.name ?? ""; if (next.segmentId && !plans.find(p => p.id === value)?.targetIds.includes(next.segmentId) && value) { next.segmentId = ""; next.segmentName = ""; } }
      if (key === "segmentId") next.segmentName = segments.find(s => s.id === value)?.name ?? "";
      if (key === "ownerSub") next.ownerName = members.find(m => m.sub === value)?.name ?? "";
      return next;
    });
  };
  const missing = [!form.name.trim() && C.formName, !form.campaignNo.trim() && C.formNo, !form.currency.trim() && C.formCurrency].filter(Boolean);
  const budget = form.budget.trim() === "" ? null : Number(form.budget);
  const invalidBudget = budget !== null && (!Number.isFinite(budget) || budget < 0 || budget > 999999999999.99);
  const invalidDates = (!!form.startsAt && !validCampaignDay(form.startsAt)) || (!!form.endsAt && !validCampaignDay(form.endsAt)) || !!form.startsAt && !!form.endsAt && form.endsAt < form.startsAt;
  const ready = !missing.length && !invalidBudget && !invalidDates && /^[A-Za-z]{3}$/.test(form.currency.trim()) && form.name.length <= 255 && form.campaignNo.length <= 64 && form.channel.length <= 64;
  const segmentOptions = segments.filter(s => !form.planId || plans.find(p => p.id === form.planId)?.targetIds.includes(s.id));
  const unresolved = [form.planName && !form.planId && C.formPlan, form.segmentName && !form.segmentId && C.formSegment, form.ownerName && !form.ownerSub && C.formOwner].filter(Boolean);
  async function save() {
    if (!ready || locked.current) return;
    locked.current = true; controller.current?.abort(); setPending(true); setError(null);
    try {
      const result = await onCreate({ campaignNo: form.campaignNo.trim(), name: form.name.trim(), planId: form.planId || null, segmentId: form.segmentId || null,
        channel: form.channel.trim() || null, budgetAmount: budget, currency: form.currency.trim().toUpperCase(), ownerSub: form.ownerSub || null, startsAt: form.startsAt || null, endsAt: form.endsAt || null });
      if (!result.ok || !result.campaign) { setError(result.error === "campaign_no_taken" ? T.numberTaken : E[result.error ?? "save_failed"] ?? T.retained); locked.current = false; return; }
      setSaved(result.campaign); clearCampaignCreation(draftScope, params.get("start"));
    } catch { locked.current = false; setError(T.retained); }
    finally { setPending(false); }
  }
  if (saved) return <div className="flex flex-col gap-lg"><Banner tone="success" title={T.saved} description={T.savedHint}/>
    <StrategyInfoCard><StrategyInfoContent><p className="break-words text-body">{saved.name}</p><p className="break-all text-body-small text-muted-foreground">{saved.campaignNo}</p></StrategyInfoContent></StrategyInfoCard>
    <div className="flex justify-end"><Button render={<Link href={`/campaign?focus=${encodeURIComponent(saved.id)}`} />} nativeButton={false}>{T.open}</Button></div></div>;
  return <FormPage form={<div className="flex flex-col gap-xl">
    {canAssist ? <NativeCreationAssistant directModule="campaign" value={form} scope={draftScope} disabled={pending} controller={controller} edited={edited} manual={manual}
      id="campaign-creation-input" dataAttribute="data-campaign-assistant" labels={T} readSeed={readCampaignCreation} onAssist={onAssist}
      parse={text => { const local = campaignDraftFromInput(text); return { patch: local.patch, reply: local.literalOnly ? local.unresolved ? T.partial : T.ready : undefined }; }}
      merge={(current, patch, fields) => mergeCampaignSuggestions(current, patch, fields, choices)} onPatch={patch => setForm(current => mergeCampaignSuggestions(current, patch, edited.current, choices))}/> : null}
    <StrategyInfoCard><StrategyInfoContent><FormFields>
      <Field><FieldLabel htmlFor="campaign-create-name">{C.formName} <span aria-hidden="true">*</span></FieldLabel><Input id="campaign-create-name" aria-required="true" maxLength={255} value={form.name} disabled={pending} onChange={e => set("name", e.target.value)}/></Field>
      <Field><FieldLabel htmlFor="campaign-create-no">{C.formNo} <span aria-hidden="true">*</span></FieldLabel><Input id="campaign-create-no" aria-required="true" maxLength={64} value={form.campaignNo} disabled={pending} onChange={e => set("campaignNo", e.target.value)}/><p className="text-body-small text-muted-foreground">{T.numberHint}</p></Field>
      <Field><FieldLabel htmlFor="campaign-create-channel">{C.formChannel}</FieldLabel><NativeSelect id="campaign-create-channel" value={form.channel} disabled={pending} onChange={e => set("channel", e.target.value)}><option value="">{T.optional}</option>{Object.entries(C.channelLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}{form.channel && !(form.channel in C.channelLabel) ? <option value={form.channel}>{form.channel}</option> : null}</NativeSelect></Field>
      <Field><FieldLabel htmlFor="campaign-create-owner">{C.formOwner}</FieldLabel><MemberPicker id="campaign-create-owner" value={form.ownerSub} onValueChange={v => set("ownerSub", v)} disabled={pending} label={C.formOwner}/></Field>
      <Field><FieldLabel htmlFor="campaign-create-budget">{C.formBudget}</FieldLabel><Input id="campaign-create-budget" type="number" min={0} step="any" value={form.budget} disabled={pending} onChange={e => set("budget", e.target.value)}/>{invalidBudget ? <p className="text-body-small text-danger">{T.invalidBudget}</p> : null}</Field>
      <Field><FieldLabel htmlFor="campaign-create-currency">{C.formCurrency} <span aria-hidden="true">*</span></FieldLabel><Input id="campaign-create-currency" aria-required="true" maxLength={3} value={form.currency} disabled={pending} onChange={e => set("currency", e.target.value)}/></Field>
      <DateRangeField id="campaign-create-dates" startOn={form.startsAt} endOn={form.endsAt} allowPartial disabled={pending} onChange={(a, b) => { set("startsAt", a); set("endsAt", b); }}/>
      <Field><FieldLabel htmlFor="campaign-create-plan">{C.formPlan}</FieldLabel><NativeSelect id="campaign-create-plan" value={form.planId} disabled={pending} onChange={e => set("planId", e.target.value)}><option value="">{T.optional}</option>{plans.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</NativeSelect></Field>
      <Field><FieldLabel htmlFor="campaign-create-segment">{C.formSegment}</FieldLabel><NativeSelect id="campaign-create-segment" value={form.segmentId} disabled={pending} onChange={e => set("segmentId", e.target.value)}><option value="">{T.optional}</option>{segmentOptions.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</NativeSelect></Field>
    </FormFields>{missing.length ? <output className="text-body-small text-muted-foreground">{T.missing(missing.join(T.separator))}</output> : null}
    {unresolved.length ? <p className="text-body-small text-muted-foreground">{T.unresolved(unresolved.join(T.separator))}</p> : null}
    {invalidDates ? <p className="text-body-small text-danger">{T.invalidDates}</p> : null}<p className="text-body-small text-muted-foreground">{T.draftHint}</p></StrategyInfoContent></StrategyInfoCard>
    <FormActions saveLabel={C.formCreate} discardLabel={T.cancel} pending={pending} saveDisabled={!ready} onSave={() => void save()} onDiscard={() => { controller.current?.abort(); router.push("/campaign"); }}/>
    {error ? <Banner tone="danger" title={T.saveFailed} description={error}/> : null}
  </div>}/>;
}
