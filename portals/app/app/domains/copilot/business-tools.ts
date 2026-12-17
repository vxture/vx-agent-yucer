import type { ToolDefinition } from "../../agent/atlas/types";
import { FORM_FIELDS, FORM_MODULES } from "./lib/business-form";
export const PROJECT_FORM_ACTIONS = ["edit", "cancel", "milestone"] as const;
export interface BusinessFormContractSelection { targetId: string; action: typeof PROJECT_FORM_ACTIONS[number] }
export const BUSINESS_TOOLS: ToolDefinition[] = [
  {name:"prepare_customer_registration",description:"For a new name-only customer, check current authorized duplicates and prepare a private basic draft in one call; no contract lookup needed. Existing matches return record links without a new draft. Exact requested name only; no research, guessed facts or save. For researched fields use prepare_business_form with evidence. For an explicit basic edit of a known customer, call prepare_business_form directly.",parameters:{type:"object",properties:{key:{type:"string",description:"Stable private draft key"},name:{type:"string",maxLength:200}},required:["key","name"]}},
  {name:"request_visit_analysis",description:"Generate or recover a formal visit preparation/review report from current authorized native visit data, separate from private task conversation. Review requires the exact current feedback revision when supplied. This invokes the registered analysis service, never publishes or saves chat as business knowledge. A ready report returns independently verifiable report sources; prepare a separate publish_report draft with selected blockIds to share findings.",parameters:{type:"object",properties:{visitId:{type:"string"},type:{type:"string",enum:["prepare","review"]},feedbackRevisionId:{type:"string"}},required:["visitId","type"]}},
  {
    name: "query_business",
    description:
      "Read current authorized Yucer records through domain services. Known customer basic facts: use kind=account,id and fields directly; omitted section is the main record. For other details inspect capabilities, then the relevant section. Relations, contacts, original interactions, commitments, buying chain, competition, products and stage history belong to their precise parent; never transfer a contact's role or a budget between opportunities. Lists are bounded previews: follow nextOffset with identical filters. Use recordId to select one section item, and fields (dot paths/array indices) to inspect it; for one string field follow textPage.nextOffset as textOffset. Respect available/empty/unavailable/unsupported states, truncatedPaths and completeness; unknown is not zero. Current records override memory; drafts are not published facts. sales_target.analysis uses the attainment domain's live facts; submitted forecasts are separate. No SQL, table names or caller-supplied workspace scope.",
    parameters: {
      type: "object",
      properties: {
        kind: {
          type: "string",
          enum: [
            "account",
            "opportunity",
            "visit","contract","instalment",
            "segment",
            "solution",
            "product",
            "strategy",
            "sales_plan",
            "sales_target", "campaign", "execution", "signal", "lead", "project",
          ],
        },
        id: { type: "string" },
        accountId:{type:"string",description:"For visit lists only: current authorized customer UUID."},
        opportunityId:{type:"string",description:"For visit lists only: current authorized opportunity UUID."},
        section: { type: "string", description: "For account/opportunity/visit/contract/project/instalment with id. Start with capabilities; use a returned section name. Omit for the main record." },
        recordId: { type: "string", description: "Select one item within a detail section; parent id remains unchanged." },
        query: { type: "string" },
        year: { type: "integer" },
        offset: { type: "integer", minimum: 0, maximum: 1000000 },
        limit: { type: "integer", minimum: 1, maximum: 20 },
        fields: { type: "array", minItems: 1, maxItems: 10, items: { type: "string" } },
        textOffset: { type: "integer", minimum: 0, description: "Character offset for one string field; requires id and exactly one fields entry." },
      },
      required: ["kind"],
    },
  },
  {
    name: "business_form_contract",
    description:
      "Read form fields: pass module only. Only project supports targetId+action. Put other targetIds in prepare_business_form. No writes.",
    parameters: {
      type: "object",
      properties: { module: { type: "string", enum: [...FORM_MODULES] },
        targetId: { type: "string" },
        action: { type: "string", enum: [...PROJECT_FORM_ACTIONS] },
      },
      required: ["module"],
    },
  },
  {
    name: "prepare_business_form",
    description:
      "Prepare a private form, never save/publish. Explicit basic customer edit with known authorized UUID: call directly with module=account, targetId and changed fields; server reads current baseline, no prior contract/capabilities reads. Fields: name,region,province,industryId,segmentId,customerTypeId,customerSizeId,customerNatureId,creditCode,website,employeeCount (integer/null). Resolve unknown targets/configured UUIDs first. Other forms need their contract. Reuse key; preserve human edits. Put researched facts in fields. Website/creditCode evidence needs value+sourceId; omit quote for server extraction from text containing full customer name and value, or supply an exact quote. Public www. hosts normalize to https. Only success proves a draft exists.",
    parameters: {
      type: "object",
      properties: {
        module: { type: "string", enum: [...FORM_MODULES] },
        key: {
          type: "string",
          description:
            "Stable draft key, 1-64 letters/digits/underscore/hyphen",
        },
        targetId: {
          type: "string",
          description: "Existing business UUID; omit for new",
        },
        fields: { type: "object" },
        fieldEvidence: {type:"array",maxItems:2,items:{type:"object",properties:{field:{type:"string",enum:["creditCode","website"]},value:{type:"string"},sourceId:{type:"string"},quote:{type:"string",maxLength:1500}},required:["field","value","sourceId"]}},
      },
      required: ["module", "key", "fields"],
    },
  },
  {
    name: "open_business_page",
    description:
      "Return a verified page link. Set navigate=true only if the person explicitly asks to open or go to the page; a request for an entry/link stays in the conversation. navigation_ready does not prove it opened. Never submits.",
    parameters: {
      type: "object",
      properties: {
        module: {
          type: "string",
          enum: [...new Set([...FORM_MODULES, "signal", "funnel", "account", "opportunity", "product"])],
        },
        id: { type: "string" },
        create: { type: "boolean" },
        navigate: { type: "boolean", description: "Default false: return link only. True requests navigation after this turn." },
      },
      required: ["module"],
    },
  },
];
export const formContract = (module: keyof typeof FORM_FIELDS) => ({
  version: "business-form/1",
  module,
  fields: FORM_FIELDS[module],
  notes: {
    visit:"Formal customer visit commands. action create/save_plan/confirm_plan/feedback/correct_feedback/schedule_action/action_result/publish_report are separate fixed drafts. Use configuration planSchema; existing visit targetId is required except create. Actor, revision and idempotency are server-derived. Never copy private chat as feedback or share private coaching. Generate formal prepare/review report with request_visit_analysis; publication requires exact reportId, blockIds, optional same-visit opportunity target and operation publish. All other actions save.",
    contract:"Fixed action create/edit/line/renewal_outcome/renew. Existing target required except create/renew. Renew creates a successor with parentContractId; do not mutate lineage. Native configured products and parent scope only. Financial/renewal outcomes need explicit confirmation; supported fields come from actionFields.",
    project:"Fixed action create/edit/cancel/milestone. Existing project targetId required except create. Customer/opportunity/currency and baseline milestone sequence are immutable after creation. For milestone edits, read the exact project's milestones section and supply the saved milestoneId; sequence alone cannot identify an existing milestone and cannot be changed. Creating a milestone requires sequence, name and status. Changing an existing milestone's name or dueAt (including null to a date) requires a user-provided reason; do not invent a business justification. If the reason is missing, ask one focused question instead of repeating reads or claiming the draft is ready. Status done requires completedAt; other statuses require completedAt null. Preserve omitted fields. acceptanceAt and acceptanceBy must be supplied together only for a reported customer sign-off, never invented. Dates use YYYY-MM-DD. Derived renewal is read via section renewal.",
    instalment:"Fixed action create/transition. Creation needs projectId and same-project milestoneId. Transition needs exact existing instalment target. Settled requires actualAmount; currency is fixed by original plan. Never infer payment from a forecast or a person's chat. Operation save, always review real financial changes.",
    campaign: "Marketing activity, not strategy. New campaigns start as drafts. campaignNo is required at creation and immutable afterwards; no lifecycle status field. Budget is a number or null; currency is ISO code. Relations must be authorized; dates are YYYY-MM-DD or null.",
    execution: "Campaign execution item. campaignId is required and immutable on edit. title, actionType (outreach/content/event/nurture/handoff), assigneeSub, dueAt YYYY-MM-DD/null, status pending/in_progress/done/skipped. Completed/cancelled campaigns cannot be changed.",
    lead: "One specific demand, not one customer. subject and companyName required to save. Optional summary, current accountId/contactId, ownerSub, nextFollowUpOn YYYY-MM-DD. campaignId is creation-only confirmed origin; never set signalId/status/score/conversion. Same customer may have many demands. Do not invent contacts or dates.",
    account: "Customer create or controlled basic edit. Creation: name required; optional region/province, configured industryId/segmentId/customerTypeId/customerSizeId/customerNatureId UUIDs, creditCode, website, employeeCount, tier standard/key/strategic, parentId/childLinks and native operating plan. Existing targetId: ONLY name/region/province/industryId/segmentId/customerTypeId/customerSizeId/customerNatureId/creditCode/website/employeeCount; never tier/owner/parent/children/plan/status. Omit unchanged fields; null explicitly clears a nullable field. Owner is the current user on creation. Query accounts first to check duplicates. Missing facts stay null.",
    opportunity: "EXISTING targetId is required; no creation or attribution/owner edits. Use one stable draft key per precise action, and never change its action. action=edit: only name (1-255), requirement (1-5000), amount (nonnegative number/null in current currency), expectedCloseAt (YYYY-MM-DD/null), customerBudget (nonnegative number/null), contractTypeId/businessFormId (configured UUID/null). action=advance: only to (configured nonterminal forward stage code), reason (up to 2000). Current exit checks are recomputed and the transition is journalled; always requires explicit confirmation. No close, abandon or reopen. action=commitment: only statement (1-2000), direction we_owe/they_owe, dueAt (YYYY-MM-DD), counterpartContactId (active contact UUID/null). Account and opportunity come from targetId, owner from the verified user. These three actions are mutually exclusive. Do not invent dates, people, budgets or commitments. Read current details and configuration before drafting.",
    segment:
      "criteria={industries:string[],regions:string[],sizes:string[],needSummary:string,customerNeed:string,buyingScenario:string,expectedOutcome:string,entryBarrier:string}; priority 0-9999; status active/paused/retired. solutionIds and productIds are UUID arrays.",
    solution:
      "items=[{productId:UUID,quantity:number,optional:boolean,note:string|null}]. novelty existing/new/null. Only real catalog product UUIDs.",
    strategy:
      "result is the native StrategyResult structure. targetMarkets=[{segmentId:UUID,intent:focus|validate,approach:string|null}]. Required strategyTypeId and value proposition use configured UUIDs. No fabricated owners or metrics.",
    sales_plan:
      "year=integer; content=the full existing PlanContent aggregate (schemaVersion=1,year,periods,regions,targets,budgets,contributions,team,actions,assumptions,allocationNote,capacityNote,strategyAcceptances). Read it first. Preserve UUIDs and published strategy snapshots.",
  }[module],
  save: false,
  publish: false,
});

export const EXECUTION_TOOLS: ToolDefinition[] = [
 {name:"request_business_execution",description:"Request an immutable save/publish proposal for a private native form. The server persists it for user review and task-scoped authorization; this tool does not grant or execute. Never claim saved from this result.",parameters:{type:"object",properties:{key:{type:"string"},operation:{type:"string",enum:["save","publish"]}},required:["key","operation"]}},
 {name:"read_execution_receipts",description:"Read verified receipts for this private task. A receipt proves the original save/publication; recordUpdated means the record changed later, not that old fields remain current. Drafts and queued proposals do not prove success.",parameters:{type:"object",properties:{}}},
];
