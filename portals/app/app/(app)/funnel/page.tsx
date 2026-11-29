import { ViewLayout } from "@vxture/design-ui";
import { resolveAppSession } from "../lib/session";
import { getMessages } from "../lib/i18n/server";
import { listSignals, listLeads, workspaceExits } from "../../domains/signal/service";
import { listPipeline } from "../../domains/pipeline/service";
import { listProjects, funnelInstalments } from "../../domains/delivery/service";
import { getDeliveryStore } from "../../domains/shared/registry";
import { readFunnel, currentExitReasons, type StageInput } from "../../domains/shared/funnel";
import type { FunnelStage } from "../../domains/shared/funnel-exit";
import { ModuleHeadline } from "../components/module-headline";
import { FunnelOverview } from "../components/funnel-overview";
import { loadFailureText } from "../lib/load-failure";
import { lockedPage } from "../components/locked-page";

// 漏斗总览 - the whole chain in one reading (design_yucer_110 batch E).
//
// WHAT NO OTHER PAGE COULD SAY. Every stage has its own module and each one
// answers about itself; nothing answered "this demand came in, where did it get
// to, and where did it leak". That question is cross-stage by construction -
// which is exactly why the exit reasons went into one table (incr/0033) rather
// than three columns spread across five.
//
// FIVE READS BEHIND FIVE GATES, not one privileged query. A reader who cannot
// see delivery gets a funnel that stops at the opportunity rather than a page
// that quietly used data they are not entitled to - and the stages they cannot
// see report nothing rather than zero, because those are different claims.

export const dynamic = "force-dynamic";

export default async function FunnelPage() {
  const { FUNNEL_TEXT, LOAD_ERROR } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  // Not bought: the upgrade template in place of the page (owner 2026-09-28).
  const locked = lockedPage(session, "funnel");
  if (locked) return locked;
  // Unreachable: (app)/layout.tsx already renders the shared SignIn
  // screen and never mounts this page when there is no session. Kept
  // only because TypeScript needs it to narrow `session` below.

  const base = {
    workspaceId: session.workspaceId,
    sub: session.user.sub,
    holder: session.authz,
    entitlement: session.entitlement,
  };
  const signalCtx = { ...base, store: session.stores.signal() };

  const [signals, leads, deals, projects, exits, revenue] = await Promise.all([
    listSignals(signalCtx),
    listLeads(signalCtx),
    listPipeline({ ...base, store: session.stores.pipeline() }, { includeClosed: true }),
    listProjects({ ...base, store: getDeliveryStore() }, {}),
    workspaceExits(signalCtx),
    funnelInstalments({ ...base, store: getDeliveryStore() }),
  ]);

  const receipts = revenue.ok ? revenue.value : [];
  const revenueOpen = receipts.filter(i => i.status !== "settled" && i.status !== "written_off").length;
  const revenueSettled = receipts.filter(i => i.status === "settled").length;
  const revenueWrittenOff = receipts.filter(i => i.status === "written_off").length;

  const sig = signals.ok ? signals.value : [];
  const lead = leads.ok ? leads.value : [];
  const opp = deals.ok ? deals.value : [];
  const prj = projects.ok ? projects.value : [];

  // ADVANCED means "moved on to the next stage", and each stage says so in its
  // own vocabulary. Reading them here rather than in the rule keeps the rule
  // free of five status vocabularies it would otherwise have to import.
  const byStage: Record<FunnelStage, StageInput> = {
    signal: {
      open: sig.filter((s) => s.status === "new" || s.status === "scored").length,
      advanced: sig.filter((s) => s.status === "promoted").length,
      exited: sig.filter((s) => s.status === "dismissed" || s.status === "duplicate").length,
    },
    lead: {
      open: lead.filter((l) => l.status !== "converted" && l.status !== "disqualified").length,
      advanced: lead.filter((l) => l.status === "converted").length,
      exited: lead.filter((l) => l.status === "disqualified").length,
    },
    opportunity: {
      open: opp.filter((o) => o.status === "open").length,
      advanced: opp.filter((o) => o.status === "won").length,
      exited: opp.filter((o) => o.status === "lost" || o.status === "abandoned").length,
    },
    project: {
      // A DELIVERED PROJECT HAS NOT LEFT THE FUNNEL - the money has not all
      // arrived. It advanced, and the revenue stage is where it lands.
      open: prj.filter((p) => p.status !== "delivered" && p.status !== "closed" && p.status !== "cancelled").length,
      advanced: prj.filter((p) => p.status === "delivered" || p.status === "closed").length,
      exited: prj.filter((p) => p.status === "cancelled").length,
    },
    revenue: {
      open: revenueOpen,
      // SETTLED IS THE END OF THE CHAIN, so it counts as advanced: there is no
      // sixth stage, and calling it "open" would leave the funnel permanently
      // unfinished.
      advanced: revenueSettled,
      exited: revenueWrittenOff,
    },
  };

  const reading = readFunnel(
    byStage,
    currentExitReasons(exits.ok ? exits.value : [], new Map<FunnelStage, ReadonlySet<string>>([
      ["signal", new Set(sig.filter(s => s.status === "dismissed" || s.status === "duplicate").map(s => s.id))],
      ["lead", new Set(lead.filter(l => l.status === "disqualified").map(l => l.id))],
      ["opportunity", new Set(opp.filter(o => o.status === "lost" || o.status === "abandoned").map(o => o.id))],
      ["project", new Set(prj.filter(p => p.status === "cancelled").map(p => p.id))],
      ["revenue", new Set(receipts.filter(i => i.status === "written_off").map(i => i.id))],
    ])),
  );

  // WHICH STAGES THIS READER COULD NOT SEE. Reported rather than shown as
  // zero: "you may not look at delivery" and "no projects" are different
  // claims, and a funnel that renders the second for the first is lying.
  const blind: FunnelStage[] = [
    ...(signals.ok ? [] : (["signal"] as const)),
    ...(leads.ok ? [] : (["lead"] as const)),
    ...(deals.ok ? [] : (["opportunity"] as const)),
    ...(projects.ok ? [] : (["project"] as const)),
    ...(revenue.ok ? [] : (["revenue"] as const)),
  ];

  const unavailable: Partial<Record<FunnelStage, string>> = {};
  const reads = { signal: signals, lead: leads, opportunity: deals, project: projects, revenue };
  for (const stage of blind) {
    const result = reads[stage];
    if (!result.ok) unavailable[stage] = loadFailureText(result.violations, LOAD_ERROR);
  }
  return (
    <ViewLayout>
      <ModuleHeadline
        moduleKey="funnel"
        tags={<span className="text-body-small text-muted-foreground">{FUNNEL_TEXT.inventoryNote}</span>}
      />
      <FunnelOverview reading={reading} blind={blind} reasonsAvailable={exits.ok} unavailable={unavailable} />
    </ViewLayout>
  );
}
