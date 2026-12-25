"use client";
import { useMessages } from "../lib/i18n/provider";
import { readProductCreation, requestProductDraft } from "../lib/product-creation";
import { NativeCreationAssistant, type CreationAssistantProps } from "./native-creation-assistant";
import { mergeProductSuggestions, productDraftFromInput, type ProductCreationField, type ProductCreationInput, type ProductCreationResult, type ProductCreationValues, type ProductCreationVocabulary } from "../../domains/catalog/lib/product-draft";

export function ProductCreationAssistant({ vocabulary, onAssist = requestProductDraft, ...props }: CreationAssistantProps<ProductCreationValues, ProductCreationField> & {
  readonly vocabulary: ProductCreationVocabulary;
  readonly onAssist?: (input: ProductCreationInput, signal?: AbortSignal) => Promise<ProductCreationResult>;
}) {
  const { PRODUCT_CREATION_TEXT: T } = useMessages();
  return <NativeCreationAssistant {...props} directModule="product" id="product-creation-input" dataAttribute="data-product-assistant"
    labels={{ hint: T.hint, example: T.example, ready: T.ready, partial: T.partial, working: T.working, stop: T.stop }}
    readSeed={readProductCreation} onAssist={onAssist}
    parse={question => { const local = productDraftFromInput(question, vocabulary); return { patch: local.patch, reply: local.literalOnly ? T.ready : undefined }; }}
    merge={(current, patch, edited) => mergeProductSuggestions(current, patch, edited, vocabulary)}/>;
}
