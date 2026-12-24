import { readAssistantFields } from "../../shared/assistant-fields";
import { validCloseDate, suppliedOpportunityAmount } from "../../pipeline/lib/opportunity-draft";
import type { NewProjectDraft } from "./project";
export interface ProjectCreationValues { accountId: string; companyName: string; projectNo: string; name: string; opportunityId: string; opportunityName: string; managerSub: string; managerName: string; contractAmount: string; currency: string; endsAt: string; engagementType: string }
export type ProjectCreationField = keyof ProjectCreationValues;
export interface ProjectCreationInput { text: string; values: ProjectCreationValues; manualFields?: readonly ProjectCreationField[] }
export type ProjectCreationResult = { ok: true; patch: Partial<ProjectCreationValues>; partial?: boolean } | { ok: false; error: string };
export interface ProjectChoices { accounts: readonly { id: string; name: string }[]; opportunities: readonly { id: string; name: string; accountId: string }[]; members: readonly { sub: string; name: string }[] }
export const emptyProjectCreation: ProjectCreationValues = { accountId: "", companyName: "", projectNo: "", name: "", opportunityId: "", opportunityName: "", managerSub: "", managerName: "", contractAmount: "", currency: "CNY", endsAt: "", engagementType: "" };
const labels = { companyName: "\u5ba2\u6237\u540d\u79f0|\u6240\u5c5e\u5ba2\u6237|\u5ba2\u6237|\u516c\u53f8|customer|company", projectNo: "\u9879\u76ee\u7f16\u53f7|\u9879\u76ee\u53f7|\u7f16\u53f7|project number|project no|number", name: "\u9879\u76ee\u540d\u79f0|\u540d\u79f0|project name|name", opportunityName: "\u6765\u6e90\u5546\u673a|\u5173\u8054\u5546\u673a|\u5546\u673a|opportunity", managerName: "\u9879\u76ee\u7ecf\u7406|\u7ecf\u7406|\u8d1f\u8d23\u4eba|manager", contractAmount: "\u5408\u540c\u91d1\u989d|\u5408\u540c\u989d|\u91d1\u989d|amount", currency: "\u5e01\u79cd|currency", endsAt: "\u7ed3\u675f\u65e5\u671f|\u5230\u671f\u65e5\u671f|\u4ea4\u4ed8\u65e5\u671f|\u7ed3\u675f\u65e5|end date|end", engagementType: "\u4ea4\u4ed8\u7c7b\u578b|\u7c7b\u578b|engagement type|type" } as const;
type Supplied = keyof typeof labels;
const keys = Object.keys(labels) as Supplied[];
const normalize = (s: string) => s.normalize("NFKC").trim();
const createWords = ["\u521b\u5efa", "\u65b0\u5efa", "\u6dfb\u52a0", "\u589e\u52a0", "\u65b0\u589e", "\u767b\u8bb0", "\u5f55\u5165"];
const requestWords = ["\u8bf7", "\u5e2e\u6211", "\u7ed9\u6211", "\u6211\u8981", "\u6211\u60f3"];
const createPrefix = new RegExp(String.raw`^(?:${createWords.join("|")})(?:\u4e00[\u4e2a\u9879])?(?:\u4ea4\u4ed8)?\u9879\u76ee`);
export function isProjectCreation(text: string) {
  if (!text.trim() || text.length > 4000 || /\u4e0d\u8981|\u4e0d\u7528|\u65e0\u9700|\u5982\u4f55|\u600e\u4e48|\u662f\u5426|\u6279\u91cf|\u591a\u4e2a|don't|do not|\b(?:how|whether|bulk)\b/i.test(text)) return false;
  return new RegExp(String.raw`(?:${createWords.join("|")})(?:\u4e00[\u4e2a\u9879])?(?:\u4ea4\u4ed8)?\u9879\u76ee`).test(text) || /\b(?:create|add|new|register)\s+(?:an?\s+)?(?:delivery\s+)?project\b/i.test(text);
}
function suppliedDate(value: string): string | undefined {
  const parts = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value.replace(/[\u5e74\u6708]/g, "-").replace(/\u65e5$/, "").replaceAll("/", "-"));
  if (!parts) return;
  const normalized = [parts[1], parts[2]!.padStart(2,"0"), parts[3]!.padStart(2,"0")].join("-");
  return validCloseDate(normalized) ? normalized : undefined;
}
function supplied(key: Supplied, raw: string): string | undefined {
  const value = normalize(raw); if (!value) return;
  if (key === "contractAmount") return suppliedOpportunityAmount(value);
  if (key === "endsAt") return suppliedDate(value);
  if (key === "currency") {
    if (/^[a-z]{3}$/i.test(value)) return value.toUpperCase();
    return /^(?:\u4eba\u6c11\u5e01|\u5143)$/.test(value) ? "CNY" : undefined;
  }
  if (key === "engagementType") {
    if (/^(?:one_off|\u4e00\u6b21\u6027|\u4e00\u6b21\u6027\u4ea4\u4ed8|\u9879\u76ee\u5236)$/i.test(value)) return "one_off";
    return /^(?:subscription|\u8ba2\u9605|\u8ba2\u9605\u5236|\u8ba2\u9605\u670d\u52a1)$/i.test(value) ? "subscription" : undefined;
  }
  return value;
}
function suppliedName(text: string) {
  let input=text;
  for (;;) {
    const prefix=requestWords.find(word=>input.startsWith(word));
    if (!prefix) break;
    input=input.slice(prefix.length).trimStart();
  }
  const command=createPrefix.exec(input); if (!command) return;
  let rest=input.slice(command[0].length).trimStart();
  if (rest.startsWith(":")) rest=rest.slice(1).trimStart();
  return rest.split(/[,;\n]/,1)[0]?.trim();
}
export function projectDraftFromInput(text: string) {
  const input=normalize(text), patch: Partial<ProjectCreationValues>={}, consumed:string[]=[];
  const matches=[...input.matchAll(new RegExp(String.raw`(?:^|[\s,;])(${Object.values(labels).join("|")})\s*:\s*`,"gi"))];
  for (const [i,match] of matches.entries()) {
    const key=keys.find(k=>new RegExp(`^(?:${labels[k]})$`,"i").test(match[1]!)); if (!key) continue;
    const raw=input.slice(match.index!+match[0].length,matches[i+1]?.index??input.length).split(/[;\n]/,1)[0]!.trim();
    const value=supplied(key,raw); if(value!==undefined)patch[key]=value;
    consumed.push(input.slice(match.index!,match.index!+match[0].length+raw.length));
  }
  if(!patch.name) { const name=suppliedName(input); if(name&&!/\u5ba2\u6237|\u7f16\u53f7|\u540d\u79f0|\u91d1\u989d|\u5e01\u79cd|\u65e5\u671f|\u7c7b\u578b|\u7ecf\u7406/.test(name)){patch.name=name;consumed.push(name);} }
  const words=[...createWords,...requestWords,"\u4ea4\u4ed8\u9879\u76ee","\u9879\u76ee","\u4e00\u4e2a","\u4e00\u9879"];
  const rest=words.reduce((v,word)=>v.replaceAll(word,""),consumed.reduce((v,part)=>v.replace(part,""),input)).replace(/\b(?:create|add|new|register|a|an|delivery|project)\b/gi,"").replace(/[\s\p{P}]/gu,"");
  return {patch,literalOnly:!rest&&(!!Object.keys(patch).length||isProjectCreation(text))};
}
function fieldHeld(key: ProjectCreationField, held: ReadonlySet<ProjectCreationField>) {
  if(held.has(key))return true;
  if(key==="companyName"&&held.has("opportunityId"))return true;
  const dependencies:Partial<Record<ProjectCreationField,ProjectCreationField>>={companyName:"accountId",opportunityName:"opportunityId",managerName:"managerSub"};
  const parent=dependencies[key];return parent?held.has(parent):false;
}
export function projectSuggestionPatch(answer:string,text:string,manual:readonly ProjectCreationField[]=[]) {
  const fields=readAssistantFields(answer)?.fields,patch:Partial<ProjectCreationValues>={};if(!fields)return patch;
  const held=new Set(Array.isArray(manual)?manual:[]),source=normalize(text);
  for(const key of keys) {
    const raw=fields[key];
    if(fieldHeld(key,held)||typeof raw!=="string"||!raw.trim()||raw.length>255||!source.includes(normalize(raw)))continue;
    const value=supplied(key,raw);
    if(value!==undefined)patch[key]=value;
  }
  return patch;
}
function applyAccountSuggestion(current:ProjectCreationValues,next:ProjectCreationValues,companyName:string|undefined,edited:ReadonlySet<ProjectCreationField>,accounts:ProjectChoices["accounts"]) {
  if(companyName===undefined||fieldHeld("companyName",edited))return;
  const rows=accounts.filter(a=>normalize(a.name).toLowerCase()===normalize(next.companyName).toLowerCase());
  next.accountId=rows.length===1?rows[0]!.id:"";
  if(next.accountId!==current.accountId){next.opportunityId="";next.opportunityName="";}
}
export function mergeProjectSuggestions(current:ProjectCreationValues,patch:Partial<ProjectCreationValues>,edited:ReadonlySet<ProjectCreationField>,choices:ProjectChoices) {
  const next={...current};for(const key of keys)if(!fieldHeld(key,edited)&&typeof patch[key]==="string")next[key]=patch[key]!;
  applyAccountSuggestion(current,next,patch.companyName,edited,choices.accounts);
  if(patch.opportunityName!==undefined&&!fieldHeld("opportunityName",edited)) {
    next.opportunityName=patch.opportunityName;const rows=choices.opportunities.filter(o=>o.accountId===next.accountId&&normalize(o.name).toLowerCase()===normalize(next.opportunityName).toLowerCase());next.opportunityId=rows.length===1?rows[0]!.id:"";
  }
  if(patch.managerName!==undefined&&!fieldHeld("managerName",edited)) {
    const rows=choices.members.filter(m=>normalize(m.name).toLowerCase()===normalize(next.managerName).toLowerCase());next.managerSub=rows.length===1?rows[0]!.sub:"";
  }
  return next;
}
export function sameProjectCreation(a:NewProjectDraft,b:NewProjectDraft) {
  const canonical=(v:NewProjectDraft)=>({no:v.projectNo.trim(),name:v.name.trim(),account:v.accountId,deal:v.opportunityId||null,manager:v.managerSub||null,amount:v.contractAmount,currency:v.currency,ends:v.endsAt?.toISOString().slice(0,10)??null,engagement:v.engagementType});
  return JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
}
