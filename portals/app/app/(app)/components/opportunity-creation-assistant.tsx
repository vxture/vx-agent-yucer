"use client";
import { useMessages } from "../lib/i18n/provider";
import { readOpportunityCreation, requestOpportunityDraft } from "../lib/opportunity-creation";
import { NativeCreationAssistant, type CreationAssistantProps } from "./native-creation-assistant";
import { mergeOpportunitySuggestions, opportunityDraftFromInput, type OpportunityCreationField, type OpportunityCreationInput, type OpportunityCreationResult, type OpportunityCreationValues, type OpportunityCreationVocabulary } from "../../domains/pipeline/lib/opportunity-draft";
export function OpportunityCreationAssistant({ vocabulary, onAssist = requestOpportunityDraft, ...props }: CreationAssistantProps<OpportunityCreationValues, OpportunityCreationField> & {
  readonly vocabulary: OpportunityCreationVocabulary;
  readonly onAssist?: (input: OpportunityCreationInput, signal?: AbortSignal) => Promise<OpportunityCreationResult>;
}) {
  const { OPPORTUNITY_CREATION_TEXT: T } = useMessages();
  return <NativeCreationAssistant {...props} directModule="opportunity" id="opportunity-creation-input" dataAttribute="data-opportunity-assistant"
    labels={{ hint: T.hint, example: T.example, ready: T.ready, partial: T.partial, working: T.working, stop: T.stop }}
    readSeed={readOpportunityCreation} onAssist={onAssist}
    parse={question => { const local = opportunityDraftFromInput(question, vocabulary); return { patch: local.patch, reply: local.literalOnly ? T.ready : undefined }; }}
    merge={(current, patch, edited) => mergeOpportunitySuggestions(current, patch, edited, vocabulary)}/>;
}
