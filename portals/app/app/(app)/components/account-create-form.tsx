"use client";

import { useXiaoyuForm, XiaoyuFormNotice } from "./use-xiaoyu-form";
import { useTaskFormReview } from "./xiaoyu-form-review";
import { useSessionSurfaceReady } from "./session-surface";
import { PageActionButton } from "./page-header-actions";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { readCustomerCreation, clearCustomerCreation, requestCustomerDraft } from "../lib/customer-creation";
import { customerNameFromInput, mergeCustomerSuggestions } from "../../domains/account/lib/customer-draft";
import { useRouter,useSearchParams } from "next/navigation";
import { saveBoundNativeForm } from "../lib/xiaoyu-native-save";
import { accountSaveFailure, AccountSaveFeedback, type AccountSaveFailure, type AccountSaveContext } from "./account-save-feedback";
import { Button, Card, SearchSelect, Separator, useToast } from "@vxture/design-ui";
import { AccountHierarchyFields, type AccountHierarchyValues } from "./account-hierarchy-fields";
import { planAccountRegistrationHierarchy, type RegistrationHierarchy } from "../../domains/account/lib/parent";
import type { RegistrationAccountOption, RegistrationHierarchyResult, RegistrationRelationProposal } from "../../domains/account/lib/registration-hierarchy";
import type { RegistrationAssistInput, RegistrationAssistResult } from "../../domains/account/registration-service";
import { AccountOperatingFields } from "./account-operating-fields";
import { operatingValues, operatingPlan, operatingError } from "../lib/account-plan-form";
import { defaultPeriod } from "../lib/periods";
import type { AccountPlanDraft, AccountTier } from "../../domains/account/store";
import { REGISTRATION_FIELDS, similarRegistrations, type RegistrationDraftValues, type RegistrationAdjustment, type RegistrationField } from "../../domains/account/lib/registration-draft";
import { FORM_ENTRY_CLASS } from "./form-page";
import { DialogForm } from "./dialog-form";
import { ViewHeader } from "./business-controls";
import { createPortal } from "react-dom";
import { usePageAssistantSlot } from "./form-assist-slot";
import { AccountRegistrationAssistant, type RegistrationMessage } from "./account-registration-assistant";
import { useNativeDirectCreation } from "./use-native-direct-creation";
import { XiaoyuDirectCreation } from "./xiaoyu-direct-creation";
import { useMessages } from "../lib/i18n/provider";
import { explainModelPlaneError } from "../lib/model-plane-error";
import { AccountFields, toAccountFieldValues, toAccountPatch, type AccountFieldVocab, type AccountPatchShape } from "./account-fields";

