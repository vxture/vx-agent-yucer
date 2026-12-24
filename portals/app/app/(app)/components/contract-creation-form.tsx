"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Banner, Button, Field, FieldDescription, FieldLabel, Input, NativeSelect } from "@vxture/design-ui";
import { Tag } from "./tag";
import { useMessages } from "../lib/i18n/provider";
import { FormActions, FormFields, FormPage } from "./form-page";
import { Section } from "./help-section";
import { StrategyInfoCard, StrategyInfoContent } from "./strategy-info-card";
import { NativeCreationAssistant } from "./native-creation-assistant";
import { DateRangeField } from "./date-range-field";
import { clearContractCreation, readContractCreation, requestContractDraft } from "../lib/contract-creation";
import { contractDraftFromInput, emptyContractCreation, mergeContractSuggestions, type ContractChoices, type ContractCreationField, type ContractCreationInput, type ContractCreationResult, type ContractCreationValues } from "../../domains/delivery/lib/contract-creation";
import type { NativeContractInput } from "../../domains/delivery/native-contract-service";
import { validCloseDate } from "../../domains/pipeline/lib/opportunity-draft";
type SavedContract = { id: string; name: string; contractNo: string; accountId: string };
export function ContractCreationForm({ accounts, opportunities, initialAccountId, initialOpportunityId, scope, canAssist, onCreate, onAssist = requestContractDraft }: ContractChoices & {
  readonly initialAccountId?: string; readonly initialOpportunityId?: string; readonly scope: string; readonly canAssist: boolean;
  readonly onCreate: (input: NativeContractInput) => Promise<{ ok: boolean; error?: string; contract?: SavedContract }>;
  readonly onAssist?: (input: ContractCreationInput, signal?: AbortSignal) => Promise<ContractCreationResult>;
}) {
  const { CONTRACT_CREATION_TEXT: T, CONTRACT_TEXT: C, CONTRACT_ERROR: E } = useMessages();
  const router = useRouter(), params = useSearchParams(), locked = useRef(false), id = useRef<string | null>(null);
  const controller = useRef<AbortController | null>(null), edited = useRef(new Set<ContractCreationField>()), manual = useRef(new Set<ContractCreationField>());
  const [form, setForm] = useState<ContractCreationValues>(() => ({ ...emptyContractCreation, accountId: initialAccountId ?? "", companyName: accounts.find(a => a.id === initialAccountId)?.name ?? "", opportunityId: initialOpportunityId ?? "", opportunityName: opportunities.find(o => o.id === initialOpportunityId)?.name ?? "" }));
  const [pending, setPending] = useState(false), [error, setError] = useState<string | null>(null), [saved, setSaved] = useState<SavedContract>();
  const choices = { accounts, opportunities };
  function set(key: ContractCreationField, value: string) {
    edited.current.add(key); manual.current.add(key);
    if (key === "accountId") for (const field of ["companyName", "opportunityId", "opportunityName"] as const) { edited.current.add(field); manual.current.add(field); }
    if (key === "opportunityId") { edited.current.add("opportunityName"); manual.current.add("opportunityName"); }
    setForm(v => ({ ...v, [key]: value, ...(key === "accountId" ? { companyName: accounts.find(a => a.id === value)?.name ?? "", opportunityId: "", opportunityName: "" } : {}), ...(key === "opportunityId" ? { opportunityName: opportunities.find(o => o.id === value)?.name ?? "" } : {}) }));
  }
  const missing = [!form.accountId && T.account, !form.contractNo.trim() && C.fieldNo, !form.name.trim() && C.fieldName].filter(Boolean);
  const invalidDates = [form.termStart, form.termEnd, form.signedAt].some(d => !!d && !validCloseDate(d)) || !!form.termStart && !!form.termEnd && form.termEnd < form.termStart;
  const invalidAmount = !!form.totalAmount.trim() && (!/^\d+(?:\.\d{1,2})?$/.test(form.totalAmount) || Number(form.totalAmount) >= 1e16);
  const invalidNotice = !/^\d{1,3}$/.test(form.noticeDays) || Number(form.noticeDays) > 365;
  const ready = !missing.length && !invalidDates && !invalidAmount && !invalidNotice && form.name.trim().length <= 255 && form.contractNo.trim().length <= 64 && /^[A-Z]{3}$/.test(form.currency);
  const back = form.accountId ? `/account/${form.accountId}#contracts` : "/account";
  async function save() {
    if (locked.current || !ready) return;
    locked.current = true; controller.current?.abort(); setPending(true); setError(null); id.current ??= crypto.randomUUID();
    try {
      const result = await onCreate({ createId: id.current, accountId: form.accountId, contractNo: form.contractNo.trim(), name: form.name.trim(), opportunityId: form.opportunityId || null, currency: form.currency, noticeDays: Number(form.noticeDays), totalAmount: form.totalAmount.trim() ? Number(form.totalAmount) : null, termStart: form.termStart || null, termEnd: form.termEnd || null, signedAt: form.signedAt || null });
      if (!result.ok || !result.contract) { setError(E[result.error ?? "save_failed"] ?? T.retained); locked.current = false; return; }
      setSaved(result.contract); clearContractCreation(scope, params.get("start"));
    } catch { locked.current = false; setError(T.retained); }
    finally { setPending(false); }
  }
  if (saved) return <div className="flex flex-col gap-lg"><Banner tone="success" title={T.saved} description={T.savedHint} /><StrategyInfoCard><StrategyInfoContent><p className="text-body">{saved.name}</p><p className="text-body-small text-muted-foreground">{saved.contractNo}</p></StrategyInfoContent></StrategyInfoCard><div className="flex justify-end"><Button asChild><Link href={`/account/${saved.accountId}#contract-${saved.id}`}>{T.open}</Link></Button></div></div>;
  const input = (key: "contractNo" | "name" | "totalAmount" | "currency" | "noticeDays" | "signedAt", label: string, required = false, type = "text") => <Field><FieldLabel htmlFor={`contract-create-${key}`} required={required}>{label}</FieldLabel><Input id={`contract-create-${key}`} aria-required={required || undefined} type={type} value={form[key]} disabled={pending} onInput={e => set(key, e.currentTarget.value)} onChange={e => set(key, e.target.value)} /></Field>;
  return <FormPage form={<div className="flex flex-col gap-xl">
    {canAssist ? <NativeCreationAssistant value={form} scope={scope} disabled={pending} edited={edited} manual={manual} controller={controller} id="contract-creation-input" dataAttribute="data-contract-assistant" labels={T}
      readSeed={readContractCreation} onAssist={onAssist} parse={text => { const local = contractDraftFromInput(text); return { patch: local.patch, reply: local.literalOnly ? T.ready : undefined }; }}
      merge={(current, patch, touched) => mergeContractSuggestions(current, patch, touched, choices)} onPatch={patch => setForm(current => mergeContractSuggestions(current, patch, edited.current, choices))} /> : null}
    <Section title={T.basics} action={<Tag tone="neutral">{C.statusDraft}</Tag>}><StrategyInfoCard><StrategyInfoContent><FormFields>
      <Field><FieldLabel htmlFor="contract-create-account" required>{T.account}</FieldLabel><NativeSelect id="contract-create-account" aria-required value={form.accountId} disabled={pending} onChange={e => set("accountId", e.target.value)}><option value="">{T.chooseAccount}</option>{accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</NativeSelect>{form.companyName && !form.accountId ? <FieldDescription>{T.unmatched(form.companyName)}</FieldDescription> : null}</Field>
      {input("contractNo", C.fieldNo, true)}{input("name", C.fieldName, true)}
      <Field><FieldLabel htmlFor="contract-create-opportunity">{C.fieldDeal}</FieldLabel><NativeSelect id="contract-create-opportunity" value={form.opportunityId} disabled={pending || !form.accountId} onChange={e => set("opportunityId", e.target.value)}><option value="">{C.fieldDealNone}</option>{opportunities.filter(o => o.accountId === form.accountId).map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</NativeSelect>{form.opportunityName && !form.opportunityId ? <FieldDescription>{T.unmatchedOpportunity(form.opportunityName)}</FieldDescription> : null}</Field>
      {input("totalAmount", C.fieldAmount, false, "number")}{input("currency", C.fieldCurrency, true)}
    </FormFields><p className="text-body-small text-muted-foreground">{T.frozen}</p>{missing.length ? <output className="text-body-small text-muted-foreground">{T.missing(missing.join(T.separator))}</output> : null}{invalidAmount ? <p role="alert" className="text-body-small text-destructive-text">{T.invalidAmount}</p> : null}</StrategyInfoContent></StrategyInfoCard></Section>
    <Section title={T.dates}><StrategyInfoCard><StrategyInfoContent><FormFields><DateRangeField id="contract-create-term" startOn={form.termStart} endOn={form.termEnd} disabled={pending} allowPartial onChange={(start, end) => { set("termStart", start); set("termEnd", end); }} />{input("signedAt", C.fieldSigned, false, "date")}{input("noticeDays", C.fieldNotice, false, "number")}</FormFields><p className="text-body-small text-muted-foreground">{T.defaults}</p>{invalidDates ? <p role="alert" className="text-body-small text-destructive-text">{T.invalidDates}</p> : null}{invalidNotice ? <p role="alert" className="text-body-small text-destructive-text">{E.notice_out_of_range}</p> : null}</StrategyInfoContent></StrategyInfoCard></Section>
    <FormActions saveLabel={T.create} discardLabel={T.cancel} onSave={() => void save()} onDiscard={() => { controller.current?.abort(); router.push(back); }} pending={pending} saveDisabled={!ready} />
    {error ? <Banner tone="danger" title={T.failed} description={error} /> : null}
  </div>} />;
}
