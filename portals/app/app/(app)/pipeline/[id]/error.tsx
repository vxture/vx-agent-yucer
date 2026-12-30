"use client";
import { DealDetailError } from "../../components/deal-detail-error";
export default function Error({ retry }: { readonly error: unknown; readonly retry: () => void }) {
  return <DealDetailError retry={retry}/>;
}
