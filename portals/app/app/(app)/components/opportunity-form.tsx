"use client";

import { useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Button, Field, FieldLabel, Input, NativeSelect, StatusBadge } from "@vxture/design-ui";
import { useMessages } from "../lib/i18n/provider";
import { FormFields, FormPage, useFormSubmit } from "./form-page";
import { StrategyInfoCard, StrategyInfoContent } from "./strategy-info-card";
import { OpportunityCreationAssistant } from "./opportunity-creation-assistant";
import { clearOpportunityCreation } from "../lib/opportunity-creation";
import { emptyOpportunityCreation, mergeOpportunitySuggestions, validCloseDate, type OpportunityCreationField, type OpportunityCreationValues, type OpportunityCreationInput, type OpportunityCreationResult } from "../../domains/pipeline/lib/opportunity-draft";
import type { NativeOpportunityInput } from "../../domains/pipeline/native-creation-service";

type Saved = { ok: boolean; opportunityNo?: string; error?: string };
export function OpportunityForm({ accounts, initialAccountId, territories, onCreate, canAssist = false, draftScope = "", onAssist }: {
  readonly initialAccountId?: string;
  readonly accounts: readonly { readonly id: string; readonly name: string }[];
  readonly territories: readonly { readonly id: string; readonly name: string; readonly status: string }[];
  readonly onCreate: (input: NativeOpportunityInput) => Promise<Saved>;
  readonly canAssist?: boolean; readonly draftScope?: string;
  readonly onAssist?: (input: OpportunityCreationInput, signal?: AbortSignal) => Promise<OpportunityCreationResult>;
}) {
  const { PIPELINE_TEXT: T, OPPORTUNITY_ERROR: E, OPPORTUNITY_CREATION_TEXT: P } = useMessages();
  const params = useSearchParams(), submit = useFormSubmit("/pipeline");
  const [form, setForm] = useState<OpportunityCreationValues>(() => {
    const account = accounts.find(row => row.id === initialAccountId);
    return { ...emptyOpportunityCreation, accountId: account?.id ?? "", companyName: account?.name ?? "" };
  });
  const edited = useRef(new Set<OpportunityCreationField>()), manual = useRef(new Set<OpportunityCreationField>());
  const controller = useRef<AbortController | null>(null);
  const vocabulary = { accounts, territories };
  const set = (key: OpportunityCreationField, value: string) => {
    edited.current.add(key); manual.current.add(key);
    if (key === "accountId") { edited.current.add("companyName"); manual.current.add("companyName"); }
    if (key === "territoryId") { edited.current.add("territoryName"); manual.current.add("territoryName"); }
    setForm(current => ({ ...current, [key]: value,
      ...(key === "accountId" ? { companyName: accounts.find(row => row.id === value)?.name ?? "" } : {}),
      ...(key === "territoryId" ? { territoryName: territories.find(row => row.id === value)?.name ?? "" } : {}),
    }));
  };
  const missing = [!form.name.trim() && T.newName, !form.accountId && T.newAccount, !form.requirement.trim() && T.newRequirement].filter(Boolean);
  const invalidAmount = form.amount.trim() !== "" && (!Number.isFinite(Number(form.amount)) || Number(form.amount) < 0 || Number(form.amount) >= 1e16);
  const invalidDate = !!form.expectedCloseAt && !validCloseDate(form.expectedCloseAt);
  const ready = !missing.length && !invalidAmount && !invalidDate && form.name.length <= 255 && form.requirement.length <= 4000;
  const simpleCreate = !params.has("xyTask") && !params.has("xyForm");
  return <FormPage form={<div className="flex flex-col gap-xl">
    {simpleCreate && canAssist ? <OpportunityCreationAssistant value={form} vocabulary={vocabulary} scope={draftScope}
      disabled={submit.pending} controller={controller} edited={edited} manual={manual} onAssist={onAssist}
      onPatch={patch => setForm(current => mergeOpportunitySuggestions(current, patch, edited.current, vocabulary))}/> : null}
    <StrategyInfoCard><StrategyInfoContent>
      <FormFields>
        <Field><FieldLabel htmlFor="opportunity-name">{T.newName} <span aria-hidden="true">*</span></FieldLabel>
          <Input id="opportunity-name" aria-required="true" maxLength={255} disabled={submit.pending} value={form.name} onChange={e => set("name", e.target.value)}/></Field>
        <Field><FieldLabel htmlFor="opportunity-account">{T.newAccount} <span aria-hidden="true">*</span></FieldLabel>
          <NativeSelect id="opportunity-account" aria-required="true" disabled={submit.pending} value={form.accountId} onChange={e => set("accountId", e.target.value)}>
            <option value="">{T.newPickAccount}</option>{accounts.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
          </NativeSelect>
          {form.companyName && !form.accountId ? <p className="text-body-small text-muted-foreground">{P.matchAccount(form.companyName)}</p> : null}
        </Field>
        <Field><FieldLabel htmlFor="opportunity-territory">{T.newTerritory}</FieldLabel>
          <NativeSelect id="opportunity-territory" disabled={submit.pending} value={form.territoryId} onChange={e => set("territoryId", e.target.value)}>
            <option value="">{T.newNoTerritory}</option>{territories.filter(row => row.status === "active").map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
          </NativeSelect></Field>
        <Field><FieldLabel htmlFor="opportunity-requirement">{T.newRequirement} <span aria-hidden="true">*</span></FieldLabel>
          <Input id="opportunity-requirement" aria-required="true" maxLength={4000} disabled={submit.pending} value={form.requirement} placeholder={T.newRequirementHint} onChange={e => set("requirement", e.target.value)}/>
        </Field>
        <Field><FieldLabel htmlFor="opportunity-amount">{T.newAmount}</FieldLabel>
          <Input id="opportunity-amount" type="number" min="0" step="0.01" inputMode="decimal" disabled={submit.pending} value={form.amount} onChange={e => set("amount", e.target.value)}/>
          {invalidAmount ? <p className="text-body-small text-danger">{P.invalidAmount}</p> : null}
        </Field>
        <Field><FieldLabel htmlFor="opportunity-close">{T.newExpectedClose}</FieldLabel>
          <Input id="opportunity-close" type="date" disabled={submit.pending} value={form.expectedCloseAt} onChange={e => set("expectedCloseAt", e.target.value)}/>
        </Field>
      </FormFields>
      {missing.length ? <output className="text-body-small text-muted-foreground">{P.missing(missing.join(P.separator))}</output> : null}
      <p className="text-body-small text-muted-foreground">{T.newSelfSourced}</p>
    </StrategyInfoContent></StrategyInfoCard>
    <div className="flex flex-wrap items-center justify-end gap-sm">
      <Button render={<Link href="/pipeline" onClick={() => controller.current?.abort()} />} nativeButton={false} variant="secondary" disabled={submit.pending}>{P.cancel}</Button>
      <Button disabled={submit.pending || !ready} onClick={() => {
        controller.current?.abort();
        submit.run(async () => {
          const result = await onCreate({ name: form.name.trim(), accountId: form.accountId, requirement: form.requirement.trim(),
            territoryId: form.territoryId || null, amount: form.amount.trim() ? Number(form.amount) : null, expectedCloseAt: form.expectedCloseAt || null });
          if (result.ok) clearOpportunityCreation(draftScope, params.get("start"));
          return result;
        }, code => E[code] ?? E.denied);
      }}>{T.newSave}</Button>
      {submit.err ? <StatusBadge tone="danger">{submit.err}</StatusBadge> : null}
    </div>
  </div>}/>;
}
