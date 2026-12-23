"use client";

import { useEffect, useState, useTransition } from "react";
import { Button, Field, FieldLabel, Input, NativeSelect, Textarea } from "@vxture/design-ui";
import type { LeadDetails } from "../../domains/signal/lib/lead-workspace";
import { leadContacts, createLeadCustomer } from "../lead/workspace-actions";
import { ReconMemberPicker } from "./recon-workspace";
import { FormFields } from "./form-page";
import { useMessages } from "../lib/i18n/provider";
import styles from "./recon-workspace.module.css";

export type LeadDraft = Required<LeadDetails>;
export const blankLead: LeadDraft = { subject: "", summary: "", companyName: "", contactName: null, accountId: null, contactId: null, ownerSub: null, nextFollowUpOn: null };
export function useLeadError() {
  const { LEAD_WORKSPACE_TEXT: T, SIGNAL_ACTION_ERROR: E } = useMessages();
  const errors: Record<string, string> = { subject_required: T.subjectRequired, demand_too_long: T.tooLong, demand_invalid: T.tooLong,
    follow_up_invalid: T.dateInvalid, member_unavailable: T.memberUnavailable, account_unavailable: T.accountUnavailable,
    lead_changed: T.changed, contact_unavailable: T.contactUnavailable, lead_final: T.finalError };
  return (code?: string) => errors[code ?? ""] ?? E[code ?? ""] ?? T.saveFailed;
}
export function LeadFields({ value, onChange, accounts, canCreateAccount, disabled, linksDisabled, compact = false }: {
  readonly value: LeadDraft; readonly onChange: (next: LeadDraft) => void;
  readonly accounts: readonly { id: string; name: string }[]; readonly canCreateAccount: boolean; readonly disabled?: boolean; readonly linksDisabled?: boolean;
  readonly compact?: boolean;
}) {
  const { LEAD_WORKSPACE_TEXT: T } = useMessages(), errorText = useLeadError();
  const [contacts, setContacts] = useState<{ id: string; name: string; title: string | null }[]>([]);
  const [loading, setLoading] = useState(false), [loadError, setLoadError] = useState(false), [retry, setRetry] = useState(0);
  const [requestedContacts, setRequestedContacts] = useState<string | null>(null);
  const [creating, setCreating] = useState(false), [newName, setNewName] = useState(""), [creditCode, setCreditCode] = useState("");
  const [created, setCreated] = useState<{ id: string; name: string }[]>([]), [notice, setNotice] = useState("");
  const [error, setError] = useState(""), [busy, start] = useTransition();
  useEffect(() => {
    let stale = false;
    if (!value.accountId) { setContacts([]); setLoading(false); setLoadError(false); return; }
    // Optional contacts must not queue a Server Action in front of Save.
    if (compact && requestedContacts !== value.accountId) { setContacts([]); setLoading(false); setLoadError(false); return; }
    setLoading(true); setLoadError(false); setContacts([]);
    leadContacts(value.accountId).then(r => { if (stale) return; if (r.ok) setContacts(r.contacts ?? []); else setLoadError(true); }).catch(() => { if (!stale) setLoadError(true); }).finally(() => { if (!stale) setLoading(false); });
    return () => { stale = true; };
  }, [value.accountId, retry, compact, requestedContacts]);
  const options = [...accounts, ...created.filter(c => !accounts.some(a => a.id === c.id))];
  const set = (patch: Partial<LeadDraft>) => onChange({ ...value, ...patch });
  const extra = <>
    <FormFields>
      <Field><FieldLabel htmlFor="lead-account">{T.account}</FieldLabel><NativeSelect id="lead-account" value={value.accountId ?? ""} disabled={disabled || linksDisabled} onChange={e => {
        const id = e.target.value; set({ accountId: id || null, contactId: null, contactName: null, ...(id ? { companyName: options.find(a => a.id === id)?.name ?? value.companyName } : {}) });
      }}><option value="">{T.noAccount}</option>{value.accountId && !options.some(a => a.id === value.accountId) ? <option value={value.accountId}>{T.unavailable}</option> : null}{options.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</NativeSelect>
      {canCreateAccount && !disabled && !linksDisabled ? <Button size="sm" variant="ghost" onClick={() => { setCreating(!creating); setNewName(value.companyName); }}>{T.createAccount}</Button> : null}</Field>
      <Field><FieldLabel htmlFor="lead-contact">{T.contact}</FieldLabel><NativeSelect id="lead-contact" onFocus={() => setRequestedContacts(value.accountId)} disabled={disabled || linksDisabled || !value.accountId || loading || loadError} value={value.contactId ?? ""} onChange={e => set({ contactId: e.target.value || null, contactName: contacts.find(c => c.id === e.target.value)?.name ?? null })}>
        <option value="">{loading ? T.loading : T.noContact}</option>{value.contactId && !contacts.some(c => c.id === value.contactId) ? <option value={value.contactId}>{value.contactName || T.unavailable}</option> : null}{contacts.map(c => <option key={c.id} value={c.id}>{c.name}{c.title ? ` \u00b7 ${c.title}` : ""}</option>)}</NativeSelect>
        {loadError ? <p role="status" className={styles.muted}>{T.loadContactsFailed} <Button size="sm" variant="ghost" onClick={() => setRetry(retry + 1)}>{T.retry}</Button></p> : null}</Field>
      <Field><FieldLabel htmlFor="lead-contact-free">{T.contactFree}</FieldLabel><Input id="lead-contact-free" maxLength={255} disabled={disabled || !!value.contactId} value={value.contactName ?? ""} onChange={e => set({ contactName: e.target.value || null })}/></Field>
      <Field><FieldLabel>{T.owner}</FieldLabel><ReconMemberPicker label={T.owner} disabled={disabled || linksDisabled} value={value.ownerSub ?? ""} onValueChange={sub => set({ ownerSub: sub || null })}/></Field>
      <Field><FieldLabel htmlFor="lead-date">{T.followUp}</FieldLabel><Input id="lead-date" type="date" disabled={disabled || linksDisabled} value={value.nextFollowUpOn ?? ""} onChange={e => set({ nextFollowUpOn: e.target.value || null })}/></Field>
    </FormFields>
  </>;
  return <div className={styles.section}>
    <Field><FieldLabel htmlFor="lead-company">{T.company}</FieldLabel><Input id="lead-company" aria-required maxLength={255} value={value.companyName} disabled={disabled} onChange={e => set({ companyName: e.target.value })}/></Field>
    <Field><FieldLabel htmlFor="lead-subject">{T.subject}</FieldLabel><Input id="lead-subject" aria-required maxLength={160} value={value.subject ?? ""} disabled={disabled} onChange={e => set({ subject: e.target.value })} placeholder={T.subjectHint}/></Field>
    <Field><FieldLabel htmlFor="lead-summary">{T.summary}</FieldLabel><Textarea id="lead-summary" maxLength={500} rows={3} value={value.summary ?? ""} disabled={disabled} onChange={e => set({ summary: e.target.value })} placeholder={T.summaryHint}/></Field>
    {compact ? <details><summary className="cursor-pointer text-label-medium">{T.quickOptional}</summary><div className="pt-md">{extra}</div></details> : extra}
    {creating && !disabled ? <div className={styles.evidence}>
      <p className={styles.muted}>{T.accountSeparate}</p>
      <Field><FieldLabel htmlFor="new-customer-name">{T.company}</FieldLabel><Input id="new-customer-name" value={newName} onChange={e => setNewName(e.target.value)}/></Field>
      <Field><FieldLabel htmlFor="new-customer-credit">{T.creditCode}</FieldLabel><Input id="new-customer-credit" value={creditCode} onChange={e => setCreditCode(e.target.value)}/></Field>
      <Button size="md" variant="secondary" disabled={busy || !newName.trim()} onClick={() => start(async () => {
        setError(""); try { const r = await createLeadCustomer({ name: newName, creditCode: creditCode.trim() || null });
        if (!r.ok || !r.account) { setError(errorText(r.error)); return; }
        setCreated([...created, r.account]); set({ accountId: r.account.id, companyName: r.account.name, contactId: null, contactName: null }); setCreating(false); setNotice(T.accountSaved);
        } catch { setError(T.saveFailed); }
      })}>{T.saveAccount}</Button>
      {error ? <p role="alert" className="text-body-small text-danger-text">{error}</p> : null}
    </div> : null}
    {notice ? <p role="status" className={styles.muted}>{notice}</p> : null}
  </div>;
}
