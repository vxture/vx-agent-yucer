"use client";
import { useXiaoyuForm, XiaoyuFormNotice } from "./use-xiaoyu-form";
import { useTaskFormReview } from "./xiaoyu-form-review";
import { ReconMemberPicker as MemberPicker, ReconHint } from "./recon-workspace";

import { useMemo, useState } from "react";
import {
  Button,
  Field,
  FieldLabel,
  Input,
  Icon,
  NativeSelect,
  Section,
  StatusBadge,
} from "@vxture/design-ui";
import { useMessages } from "../lib/i18n/provider";
import { ConfirmDestructive } from "./confirm-destructive";
import {
  AssistPanel,
  FormFields,
  FormPage,
  useFormSubmit,
  type AssistSuggestion,
} from "./form-page";
import { campaignsWithoutExecutions } from "../../domains/campaign/lib/suggest";
import { knownValues } from "../../domains/shared/suggest";
import { useMemberName } from "../lib/member-names";

// 新建/编辑执行项 - a page since 2026-09-05 (owner ruling; one form per file,
// see plan-form.tsx for why the reachable-codes guard demands it).
//
// The stakes the inline panel documented survive the move: an outstanding
// execution BLOCKS its campaign's completion, so this form is where a stuck
// campaign gets unstuck.

type Saved = { ok: boolean; error?: string };

export interface ExecutionFormRow {
  readonly id: string;
  readonly campaignId: string;
  readonly campaignStatus: string;
  readonly title: string;
  readonly actionType: string;
  readonly assigneeSub: string | null;
  readonly dueAt: string | null;
  readonly status: string;
}

const BLANK = {
  id: "",
  campaignId: "",
  title: "",
  actionType: "outreach",
  assigneeSub: "",
  dueAt: "",
  status: "pending",
};

