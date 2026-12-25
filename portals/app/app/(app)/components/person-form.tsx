"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, Field, FieldLabel, Input, NativeSelect, Section, StatusBadge } from "@vxture/design-ui";
import { useMessages } from "../lib/i18n/provider";
import { FormFields, FormFieldWide, FormPage, useFormSubmit } from "./form-page";
import { knownValues } from "../../domains/shared/suggest";
import { blankContactDraft, CONTACT_FIELD_LIMITS, mergeContactSuggestions, type ContactAccountOption, type ContactAssistInput, type ContactAssistResult, type ContactDraftField } from "../../domains/account/lib/contact-draft";
import { ContactCreationAssistant } from "./contact-creation-assistant";
import { clearContactCreation } from "../lib/contact-creation";

type Saved = { ok: boolean; error?: string };
export interface PersonFormRow {
  readonly id: string; readonly name: string; readonly title: string | null; readonly department: string | null;
  readonly email: string | null; readonly mobile: string | null; readonly wechat: string | null; readonly status: string;
}

/** Create from a short brief using the same native writer as an ordinary edit.
 * All saved fields still load together because that writer replaces the row. */
export function PersonForm({ accountId = "", accounts = [], rows, statusLabel, doneHref, onSave, initialId, canAssist = false, draftScope = "", onAssist }: {
  readonly accountId?: string; readonly accounts?: readonly ContactAccountOption[]; readonly rows: readonly PersonFormRow[];
  readonly statusLabel: Record<string, string>; readonly doneHref?: string; readonly initialId?: string;
  readonly canAssist?: boolean; readonly draftScope?: string;
  readonly onAssist?: (input: ContactAssistInput, signal?: AbortSignal) => Promise<ContactAssistResult>;
  readonly onSave: (accountId: string, input: { id: string | null; name: string; title: string | null; department: string | null; email: string | null; mobile: string | null; wechat: string | null; status: string }) => Promise<Saved>;
}) {
  const { ACCOUNT_TEXT: A, CONTACT_ERROR, CONTACT_CREATION_TEXT: T } = useMessages();
  const params = useSearchParams(), router = useRouter();
  const edited = useRef(new Set<ContactDraftField>()), manual = useRef(new Set<ContactDraftField>()), extraction = useRef<AbortController | null>(null);
  const initialAccountName = accounts.find(account => account.id === accountId)?.name ?? "";
  const empty = () => ({ ...blankContactDraft, accountId, companyName: initialAccountName, id: "", status: "active" });
  const valuesFor = (person?: PersonFormRow) => person ? { ...empty(), id: person.id, name: person.name, title: person.title ?? "", department: person.department ?? "", email: person.email ?? "", mobile: person.mobile ?? "", wechat: person.wechat ?? "", status: person.status } : empty();
  const [form, setForm] = useState(() => valuesFor(initialId ? rows.find(person => person.id === initialId) : undefined));
  const submit = useFormSubmit(doneHref ?? (form.accountId ? `/account/${form.accountId}` : "/account"));
  const titles = useMemo(() => knownValues(rows.map(person => person.title)), [rows]);
  const departments = useMemo(() => knownValues(rows.map(person => person.department)), [rows]);
  const set = (field: Exclude<ContactDraftField, "accountId">, value: string) => {
    edited.current.add(field); manual.current.add(field);
    setForm(previous => ({ ...previous, [field]: value }));
  };
  const missing = [!form.accountId && T.account, !form.name.trim() && A.contactName].filter(Boolean);
  const canFill = !initialId && !form.id && !params.has("xyTask") && !params.has("xyForm") && canAssist;
  return <FormPage form={<Section icon="user"><div className="flex flex-col gap-xl">
    {canFill ? <ContactCreationAssistant directAllowed={form.status === "active"} value={form} accounts={accounts} scope={draftScope} disabled={submit.pending} edited={edited} manual={manual} controller={extraction} onAssist={onAssist}
      onPatch={patch => setForm(previous => mergeContactSuggestions(previous, patch, edited.current, accounts))}/> : null}
    <FormFields>
      <FormFieldWide><Field><FieldLabel htmlFor="contact-account">{T.account}</FieldLabel>
        <NativeSelect id="contact-account" aria-required value={form.accountId} disabled={submit.pending || !!initialId} onChange={event => {
          edited.current.add("accountId"); edited.current.add("companyName"); manual.current.add("companyName");
          const id = event.target.value; setForm(previous => ({ ...previous, accountId: id, companyName: accounts.find(account => account.id === id)?.name ?? "" }));
        }}><option value="">{T.chooseAccount}</option>{accounts.map(account => <option key={account.id} value={account.id}>{account.name}</option>)}</NativeSelect>
        {!form.accountId && form.companyName ? <p role="status" className="text-body-small text-muted-foreground">{T.matchAccount(form.companyName)}</p> : null}
      </Field></FormFieldWide>
      {initialId ? <FormFieldWide><Field><FieldLabel htmlFor="contact-editing">{A.contactEditing}</FieldLabel><NativeSelect id="contact-editing" value={form.id} disabled={submit.pending} onChange={event => {
        extraction.current?.abort(); edited.current.clear(); manual.current.clear(); setForm(valuesFor(rows.find(person => person.id === event.target.value)));
      }}><option value="">{A.contactNew}</option>{rows.map(person => <option key={person.id} value={person.id}>{person.name}</option>)}</NativeSelect></Field></FormFieldWide> : null}
      <Field><FieldLabel htmlFor="contact-name">{A.contactName}</FieldLabel><Input id="contact-name" aria-required maxLength={CONTACT_FIELD_LIMITS.name} value={form.name} disabled={submit.pending} onChange={event => set("name", event.target.value)}/></Field>
      <Field><FieldLabel htmlFor="contact-title">{A.contactTitle}</FieldLabel><Input id="contact-title" list="contact-titles" maxLength={CONTACT_FIELD_LIMITS.title} value={form.title} disabled={submit.pending} onChange={event => set("title", event.target.value)}/><datalist id="contact-titles">{titles.map(title => <option key={title} value={title}/>)}</datalist></Field>
      <Field><FieldLabel htmlFor="contact-department">{A.contactDepartment}</FieldLabel><Input id="contact-department" list="contact-departments" maxLength={CONTACT_FIELD_LIMITS.department} value={form.department} disabled={submit.pending} onChange={event => set("department", event.target.value)}/><datalist id="contact-departments">{departments.map(department => <option key={department} value={department}/>)}</datalist></Field>
      <Field><FieldLabel htmlFor="contact-mobile">{A.contactMobile}</FieldLabel><Input id="contact-mobile" inputMode="tel" maxLength={CONTACT_FIELD_LIMITS.mobile} value={form.mobile} disabled={submit.pending} onChange={event => set("mobile", event.target.value)}/></Field>
      <Field><FieldLabel htmlFor="contact-email">{A.contactEmail}</FieldLabel><Input id="contact-email" type="email" inputMode="email" maxLength={CONTACT_FIELD_LIMITS.email} value={form.email} disabled={submit.pending} onChange={event => set("email", event.target.value)}/></Field>
      <Field><FieldLabel htmlFor="contact-wechat">{A.contactWechat}</FieldLabel><Input id="contact-wechat" maxLength={CONTACT_FIELD_LIMITS.wechat} value={form.wechat} disabled={submit.pending} onChange={event => set("wechat", event.target.value)}/></Field>
      <Field><FieldLabel htmlFor="contact-status">{A.contactStatus}</FieldLabel><NativeSelect id="contact-status" value={form.status} disabled={submit.pending} onChange={event => setForm(previous => ({ ...previous, status: event.target.value }))}>{Object.entries(statusLabel).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</NativeSelect></Field>
    </FormFields>
    {missing.length ? <p role="status" className="text-body-small text-muted-foreground">{T.quickMissing(missing.join(T.separator))}</p> : null}
    {submit.err ? <StatusBadge tone="danger">{submit.err}</StatusBadge> : null}
    <div className="flex items-center justify-end gap-sm border-t border-dashed border-border pt-lg">
      <Button variant="secondary" disabled={submit.pending} onClick={() => { extraction.current?.abort(); router.push(doneHref ?? (form.accountId ? `/account/${form.accountId}` : "/account")); }}>{T.cancel}</Button>
      <Button disabled={submit.pending || !!missing.length} onClick={() => {
        extraction.current?.abort();
        submit.run(async () => {
          const saved = await onSave(form.accountId, { id: form.id || null, name: form.name.trim(), title: form.title.trim() || null, department: form.department.trim() || null, email: form.email.trim() || null, mobile: form.mobile.trim() || null, wechat: form.wechat.trim() || null, status: form.status });
          if (saved.ok) clearContactCreation(draftScope, params.get("start"));
          return saved;
        }, code => CONTACT_ERROR[code] ?? T.saveFailed);
      }}>{A.contactSave}</Button>
    </div>
  </div></Section>}/>;
}
