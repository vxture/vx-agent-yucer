"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { requestCustomerDraft, readCustomerEnrichment } from "../lib/customer-creation";
import { mergeCustomerSuggestions } from "../../domains/account/lib/customer-draft";
import { REGISTRATION_DRAFT_FIELDS, REGISTRATION_FIELDS, type RegistrationDraftValues, type RegistrationField } from "../../domains/account/lib/registration-draft";
import { AccountRegistrationAssistant, type RegistrationMessage } from "./account-registration-assistant";
import { Button, Drawer, Separator, useToast } from "@vxture/design-ui";
import { useMessages } from "../lib/i18n/provider";
import {
  AccountFields,
  toAccountFieldValues,
  toAccountPatch,
  type AccountFieldValues,
  type VocabOption,
} from "./account-fields";

const CONTACTS_ANCHOR = "account-basics-contacts";

// 基础信息表单 (owner, 2026-09-20: 设计图严格对齐 - 先做基础信息表单，智能
// 采集先跳过).
//
// EVERY FIELD HERE ALREADY HAD A REAL COLUMN before this form existed -
// updateAccountBasics() (domains/account/service.ts) is the first SERVICE
// VERB to write more than one of them at once, not the first thing to make
// them writable. name/region/province/industryId/segmentId/creditCode/
// website/employeeCount have been in the store's updateAccount() patch type
// since their own increments (0024/0035/0040); customerTypeId/
// customerSizeId/customerNatureId since 0071/0072. This is the TD-016 shape
// again: the column, the grant and the store method all existed, and nothing
// in the interface could reach them.
//
// 客户类型/客户规模/客户性质 ARE NOT IN THE MOCKUP - it predates incr/0071/
// 0072. They are real, writable, currently-unexposed-anywhere columns on
// this exact record, and this form's whole job is "edit this account's
// classification" - leaving them out because an older mockup does not know
// about them would be the same mistake as the DataTable that never showed
// email/wechat (contact-roster.tsx's own history).
//
// SKIPPED, on the owner's own instruction (先做基础信息表单，智能采集先跳过):
// 智能采集 (AI-driven external enrichment) as a capability, and the four
// fields the mockup only drew as its target (客户简称/成立日期/注册资本/
// 详细地址/企业介绍) - none of those has a column yet, and adding one
// speculatively for a field nobody asked to write manually would be scope
// this instruction did not cover.

export type { VocabOption };

export interface AccountBasicsFormProps {
  readonly canAssist?: boolean;
  readonly draftScope?: string;
  readonly accountId: string;
  readonly accountNo: string;
  readonly name: string;
  readonly region: string | null;
  readonly province: string | null;
  readonly industryId: string | null;
  readonly segmentId: string | null;
  readonly customerTypeId: string | null;
  readonly customerSizeId: string | null;
  readonly customerNatureId: string | null;
  readonly creditCode: string | null;
  readonly website: string | null;
  readonly employeeCount: number | null;
  readonly regions: readonly VocabOption[];
  readonly industries: readonly VocabOption[];
  readonly segments: readonly VocabOption[];
  readonly customerTypes: readonly VocabOption[];
  readonly customerSizes: readonly VocabOption[];
  readonly customerNatures: readonly VocabOption[];
  readonly canWrite: boolean;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  /** Scroll to a section on open - the contacts panel's 编辑 lands on 联系人管理. */
  readonly focus?: "contacts" | null;
  readonly onSave: (
    accountId: string,
    patch: {
      name?: string;
      region?: string | null;
      province?: string | null;
      industryId?: string | null;
      segmentId?: string | null;
      customerTypeId?: string | null;
      customerSizeId?: string | null;
      customerNatureId?: string | null;
      creditCode?: string | null;
      website?: string | null;
      employeeCount?: number | null;
    },
  ) => Promise<{ ok: boolean; error?: string }>;
  /** org-relations-editor.tsx, built server-side in page.tsx and mounted here
   *  as the drawer's second card - mockup nests "上下级关联" right after
   *  "基础信息" inside the same edit surface (owner, 2026-09-20: 死死记住
   *  设计文件), and "单位信息" as a title already covers org-structure facts
   *  the same way it covers industry/region. Absent for a read-only member,
   *  same as the rest of this form. */
  readonly orgRelations?: ReactNode;
  /** contact-management-list.tsx, the third card in the same edit surface -
   *  mockup nests "客户联系人" right after "上下级关联" (with 销售负责人's own
   *  separate drawer between them in the raw mockup, which stays out of this
   *  one per its own note). Same read-only-list-plus-row-menu content as the
   *  mockup's own 客户联系人 card, reusing 栏1's ContactCard for the row
   *  shape. Absent for a read-only member. */
  readonly contactManagement?: ReactNode;
}

