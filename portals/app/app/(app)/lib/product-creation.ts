import type { ProductCreationInput, ProductCreationResult } from "../../domains/catalog/lib/product-draft";
import { nativeCreationHandoff, requestNativeDraft } from "./native-creation-client";
const handoff = nativeCreationHandoff("/catalog/new");
export const stageProductCreation = (scope: string, text: string, now = Date.now()) => handoff.stage(scope, text, {}, now);
export const readProductCreation = handoff.read;
export const clearProductCreation = handoff.clear;
export const requestProductDraft = (input: ProductCreationInput, signal?: AbortSignal): Promise<ProductCreationResult> => requestNativeDraft<ProductCreationResult>("/api/catalog/product-draft", input, signal);
export function isProductCreationPage(path: string, params: { has: (key: string) => boolean }): boolean {
  return path === "/catalog/new" && !["id", "code", "xyTask", "xyForm"].some(key => params.has(key));
}
