import { prepareInstalmentCreationDraft } from "../../../domains/delivery/instalment-creation-service";
import { prepareMilestoneCreationDraft } from "../../../domains/delivery/milestone-creation-service";
import { prepareProjectCreationDraft } from "../../../domains/delivery/project-creation-service";
import { prepareContractCreationDraft } from "../../../domains/delivery/contract-creation-service";
import { resolveFreshAppSession, tenantIdOf, type AppSession } from "../../../(app)/lib/session";
import { resolveLocale } from "../../../(app)/lib/i18n/locale";
import { AtlasClient } from "../../../agent/atlas/client";
import { RunosClient } from "../../../agent/runos/client";
import { prepareCustomerDraft } from "../../../domains/account/customer-draft-service";
import { prepareLeadDraft } from "../../../domains/signal/lead-draft-service";
import { prepareDirectCreation } from "../../../domains/copilot/direct-creation-preparation";
import { getCatalogStore, getCopilotStore } from "../../../domains/shared/registry";
import { directCreation } from "../../../domains/copilot/direct-creation-service";
import { PrismaDirectCreationStore } from "../../../domains/copilot/direct-creation-prisma-store";
import { readDirectCreationResult, writeDirectCreation } from "../../../domains/copilot/direct-creation-domain";
import { readTaskSource } from "../tasks/context";
import { directCreationHttp } from "./handler";
import { creationSourceObject } from "../../../domains/copilot/lib/direct-creation";
import { resolveReferenceCreation } from "../../../domains/copilot/reference-creation-domain";
import { prepareContactDraft } from "../../../domains/account/contact-draft-service";
import { prepareProductDraft } from "../../../domains/catalog/product-draft-service";
import { prepareNativeSegmentDraft } from "../../../domains/strategy/segment-creation-service";
import { prepareSolutionCreationDraft } from "../../../domains/catalog/solution-creation-service";

import { prepareOpportunityDraft } from "../../../domains/pipeline/opportunity-draft-service";
import { prepareVisitDraft } from "../../../domains/account/visit-draft-service";
import { prepareCampaignDraft } from "../../../domains/campaign/creation-service";
import { prepareExecutionDraft } from "../../../domains/campaign/execution-creation-service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const context = (s: AppSession) => ({ workspaceId: s.workspaceId, sub: s.user.sub, holder: s.authz, entitlement: s.entitlement });

export const POST = (request: Request) => directCreationHttp(request, {
  session: resolveFreshAppSession,
  run: async (session, input) => {
    let live = session;
    return directCreation(context(session), input, {
      store: new PrismaDirectCreationStore(),
      resolve: state => resolveReferenceCreation(live, state),
      refresh: async () => {
        const next = await resolveFreshAppSession();
        if (!next) return null;
        live = next;
        return context(next);
      },
      result: async result => {
        const visible = await readDirectCreationResult(live, result);
        if (!visible || visible.operation || visible.version) return visible;
        const source = await readTaskSource(live, creationSourceObject(result));
        return source ? { ...visible, version: source.version } : null;
      },
      write: async state => {
        request.signal.throwIfAborted();
        const removing = state.catalogUpdate?.field === "remove";
        const removalSource = removing ? await readTaskSource(live, { kind: state.module as "product" | "solution" | "segment" | "sales_target", id: state.fields.targetId! }) : null;
        const saved = await writeDirectCreation(live, state);
        if ("issue" in saved) return saved;
        // Native management verbs return the committed identity. Their request
        // receipt shares this transaction; unrelated legacy analysis sources
        // must not roll a valid operation back or introduce a default year.
        if (state.businessOperation) return saved;
        const source = saved.result.removed ? removalSource : await readTaskSource(live, creationSourceObject(saved.result));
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
          contact: async input => prepareContactDraft(context(session), input, await common()),
          product: async input => prepareProductDraft({ ...context(session), store: getCatalogStore() }, input, await common()),
          segment: async input => prepareNativeSegmentDraft(context(session), input, await common()),
          opportunity: async input => prepareOpportunityDraft(context(session), input, await common()),
          visit: async input => prepareVisitDraft(context(session), input, await common()),
          campaign: async input => prepareCampaignDraft(context(session), input, await common()),
          execution: async input => prepareExecutionDraft(context(session), input, await common()),
          contract: async input => prepareContractCreationDraft(context(session), input, await common()),
          project: async input => prepareProjectCreationDraft(context(session), input, await common()),
          milestone: async input => prepareMilestoneCreationDraft(context(session), input, await common()),
          instalment: async input => prepareInstalmentCreationDraft(context(session), input, await common()),
          solution: async input => prepareSolutionCreationDraft(context(session), input, await common()),
        });
      },
    });
  },
});
