import { readAssistantFields } from "../../shared/assistant-fields";
import { SEGMENT_TEXT_FIELDS, type SegmentFillField, type SegmentFillValues, type SegmentVocabulary } from "./segment-draft";
import { SEGMENT_TEXT_LIMITS } from "./segment-text-limits";

const listFields = ["industries", "regions", "sizes"] as const;
export type SegmentCreationInput = { text: string; values: SegmentFillValues; manualFields?: readonly SegmentFillField[] };
export type SegmentCreationResult = { ok: true; patch: Partial<SegmentFillValues>; partial?: boolean } | { ok: false; error: string };
const labels = {
  name: "\u5e02\u573a\u540d\u79f0|\u7ec6\u5206\u5e02\u573a\u540d\u79f0|\u540d\u79f0|market name|name",
  industries: "\u884c\u4e1a|industries|industry", regions: "\u9500\u552e\u533a\u57df|\u9500\u552e\u5927\u533a|\u533a\u57df|regions|region", sizes: "\u5ba2\u6237\u89c4\u6a21|\u4f01\u4e1a\u89c4\u6a21|\u89c4\u6a21|sizes|size",
  needSummary: "\u5171\u6027\u9700\u6c42|\u9700\u6c42\u6458\u8981|\u9700\u6c42|need summary|need",
  customerNeed: "\u5ba2\u6237\u75db\u70b9|\u75db\u70b9|customer need|pain", buyingScenario: "\u91c7\u8d2d\u573a\u666f|\u573a\u666f|buying scenario|scenario",
  expectedOutcome: "\u671f\u671b\u6539\u5584|\u9884\u671f\u6210\u679c|expected outcome|outcome", entryBarrier: "\u8fdb\u5165\u95e8\u69db|\u5207\u5165\u95e8\u69db|\u95e8\u69db|entry barrier|barrier",
} as const;
type Field = keyof typeof labels;
const keys = Object.keys(labels) as Field[];
const normalize = (value: string) => value.normalize("NFKC").trim();
const split = (value: string) => [...new Set(value.split(/[,\u3001/|]/).map(v => v.trim()).filter(Boolean))].slice(0,100);
export function isSegmentCreation(text: string): boolean {
  if (!text.trim() || text.length > 4000 || /\u4e0d\u8981|\u4e0d\u7528|\u65e0\u9700|\u5982\u4f55|\u600e\u4e48|\u662f\u5426|\u6279\u91cf|\u591a\u4e2a|don't|do not|\b(?:how|whether|bulk)\b/i.test(text)) return false;
  return /(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0)(?:\u4e00[\u4e2a\u9879])?\u7ec6\u5206\u5e02\u573a/.test(text) || /\b(?:create|add|new)\s+(?:an?\s+)?(?:market\s+)?segment\b/i.test(text);
}
/** Literal facts are usable immediately, including overlong text for manual correction. */
export function segmentDraftFromInput(text: string) {
  const input = normalize(text), patch: Partial<SegmentFillValues> = {}, consumed: string[] = [];
  const matches = [...input.matchAll(new RegExp(`(?:^|[\\s,;])(${Object.values(labels).join("|")})\\s*:\\s*`, "gi"))];
  matches.forEach((match,i) => {
    const key = keys.find(k => new RegExp(`^(?:${labels[k]})$`,"i").test(match[1]!)); if (!key) return;
    const raw = input.slice(match.index! + match[0].length,matches[i+1]?.index ?? input.length).split(/[;\n]/,1)[0]!.trim();
    if (raw) Object.assign(patch,{[key]: (listFields as readonly string[]).includes(key) ? split(raw) : raw});
    consumed.push(input.slice(match.index!,match.index!+match[0].length+raw.length));
  });
  if (!patch.name) {
    const name = /^(?:\u8bf7|\u5e2e\u6211|\u7ed9\u6211|\u6211\u8981|\u6211\u60f3|\s)*(?:\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0)(?:\u4e00[\u4e2a\u9879])?\u7ec6\u5206\u5e02\u573a\s*:?\s*([^,;\n]+)/.exec(input)?.[1]?.trim();
    if (name && !/\u540d\u79f0|\u884c\u4e1a|\u533a\u57df|\u9700\u6c42|\u89c4\u6a21|\u75db\u70b9|\u573a\u666f|\u95e8\u69db/.test(name)) { patch.name=name; consumed.push(name); }
  }
  const rest = consumed.reduce((v,part)=>v.replace(part,""),input).replace(/\u521b\u5efa|\u65b0\u5efa|\u6dfb\u52a0|\u589e\u52a0|\u65b0\u589e|\u767b\u8bb0|\u7ec6\u5206\u5e02\u573a|\u4e00\u4e2a|\u4e00\u9879|\u8bf7|\u5e2e\u6211|\u7ed9\u6211|\u6211\u8981|\u6211\u60f3|\b(?:create|add|new|a|an|market|segment)\b/gi,"").replace(/[\s\p{P}]/gu,"");
  return {patch,literalOnly:!rest && (!!Object.keys(patch).length || isSegmentCreation(text))};
}
export function segmentSuggestionPatch(answer: string, input: string, manualFields: readonly SegmentFillField[] = []) {
  const fields=readAssistantFields(answer)?.fields,patch:Partial<SegmentFillValues>={}; if (!fields) return patch;
  const manual=new Set(Array.isArray(manualFields)?manualFields:[]),source=normalize(input);
  for (const key of SEGMENT_TEXT_FIELDS) {
    const raw=fields[key];if (!manual.has(key) && typeof raw==="string" && raw.trim() && raw.trim().length<=SEGMENT_TEXT_LIMITS[key] && source.includes(normalize(raw))) patch[key]=raw.trim();
  }
  for (const key of listFields) {
    const raw=fields[key];if (manual.has(key) || !Array.isArray(raw) || raw.length>100) continue;
    const accepted=raw.filter((v):v is string=>typeof v==="string" && !!v.trim() && v.length<=128 && source.includes(normalize(v))).map(v=>v.trim());
    if (accepted.length) patch[key]=[...new Set(accepted)];
  }
  return patch;
}
export function mergeSegmentSuggestions(current: SegmentFillValues, patch: Partial<SegmentFillValues>, edited: ReadonlySet<SegmentFillField>, vocabulary: SegmentVocabulary): SegmentFillValues {
  const next={...current};
  for (const key of SEGMENT_TEXT_FIELDS) if (!edited.has(key) && typeof patch[key]==="string") next[key]=patch[key]!;
  for (const key of listFields) if (!edited.has(key) && Array.isArray(patch[key])) {
    const accepted=patch[key]!.filter(v=>vocabulary[key].includes(v));
    if (accepted.length) next[key]=[...new Set(accepted)];
  }
  return next;
}
export function hasUnmatchedSegmentChoices(patch:Partial<SegmentFillValues>,vocabulary:SegmentVocabulary) {
  return listFields.some(key=>patch[key]?.some(v=>!vocabulary[key].includes(v)));
}

/** Stable native create IDs may confirm the same payload, never overwrite it. */
export function sameSegmentCreation(a: {name:string;priority:number;status:string;criteria:import("./lifecycle").SegmentCriteria;productIds?:readonly string[];solutionIds?:readonly string[]},b: typeof a):boolean {
  const canonical=(v:typeof a)=>({name:v.name.trim(),priority:v.priority,status:v.status,
    text:SEGMENT_TEXT_FIELDS.filter(k=>k!=="name").map(k=>(v.criteria[k as keyof typeof v.criteria] as string|undefined)?.trim()??""),
    lists:[v.criteria.industries,v.criteria.regions,v.criteria.sizes??[],v.productIds??[],v.solutionIds??[]].map(xs=>[...new Set(xs.map(x=>x.trim()).filter(Boolean))].sort((left,right)=>left.localeCompare(right)))});
  return JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
}
