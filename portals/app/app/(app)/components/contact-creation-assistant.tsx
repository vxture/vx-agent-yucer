"use client";

import { useMessages } from "../lib/i18n/provider";
import { readContactCreation, requestContactDraft } from "../lib/contact-creation";
import { contactDraftFromInput, mergeContactSuggestions, type ContactDraftValues, type ContactDraftField, type ContactAccountOption, type ContactAssistInput, type ContactAssistResult } from "../../domains/account/lib/contact-draft";
import { NativeCreationAssistant, type CreationAssistantProps } from "./native-creation-assistant";

export function ContactCreationAssistant({ accounts, onAssist = requestContactDraft, ...props }: CreationAssistantProps<ContactDraftValues, ContactDraftField> & {
  readonly accounts: readonly ContactAccountOption[];
  readonly onAssist?: (input: ContactAssistInput, signal?: AbortSignal) => Promise<ContactAssistResult>;
}) {
  const { CONTACT_CREATION_TEXT: T } = useMessages();
  return <NativeCreationAssistant {...props} directModule="contact" id="contact-creation-input" dataAttribute="data-contact-assistant"
    labels={{ hint: T.quickHint, example: T.quickExample, ready: T.quickReady, partial: T.quickPartial, working: T.quickWorking, stop: T.quickStop }}
    readSeed={readContactCreation} onAssist={onAssist}
    parse={question => { const local = contactDraftFromInput(question, accounts); return { patch: local.patch, reply: local.literalOnly ? T.quickReady : undefined }; }}
    merge={(current, patch, edited) => mergeContactSuggestions(current, patch, edited, accounts)}/>;
}
