"use client";
import Link from "next/link";
import { Button, EmptyState } from "@vxture/design-ui";
import { useMessages } from "../lib/i18n/provider";

export function DealDetailError({ retry }: { readonly retry: () => void }) {
  const { SHELL_TEXT: S, LOAD_ERROR: L, PIPELINE_TEXT: P } = useMessages();
  return <div className="flex min-w-0 flex-col items-center gap-md p-lg" role="alert">
    <EmptyState title={S.loadFailed} description={L.unknown}/>
    <div className="flex flex-wrap gap-sm"><Button onClick={retry}>{S.sessionRetry}</Button><Button render={<Link href="/pipeline" />} nativeButton={false} variant="secondary">{P.title}</Button></div>
  </div>;
}
