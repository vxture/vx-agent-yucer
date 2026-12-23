import type { AppSession } from "../../../(app)/lib/session";
import type { ProductCreationInput, ProductCreationResult } from "../../../domains/catalog/lib/product-draft";
import { nativeDraftHttp } from "../../native-draft-http";
export const productDraftHttp = (request: Request, deps: {
  session: () => Promise<AppSession | null>;
  prepare: (session: AppSession, input: ProductCreationInput, control: { signal: AbortSignal; deadlineAt: number }) => Promise<ProductCreationResult>;
}): Promise<Response> => nativeDraftHttp(request, deps, "PRODUCT_DRAFT");
