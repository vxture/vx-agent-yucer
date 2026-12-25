import { blankContactDraft, contactDraftFromInput, type ContactAssistInput, type ContactAssistResult } from "../account/lib/contact-draft";
import { emptyProductCreation, productDraftFromInput, type ProductCreationInput, type ProductCreationResult } from "../catalog/lib/product-draft";
import { solutionDraftFromInput, type SolutionCreationInput, type SolutionCreationResult } from "../catalog/lib/solution-creation";
import { segmentDraftFromInput, type SegmentCreationInput, type SegmentCreationResult } from "../strategy/lib/segment-creation";
import { segmentFillValues } from "../strategy/lib/segment-draft";
import { CREATION_FIELDS, type DirectCreation } from "./lib/direct-creation";
import { referenceCreationText } from "./lib/reference-creation";

export interface ReferenceCreationPreparationDeps {
  contact?: (input: ContactAssistInput) => Promise<ContactAssistResult>;
  product?: (input: ProductCreationInput) => Promise<ProductCreationResult>;
  segment?: (input: SegmentCreationInput) => Promise<SegmentCreationResult>;
  solution?: (input: SolutionCreationInput) => Promise<SolutionCreationResult>;
}

/** Four supplied-information workflows: zero external research, at most one
 * existing short extractor, and no model credentials for literal work. */
export async function prepareReferenceCreation(state: DirectCreation, deps: ReferenceCreationPreparationDeps): Promise<{ fields: Record<string, string>; sources: string[] }> {
  const text = referenceCreationText(state.command);
  let reply: { ok: boolean; patch?: object } | undefined;
  if (state.module === "contact") {
    if (contactDraftFromInput(text).literalOnly || !state.fields.name && !state.fields.companyName && text.replace(/\u65b0\u589e|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u521b\u5efa|\u767b\u8bb0|\u8054\u7cfb\u4eba|\u4e00\u4e2a|\u4e00\u4f4d|[\s\p{P}]/gu, "") === "") return { fields: {}, sources: [] };
    reply = await deps.contact?.({ text, values: { ...blankContactDraft, ...state.fields } });
  } else if (state.module === "product") {
    if (productDraftFromInput(text, { units: [], types: [] }).literalOnly) return { fields: {}, sources: [] };
    reply = await deps.product?.({ text, values: { ...emptyProductCreation, ...state.fields, novelty: state.fields.novelty === "new" || state.fields.novelty === "existing" ? state.fields.novelty : null } });
  } else if (state.module === "segment") {
    if (segmentDraftFromInput(text).literalOnly) return { fields: {}, sources: [] };
    reply = await deps.segment?.({ text, values: { ...segmentFillValues("", { industries: [], regions: [] }),
      ...Object.fromEntries(Object.entries(state.fields).filter(([key]) => !["industries", "regions", "sizes", "productIds", "solutionIds"].includes(key))) } });
  } else if (state.module === "solution") {
    if (solutionDraftFromInput(text).literalOnly) return { fields: {}, sources: [] };
    reply = await deps.solution?.({ text, values: { name: state.fields.name ?? "", summary: state.fields.summary ?? "", scenario: state.fields.scenario ?? "", novelty: null, items: [] } });
  }
  const fields = reply?.ok ? Object.fromEntries(Object.entries(reply.patch ?? {}).filter(([key]) =>
    (CREATION_FIELDS[state.module] as readonly string[]).includes(key)).flatMap(([key, value]) =>
    typeof value === "string" ? [[key, value]] : Array.isArray(value) ? [[key, key === "items" ? JSON.stringify(value) : value.join("\u3001")]] : [])) : {};
  return { fields, sources: [] };
}
