"use client";

import { useMessages } from "../lib/i18n/provider";
import { readLeadCreation, requestLeadDraft } from "../lib/lead-creation";
import { leadDraftFromInput, mergeLeadSuggestions, type LeadDraftValues, type LeadDraftField, type LeadAccountOption, type LeadDraftInput, type LeadDraftResult } from "../../domains/signal/lib/lead-draft";
import { NativeCreationAssistant, type CreationAssistantProps } from "./native-creation-assistant";

export function LeadCreationAssistant({ accounts, onAssist = requestLeadDraft, directLead = false, ...props }: CreationAssistantProps<LeadDraftValues, LeadDraftField> & {
  readonly directLead?: boolean;
  readonly accounts: readonly LeadAccountOption[];
  readonly onAssist?: (input: LeadDraftInput, signal?: AbortSignal) => Promise<LeadDraftResult>;
}) {
  const { LEAD_WORKSPACE_TEXT: T } = useMessages();
  return <NativeCreationAssistant {...props} directLead={directLead} id="lead-creation-input" dataAttribute="data-lead-assistant"
    labels={{ hint: T.quickHint, example: T.quickExample, ready: T.quickReady, partial: T.quickPartial, working: T.quickWorking, stop: T.quickStop }}
    readSeed={readLeadCreation} onAssist={onAssist}
    parse={question => { const local = leadDraftFromInput(question, accounts); return { patch: local.patch, reply: local.companyOnly ? T.quickMissing(T.subject) : local.complete ? T.quickReady : undefined }; }}
    merge={(current, patch, edited) => mergeLeadSuggestions(current, patch, edited, accounts)}/>;
}
