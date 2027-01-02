import { ViewHeader } from "../../components/business-controls";
import { Button, EmptyState } from "@vxture/design-ui";
import { SettingsPageTemplate } from "../../../framework/page-templates";
import { Tag } from "../../components/tag";
import { PageCrumbs } from "../../components/page-crumbs";
import { resolveAppSession } from "../../lib/session";
import { getMessages } from "../../lib/i18n/server";
import { can } from "../../../authz/decide";
import { runPlatformCheck } from "../../../api/platform-check/check";
import { liveIdentity } from "../../../api/platform-check/live-identity";
import { DiagnosticsPanel } from "../../components/diagnostics-panel";

// 系统验证 (owner, 2026-09-17): "主要放与平台的对接验证，C1 C2 C3。可以主动
// 推送和触发数据，否则平台不知道产品是不是好的". The nine probes already
// existed (app/api/platform-check/check.ts, built for the L1 conformance
// checklist) and already had one active/spending trigger (the C3 replay
// probe) - what did not exist was a permissioned, in-app place to see them
// and a button for the one trigger. This does not replace
// /(demo)/platform-check: that bootstrap page has to render even when the
// app shell itself is broken, which is a different failure mode from "an
// admin wants to check platform health while signed in". Both call the same
// underlying check.ts - one engine, two front ends.
//
// BUILT AS SECTIONS, not one flat list (owner: "预留其他系统验证可扩展") -
// 平台对接 (C1/C2/C3) is the first and only section today; DiagnosticsPanel
// takes a `sections` array so a second kind of system verification is a new
// section, not a page redesign.
//
// GATED ON admin.diagnostics.view for the page itself; the replay probe's
// button is additionally gated on admin.diagnostics.probe (passed down as
// `canProbe`) because it spends a real yucer.copilot.turns unit against the
// workspace's quota - seeing this page does not imply may-spend-against-it.

export const dynamic = "force-dynamic";

export default async function DiagnosticsPage() {
  const { ADMIN_TEXT, DIAGNOSTICS_TEXT, DOMAIN_LABEL, PAGE_BRIEF, PAGE_TAG } = await getMessages();
  const session = await resolveAppSession();
  if (!session) return null;
  // Unreachable: (app)/layout.tsx already renders the shared SignIn
  // screen and never mounts this page when there is no session. Kept
  // only because TypeScript needs it to narrow `session` below.
  if (!can(session.authz, session.entitlement, "admin.diagnostics.view", "ui").allowed) {
    return <EmptyState title={ADMIN_TEXT.emptyTitle} description={ADMIN_TEXT.emptyDescription} />;
  }

  const canProbe = can(session.authz, session.entitlement, "admin.diagnostics.probe", "data").allowed;
  const check = await runPlatformCheck(session.workspaceId, await liveIdentity());

  return (
    <SettingsPageTemplate>
      <PageCrumbs
        trail={[{ label: ADMIN_TEXT.title, href: "/admin" }]}
        current={DOMAIN_LABEL.diagnostics}
      />
      <ViewHeader
        divider
        icon="plugs-connected"
        title={DIAGNOSTICS_TEXT.title}
        help={PAGE_BRIEF.adminDiagnostics}
        secondary={(() => { const probes = [check.c1, check.c2, check.c3Up, check.c3Down, check.tokenMint, check.planes.atlas, check.planes.runos, check.planes.arda].filter((p) => p.configured); const ok = probes.filter((p) => p.ok).length; return <Tag tone={ok === probes.length ? "success" : ok === 0 ? "danger" : "warning"}>{PAGE_TAG.checksOk(ok, probes.length)}</Tag>; })()}
      />
      <DiagnosticsPanel initialCheck={check} canProbe={canProbe} />
      <section className="flex flex-col gap-sm border-t border-dashed border-border pt-lg">
        <h2 className="text-label">{DIAGNOSTICS_TEXT.standaloneTitle}</h2>
        <p className="text-body-small text-muted-foreground">{DIAGNOSTICS_TEXT.standaloneHint}</p>
        <nav aria-label={DIAGNOSTICS_TEXT.standaloneTitle} className="flex flex-wrap gap-sm">
          <Button render={<a href="/status" target="_blank" rel="noopener noreferrer" />} nativeButton={false} variant="secondary">{DIAGNOSTICS_TEXT.statusPage}</Button>
          <Button render={<a href="/platform-check" target="_blank" rel="noopener noreferrer" />} nativeButton={false} variant="secondary">{DIAGNOSTICS_TEXT.platformPage}</Button>
        </nav>
      </section>
      {process.env.NODE_ENV === "development" ? <section className="flex flex-col gap-sm">
        <h2 className="text-label">{DIAGNOSTICS_TEXT.previewTitle}</h2>
        <p className="text-body-small text-muted-foreground">{DIAGNOSTICS_TEXT.previewHint}</p>
        <nav aria-label={DIAGNOSTICS_TEXT.previewTitle} className="flex flex-wrap gap-sm">
          <Button render={<a href="/gate-screens" target="_blank" rel="noopener noreferrer" />} nativeButton={false} variant="secondary">{DIAGNOSTICS_TEXT.gatePreview}</Button>
          <Button render={<a href="/product-preview" target="_blank" rel="noopener noreferrer" />} nativeButton={false} variant="secondary">{DIAGNOSTICS_TEXT.productPreview}</Button>
          <Button render={<a href="/position-preview" target="_blank" rel="noopener noreferrer" />} nativeButton={false} variant="secondary">{"\u9635\u5730\u7ecf\u8425 PO-00"}</Button>
          <Button render={<a href="/handoff-preview" target="_blank" rel="noopener noreferrer" />} nativeButton={false} variant="secondary">{"\u5c0f\u807f\u786e\u8ba4\u4ea4\u63a5"}</Button>
          <Button render={<a href="/progression-preview" target="_blank" rel="noopener noreferrer" />} nativeButton={false} variant="secondary">{DIAGNOSTICS_TEXT.progressionPreview}</Button>
          <Button render={<a href="/entitlement-matrix" target="_blank" rel="noopener noreferrer" />} nativeButton={false} variant="secondary">{DIAGNOSTICS_TEXT.matrixPreview}</Button>
        </nav>
      </section> : null}
    </SettingsPageTemplate>
  );
}
