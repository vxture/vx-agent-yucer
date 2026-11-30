import { test } from "node:test";
import assert from "node:assert/strict";
import { visitFeedbackDraft,visitPreparationConfirmed,visitReportPlan,shanghaiInstant,shanghaiLocal,type VisitView } from "./contract";
import type { VisitPlanContent } from "../../../domains/account/lib/visit";
const plan:VisitPlanContent={schemaVersion:1,opportunityIds:["planned"],goals:[{id:"goal",text:"Original goal",opportunityId:"planned",expectation:"explore",expectedResult:"A credible lead"}],attendees:[{contactId:"planned-person",externalName:null,roleAtTime:"planned role"}],plannedAt:"2026-11-30T06:00:00Z",timeZone:"Asia/Shanghai",durationMinutes:60,mode:"solo",partners:[],location:null};
function bundle():VisitView{return {visit:{id:"visit",workspaceId:"ws",accountId:"account",visitNo:"VIS-1",subject:"Meeting",ownerSub:"owner",status:"occurred",revision:4,currentPlanId:"draft",confirmedPlanId:"confirmed",latestFeedbackId:"feedback",sourceVisitId:null,createdAt:"2026-11-30T05:00:00Z",updatedAt:"2026-11-30T08:00:00Z"},plans:[{id:"confirmed",visitId:"visit",workspaceId:"ws",revision:2,kind:"confirmed",confirmsRevisionId:"original",content:plan,createdBySub:"owner",createdAt:"2026-11-30T05:00:00Z"},{id:"draft",visitId:"visit",workspaceId:"ws",revision:3,kind:"draft",confirmsRevisionId:null,content:{...plan,goals:[{...plan.goals[0],text:"Later changed goal"}]},createdBySub:"owner",createdAt:"2026-11-30T07:00:00Z"}],feedback:[{id:"feedback",visitId:"visit",workspaceId:"ws",revision:4,interactionId:"interaction",planRevisionId:null,correctsFeedbackId:null,opportunityIds:["actual"],createdBySub:"owner",createdAt:"2026-11-30T08:00:00Z",interaction:{id:"interaction",workspaceId:"ws",accountId:"account",opportunityId:"actual",projectId:null,channel:"call",direction:"outbound",occurredAt:"2026-11-30T04:30:00Z",actorSub:"owner",subject:"Meeting",rawNote:"Verbatim actual feedback",summary:null,captureMode:"manual",correctsInteractionId:null},participants:[{id:"actual-person",workspaceId:"ws",interactionId:"interaction",contactId:null,externalName:"Actual guest",roleAtTime:"Actual role"},{id:"actual-member",workspaceId:"ws",interactionId:"interaction",memberSub:"colleague"}]}],actions:[]};}
test("feedback correction restores actual people, channel and text independently of the plan",()=>{
 const draft=visitFeedbackDraft(bundle());assert.equal(draft.note,"Verbatim actual feedback");assert.equal(draft.channel,"call");
 assert.deepEqual(draft.attendees,[{contactId:null,externalName:"Actual guest",roleAtTime:"Actual role"}]);assert.deepEqual(draft.memberSubs,["colleague"]);assert.equal(draft.actualAt,"2026-11-30T12:30");
 const absent=bundle();absent.feedback[0].participants=undefined;assert.deepEqual(visitFeedbackDraft(absent).attendees,[],"missing actual data must not borrow planned people");
});
test("reports keep their own goal version and no-baseline reports never borrow later confirmed goals",()=>{
 const b=bundle();assert.equal(visitReportPlan(b,plan,{planRevisionId:"confirmed"})?.goals[0].text,"Original goal");
 assert.deepEqual(visitReportPlan(b,plan,{planRevisionId:null})?.goals,[]);assert.equal(visitReportPlan(b,plan,{planRevisionId:"missing"}),null);
 assert.equal(visitPreparationConfirmed(b,false),false);b.visit.currentPlanId="confirmed";assert.equal(visitPreparationConfirmed(b,false),true);assert.equal(visitPreparationConfirmed(b,true),false);
});
test("Shanghai wall time round-trips independently of browser timezone and rejects impossible dates",()=>{
 assert.equal(shanghaiInstant("2026-11-30T14:00"),"2026-11-30T06:00:00.000Z");assert.equal(shanghaiLocal("2026-11-30T06:00:00Z"),"2026-11-30T14:00");
 assert.equal(shanghaiInstant("2026-02-30T14:00"),null);assert.equal(shanghaiInstant("2026-11-30T25:00"),null);
});