export function AccountBasicsForm({
  accountId,
  accountNo,
  name,
  region,
  province,
  industryId,
  segmentId,
  customerTypeId,
  customerSizeId,
  customerNatureId,
  creditCode,
  website,
  employeeCount,
  regions,
  industries,
  segments,
  customerTypes,
  customerSizes,
  customerNatures,
  canWrite,
  open,
  onOpenChange,
  onSave,
  orgRelations,
  contactManagement,
  focus,
  canAssist = false,
  draftScope = "",
}: AccountBasicsFormProps) {
  const { ACCOUNT_BASICS_TEXT, ACCOUNT_ERROR, DS_LABELS, ACCOUNT_REGISTRATION_TEXT: T } = useMessages();
  const { toast } = useToast();
  const [pending, start] = useTransition();
  const params = useSearchParams();
  const [assistText, setAssistText] = useState("");
  const [assisting, setAssisting] = useState(false);
  const [messages, setMessages] = useState<readonly RegistrationMessage[]>([]);
  const assistRequest = useRef<AbortController | null>(null);
  const assistGeneration = useRef(0);
  const requestEdits = useRef<Set<RegistrationField> | null>(null);
  const seeded = useRef<string | null>(null);
  const mounted = useRef(true);

  // Opened from the contacts panel's 编辑: bring 联系人管理 into view once the
  // drawer has rendered it.
  useEffect(() => {
    if (!open || focus !== "contacts") return;
    const t = setTimeout(() => document.getElementById(CONTACTS_ANCHOR)?.scrollIntoView({ block: "start" }), 50);
    return () => clearTimeout(t);
  }, [open, focus]);

  const current = () =>
    toAccountFieldValues({
      name, region, province, industryId, segmentId, customerTypeId,
      customerSizeId, customerNatureId, creditCode, website, employeeCount,
    });
  const [values, setValues] = useState<AccountFieldValues>(current);
  const updateValues = (next: AccountFieldValues) => {
    REGISTRATION_FIELDS.filter(key => next[key] !== values[key]).forEach(key => requestEdits.current?.add(key));
    setValues(next);
  };
  const assist = async (initialText?: string, initialValues?: AccountFieldValues) => {
    const text = (initialText ?? assistText).trim();
    if (!canAssist || pending || assisting || !text) return;
    const controller = new AbortController(), generation = ++assistGeneration.current;
    assistRequest.current = controller;
    const edits = new Set<RegistrationField>(); requestEdits.current = edits;
    const snapshot = initialValues ?? values;
    setAssisting(true);
    try {
      const result = await requestCustomerDraft({ text, mode: "edit",
        values: { ...Object.fromEntries(REGISTRATION_DRAFT_FIELDS.map(key => [key, ""])), ...snapshot } as RegistrationDraftValues,
        manualFields: REGISTRATION_FIELDS.filter(key => !!snapshot[key].trim()),
      }, controller.signal);
      if (generation !== assistGeneration.current || controller.signal.aborted) return;
      if (result.ok) {
        setValues(previous => mergeCustomerSuggestions(previous, result.patch, edits));
        setMessages(previous => [...previous, { role: "user", text }, { role: "assistant", text: result.message, sources: result.sources }]);
      } else setMessages(previous => [...previous, { role: "assistant", text: T.quickPartial }]);
      setAssistText(latest => latest.trim() === text ? "" : latest);
    } catch { if (generation === assistGeneration.current && !controller.signal.aborted) setMessages(previous => [...previous, { role: "assistant", text: T.quickPartial }]); }
    finally { if (generation === assistGeneration.current) { setAssisting(false); requestEdits.current = null; } }
  };

  // Reset to the current record every time the drawer opens, same as the old
  // openDrawer() did on click - just triggered by the controlling prop now
  // (owner, 2026-09-20: 死死记住设计文件 - the trigger moved to
  // account-header-menu.tsx's shared "···" menu).
  useEffect(() => {
    if (!open) { assistGeneration.current++; assistRequest.current?.abort(); setAssisting(false); return; }
    setValues(current());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    const id = params.get("start");
    if (!open || !canAssist || !id || seeded.current === id) return;
    const seed = readCustomerEnrichment(draftScope, accountId, id);
    if (!seed) return;
    seeded.current = id;
    setAssistText(seed.text);
    void assist(seed.text, current());
  }, [open, canAssist, params, draftScope, accountId]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      queueMicrotask(() => { if (!mounted.current) { assistGeneration.current++; assistRequest.current?.abort(); } });
    };
  }, []);

  if (!canWrite) return null;

  const submit = () =>
    start(async () => {
      assistGeneration.current++; assistRequest.current?.abort(); setAssisting(false);
      const r = await onSave(accountId, toAccountPatch(values));
      if (!r.ok) {
        toast({ tone: "danger", title: ACCOUNT_ERROR[r.error ?? "denied"] ?? r.error ?? "" });
        return;
      }
      toast({ tone: "success", title: ACCOUNT_BASICS_TEXT.saved });
      onOpenChange(false);
    });

  return (
    <Drawer
      open={open}
      onClose={() => onOpenChange(false)}
      width="md"
      title={ACCOUNT_BASICS_TEXT.title}
      description={ACCOUNT_BASICS_TEXT.why}
      closeLabel={DS_LABELS.confirmCancel}
      footer={
        <div className="gap-sm flex items-center justify-end">
          <Button data-control-kind="drawer-action" size="default" variant="secondary" disabled={pending} onClick={() => onOpenChange(false)}>
            {ACCOUNT_BASICS_TEXT.cancel}
          </Button>
          <Button data-control-kind="drawer-action" size="default" disabled={pending || values.name.trim() === ""} onClick={submit}>
            {ACCOUNT_BASICS_TEXT.save}
          </Button>
        </div>
      }
    >
        <div className="gap-lg flex flex-col">
          {canAssist ? <AccountRegistrationAssistant canAssist busy={pending} assisting={assisting} messages={messages}
            text={assistText} customerName={values.name} customerTierLabel="" status={assisting ? T.quickPendingEdit : ""}
            onTextChange={setAssistText} onSend={() => void assist()} onReview={submit} relations={null} /> : null}
          <AccountFields
            values={values}
            onChange={updateValues}
            vocab={{ regions, industries, segments, customerTypes, customerSizes, customerNatures }}
            pending={pending}
            accountNo={accountNo}
          />

          {orgRelations ? (
            <>
              <Separator />
              {orgRelations}
            </>
          ) : null}

          {contactManagement ? (
            <div id={CONTACTS_ANCHOR} className="contents">
              <Separator />
              {contactManagement}
            </div>
          ) : null}
        </div>
    </Drawer>
  );
}
