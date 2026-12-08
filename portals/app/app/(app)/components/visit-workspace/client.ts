type FetchVisit = (url: string, init?: RequestInit) => Promise<Response>;
const diagnosticCodes = new Set([
  "VISIT_ADVICE_UNAVAILABLE", "VISIT_UNAVAILABLE", "VISIT_ACCESS_DENIED",
  "VISIT_VISIT_ADVICE_INVALID_JSON", "VISIT_VISIT_ADVICE_INVALID_OUTPUT",
  "VISIT_VISIT_ADVICE_INVALID_SCOPE", "VISIT_VISIT_ADVICE_STALE_SCOPE",
  "VISIT_VISIT_ADVICE_INVALID_CITATION", "VISIT_VISIT_ADVICE_INVALID_EXPLORATION",
  "VISIT_VISIT_ADVICE_INSUFFICIENT_EVIDENCE", "VISIT_VISIT_ADVICE_UNSUPPORTED_CONTENT",
  "VISIT_VISIT_ADVICE_EMPTY_REVIEW", "VISIT_VISIT_ADVICE_SOURCES_CHANGED",
]);
const canonical = (value: unknown): unknown => Array.isArray(value) ? value.map(canonical)
  : value && typeof value === "object" ? Object.fromEntries(Object.entries(value).sort(([a],[b]) => a.localeCompare(b)).map(([k,v]) => [k,canonical(v)])) : value;
/** A retry, including one after a lost response, retains the exact command identity. */
export class VisitTransport {
  private commands = new Map<string,string>();
  constructor(private readonly fetcher: FetchVisit = (url, init) => fetch(url, init)) {}
  async request<T>(url: string, body?: unknown): Promise<T> {
    const serialized = body === undefined ? undefined : JSON.stringify(body);
    if (serialized && new TextEncoder().encode(serialized).length > 32768) throw Error("VISIT_BODY_TOO_LARGE");
    const response = await this.fetcher(url,{method:body===undefined?"GET":"POST",headers:body===undefined?undefined:{"Content-Type":"application/json"},body:serialized,cache:"no-store"});
    const data = await response.json();
    if (!response.ok) {
      // Keep diagnostic context separate from member content and route IDs.
      console.warn("[visit-request]", { status: response.status,
        code: diagnosticCodes.has(data.code) ? data.code : "unknown" });
      throw Error(data.code ?? "VISIT_UNAVAILABLE");
    }
    return data as T;
  }
  async mutation<T>(url: string, command: string, input: Record<string,unknown>): Promise<T> {
    const key = JSON.stringify(canonical({url,command,input}));
    let requestId = this.commands.get(key);
    if (!requestId) {
      requestId = crypto.randomUUID(); this.commands.set(key,requestId);
      if (this.commands.size > 128) this.commands.delete(this.commands.keys().next().value!);
    }
    return this.request<T>(url, command === "create" ? {...input,requestId} : {command,input:{...input,requestId}});
  }
}

export interface VisitVersion { visit: { id:string; revision:number; currentPlanId:string|null; confirmedPlanId:string|null } }
/** A late read may not replace a newer committed response for the same visit. */
export class VisitRevisionOrder {
  private revisions=new Map<string,number>();
  accept(value:VisitVersion):boolean {
    if((this.revisions.get(value.visit.id)??0)>value.visit.revision)return false;
    this.revisions.set(value.visit.id,value.visit.revision);return true;
  }
}

/** Complete the compound command before publishing its route to the router. */
export async function finishVisitPreparation<T extends VisitVersion>(steps:{
  save:()=>Promise<T>; confirm:(saved:T)=>Promise<T>; install:(value:T)=>void; navigate:(value:T)=>void;
}):Promise<T> {
  let saved=await steps.save();
  try {
    if(saved.visit.currentPlanId!==saved.visit.confirmedPlanId)saved=await steps.confirm(saved);
    steps.install(saved);return saved;
  } finally {
    // Even a failed confirmation keeps the successfully created draft addressable.
    steps.navigate(saved);
  }
}
