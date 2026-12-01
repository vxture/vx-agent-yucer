"use client";
import { useState } from "react";
import { Button, Checkbox, Drawer, Field, FieldLabel, Icon, Input, NativeSelect } from "@vxture/design-ui";
import { DEFAULT_NOTICE_KINDS, DISCOVERY_NOTICE_KINDS } from "../../domains/signal/lib/official-notice";
import type { DiscoveryProfile } from "../../domains/signal/lib/discovery";
import type { SignalActionResult } from "../signal/actions";
import { useMessages } from "../lib/i18n/provider";
import styles from "./signal-discovery.module.css";

export interface SignalDiscoveryView {
  profile: DiscoveryProfile; revision: number; available: boolean; canEdit: boolean;
  accountsAvailable: boolean; inventoryComplete: boolean; focusAvailable: boolean; priorityCount: number; healthScores: readonly (number | null)[]; marketsAvailable: boolean; selectedCustomers: number; customerTotal: number;
  priorityLabels: string[]; markets: readonly { id: string; name: string; status: string }[];
  merged: number; outside: number; expansionMore: number; rawCount: number; publicKeywords: string[];
}
export function SignalDiscoverySettings({ view, canFetch, onClose, onSave, onFetch }: {
  view: SignalDiscoveryView; canFetch: boolean; onClose: () => void;
  onSave: (profile: DiscoveryProfile, revision: number) => Promise<SignalActionResult>;
  onFetch: () => Promise<SignalActionResult>;
}) {
  const { SIGNAL_DISCOVERY_TEXT: D, SIGNAL_WORKSPACE_TEXT: W, SIGNAL_ACTION_ERROR: ERR, DS_LABELS } = useMessages();
  const [revision, setRevision] = useState(view.revision);
  const [profile, setProfile] = useState(() => structuredClone(view.profile));
  const [terms, setTerms] = useState<Record<string, string>>(() => Object.fromEntries(view.profile.markets.selections.map(m => [m.id, m.keywords.join(", ")])));
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const disabled = busy || !view.canEdit || !view.available;
  const change = (key: "customers" | "markets" | "expansion", enabled: boolean) => setProfile(p => ({ ...p, [key]: { ...p[key], enabled } }));
  const submit = async (fetch: boolean) => {
    setBusy(true); setError(null);
    try {
      const value = { ...profile, markets: { ...profile.markets, selections: profile.markets.selections.map(m => ({ ...m, keywords: (terms[m.id] ?? "").split(/[,\uff0c\n]/).map(t => t.trim()).filter(Boolean) })) } };
      const result = view.canEdit ? await onSave(value, revision) : { ok: true };
      if (!result.ok) { setError(result.error ?? "save_failed"); return; }
      if (view.canEdit) setRevision(r => r + 1);
      if (fetch) { const next = await onFetch(); if (!next.ok) { setError(next.error ?? "save_failed"); return; } }
      onClose();
    } catch { setError("save_failed"); } finally { setBusy(false); }
  };
  const selectedCount = !profile.customers.enabled ? 0 : profile.customers.preset === "all" ? view.customerTotal : profile.customers.preset === "priority" ? view.priorityCount : view.healthScores.filter(n => n !== null && n >= profile.customers.minHealth).length;
  const errors: Record<string, string> = { discovery_invalid: D.invalid, discovery_changed: D.changed, discovery_unavailable: D.unavailable, discovery_private_keyword: D.privateKeyword };
  let fetchLabel = D.fetch;
  if (view.canEdit) fetchLabel = D.saveFetch;
  if (busy) fetchLabel = DS_LABELS.confirmPending;
  return <Drawer className="max-w-[100vw]" open width="md" title={D.title} onClose={() => { if (!busy) onClose(); }} footer={<>
    <Button size="default" variant="ghost" disabled={busy} onClick={onClose}>{D.cancel}</Button>
    {view.canEdit ? <Button size="default" variant="secondary" disabled={disabled} onClick={() => void submit(false)}>{D.save}</Button> : null}
    <Button size="default" disabled={busy || !canFetch || !view.available || !(profile.noticeKinds ?? DEFAULT_NOTICE_KINDS).length || !(profile.customers.enabled || profile.markets.enabled || profile.expansion.enabled)} onClick={() => void submit(true)}>{fetchLabel}</Button>
  </>}><div className={styles.presets}>
    {!view.canEdit ? <p className={styles.note}>{D.readOnly}</p> : null}
    {!view.available || !view.accountsAvailable || !view.marketsAvailable || !view.focusAvailable || !view.inventoryComplete ? <p role="status" className="text-body-small text-warning-text">{D.unavailable}</p> : null}
    {error ? <p role="alert" className="text-body-small text-destructive">{errors[error] ?? ERR[error] ?? W.saveFailed}</p> : null}
    <section className={styles.preset}>
      <h3>{D.noticeTypes}</h3>
      {DISCOVERY_NOTICE_KINDS.map(kind => <div key={kind} className={styles.market}><label>
        <Checkbox checked={(profile.noticeKinds ?? DEFAULT_NOTICE_KINDS).includes(kind)} disabled={disabled}
          onCheckedChange={v => setProfile(p => ({ ...p, noticeKinds: v === true ? [...(p.noticeKinds ?? DEFAULT_NOTICE_KINDS), kind] : (p.noticeKinds ?? DEFAULT_NOTICE_KINDS).filter(k => k !== kind) }))}/>
        {D.noticeKinds[kind]}
      </label></div>)}
      <p className={styles.note}>{D.noticeHint}</p>
    </section>
    <section className={styles.preset}><div className={styles.heading}><Icon name="users" size="sm"/><h3>{D.groups.account}</h3><Checkbox aria-label={`${D.enable} ${D.groups.account}`} checked={profile.customers.enabled} disabled={disabled || !view.accountsAvailable} onCheckedChange={v => change("customers", v === true)}/></div>
      <div className={styles.fields}><Field><FieldLabel>{D.preset}</FieldLabel><NativeSelect aria-label={D.preset} disabled={disabled || !profile.customers.enabled} value={profile.customers.preset} onChange={e => setProfile(p => ({ ...p, customers: { ...p.customers, preset: e.target.value as DiscoveryProfile["customers"]["preset"] } }))}>
        <option value="priority">{D.priority}</option><option value="health">{D.health}</option><option value="all">{D.all}</option>
      </NativeSelect></Field>{profile.customers.preset === "health" ? <Field><FieldLabel>{D.minHealth}</FieldLabel><Input aria-label={D.minHealth} type="number" min={0} max={100} disabled={disabled || !profile.customers.enabled} value={profile.customers.minHealth} onChange={e => setProfile(p => ({ ...p, customers: { ...p.customers, minHealth: Number(e.target.value) } }))}/></Field> : null}</div>
      <p className={styles.note}>{D.priorityHint}{view.priorityLabels.length ? ` ${view.priorityLabels.join(" / ")}` : ""}</p>
      <p className={styles.note}>{D.customerCount} {selectedCount} / {view.customerTotal}</p>
    </section>
    <section className={styles.preset}><div className={styles.heading}><Icon name="target" size="sm"/><h3>{D.groups.market}</h3><Checkbox aria-label={`${D.enable} ${D.groups.market}`} checked={profile.markets.enabled} disabled={disabled || !view.marketsAvailable} onCheckedChange={v => change("markets", v === true)}/></div>
      {view.markets.map(m => { const checked = profile.markets.selections.some(s => s.id === m.id); return <div key={m.id} className={styles.market}><label><Checkbox checked={checked} disabled={disabled || !profile.markets.enabled} onCheckedChange={v => setProfile(p => ({ ...p, markets: { ...p.markets, selections: v === true ? [...p.markets.selections, { id: m.id, keywords: [] }] : p.markets.selections.filter(s => s.id !== m.id) } }))}/>{m.name}</label>
        {checked ? <Input aria-label={`${m.name} ${D.marketKeywords}`} placeholder={D.keywordPlaceholder} disabled={disabled || !profile.markets.enabled} value={terms[m.id] ?? ""} onChange={e => setTerms(p => ({ ...p, [m.id]: e.target.value }))}/> : null}</div>; })}
      {!view.markets.length ? <p className={styles.note}>{D.marketsEmpty}</p> : null}<p className={styles.note}>{D.keywordHint}</p>
    </section>
    <section className={styles.preset}><div className={styles.heading}><Icon name="globe" size="sm"/><h3>{D.groups.expansion}</h3><Checkbox aria-label={`${D.enable} ${D.groups.expansion}`} checked={profile.expansion.enabled} disabled={disabled} onCheckedChange={v => change("expansion", v === true)}/></div>
      <Field><FieldLabel>{D.limit}</FieldLabel><NativeSelect aria-label={D.limit} disabled={disabled || !profile.expansion.enabled} value={profile.expansion.limit} onChange={e => setProfile(p => ({ ...p, expansion: { ...p.expansion, limit: Number(e.target.value) } }))}>{[1,3,5,10].map(n => <option key={n} value={n}>{n} {D.items}</option>)}</NativeSelect></Field><p className={styles.note}>{D.basis.expansion}</p>
    </section>
    <p className={styles.note}>{D.scopeNote}</p><p className={styles.note}>{D.publicKeywords}: {view.publicKeywords.join(" / ") || D.bootstrap}</p>
  </div></Drawer>;
}
