import { isReconForm, reconFormFields, validateReconFields, RECON_FORM_ACTIONS } from "../../../domains/copilot/lib/recon-form";
import { prepareAccountOpportunityForm, opportunityFormConfiguration } from "../../../domains/copilot/account-opportunity-forms";
import { OPPORTUNITY_ACTIONS } from "../../../domains/copilot/lib/account-opportunity-form";
import { prepareVisitTaskForm,visitTaskConfiguration,runVisitTaskAdvice } from "../../../domains/copilot/visit-task-adapter";
import { prepareSettlementForm,settlementFormConfiguration } from "../../../domains/copilot/settlement-forms";
import { isSettlementModule, SETTLEMENT_ACTION_FIELDS } from "../../../domains/copilot/lib/settlement-form";
import { queryVisitTask,readVisitTaskSnapshot } from "./visit-detail";
import { visitTaskContext } from "../../../domains/copilot/visit-task-context";
import { listVisits } from "../../../domains/account/visit-service";
import { listSettlementRecords,querySettlementDetail,readSettlementSnapshot,settlementSnapshotMatchesRecord } from "./settlement-detail";
import { listLeads, listSignals } from "../../../domains/signal/service";
import { listProjects } from "../../../domains/delivery/service";
import { readTargetAnalysis } from "../../../domains/pipeline/target-analysis";
import { featureKeysFor } from "../../../entitlement/capability";
import { getAuthzStore } from "../../../authz/store";
import { segmentVocabulary } from "../../../domains/strategy/segment-assist-service";
import {
  listStrategyOptions,
  listStrategyTypes,
} from "../../../domains/strategy/type-service";
import { formContract, type BusinessFormContractSelection } from "../../../domains/copilot/business-tools";
import { duplicateCustomer } from "../../../domains/copilot/lib/customer-registration";
import { queryBusinessDetail, DETAIL_RECORD_ID, readBusinessDetailSnapshot, businessDetailMatchesRecord } from "./business-detail";
import { businessQueryPage, validBusinessField } from "../../../domains/copilot/lib/business-query";
import { emptyStrategyResult } from "../../../domains/strategy/lib/strategy-result";
import { createHash } from "node:crypto";
import type { AppSession } from "../../../(app)/lib/session";
import { can } from "../../../authz/decide";
import {
  getStrategyStore,
  getCatalogStore,
  getSalesPlanStore,
} from "../../../domains/shared/registry";
import { getAccountDetail, listAccounts, listIndustries, listCustomerTypes, listCustomerSizes, listCustomerNatures, listMarketDivisions } from "../../../domains/account/service";
import { listPipeline } from "../../../domains/pipeline/service";
import { listSegments, listPlans, listCampaigns, campaignReturn } from "../../../domains/strategy/service";
import { currentStrategyPlans } from "../../../domains/strategy/lib/current-plans";
import { listProducts, listSolutions } from "../../../domains/catalog/service";
import { readSalesPlan } from "../../../domains/planning/plan-service";
import {
  emptyContent,
  planVersions,
  validateContent,
  type PlanContent,
} from "../../../domains/planning/plan-model";
import {
  fieldsFor,
  FORM_FIELDS,
  type BusinessForm,
  type FormModule,
} from "../../../domains/copilot/lib/business-form";
import {
  UUID,
  type TaskObject,
  type TaskSource,
} from "../../../domains/copilot/lib/task-contract";
const baseContext = (session: AppSession) => ({ workspaceId:session.workspaceId,sub:session.user.sub,holder:session.authz,entitlement:session.entitlement });
export const digest = (v: unknown) =>
  createHash("sha256")
    .update(
      JSON.stringify(v, (_k, v) => (typeof v === "bigint" ? v.toString() : v)),
    )
    .digest("hex");
