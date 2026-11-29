"use client";

import { useState } from "react";
import { Button, Field, FieldLabel, Section, StatusBadge } from "@vxture/design-ui";
import { useMessages } from "../lib/i18n/provider";
import { FormPage, useFormSubmit } from "./form-page";
import { LeadFields, blankLead, useLeadError } from "./lead-fields";
import type { LeadDetails } from "../../domains/signal/lib/lead-workspace";

export function LeadForm({ accounts, campaign, canCreateAccount = false, onSave }: {
  readonly campaign?: { id: string; name: string };
  readonly canCreateAccount?: boolean;
  readonly accounts: readonly { id: string; name: string }[];
  readonly onSave: (input: LeadDetails & { campaignId?: string | null }) => Promise<{ ok: boolean; error?: string; leadId?: string; leadNo?: string }>;
}) {
  const { LEAD_WORKSPACE_TEXT: T } = useMessages(), errorText = useLeadError();
  const [form, setForm] = useState(blankLead), [confirmed, setConfirmed] = useState(false);
  const submit = useFormSubmit(`/lead?search=${encodeURIComponent(form.subject?.trim() ?? "")}`);
  return <FormPage form={<Section icon="target"><div className="flex flex-col gap-xl">
    {campaign ? <Field><FieldLabel>{T.sourceCampaign}</FieldLabel><p className="text-body">{campaign.name}</p><label className="flex items-center gap-xs text-body-small"><input type="checkbox" checked={confirmed} onChange={e => setConfirmed(e.target.checked)}/>{T.confirmedSource}</label></Field> : null}
    <LeadFields accounts={accounts} value={form} onChange={setForm} canCreateAccount={canCreateAccount}/>
    <div className="flex items-center gap-md"><Button disabled={submit.pending || !form.subject?.trim() || !form.companyName.trim() || !!campaign && !confirmed} onClick={() => submit.run(() => onSave({ ...form, campaignId: campaign?.id ?? null }), errorText)}>{T.save}</Button>{submit.err ? <StatusBadge tone="danger">{submit.err}</StatusBadge> : null}</div>
  </div></Section>}/>;
}
