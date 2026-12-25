"use client";
import { useMessages } from "../lib/i18n/provider";
import { readSolutionCreation, requestSolutionDraft } from "../lib/solution-creation";
import { NativeCreationAssistant, type CreationAssistantProps } from "./native-creation-assistant";
import { mergeSolutionSuggestions, solutionDraftFromInput, type SolutionCreationField, type SolutionCreationInput, type SolutionCreationResult, type SolutionCreationValues, type SolutionProductChoice } from "../../domains/catalog/lib/solution-creation";
export function SolutionCreationAssistant({ products, onAssist = requestSolutionDraft, ...props }: CreationAssistantProps<SolutionCreationValues, SolutionCreationField> & {
  readonly products: readonly SolutionProductChoice[]; readonly onAssist?: (input: SolutionCreationInput, signal?: AbortSignal) => Promise<SolutionCreationResult>;
}) {
  const { SOLUTION_CREATION_TEXT: T } = useMessages();
  return <NativeCreationAssistant {...props} directModule="solution" id="solution-creation-input" dataAttribute="data-solution-assistant" labels={T}
    readSeed={readSolutionCreation} onAssist={onAssist}
    parse={text => { const local = solutionDraftFromInput(text); return { patch: local.patch, reply: local.literalOnly ? T.ready : undefined }; }}
    merge={(current, patch, edited) => mergeSolutionSuggestions(current, patch, edited, products)} />;
}