/** One shared form: an assistant fills a draft, and a person confirms the save. */
export function AccountCreateForm({ vocab, accounts, onCreate, onAssist = requestCustomerDraft, canAssist, draftScope = "", initialTier = "standard" }: {
  readonly accounts:readonly RegistrationAccountOption[]|null;
  readonly initialTier?: AccountTier;
  readonly vocab: AccountFieldVocab;
  readonly canAssist: boolean;
  readonly draftScope?: string;
  readonly onAssist?: (input: RegistrationAssistInput, signal?: AbortSignal) => Promise<RegistrationAssistResult>;
  readonly onCreate: (input: AccountPatchShape & RegistrationHierarchy & { tier?: AccountTier; plan?: AccountPlanDraft }) => Promise<{ ok: true; id: string } | { ok: false; error: string }>;
}) {
  const { ACCOUNT_BASICS_TEXT: B, ACCOUNT_REGISTRATION_TEXT: T, ACCOUNT_ERROR, ACCOUNT_PARENT_TEXT:P, POSITION_TEXT, COPILOT_TEXT } = useMessages();
  const taskReview=useTaskFormReview();
  const sessionReady = useSessionSurfaceReady();
  const assistantSlot = usePageAssistantSlot();
  const router = useRouter();
  const params=useSearchParams();
  const saveContext:AccountSaveContext=taskReview?"draft":params.has("xyTask")||params.has("xyForm")?"native":"ordinary";
  const { toast } = useToast();
  const [saving, startSave] = useTransition();
  const [assisting, startAssist] = useTransition();
  const [values, setValues] = useState(() => toAccountFieldValues());
  const [hierarchy,setHierarchy]=useState<AccountHierarchyValues>({parentId:"",childIds:[]});
  const [relationResult,setRelationResult]=useState<RegistrationHierarchyResult>();
  const [tier, setTier] = useState<AccountTier>(initialTier);
  const [operating, setOperating] = useState(() => operatingValues(defaultPeriod()));
  const direct = useNativeDirectCreation("account", saveContext === "ordinary" && tier === "standard" && !hierarchy.parentId && !hierarchy.childIds.length);
  const xyForm=useXiaoyuForm("account",null,{...toAccountPatch(values),parentId:hierarchy.parentId||null,childLinks:hierarchy.childIds.map(accountId=>({accountId,expectedParentId:accounts?.find(a=>a.id===accountId)?.parentId??null})),tier,plan:operatingPlan(tier,operating)},fields=>{
    setValues(previous=>({...previous,...toAccountFieldValues({...toAccountPatch(previous),...fields})}));
    if(["standard","key","strategic"].includes(String(fields.tier)))setTier(fields.tier as AccountTier);
    if("parentId" in fields || Array.isArray(fields.childLinks))setHierarchy(previous=>({...previous,...("parentId" in fields?{parentId:String(fields.parentId??"")} : {}),...(Array.isArray(fields.childLinks)?{childIds:fields.childLinks.map(c=>(c as {accountId:string}).accountId)}:{})}));
    if(fields.plan && typeof fields.plan==="object") {
      const p=fields.plan as AccountPlanDraft;
      setOperating(previous=>({...previous,enabled:true,period:p.period,targetAmount:String(p.targetAmount??""),contactCadenceDays:String(p.contactCadenceDays??""),execCadenceDays:String(p.execCadenceDays??"")}));
    }
  });
  const [text, setText] = useState("");
  const [thread, setThread] = useState<string>();
  const [recovery, setRecovery] = useState<{ sessionId: string; messageId: string; text: string }>();
  const [messages, setMessages] = useState<readonly RegistrationMessage[]>([]);
  const [adjustments, setAdjustments] = useState<readonly RegistrationAdjustment[]>([]);
  const [similar, setSimilar] = useState<readonly { id: string; name: string; accountNo: string }[]>([]);
  const similarAccounts = [...similar, ...similarRegistrations(values.name, accounts ?? [])].filter((account, index, rows) => rows.findIndex(row => row.id === account.id) === index);
  const [error, setError] = useState<string>();
  const [confirm, setConfirm] = useState(false);
  const [saveFailure,setSaveFailure]=useState<AccountSaveFailure|null>(null);
  const busy = saving || !sessionReady || direct.busy;
  const submitting = useRef(false);
  const assistInFlight = useRef(false);
  const assistAbort = useRef<AbortController | null>(null);
  const assistRun = useRef(0);
  const suggestionEdits = useRef<Set<RegistrationField> | null>(null);
  const seedApplied = useRef<string | null>(null);
  const mounted = useRef(true);
  const manualFields = useRef(new Set<RegistrationField>());
  const updateValues = (next: typeof values) => {
    const edited = REGISTRATION_FIELDS.filter(key => next[key] !== values[key]);
    edited.forEach(key => { manualFields.current.add(key); suggestionEdits.current?.add(key); });
    setAdjustments(previous => previous.filter(adjustment => !edited.some(key => key === adjustment.field)));
    setValues(next);
  };
  const labels = { ...B, industryId: B.industry, segmentId: B.segment, customerTypeId: B.customerType, customerSizeId: B.customerSize, customerNatureId: B.customerNature, tier: POSITION_TEXT.designate, period: POSITION_TEXT.planPeriod, targetAmount: POSITION_TEXT.planTarget,
    contactCadenceDays: POSITION_TEXT.cadenceContact, execCadenceDays: POSITION_TEXT.cadenceExec };
  const current = (): RegistrationDraftValues => ({ ...values, tier, period: operating.period, targetAmount: operating.targetAmount,
    contactCadenceDays: operating.contactCadenceDays, execCadenceDays: operating.execCadenceDays });
  const assist = (initialText?: string, initialValues?: RegistrationDraftValues) => {
    const question = (initialText ?? text).trim();
    if (busy || assistInFlight.current || !question || question.length > 4000) return;
    if (direct.send(question, Object.fromEntries(REGISTRATION_FIELDS.filter(key => (initialValues ?? current())[key] || manualFields.current.has(key)).map(key => [key, (initialValues ?? current())[key]])))) { setText(""); return; }
    assistInFlight.current = true;
    const snapshot = { ...(initialValues ?? current()) };
    if (!snapshot.name) snapshot.name = customerNameFromInput(question);
    if (snapshot.name) setValues(previous => previous.name ? previous : { ...previous, name: snapshot.name });
    const run = ++assistRun.current, controller = new AbortController();
    assistAbort.current = controller;
    const edits = new Set<RegistrationField>();
    suggestionEdits.current = edits;
    setError(undefined);
    const retry = recovery?.text === question ? recovery : undefined;
    startAssist(async () => {
      try {
        const result = await onAssist({ text: question, values: snapshot, manualFields: [...manualFields.current], hierarchy:{parentId:hierarchy.parentId||null,childIds:hierarchy.childIds}, sessionId: retry?.sessionId ?? thread, retryMessageId: retry?.messageId }, controller.signal);
        if (run !== assistRun.current || controller.signal.aborted) return;
        if (!result.ok) {
          if (result.sessionId) setThread(result.sessionId);
          setRecovery(result.recovery ? { ...result.recovery, text: question } : undefined);
          setError(result.error === "invalid_draft" ? T.assistInvalidDraft : result.error === "invalid_input" ? T.assistInvalid
            : result.error === "denied" || result.error === "not_authenticated" ? T.assistDenied : result.error === "atlas_ATLAS_NOT_CONFIGURED" || result.error === "no_active_tenant" ? T.assistUnavailable : explainModelPlaneError(result.error, COPILOT_TEXT));
          return;
        }
        const { patch } = result;
        setAdjustments(result.adjustments);
        setRelationResult(result.hierarchy);
        setHierarchy(previous=>({
          parentId:previous.parentId||result.hierarchy.parent?.id||"",
          childIds:[...new Set([...previous.childIds,...result.hierarchy.children.map(a=>a.id)])],
        }));
        setValues(previous => mergeCustomerSuggestions(previous, patch, edits));
        if (patch.tier === "strategic" || patch.tier === "key" || patch.tier === "standard") setTier(patch.tier);
        setOperating(previous => ({ ...previous,
          enabled: previous.enabled || ["period", "targetAmount", "contactCadenceDays", "execCadenceDays"].some(key => key in patch),
          ...(patch.period ? { period: patch.period } : {}), ...(patch.targetAmount ? { targetAmount: patch.targetAmount } : {}),
          ...(patch.contactCadenceDays ? { contactCadenceDays: patch.contactCadenceDays } : {}), ...(patch.execCadenceDays ? { execCadenceDays: patch.execCadenceDays } : {}),
        }));
        setMessages(previous => [...previous, { role: "user", text: question }, { role: "assistant", text: result.message, sources: result.sources }]);
        setSimilar(result.similar.filter(a=>a.id!==result.hierarchy.existing?.account.id)); setThread(result.sessionId); setRecovery(undefined);
        setText(latest => latest.trim() === question ? "" : latest);
      } catch { if (run === assistRun.current && !controller.signal.aborted) setError(T.quickPartial); }
      finally { if (run === assistRun.current) { assistInFlight.current = false; suggestionEdits.current = null; } }
    });
  };
  useEffect(() => {
    const id = params.get("start");
    if (!draftScope || !id || seedApplied.current === id) return;
    const seed = readCustomerCreation(draftScope, id);
    if (!seed) return;
    seedApplied.current = id;
    const initial = { ...current(), name: values.name || seed.name };
    setValues(previous => ({ ...previous, name: previous.name || seed.name }));
    setText(seed.text);
    if (canAssist) assist(seed.text, initial);
  }, [draftScope, params, canAssist]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      queueMicrotask(() => { if (!mounted.current) { assistRun.current++; assistAbort.current?.abort(); } });
    };
  }, []);
  const hierarchyInput=():RegistrationHierarchy=>({
    parentId:hierarchy.parentId||null,
    childLinks:hierarchy.childIds.map(accountId=>({accountId,expectedParentId:accounts?.find(a=>a.id===accountId)?.parentId ?? null})),
  });
  const hierarchyError=()=>{
    if(!accounts)return hierarchy.parentId||hierarchy.childIds.length ? "hierarchy_changed" : null;
    const checked=planAccountRegistrationHierarchy(hierarchyInput(),accounts,"registration-draft");
    return checked.ok?null:checked.violations[0]!.code;
  };
  const selectProposal=(proposal:RegistrationRelationProposal,id:string)=>{
    if(!accounts?.some(a=>a.id===id))return;
    const next=proposal.kind==="parent"?{...hierarchy,parentId:id}:{...hierarchy,childIds:[...new Set([...hierarchy.childIds,id])]};
    const checked=planAccountRegistrationHierarchy({parentId:next.parentId||null,childLinks:next.childIds.map(accountId=>({accountId,expectedParentId:accounts.find(a=>a.id===accountId)?.parentId ?? null}))},accounts,"registration-draft");
    if(!checked.ok){toast({tone:"danger",title:ACCOUNT_ERROR[checked.violations[0]!.code]??ACCOUNT_ERROR.denied});return;}
    setHierarchy(next);setRelationResult(previous=>previous?{...previous,proposals:previous.proposals.filter(p=>p!==proposal)}:previous);
  };
  const review = () => {
    if (!sessionReady) return;
    const invalid = hierarchyError() ?? operatingError(tier, operating);
    if (invalid) { toast({ tone: "danger", title: ACCOUNT_ERROR[invalid] ?? ACCOUNT_ERROR.denied }); return; }
    if (!values.name.trim()) return;
    if (saveContext === "ordinary") { submit(); return; }
    setConfirm(true);
  };
  const submit = () => {
    if (!sessionReady || submitting.current) return;
    assistRun.current++;
    assistAbort.current?.abort();
    assistInFlight.current = false;
    suggestionEdits.current = null;
    submitting.current = true;
    startSave(async () => {
      setSaveFailure(null);
      try {
        const invalid = hierarchyError() ?? operatingError(tier, operating);
        if (invalid) { setSaveFailure({kind:"refused",context:saveContext,detail:ACCOUNT_ERROR[invalid] ?? ACCOUNT_ERROR.denied}); return; }
        if(taskReview){await taskReview.commit();setConfirm(false);return;}
        const receipt=await saveBoundNativeForm(params.get("xyTask"),params.get("xyForm"));
        if(receipt){router.push(receipt.result.href);router.refresh();return;}
        const r = await onCreate({ ...toAccountPatch(values), ...hierarchyInput(), tier, plan: operatingPlan(tier, operating) });
        if (!r.ok) { setSaveFailure({kind:"refused",context:"ordinary",detail:ACCOUNT_ERROR[r.error] ?? ACCOUNT_ERROR.denied}); return; }
        clearCustomerCreation(draftScope, params.get("start"));
        router.push(`/account/${r.id}`); router.refresh();
      } catch (error) { setSaveFailure(accountSaveFailure(error,saveContext,xyForm.nativePending)); }
      finally { submitting.current = false; }
    });
  };
  const named = (key: "industries" | "segments" | "regions" | "customerTypes" | "customerSizes" | "customerNatures", value: string) =>
    vocab[key].find(option => option.id === value)?.name ?? value;
  const display = { ...values, region: named("regions", values.region), industryId: named("industries", values.industryId), segmentId: named("segments", values.segmentId),
    customerTypeId: named("customerTypes", values.customerTypeId), customerSizeId: named("customerSizes", values.customerSizeId), customerNatureId: named("customerNatures", values.customerNatureId) };
  const tierLabel = tier === "strategic" ? POSITION_TEXT.tierStrategic : tier === "key" ? POSITION_TEXT.tierKey : POSITION_TEXT.tierStandard;
  const reviewLabel=taskReview?T.confirmDraftTitle:saveContext === "ordinary" ? T.quickCreate : T.reviewSubmit;
  const confirmLabel=taskReview?T.confirmDraftSubmit:T.confirmSubmit;
  const recovering=saveContext==="native"&&xyForm.nativePending;
  const adjustmentValue = (adjustment: RegistrationAdjustment, value: string) => {
    const choices = { region: "regions", industryId: "industries", segmentId: "segments", customerTypeId: "customerTypes", customerSizeId: "customerSizes", customerNatureId: "customerNatures" } as const;
    return adjustment.field in choices ? named(choices[adjustment.field as keyof typeof choices], value) : value;
  };
  const relations = <>
      {direct.active ? <XiaoyuDirectCreation /> : null}
      {adjustments.length ? <div className="flex flex-col gap-sm" data-registration-adjustments>
        {adjustments.map(adjustment => <div key={`${adjustment.field}-${adjustment.value}`} className="flex flex-wrap items-center gap-sm text-body-small">
          <span className="text-muted-foreground">{labels[adjustment.field]}</span>
          <span>{adjustmentValue(adjustment, adjustment.currentValue)} <span className="text-muted-foreground">{"\u2192"}</span> {adjustmentValue(adjustment, adjustment.value)}</span>
          {adjustment.url ? <a href={adjustment.url} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary" title={adjustment.excerpt}>{T.researchSource(1)}</a> : null}
        </div>)}
      </div> : null}
      {relationResult?.existing ? <div className="flex flex-col gap-xs text-body-small" data-registration-existing>
        <span className="text-muted-foreground">{T.existingCustomer}</span>
        <Link target="_blank" rel="noopener noreferrer" className="text-body text-primary-text transition-colors hover:text-primary" href={`/account/${relationResult.existing.account.id}`}>{relationResult.existing.account.name} {relationResult.existing.account.accountNo}</Link>
        <div className="flex flex-wrap gap-x-lg gap-y-xs text-muted-foreground">
          <span>{P.field}: {relationResult.existing.parent?.name ?? P.none}</span>
          <span>{P.addChildField}: {relationResult.existing.children.map(a=>a.name).join(" / ")||T.noSubsidiaries}</span>
        </div>
      </div>:null}
      {relationResult?.proposals.length ? <div className="flex flex-col gap-sm" data-registration-relation-proposals>
        {relationResult.proposals.map((proposal,index)=><div key={index} className="flex flex-wrap items-center gap-sm text-body-small">
          <span className="text-muted-foreground">{proposal.kind==="parent"?P.field:P.addChildField}</span><span>{proposal.name}</span>
          <span className="text-muted-foreground">{proposal.status==="missing"?T.relationNotRegistered:proposal.status==="ambiguous"?T.relationChoose:T.relationConflict}</span>
          {proposal.status==="ambiguous"?<SearchSelect items={proposal.candidates.map(a=>({value:a.id,label:`${a.name} \u00b7 ${a.accountNo}`}))}
            disabled={busy} onValueChange={id=>selectProposal(proposal,id)} placeholder={T.chooseAccount} searchPlaceholder={T.searchAccounts} className="max-w-full"/>
            : proposal.status==="conflict"?<Button type="button" size="md" variant="secondary" disabled={busy} onClick={()=>selectProposal(proposal,proposal.candidates[0]!.id)}>{T.confirmRelation}</Button>:null}
        </div>)}
      </div>:null}
      {similarAccounts.length ? <div className="flex flex-wrap items-center gap-sm text-body-small" role="status"><span className="text-muted-foreground">{T.assistSimilar}</span>
        {similarAccounts.map(account => <Link key={account.id} target="_blank" rel="noopener noreferrer" className="text-primary-text transition-colors hover:text-primary" href={`/account/${account.id}`}>{account.name} {account.accountNo}</Link>)}
      </div> : null}
  </>;
  const assistantProps = {
    canAssist, busy, assisting, messages, text, error,
    status: assisting ? T.quickPending : "",
    customerName: values.name, customerTierLabel: tierLabel, onTextChange: setText, onSend: () => assist(), onReview: review, relations,
  };
  return <div className={`flex min-w-0 flex-col gap-lg ${FORM_ENTRY_CLASS}`} data-business-form data-account-registration>
    <ViewHeader icon="user-plus" title={B.createTitle} help={T.createHelp}
      pageActions={{ primary: <PageActionButton intent="primary" disabled={busy || !values.name.trim()} onClick={review}>{reviewLabel}</PageActionButton> }} />
    <XiaoyuFormNotice binding={xyForm}/>
    {!taskReview && !assistantSlot ? <AccountRegistrationAssistant {...assistantProps} /> : null}
    {assistantSlot && !taskReview ? createPortal(<AccountRegistrationAssistant {...assistantProps} dock />, assistantSlot) : null}
    <Card className="flex w-full flex-col gap-lg p-lg">
      <AccountFields values={values} onChange={updateValues} vocab={vocab} pending={busy} accountNo={null} />
      <AccountSaveFeedback failure={saveFailure}/>
      <Separator />
      <details open={initialTier === "strategic" || undefined}>
      <summary className="cursor-pointer text-label-medium">{T.quickExtra}</summary>
      <div className="mt-md flex flex-col gap-lg">
      <AccountHierarchyFields accounts={accounts} value={hierarchy} onChange={setHierarchy} disabled={busy}/>
      <Separator />
      <AccountOperatingFields tier={tier} onTierChange={setTier} values={operating} onChange={setOperating} disabled={busy} />
      </div>
      </details>
      <div className="flex justify-end gap-sm border-t border-dashed border-border pt-lg">
        <Button size="default" variant="secondary" disabled={busy} onClick={() => router.push("/account")}>{B.createCancel}</Button>
        <Button size="default" className="text-body" disabled={busy || !values.name.trim()} onClick={review}>{reviewLabel}</Button>
      </div>
    </Card>
    <DialogForm open={confirm && sessionReady} onOpenChange={open => { if (sessionReady && !saving) setConfirm(open); }} title={taskReview?T.confirmDraftTitle:T.confirmTitle}
      submitLabel={recovering?T.checkSaveSubmit:confirmLabel} cancelLabel={T.confirmEdit} submitting={saving}
      footerNote={taskReview?T.confirmDraftHelp:T.confirmHelp} onSubmit={event => { event.preventDefault(); submit(); }}>
      <div className="flex flex-col gap-md" data-registration-confirm>
        <AccountSaveFeedback failure={saveFailure}/>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-lg gap-y-sm">
          {REGISTRATION_FIELDS.filter(key => display[key].trim()).map(key => <div key={key} className="contents"><dt className="text-body-small text-muted-foreground">{labels[key]}</dt><dd className="min-w-0 break-words text-body text-foreground">{display[key]}</dd></div>)}
          <dt className="text-body-small text-muted-foreground">{P.field}</dt><dd className="text-body">{accounts?.find(a=>a.id===hierarchy.parentId)?.name ?? P.none}</dd>
          {hierarchy.childIds.length?<><dt className="text-body-small text-muted-foreground">{P.addChildField}</dt><dd className="flex flex-col gap-xs text-body">
            {hierarchy.childIds.map(id=>{const child=accounts?.find(a=>a.id===id);return child?<span key={id}>{child.name}{child.parentId?<span className="ml-xs text-body-small text-muted-foreground">{T.moveFrom(accounts?.find(a=>a.id===child.parentId)?.name ?? T.registeredParent)}</span>:null}</span>:null;})}
          </dd></>:null}
          <dt className="text-body-small text-muted-foreground">{POSITION_TEXT.designate}</dt><dd className="text-body">{tierLabel}</dd>
          {operatingPlan(tier, operating) ? (["period", "targetAmount", "contactCadenceDays", "execCadenceDays"] as const).map(key =>
            <div key={key} className="contents"><dt className="text-body-small text-muted-foreground">{labels[key]}</dt><dd className="text-body">{operating[key] || T.notProvided}</dd></div>) : null}
          <dt className="text-body-small text-muted-foreground">{B.accountNo}</dt><dd className="text-body">{T.numberAuto}</dd>
        </dl>
      </div>
    </DialogForm>
  </div>;
}
