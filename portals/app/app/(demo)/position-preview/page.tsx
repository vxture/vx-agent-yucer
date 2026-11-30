import { notFound } from "next/navigation";
import { PositionPreview } from "./position-preview";
export const dynamic = "force-dynamic";
export default async function PositionDesignPage({ searchParams }: { readonly searchParams: Promise<{ embedded?: string }> }) {
  if (process.env.NODE_ENV !== "development") notFound();
  return <PositionPreview embedded={(await searchParams).embedded === "1"} />;
}
