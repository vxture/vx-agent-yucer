import { notFound } from "next/navigation";
import { HandoffPreview } from "./handoff-preview";
export const dynamic = "force-dynamic";
export default function Page() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <HandoffPreview/>;
}
