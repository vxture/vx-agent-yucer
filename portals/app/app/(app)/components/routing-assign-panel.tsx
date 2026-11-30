"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Button, Card, StatusBadge } from "@vxture/design-ui";
import { useMemberName } from "../lib/member-names";
import { ReconMember as MemberName, ReconMemberPicker as MemberPicker } from "./recon-workspace";
import { useMessages } from "../lib/i18n/provider";
import { useAssistantVisibility } from "./assistant-visibility";
import type { analyseAssignments, applyAssignment } from "../lead/assign-actions";

type Result = Awaited<ReturnType<typeof analyseAssignments>>;

export function RoutingAssignPanel({ canAssign, onAnalyse, onAccept }: {
  readonly canAssign: boolean;
  readonly onAnalyse: typeof analyseAssignments;
  readonly onAccept: typeof applyAssignment;
}) {
  const { ROUTING_TEXT: T, SIGNAL_ACTION_ERROR: E, LEAD_WORKSPACE_TEXT: W } = useMessages();
  const nameOf = useMemberName();
  const { pageToolsRequest } = useAssistantVisibility();
  const handled = useRef<typeof pageToolsRequest>(null);
  const analysisVersion = useRef(0);
  const [result, setResult] = useState<Result | null>(null);
  const [focus, setFocus] = useState<string>();
  const [owners, setOwners] = useState<Record<string, string>>({});
  const [accepted, setAccepted] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [running, setRunning] = useState(false);

  const analyse = useCallback((leadId?: string) => {
    const version = ++analysisVersion.current;
    setRunning(true);
    setFocus(leadId);
    setError(null);
    start(async () => {
      try {
        const r = await onAnalyse(leadId);
        if (version !== analysisVersion.current) return;
        setResult(r);
        if (!r.ok) { setError(r.error ?? "denied"); return; }
        setAccepted([]);
        setOwners(Object.fromEntries((r.leads ?? []).map(l => [l.leadId,
          r.proposals?.find(p => p.leadId === l.leadId)?.suggestedOwner ?? l.currentOwner ?? ""])));
      } catch { if (version === analysisVersion.current) setError("denied"); }
      finally { if (version === analysisVersion.current) setRunning(false); }
    });
  }, [onAnalyse]);

  useEffect(() => {
    if (pageToolsRequest?.tool === "lead-routing" && pageToolsRequest.path === "/lead" && handled.current !== pageToolsRequest) {
      handled.current = pageToolsRequest;
      analyse(pageToolsRequest.subjectId);
    }
  }, [pageToolsRequest, analyse]);

  const leads = result?.ok ? result.leads ?? [] : [];
  return <Card className="flex min-h-0 flex-1 flex-col gap-md overflow-hidden p-md">
    <div className="flex items-center justify-between gap-sm">
      <span className="text-label">{T.assignTitle}</span>
      <span className="text-body-small text-muted-foreground">{focus ? T.singleLead : T.queue}</span>
    </div>
    <div className="flex items-center gap-xs">
      <Button size="md" variant="secondary" disabled={pending} onClick={() => analyse(focus)}>{running ? T.analysing : result ? T.assignAgain : T.assignRun}</Button>
      {result ? <Button size="md" variant="ghost" disabled={pending} onClick={() => { setResult(null); setError(null); }}>{T.assignDiscard}</Button> : null}
    </div>
    <div className="flex min-h-0 flex-1 flex-col gap-md overflow-y-auto">
    {!result && !pending ? <p className="text-body-small text-muted-foreground">{T.assignIdle}</p> : null}
    {error ? <StatusBadge tone="danger">{E[error] ?? E.denied}</StatusBadge> : null}
    {result?.ok && leads.length === 0 ? <p className="text-body-small text-muted-foreground">{T.none}</p> : null}
    {leads.map(l => {
      const p = result?.proposals?.find(p => p.leadId === l.leadId);
      const done = accepted.includes(l.leadId);
      return <div key={l.leadId} className="flex flex-col gap-sm border-b border-dashed border-border pb-md">
        <span className="text-body font-medium">{l.subject ?? W.missingSubject}</span>
        <span className="text-body-small text-muted-foreground">{l.companyName}{l.leadNo ? ` \u00b7 ${l.leadNo}` : ""}</span>
        <MemberName sub={l.currentOwner} fallback={T.unowned}/>
        {p ? <p className="text-body-small text-muted-foreground">{p.contenders === 1
          ? T.basisSole(p.region, p.territoryName) : T.basisTie(p.region, p.contenders, p.territoryName, p.load)}</p> : null}
        {canAssign ? <div className="flex flex-wrap items-center gap-xs">
          <MemberPicker label={T.colSuggested} value={owners[l.leadId] ?? ""}
            onValueChange={v => setOwners(o => ({ ...o, [l.leadId]: v }))} />
          <Button size="md" variant="secondary" disabled={pending || done || !owners[l.leadId] || owners[l.leadId] === l.currentOwner}
            onClick={() => start(async () => {
              setError(null);
              try {
                const r = await onAccept({ leadId: l.leadId, ownerSub: owners[l.leadId]! });
                if (r.ok) {
                  setAccepted(a => [...a, l.leadId]);
                  setResult(previous => previous?.ok ? { ...previous,
                    proposals: previous.proposals?.filter(p => p.leadId !== l.leadId),
                    leads: previous.leads?.map(row => row.leadId === l.leadId ? { ...row, currentOwner: owners[l.leadId]! } : row),
                  } : previous);
                }
                else setError(r.error ?? "denied");
              } catch { setError("denied"); }
            })}>{done ? T.applied : T.applyOwner}</Button>
        </div> : null}
      </div>;
    })}
    {result?.ok && result.findings?.map(f => <p key={f.id} className="text-body-small text-muted-foreground">{
      f.kind === "no_region" ? T.adviceNoRegion(f.count) : f.kind === "no_territory" ? T.adviceNoTerritory(f.count)
      : f.kind === "no_owner" ? T.adviceNoOwner(f.count) : T.adviceImbalance(nameOf(f.sub ?? "") === f.sub ? T.unowned : nameOf(f.sub ?? "") ?? T.unowned, f.count, f.share ?? 0)
    }</p>)}

    </div>
    {!canAssign ? <p className="text-body-small text-muted-foreground">{T.denied}</p> : null}
  </Card>;
}
