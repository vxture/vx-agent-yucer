import { isLookupPage } from "../../domains/copilot/lib/basic-lookup";
import { BasicLookup } from "../components/basic-lookup";
import { ViewHeader } from "../components/business-controls";
import { Banner } from "@vxture/design-ui";
import { ListPageTemplate } from "../../framework/page-templates";
import { VisitWorkspace } from "../components/visit-workspace/visit-workspace";
import { copilotRoute } from "../lib/copilot-route";
import { nativeTaskEditor } from "./native-editor";
import { redirect } from "next/navigation";
import { getMessages } from "../lib/i18n/server";
import { can } from "../../authz/decide";
import { resolveAppSession } from "../lib/session";
import { XiaoyuWorkspace } from "../components/xiaoyu-workspace";
import LegacyCopilotPage from "./legacy-page";
import { WorkspaceContent } from "../components/workspace-layout";

export const dynamic = "force-dynamic";
type Query = { visit?: string; form?: string; task?: string; scope?: string; view?: string; account?: string; ask?: string; opportunity?: string; mode?: string; thread?: string };
export default async function CopilotPage({ searchParams }: { readonly searchParams: Promise<Query> }) {
  const query = await searchParams;
  if (isLookupPage("/copilot", { get: key => query[key as keyof Query] ?? null })) {
    const session = await resolveAppSession();
    if (!session) return null;
    const { BASIC_LOOKUP_TEXT: T, XIAOYU_TEXT: X } = await getMessages();
    if (!can(session.authz, session.entitlement, "copilot.ask", "ui").allowed) return <WorkspaceContent><Banner tone="warning" title={X.accessChanged}/></WorkspaceContent>;
    return <WorkspaceContent><ListPageTemplate table={<div className="flex min-w-0 flex-col gap-xl"><ViewHeader title={T.title} help={T.help}/><BasicLookup key={`${session.workspaceId}:${session.user.sub}`} scope={`${session.workspaceId}:${session.user.sub}`}/></div>} /></WorkspaceContent>;
  }
  const route = copilotRoute("/copilot", { get: key => query[key as keyof Query] ?? null });
  if (route === "today") {
    const next = new URLSearchParams();
    if (query.task) next.set("task", query.task);
    if (query.scope === "mine" || query.scope === "all") next.set("scope", query.scope);
    redirect(`/copilot/today${next.size ? `?${next}` : ""}`);
  }
  // Existing preparation/task links remain intact; an ordinary new visit starts light.
  if (route === "visit" && query.visit === "new" && !query.task && !query.form && !query.ask) {
    const next = new URLSearchParams();
    if (query.account) next.set("account", query.account);
    if (query.opportunity) next.set("opportunity", query.opportunity);
    redirect(`/account/visit/new${next.size ? `?${next}` : ""}`);
  }
  if (route === "visit" && query.visit) {
    const session=await resolveAppSession();
    if(!session)return null;
    if(!can(session.authz,session.entitlement,"account.view","ui").allowed){
      const {XIAOYU_TEXT:T}=await getMessages();return <WorkspaceContent><Banner tone="warning" title={T.accessChanged}/></WorkspaceContent>;
    }
    return <VisitWorkspace initialVisitId={query.visit} accountId={query.account} opportunityId={query.opportunity}/>;
  }
  if (route === "legacy") {
    return <WorkspaceContent><LegacyCopilotPage searchParams={Promise.resolve(query)} /></WorkspaceContent>;
  }
  const session = await resolveAppSession();
  if (!session) return null;
  if (!can(session.authz, session.entitlement, "copilot.ask", "ui").allowed) {
    const { XIAOYU_TEXT: T } = await getMessages();
    return <WorkspaceContent><Banner tone="warning" title={T.accessChanged} /></WorkspaceContent>;
  }
  return <XiaoyuWorkspace initialTask={query.task} editor={await nativeTaskEditor(query.task, query.form)} />;
}
