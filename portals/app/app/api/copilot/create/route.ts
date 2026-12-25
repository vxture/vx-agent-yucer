import { resolveFreshAppSession, tenantIdOf, type AppSession } from "../../../(app)/lib/session";
import { resolveLocale } from "../../../(app)/lib/i18n/locale";
import { AtlasClient } from "../../../agent/atlas/client";
import { RunosClient } from "../../../agent/runos/client";
import { prepareCustomerDraft } from "../../../domains/account/customer-draft-service";
import { needsCompanyLookup } from "../../../domains/account/company-lookup";
import { REGISTRATION_DRAFT_FIELDS, type RegistrationDraftValues } from "../../../domains/account/lib/registration-draft";
import { prepareLeadDraft } from "../../../domains/signal/lead-draft-service";
import { LEAD_DRAFT_FIELDS, type LeadDraftValues } from "../../../domains/signal/lib/lead-draft";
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
      prepare: async state => {
        if (state.module === "account" && (!state.fields.name || !needsCompanyLookup(state.command, state.fields.name) ||
          /\u53ea(?:\u767b\u8bb0|\u586b|\u4fdd\u5b58)(?:\u540d\u79f0|\u516c\u53f8\u540d)|\u4e0d(?:\u7528|\u8981)(?:\u67e5|\u641c)|\b(?:name only|no research)\b/i.test(state.command))) return { fields: {}, sources: [] };
        if (state.module === "lead" && state.fields.companyName && state.fields.subject) return { fields: {}, sources: [] };
        const common = { tenantId: tenantIdOf(session), subjectToken: (await session.accessToken()) ?? undefined,
          copilotStore: getCopilotStore(), atlasClient: new AtlasClient(), signal: request.signal, deadlineAt: Date.now() + 8000 };
        if (state.module === "account") {
          const values = Object.fromEntries(REGISTRATION_DRAFT_FIELDS.map(key => [key, state.fields[key] ?? ""])) as RegistrationDraftValues;
          const reply = await prepareCustomerDraft({ ...context(session), store: session.stores.account() }, { text: state.command, values }, {
            ...common, locale: await resolveLocale(), runosClient: new RunosClient(),
          });
          return reply.ok ? { fields: Object.fromEntries(Object.entries(reply.patch).filter((entry): entry is [string, string] => typeof entry[1] === "string")), sources: reply.sources.flatMap(source => source.url ? [source.url] : []) } : { fields: {}, sources: [] };
        }
        const values = Object.fromEntries(LEAD_DRAFT_FIELDS.map(key => [key, state.fields[key] ?? ""])) as unknown as LeadDraftValues;
        const reply = await prepareLeadDraft(context(session), { text: state.command, values }, common);
        return reply.ok ? { fields: Object.fromEntries(Object.entries(reply.patch).filter((entry): entry is [string, string] => typeof entry[1] === "string")), sources: [] } : { fields: {}, sources: [] };
      },
    });
  },
});
