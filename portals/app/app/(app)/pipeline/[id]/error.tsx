"use client";
import { DealDetailError } from "../../components/deal-detail-error";
export default function DealError({ retry }: { readonly retry: () => void }) {
  return <DealDetailError retry={retry}/>;
}
