import { resolveFreshAppSession, tenantIdOf, type AppSession } from "../../../(app)/lib/session";
import { resolveLocale } from "../../../(app)/lib/i18n/locale";
import { AtlasClient } from "../../../agent/atlas/client";
import { RunosClient } from "../../../agent/runos/client";
import { prepareCustomerDraft } from "../../../domains/account/customer-draft-service";
import { prepareLeadDraft } from "../../../domains/signal/lead-draft-service";
import { prepareDirectCreation } from "../../../domains/copilot/direct-creation-preparation";
import { getCopilotStore } from "../../../domains/shared/registry";
import { directCreation } from "../../../domains/copilot/direct-creation-service";
import { PrismaDirectCreationStore } from "../../../domains/copilot/direct-creation-prisma-store";
import { readDirectCreationResult, writeDirectCreation } from "../../../domains/copilot/direct-creation-domain";
import { readTaskSource } from "../tasks/context";
import { directCreationHttp } from "./handler";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const context = (s: AppSession) => ({ workspaceId: s.workspaceId, sub: s.user.sub, holder: s.authz, entitlement: s.entitlement });

export const POST = (request: Request) => directCreationHttp(request, {
  session: resolveFreshAppSession,
  run: async (session, input) => {
    let live = session;
    return directCreation(context(session), input, {
      store: new PrismaDirectCreationStore(),
      refresh: async () => {
        const next = await resolveFreshAppSession();
        if (!next) return null;
        live = next;
        return context(next);
      },
      result: async result => {
        const visible = await readDirectCreationResult(live, result);
        if (!visible || visible.version) return visible;
        const source = await readTaskSource(live, { kind: result.kind, id: result.id });
        return source ? { ...visible, version: source.version } : null;
      },
      write: async state => {
        request.signal.throwIfAborted();
        const saved = await writeDirectCreation(live, state);
        if ("issue" in saved) return saved;
        const source = await readTaskSource(live, { kind: saved.result.kind, id: saved.result.id });
        if (!source) throw Error("creation_result_unavailable");
        return { ...saved, result: { ...saved.result, version: source.version } };
      },
      prepare: state => {
        const common = async () => ({ tenantId: tenantIdOf(session), subjectToken: (await session.accessToken()) ?? undefined,
          copilotStore: getCopilotStore(), atlasClient: new AtlasClient(), signal: request.signal, deadlineAt: Date.now() + 8000 });
        return prepareDirectCreation(state, {
          customer: async input => prepareCustomerDraft({ ...context(session), store: session.stores.account() }, input,
            { ...await common(), locale: await resolveLocale(), runosClient: new RunosClient() }),
          lead: async input => prepareLeadDraft(context(session), input, await common()),
        });
      },
    });
  },
});