export function ExecutionForm({
  rows,
  campaigns,
  onSave,
  onDelete,
  initialId,
  initialCampaignId,
}: {
  /** Open on this execution (the list rows link here with ?execution=). */
  readonly initialId?: string;
  readonly initialCampaignId?: string;
  readonly rows: readonly ExecutionFormRow[];
  /** Campaigns that are not complete - a finished one is frozen. */
  readonly campaigns: readonly {
    readonly id: string;
    readonly name: string;
    readonly status: string;
  }[];
  readonly onSave: (
    campaignId: string,
    input: {
      id: string | null;
      title: string;
      actionType: string;
      assigneeSub: string | null;
      dueAt: string | null;
      status: string;
    },
  ) => Promise<Saved>;
  /** Only offered for an execution that exists; the rule layer refuses a completed campaign's. */
  readonly onDelete: (campaignId: string, id: string) => Promise<Saved>;
}) {
  const { CAMPAIGN_TEXT, EXECUTION_ERROR, ASSIST_TEXT } = useMessages();
  const nameOf = useMemberName();
  const review = useTaskFormReview();
  const [form, setForm] = useState(() => {
    // The row the list linked from, if it is still editable; else a new one.
    const e = initialId ? rows.find((r) => r.id === initialId && r.campaignStatus !== "completed") : undefined;
    return e
      ? {
          id: e.id,
          campaignId: e.campaignId,
          title: e.title,
          actionType: e.actionType,
          assigneeSub: e.assigneeSub ?? "",
          dueAt: e.dueAt ?? "",
          status: e.status,
        }
      : { ...BLANK, campaignId: initialCampaignId ?? "" };
  });
  const binding = useXiaoyuForm("execution", form.id || null, {campaignId:form.campaignId,title:form.title,actionType:form.actionType,assigneeSub:form.assigneeSub||null,dueAt:form.dueAt||null,status:form.status}, fields => setForm(previous => {
    const next={...previous};
    for (const key of ["campaignId","title","actionType","assigneeSub","dueAt","status"] as const) if (key in fields) next[key]=String(fields[key]??"");
    return next;
  }));
  const submit = useFormSubmit(form.campaignId ? `/campaign?focus=${encodeURIComponent(form.campaignId)}` : "/campaign");
  const [confirming, setConfirming] = useState(false);

  const empty = useMemo(
    () => campaignsWithoutExecutions(campaigns, rows),
    [campaigns, rows],
  );
  const assignees = useMemo(
    () => knownValues(rows.map((r) => r.assigneeSub)).filter((sub): sub is string => typeof sub === "string" && nameOf(sub) !== sub),
    [rows, nameOf],
  );

  const suggestions: AssistSuggestion[] = [];
  // Running campaigns with no items yet: activity nobody has broken into work.
  for (const c of empty.slice(0, 2)) {
    if (form.id || form.campaignId === c.id) continue;
    suggestions.push({
      id: `camp-${c.id}`,
      label: ASSIST_TEXT.campaignEmpty(c.name),
      reason: ASSIST_TEXT.campaignEmptyWhy,
      apply: () => setForm((f) => ({ ...f, campaignId: c.id })),
    });
  }
  const suggestedAssignee = assignees[0];
  const suggestedName = suggestedAssignee ? nameOf(suggestedAssignee) : null;
  if (form.assigneeSub.trim() === "" && suggestedAssignee && suggestedName) {
    suggestions.push({
      id: "assignee",
      label: ASSIST_TEXT.assigneeKnown(suggestedName),
      reason: ASSIST_TEXT.assigneeKnownWhy,
      apply: () => setForm((f) => ({ ...f, assigneeSub: suggestedAssignee })),
    });
  }

  const ready = form.campaignId !== "" && form.title.trim() !== "";
  return (
    <FormPage
      form={
        // The page ViewHeader owns the title - see plan-form.tsx.
        <Section icon="list-checks">
          <div className="gap-xl flex flex-col">
            <XiaoyuFormNotice binding={binding}/>
            <FormFields>
            <Field>
              <FieldLabel>{CAMPAIGN_TEXT.executionCampaign}</FieldLabel>
              <NativeSelect
                value={form.campaignId}
                disabled={!!form.id}
                onChange={(e) => setForm({ ...form, campaignId: e.target.value })}
              >
                <option value="">{CAMPAIGN_TEXT.executionPickCampaign}</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel>{CAMPAIGN_TEXT.executionTitle}</FieldLabel>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </Field>
            <Field>
              <FieldLabel>{CAMPAIGN_TEXT.executionType}</FieldLabel>
              <NativeSelect
                value={form.actionType}
                onChange={(e) => setForm({ ...form, actionType: e.target.value })}
              >
                {Object.entries(CAMPAIGN_TEXT.executionTypeLabel).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field>
              <FieldLabel>{CAMPAIGN_TEXT.executionAssignee}</FieldLabel>
              <MemberPicker value={form.assigneeSub} onValueChange={value => setForm({ ...form, assigneeSub: value })} label={CAMPAIGN_TEXT.executionAssignee} disabled={submit.pending}/>
            </Field>
            <Field>
              <FieldLabel>{CAMPAIGN_TEXT.executionDue}</FieldLabel>
              <Input
                type="date"
                value={form.dueAt}
                onChange={(e) => setForm({ ...form, dueAt: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel><ReconHint data={{ description: CAMPAIGN_TEXT.executionBlocks, rows: [] }}>{CAMPAIGN_TEXT.executionStatus}<Icon name="info" size="xs"/></ReconHint></FieldLabel>
              <NativeSelect
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                {Object.entries(CAMPAIGN_TEXT.executionStatusLabel).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            </FormFields>
            <div className="flex items-center gap-md">
              <Button
                disabled={submit.pending || !ready}
                onClick={() =>
                  submit.run(
                    () =>
                      onSave(form.campaignId, {
                        id: form.id === "" ? null : form.id,
                        title: form.title.trim(),
                        actionType: form.actionType,
                        assigneeSub: form.assigneeSub.trim() === "" ? null : form.assigneeSub.trim(),
                        dueAt: form.dueAt === "" ? null : form.dueAt,
                        status: form.status,
                      }),
                    (c) => EXECUTION_ERROR[c] ?? EXECUTION_ERROR.denied,
                  )
                }
              >
                {CAMPAIGN_TEXT.executionSave}
              </Button>
              {form.id !== "" && !review ? (
                <Button variant="ghost" disabled={submit.pending} onClick={() => setConfirming(true)}>
                  {CAMPAIGN_TEXT.executionDelete}
                </Button>
              ) : null}
              {submit.err ? <StatusBadge tone="danger">{submit.err}</StatusBadge> : null}
              {confirming ? (
                <ConfirmDestructive
                  open={confirming}
                  onOpenChange={(o) => {
                    if (!o && !submit.pending) setConfirming(false);
                  }}
                  verb={CAMPAIGN_TEXT.executionDelete}
                  target={form.title}
                  consequence={CAMPAIGN_TEXT.executionDeleteConsequence}
                  onConfirm={() =>
                    submit.run(
                      () => onDelete(form.campaignId, form.id),
                      (c) => EXECUTION_ERROR[c] ?? EXECUTION_ERROR.denied,
                      "delete",
                    )
                  }
                />
              ) : null}
            </div>
          </div>
        </Section>
      }
      assist={<AssistPanel suggestions={suggestions} />}
    />
  );
}