export function accessSource(session: AppSession): TaskSource {
  const h = digest([session.workspaceId, session.user.sub]);
  return {
    kind: "access",
    id: `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`,
    version: digest({
      permissions: [...session.authz.permissions].sort((a, b) =>
        a.localeCompare(b),
      ),
      scope: session.scope,
      features: featureKeysFor(session.entitlement).sort((a, b) => a.localeCompare(b)),
    }),
  };
}
export async function businessRecords(
  session: AppSession,
  kind: string,
  year?: number,
): Promise<{ object: TaskObject; data: unknown }[]> {
  if(isSettlementModule(kind))return listSettlementRecords(session,kind);
  if(kind==="visit"){
    const visits=await listVisits(visitTaskContext(session));
    if(!visits.ok)throw Error("permission_denied");
    return visits.value.map(data=>({object:{kind:"visit",id:data.id},data}));
  }
  const base = {
    workspaceId: session.workspaceId,
    sub: session.user.sub,
    holder: session.authz,
    entitlement: session.entitlement,
  };
  const strategy = { ...base, store: getStrategyStore() },
    catalog = { ...base, store: getCatalogStore() };
  switch (kind) {
    case "signal": {
      const result = await listSignals({...base, store: session.stores.signal()});
      if (!result.ok) throw Error("permission_denied");
      return result.value.map(data => ({object:{kind,id:data.id},data}));
    }
    case "execution": {
      const campaigns = await listCampaigns(strategy);
      if (!campaigns.ok) throw Error("permission_denied");
      const rows = [];
      for (const campaign of campaigns.value) {
        const detail = await campaignReturn(strategy, campaign.id);
        if (!detail.ok) throw Error(detail.violations[0]?.code ?? "permission_denied");
        rows.push(...detail.value.executions.map(data => ({object:{kind:"execution" as const,id:data.id},data})));
      }
      return rows;
    }
    case "lead": {
      const result=await listLeads({...base,store:session.stores.signal()});
      if(!result.ok)throw Error("permission_denied");return result.value.map(data=>({object:{kind,id:data.id},data}));
    }
    case "campaign": {
      const result=await listCampaigns(strategy);
      if(!result.ok)throw Error("permission_denied");return result.value.map(data=>({object:{kind,id:data.id},data}));
    }
    case "sales_target": {
      const data =await readTargetAnalysis({...base,
          scope: session.scope,store:(await import("../../../domains/shared/registry")).getPlanningStore(),
          plans: getSalesPlanStore(),
          pipeline: session.stores.pipeline(),
          accounts: session.stores.account(),
        },
        year,
      );return data.map(data=>({object:{kind,id:data.id},data}));
    }
    case "account": {
      const r = await listAccounts({
        ...base,
        store: session.stores.account(),
      });
      if (!r.ok) throw Error("permission_denied");
      return r.value.map((data) => ({ object: { kind, id: data.id }, data }));
    }
    case "opportunity": {
      const r = await listPipeline(
        { ...base, store: session.stores.pipeline() },
        { includeClosed: true },
      );
      if (!r.ok) throw Error("permission_denied");
      return r.value.map((data) => ({ object: { kind, id: data.id }, data }));
    }
    case "segment": {
      const r = await listSegments(strategy);
      if (!r.ok) throw Error("permission_denied");
      return r.value.map((data) => ({ object: { kind, id: data.id }, data }));
    }
    case "strategy": {
      const r = await listPlans(strategy);
      if (!r.ok) throw Error("permission_denied");
      const current = currentStrategyPlans(r.value);
      return r.value
        .filter(
          (p) => p.status === "draft" || current.some((c) => c.id === p.id),
        )
        .map((data) => ({ object: { kind, id: data.id }, data }));
    }
    case "product": {
      const r = await listProducts(catalog);
      if (!r.ok) throw Error("permission_denied");
      return r.value.map((data) => ({ object: { kind, id: data.id }, data }));
    }
    case "solution": {
      const r = await listSolutions(catalog);
      if (!r.ok) throw Error("permission_denied");
      return r.value.map((data) => ({
        object: { kind, id: data.solution.id },
        data,
      }));
    }
    case "sales_plan": {
      if (
        session.scope.kind !== "workspace" ||
        !can(session.authz, session.entitlement, "planning.target.view", "data")
          .allowed
      )
        throw Error("permission_denied");
      const store = getSalesPlanStore(),
        rows = await store.list(session.workspaceId),
        result = [];
      for (const row of rows.filter(
        (r) => year === undefined || r.year === year,
      )) {
        const data = await readSalesPlan(
          { ...base, store, scope: session.scope },
          row.year,
        );
        if (data)
          result.push({
            object: { kind: "sales_plan" as const, id: data.id },
            data,
          });
      }
      return result;
    }
    default:
      throw Error("business_query_denied");
  }
}
export function businessBindings(
  session: AppSession,
  source: (o: TaskObject) => Promise<TaskSource | null>,
) {
  return {
    access: accessSource(session),
    async registration(name: string) {
      fieldsFor("account", { name });
      if (!name.trim()) throw new Error("invalid_form_fields");
      // Read the complete authorized list, not the first page of a text search.
      // A similar legal name is never silently selected as the requested one.
      const rows = (await businessRecords(session, "account")).filter(row =>
        duplicateCustomer({ name }, [row.data as { name: string }]));
      const records = [], sources = [accessSource(session)];
      for (const row of rows.slice(0, 5)) {
        const snapshot = await readBusinessDetailSnapshot(session, row.object);
        if (!snapshot || !businessDetailMatchesRecord(snapshot, row.data)) throw new Error("source_changed");
        const data = row.data as { id: string; name: string; accountNo: string };
        const reference = { ...row.object, version: snapshot.version };
        sources.push(reference);
        records.push({ id: data.id, name: data.name, accountNo: data.accountNo, href: `/account/${data.id}` });
      }
      return { records, sources, matchedCount: rows.length, limited: rows.length > records.length };
    },
    analyzeVisit:async(input:Record<string,unknown>,control?:import("../../../domains/copilot/visit-task-adapter").VisitTaskControl,modelDeps?:Parameters<typeof runVisitTaskAdvice>[3])=>runVisitTaskAdvice(session,input as unknown as Parameters<typeof runVisitTaskAdvice>[1],undefined,modelDeps,control),
    async contract(module: FormModule, yearOrSelection: number | BusinessFormContractSelection = new Date().getFullYear()) {
      const selection = typeof yearOrSelection === "number" ? undefined : yearOrSelection;
      const year = typeof yearOrSelection === "number" ? yearOrSelection : new Date().getFullYear();
      if(selection && module!=="project")throw Error("invalid_form_fields");
      if(module==="visit")return {...formContract(module),configuration:await visitTaskConfiguration(session) as Record<string,unknown>};
      if(isSettlementModule(module))return {...formContract(module),...(selection?{fields:SETTLEMENT_ACTION_FIELDS.project[selection.action]}:{}),configuration:await settlementFormConfiguration(session,module,selection) as Record<string,unknown>};
      const base = {
        workspaceId: session.workspaceId,
        sub: session.user.sub,
        holder: session.authz,
        entitlement: session.entitlement,
      };
      const catalog = getCatalogStore(),
        strategy = getStrategyStore();
      const configuration: Record<string, unknown> = module === "account" ? {} : {
        currency: (await catalog.getPricingPolicy(session.workspaceId)).defaultCurrency,
      };
      if (isReconForm(module)) {
        if (!can(session.authz,session.entitlement,RECON_FORM_ACTIONS[module as keyof typeof RECON_FORM_ACTIONS],"data").allowed) throw Error("permission_denied");
        const members = await getAuthzStore().listMembers(session.workspaceId);
        configuration.members = members.filter(m => m.status === "active").map(m => ({sub:m.sub,name:m.displayName}));
        const vocabulary: Record<string,unknown> = {};
        for (const [key,kind] of (module === "campaign" ? [["strategies","strategy"],["segments","segment"]] : module === "execution" ? [["campaigns","campaign"]] : [["accounts","account"],["campaigns","campaign"]])) {
          try { vocabulary[key!] = (await businessRecords(session,kind!)).map(r => {const row = r.data as Record<string,unknown>;return {id:r.object.id,name:row.name};}); } catch { vocabulary[key!] = []; }
        }
        configuration.vocabulary = vocabulary;
      }
      if (module === "account") {
        const ctx={...base,store:session.stores.account()};
        const keys=["industries","customerTypes","customerSizes","customerNatures","regions","segments"];
        const rows=await Promise.allSettled([listIndustries(ctx),listCustomerTypes(ctx),listCustomerSizes(ctx),listCustomerNatures(ctx),listMarketDivisions(ctx),listSegments({...base,store:strategy})]);
        configuration.vocabulary=Object.fromEntries(keys.map((key,i)=>{
          const result=rows[i];
          return [key,result?.status==="fulfilled"&&result.value.ok?result.value.value.map(row=>({id:row.id,name:row.name})):[]];
        }));
        configuration.unavailableVocabulary=keys.filter((_,i)=>{const result=rows[i];return result?.status!=="fulfilled"||!result.value.ok;});
        configuration.owner="Current user; assignment uses the original customer service.";
        configuration.registration = { required: ["name"], defaults: { tier: "standard", owner: "current_user" },
          guidance: "Resolve the requested legal entity and check duplicates. Ask one focused question for an ambiguous identity or missing required facts; never substitute a similarly named company. Fill supported researched facts, leave unknown optional facts unset, preserve human edits. Stop research when enough basic facts are available; do not exhaust the budget on optional fields. Prepare the draft and queue its save review. Only a verified receipt establishes registration." };
      }
      if (module === "opportunity") {
        if (!can(session.authz, session.entitlement, "pipeline.view", "data").allowed) throw Error("permission_denied");
        const { stages, types, forms } = await opportunityFormConfiguration(session);
        configuration.vocabulary = { stages: stages.filter(stage => !stage.isTerminal).map(stage => ({ id: stage.stageCode, name: stage.name, sortOrder: stage.sortOrder })),
          contractTypes: types.map(row => ({ id: row.id, name: row.name })), businessForms: forms.map(row => ({ id: row.id, name: row.name })) };
        configuration.actions = OPPORTUNITY_ACTIONS.filter(action => can(session.authz, session.entitlement, ({ edit: "pipeline.opportunity.update", advance: "pipeline.opportunity.advance", commitment: "account.commitment.upsert" } as const)[action], "data").allowed);
      }
      if (module === "sales_plan") {
        if (
          session.scope.kind !== "workspace" ||
          !can(
            session.authz,
            session.entitlement,
            "planning.target.view",
            "data",
          ).allowed
        )
          throw Error("permission_denied");
        configuration.contentTemplate = {
          ...emptyContent(year, [], String(configuration.currency)),
          releaseScope: "company",
        };
      }
      if (module === "segment")
        configuration.vocabulary = await segmentVocabulary(
          { ...base, store: session.stores.account() },
          catalog,
        );
      if (module === "strategy") {
        const types = await listStrategyTypes({ ...base, store: strategy }),
          options = await listStrategyOptions({ ...base, store: strategy });
        if (!types.ok || !options.ok) throw Error("permission_denied");
        configuration.strategyTypes = types.value.filter((t) => t.enabled);
        configuration.options = options.value.filter((t) => t.enabled);
        configuration.resultTemplate = emptyStrategyResult();
        configuration.members = (
          await getAuthzStore().listMembers(session.workspaceId)
        )
          .filter((m) => m.status === "active")
          .map((m) => ({ sub: m.sub, name: m.displayName }));
      }
      return { ...formContract(module), configuration };
    },
    async query(input: Record<string, unknown>) {
      if (
        !Object.keys(input).every((k) =>
          ["kind", "id", "query", "year", "offset", "limit", "fields", "textOffset", "section", "recordId","accountId","opportunityId"].includes(k),
        ) ||
        typeof input.kind !== "string" ||
        ([input.accountId,input.opportunityId].some(value=>value!==undefined&&(typeof value!=="string"||!UUID.test(value)))||input.kind!=="visit"&&(input.accountId!==undefined||input.opportunityId!==undefined)) ||
        (input.section !== undefined && (typeof input.section !== "string" || input.section.length > 80 || !input.id || !["account", "opportunity","visit","contract","project","instalment"].includes(input.kind))) ||
        (input.recordId !== undefined && (typeof input.recordId !== "string" || !DETAIL_RECORD_ID.test(input.recordId) || !input.id || !["account", "opportunity","visit","contract","project","instalment"].includes(input.kind))) ||
        (input.offset !== undefined && (!Number.isSafeInteger(input.offset) || Number(input.offset) < 0 || Number(input.offset) > 1000000)) ||
        (input.limit !== undefined && (!Number.isSafeInteger(input.limit) || Number(input.limit) < 1 || Number(input.limit) > 20)) ||
        (input.fields !== undefined && (!Array.isArray(input.fields) || input.fields.length < 1 || input.fields.length > 10 || !input.fields.every(validBusinessField))) ||
        (input.textOffset !== undefined && (!Number.isSafeInteger(input.textOffset) || Number(input.textOffset) < 0 || !input.id || !Array.isArray(input.fields) || input.fields.length !== 1)) ||
        (input.id !== undefined &&
          (typeof input.id !== "string" || !UUID.test(input.id))) ||
        (input.query !== undefined &&
          (typeof input.query !== "string" || input.query.length > 200)) ||
        (input.year !== undefined &&
          (!Number.isInteger(input.year) ||
            Number(input.year) < 2000 ||
            Number(input.year) > 2200))
      )
        throw Error("business_query_denied");
      if(input.kind==="visit")return queryVisitTask(session,input as unknown as Parameters<typeof queryVisitTask>[1],accessSource(session));
      if(isSettlementModule(input.kind)&&typeof input.id==="string")return querySettlementDetail(session,input as unknown as Parameters<typeof querySettlementDetail>[1],accessSource(session));
      if ((input.kind === "account" || input.kind === "opportunity") && typeof input.id === "string") {
        return queryBusinessDetail(session, input as unknown as Parameters<typeof queryBusinessDetail>[1], accessSource(session));
      }
      const rows = await businessRecords(
          session,
          input.kind,
          input.year as number | undefined,
        );
      const bindSource = input.kind === "account" || input.kind === "opportunity" || isSettlementModule(input.kind) ? async (object: TaskObject): Promise<TaskSource | null> => {
        if(isSettlementModule(object.kind)){
          const snapshot=await readSettlementSnapshot(session,object);
          if(!snapshot)return null;
          const initial=rows.find(row=>row.object.id===object.id)?.data;
          if(!settlementSnapshotMatchesRecord(snapshot,initial))throw Error("source_changed");
          return {...snapshot.object,version:snapshot.version};
        }
        const snapshot = await readBusinessDetailSnapshot(session, object);
        if (!snapshot) return null;
        // A row changed after the initial list must not acquire the newer
        // source version while returning its older values to the model.
        const initial = rows.find(row => row.object.id === object.id);
        if (!initial || !businessDetailMatchesRecord(snapshot, initial.data)) throw Error("source_changed");
        return { ...snapshot.object, version: snapshot.version };
      } : source;
      return businessQueryPage(rows, {
        id: input.id as string | undefined, query: input.query as string | undefined,
        offset: input.offset as number | undefined, limit: input.limit as number | undefined,
        fields: input.fields as string[] | undefined,
        textOffset: input.textOffset as number | undefined,
      }, accessSource(session), bindSource);
    },
    async prepare(form: BusinessForm) {
      fieldsFor(form.module, form.fields);
      const visit=await prepareVisitTaskForm(session,form,source,accessSource(session));if(visit)return visit;
      const settlement=await prepareSettlementForm(session,form,source,accessSource(session));if(settlement)return settlement;
      const precise = await prepareAccountOpportunityForm(session, form, source, accessSource(session));
      if (precise) return precise;
      const permissions = {
        visit:"account.interaction.record",contract:"delivery.contract.upsert",project:"delivery.project.upsert",instalment:"delivery.revenue.upsert",
        campaign: "campaign.upsert",
        execution: "campaign.execution.upsert",
        lead: "signal.lead.upsert",
        account: "account.upsert",
        opportunity: "pipeline.opportunity.update",
        segment: "strategy.segment.upsert",
        solution: "catalog.solution.upsert",
        strategy: form.targetId
          ? "strategy.plan.update"
          : "strategy.plan.create",
        sales_plan: "planning.target.update",
      } as const;
      if (
        !can(
          session.authz,
          session.entitlement,
          permissions[form.module],
          "data",
        ).allowed
      )
        throw Error("permission_denied");
      if (form.module === "sales_plan" && form.fields.content !== undefined) {
        const content = form.fields.content as PlanContent;
        validateContent(content, false);
        if (content.year !== form.fields.year) throw Error("invalid_form_year");
        const existing=await readSalesPlan({workspaceId:session.workspaceId,sub:session.user.sub,holder:session.authz,entitlement:session.entitlement,scope:session.scope,store:getSalesPlanStore()},content.year);
        if((existing?.id??null)!==form.targetId)throw Error("planning_target_changed");
      }
      if (form.module === "account") {
        if(form.targetId)throw Error("operation_not_registered");
        const ctx={workspaceId:session.workspaceId,sub:session.user.sub,holder:session.authz,entitlement:session.entitlement,store:session.stores.account()};
        const selections=[
          ["industryId",()=>listIndustries(ctx)], ["customerTypeId",()=>listCustomerTypes(ctx)],
          ["customerSizeId",()=>listCustomerSizes(ctx)], ["customerNatureId",()=>listCustomerNatures(ctx)],
        ] as const;
        // An empty optional field must not depend on its option service.
        await Promise.all(selections.filter(([key])=>!!form.fields[key]).map(async([key,load])=>{
          const group=await load();
          if(!group.ok||!group.value.some(row=>row.id===form.fields[key]))throw Error("invalid_form_configuration");
        }));
      }
      let baseline: Record<string,unknown> = {};
      const sources: TaskSource[] = [accessSource(session)];
      if (form.module === "strategy") {
        const store = getStrategyStore();
        const types = await store.listStrategyTypes(session.workspaceId),
          options = await store.listStrategyOptions(session.workspaceId);
        if (
          form.fields.strategyTypeId &&
          !types.some((t) => t.enabled && t.id === form.fields.strategyTypeId)
        )
          throw Error("invalid_form_configuration");
        const result = form.fields.result as
          | import("../../../domains/strategy/lib/strategy-result").StrategyResult
          | undefined;
        if (
          result &&
          ((result.valuePropositionId &&
            !options.some(
              (o) =>
                o.enabled &&
                o.kind === "value" &&
                o.id === result.valuePropositionId,
            )) ||
            result.pathIds.some(
              (id) =>
                !options.some(
                  (o) => o.enabled && o.kind === "path" && o.id === id,
                ),
            ))
        )
          throw Error("invalid_form_configuration");
        if (
          form.fields.ownerSub &&
          !(await getAuthzStore().listMembers(session.workspaceId)).some(
            (m) => m.status === "active" && m.sub === form.fields.ownerSub,
          )
        )
          throw Error("invalid_form_owner");
      }
      if (form.module === "segment" && form.fields.criteria) {
        const base = {
          workspaceId: session.workspaceId,
          sub: session.user.sub,
          holder: session.authz,
          entitlement: session.entitlement,
          store: session.stores.account(),
        };
        const vocab = await segmentVocabulary(base, getCatalogStore()),
          criteria = form.fields.criteria as Record<string, unknown>;
        for (const key of ["industries", "regions", "sizes"] as const)
          if (
            criteria[key] &&
            !(criteria[key] as string[]).every((v) => vocab[key].includes(v))
          )
            throw Error("invalid_form_configuration");
      }
      if (form.targetId) {
        const own = await source({ kind: form.module, id: form.targetId });
        if (!own) throw Error("source_unavailable");
        if (form.baseVersion && form.baseVersion !== own.version)
          throw Error("source_changed");
        form = { ...form, baseVersion: own.version };
        sources.push(own);
        const row = (await businessRecords(session, form.module, form.fields.year as number | undefined)).find(r => r.object.id === form.targetId)?.data;
        if (!row || typeof row !== "object") throw new Error("source_unavailable");
        let record = reconFormFields(form.module, row as Record<string, unknown>);
        const raw = row as Record<string,unknown>;
        if (form.module === "lead" && ["converted","disqualified"].includes(String(raw.status))) throw Error("lead_final");
        if (form.module === "campaign" && ["completed","cancelled"].includes(String(raw.status))) throw Error("campaign_settled");
        if (form.module === "campaign" && form.fields.campaignNo !== undefined && form.fields.campaignNo !== record.campaignNo) throw Error("invalid_form_relation");
        if (["execution","lead"].includes(form.module) && form.fields.campaignId !== undefined && (form.fields.campaignId || null) !== (record.campaignId || null)) throw Error("invalid_form_relation");
        if (form.module === "solution") record = {...record, ...record.solution as Record<string, unknown>};
        if (form.module === "sales_plan") {
          const versions = planVersions(row as Parameters<typeof planVersions>[0], new Date().toISOString());
          record = {year: form.fields.year, content: (versions.draft ?? versions.current)?.content};
        }
        baseline = Object.fromEntries(FORM_FIELDS[form.module].filter(k => record[k] !== undefined).map(k => [k,record[k]]));
      }
      const fields = form.fields,
        links: TaskObject[] = [];
      if (isReconForm(form.module)) {
        const known = {...baseline,...fields};
        validateReconFields(form.module,known);
        for (const key of ["ownerSub","assigneeSub"]) if (fields[key] && fields[key] !== baseline[key] && !(await getAuthzStore().listMembers(session.workspaceId)).some(m => m.status === "active" && m.sub === fields[key])) throw Error("invalid_form_owner");
        if (known.contactId && (known.contactId !== baseline.contactId || known.accountId !== baseline.accountId)) {
          if (!known.accountId) throw Error("invalid_form_relation");
          const customer = await getAccountDetail({...baseContext(session),store:session.stores.account()},String(known.accountId));
          if (!customer.ok || !customer.value.contacts.some(c => c.id === known.contactId && c.status === "active")) throw Error("invalid_form_relation");
        }
        for (const [key,kind] of [["accountId","account"],["planId","strategy"],["segmentId","segment"],["campaignId","campaign"]] as const) if (known[key]) links.push({kind,id:String(known[key])});
        if (known.campaignId && (form.module === "execution" || form.module === "lead" && !form.targetId)) {
          const campaign = (await businessRecords(session,"campaign")).find(c => c.object.id === known.campaignId)?.data as Record<string,unknown> | undefined;
          if (!campaign || ["cancelled",...(form.module === "execution" ? ["completed"] : ["draft"])].includes(String(campaign.status))) throw Error("invalid_form_relation");
        }
      }
      if(form.module==="account") {
        if(fields.segmentId) links.push({kind:"segment",id:String(fields.segmentId)});
        if(fields.parentId) links.push({kind:"account",id:String(fields.parentId)});
        for(const child of (fields.childLinks??[]) as {accountId:string}[]) links.push({kind:"account",id:child.accountId});
      }
      for (const [field, kind] of [
        ["solutionIds", "solution"],
        ["productIds", "product"],
      ] as const) {
        if (fields[field] !== undefined) {
          if (!Array.isArray(fields[field]) || fields[field].length > 100)
            throw Error("invalid_form_relation");
          for (const id of fields[field] as unknown[]) {
            if (typeof id !== "string" || !UUID.test(id))
              throw Error("invalid_form_relation");
            links.push({ kind, id });
          }
        }
      }
      if (form.module === "strategy" && fields.targetMarkets !== undefined) {
        if (
          !Array.isArray(fields.targetMarkets) ||
          fields.targetMarkets.length > 100
        )
          throw Error("invalid_form_relation");
        for (const t of fields.targetMarkets) {
          if (!t || typeof t !== "object" || !UUID.test(String(t.segmentId)))
            throw Error("invalid_form_relation");
          if (
            ![null, "focus", "validate"].includes(t.intent) ||
            !(t.approach === null || typeof t.approach === "string")
          )
            throw Error("invalid_form_relation");
          links.push({ kind: "segment", id: t.segmentId });
          for (const [key, kind] of [
            ["productIds", "product"],
            ["solutionIds", "solution"],
          ] as const) {
            if (t[key] !== undefined) {
              if (!Array.isArray(t[key])) throw Error("invalid_form_relation");
              for (const id of t[key]) {
                if (typeof id !== "string" || !UUID.test(id))
                  throw Error("invalid_form_relation");
                links.push({ kind, id });
              }
            }
          }
        }
      }
      if (form.module === "solution" && fields.items !== undefined) {
        if (!Array.isArray(fields.items) || fields.items.length > 100)
          throw Error("invalid_form_relation");
        for (const item of fields.items) {
          if (
            !item ||
            typeof item !== "object" ||
            !UUID.test(String(item.productId))
          )
            throw Error("invalid_form_relation");
          links.push({ kind: "product", id: item.productId });
        }
      }
      for (const link of links) {
        const ref = await source(link);
        if (!ref) throw Error("source_unavailable");
        sources.push(ref);
      }
      return { ...form, baseline, sources };
    },
  };
}
