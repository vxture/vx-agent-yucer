"use client";

import { useState } from "react";
import { Button, Field, FieldLabel, Input, NativeSelect, Section, StatusBadge } from "@vxture/design-ui";
import { useMessages } from "../lib/i18n/provider";
import { FormFields, FormPage, useFormSubmit } from "./form-page";

// Origin is confirmed before saving and cannot be edited later.

type Saved = { ok: boolean; error?: string };

export function LeadForm({
  accounts,
  campaign,
  onSave,
}: {
  readonly campaign?: { id: string; name: string };
  readonly accounts: readonly { readonly id: string; readonly name: string }[];
  readonly onSave: (input: {
    companyName: string;
    contactName: string | null;
    accountId: string | null;
    campaignId?: string | null;
  }) => Promise<Saved>;
}) {
  const { LEAD_TEXT, SIGNAL_ACTION_ERROR } = useMessages();
  const [form, setForm] = useState({ companyName: "", contactName: "", accountId: "" });
  const [confirmed, setConfirmed] = useState(false);
  const submit = useFormSubmit(`/lead?search=${encodeURIComponent(form.companyName.trim())}`);

  const ready = form.companyName.trim() !== "" && (!campaign || confirmed);

  return (
    <FormPage
      form={
        <Section icon="target">
          <div className="gap-xl flex flex-col">
            {campaign ? <Field>
              <FieldLabel>{LEAD_TEXT.campaignSource}</FieldLabel>
              <p className="text-body">{campaign.name}</p>
              <label className="flex items-start gap-xs text-body-small text-muted-foreground">
                <input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />{LEAD_TEXT.confirmSource}
              </label>
            </Field> : null}
            <FormFields>
            <Field>
              <FieldLabel>{LEAD_TEXT.columnCompany}</FieldLabel>
              <Input
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel>{LEAD_TEXT.formContact}</FieldLabel>
              <Input
                value={form.contactName}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel>{LEAD_TEXT.columnAccount}</FieldLabel>
              <NativeSelect
                value={form.accountId}
                onChange={(e) => setForm({ ...form, accountId: e.target.value })}
              >
                <option value="">{LEAD_TEXT.formNoAccount}</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </NativeSelect>
              {/* Said here because it is the consequence, not a nicety: an
                  unmatched lead has no region, so 智能分配 cannot place it,
                  and it cannot convert. Both are fixable later from the row's
                  own 匹配客户. */}
              <p className="text-muted-foreground text-body-small">{LEAD_TEXT.formAccountWhy}</p>
            </Field>
            </FormFields>

            <p className="text-muted-foreground text-body-small">{LEAD_TEXT.formOwnerNote}</p>

            <div className="flex items-center gap-md">
              <Button
                disabled={submit.pending || !ready}
                onClick={() =>
                  submit.run(
                    () =>
                      onSave({
                        campaignId: campaign?.id ?? null,
                        companyName: form.companyName.trim(),
                        contactName: form.contactName.trim() === "" ? null : form.contactName.trim(),
                        accountId: form.accountId === "" ? null : form.accountId,
                      }),
                    (c) => SIGNAL_ACTION_ERROR[c] ?? SIGNAL_ACTION_ERROR.denied,
                  )
                }
              >
                {LEAD_TEXT.formSave}
              </Button>
              {submit.err ? <StatusBadge tone="danger">{submit.err}</StatusBadge> : null}
            </div>
          </div>
        </Section>
      }
    />
  );
}
