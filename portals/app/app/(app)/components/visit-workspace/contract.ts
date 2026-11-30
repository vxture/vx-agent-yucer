import type { VisitBundle } from "../../../domains/account/visit-store";
export type Wire<T> = T extends Date ? string : T extends readonly (infer U)[] ? Wire<U>[] : T extends object ? {[K in keyof T]:Wire<T[K]>} : T;
import type { ParticipantRecord } from "../../../domains/account/field-store";
import type { VisitPlanContent } from "../../../domains/account/lib/visit";
export type VisitView=Omit<Wire<VisitBundle>,"feedback"> & {feedback:(Wire<VisitBundle>["feedback"][number] & {participants?:Wire<ParticipantRecord>[]})[]};
export interface VisitOptions {
 account:{id:string;name:string;accountNo:string;industry:string|null;region:string|null;status:string};
 contacts:{id:string;name:string;title:string|null;department:string|null}[];
 opportunities:{id:string;name:string;opportunityNo:string;requirement:string;stage:string;status:string}[];
 members:{sub:string;name:string;status:string}[];membersAvailable:boolean;
 visits:VisitView["visit"][];sub:string;canWrite:boolean;canAdvise:boolean;canPublish:boolean;canAssign:boolean;
}
export function shanghaiLocal(value:string|Date|null|undefined) {
 if(!value)return "";const date=new Date(value);if(!Number.isFinite(date.getTime()))return "";
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Shanghai",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(date);
 const part=(name:string)=>parts.find(p=>p.type===name)?.value??"";
 return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
}
export function shanghaiInstant(value:string):string|null {
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))return null;
 const date=new Date(`${value}:00+08:00`);
 return Number.isFinite(date.getTime())&&shanghaiLocal(date)===value?date.toISOString():null;
}


export function visitFeedbackDraft(bundle: VisitView) {
 const latest=bundle.feedback.find(f=>f.id===bundle.visit.latestFeedbackId);
 const planned=bundle.plans.find(p=>p.id===bundle.visit.currentPlanId)?.content;
 return latest ? {note:latest.interaction.rawNote,actualAt:shanghaiLocal(latest.interaction.occurredAt),channel:latest.interaction.channel,
   attendees:(latest.participants??[]).filter(p=>p.contactId||p.externalName).map(p=>({contactId:p.contactId??null,externalName:p.externalName??null,roleAtTime:p.roleAtTime??null})),
   memberSubs:(latest.participants??[]).flatMap(p=>p.memberSub?[p.memberSub]:[])}
  : {note:"",actualAt:shanghaiLocal(new Date()),channel:"visit",attendees:planned?.attendees??[],memberSubs:planned?.partners.map(p=>p.memberSub)??[]};
}
export function visitReportPlan(bundle:VisitView|null,plan:VisitPlanContent|null,report:{planRevisionId:string|null}|undefined):VisitPlanContent|null {
 if(!report)return plan;
 if(report.planRevisionId)return bundle?.plans.find(p=>p.id===report.planRevisionId)?.content??null;
 return plan?{...plan,goals:[],opportunityIds:[]}:null;
}
export function visitPreparationConfirmed(bundle:VisitView|null,dirty:boolean):boolean {
 return !!bundle&&!dirty&&!!bundle.visit.currentPlanId&&bundle.visit.currentPlanId===bundle.visit.confirmedPlanId;
}
