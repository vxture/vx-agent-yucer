import test from "node:test";
import assert from "node:assert/strict";
import type { VisitBundle } from "../visit-store";
import type { VisitAdviceReportView } from "../../copilot/visit-advice-store";
import { visitMarkdown } from "./visit-export";
test("formal export uses the report's frozen plan and selected citations, never later goals or private chat",()=>{
 const content={schemaVersion:1,opportunityIds:[],attendees:[],goals:[{id:"g1",text:"Original goal",opportunityId:null,expectation:"explore",expectedResult:"Discover decision path"}],plannedAt:"2026-12-02T06:00:00.000Z",timeZone:"Asia/Shanghai",durationMinutes:60,mode:"solo",partners:[],location:null};
 const bundle={visit:{subject:"Business visit",visitNo:"VIS-1",revision:8,currentPlanId:"later",confirmedPlanId:"later"},plans:[{id:"frozen",content},{id:"later",content:{...content,goals:[{...content.goals[0],text:"AFTER_VISIT_EDIT"}]}}],feedback:[],actions:[],privateChat:"PRIVATE_TEXT",notes:"PRIVATE_NOTE"} as unknown as VisitBundle;
 const report={id:"r1",planRevisionId:"frozen",current:false,sourceFingerprint:"fingerprint",content:{capability:"account.visit.review",blocks:[{id:"b1",goalId:"g1",actual:"explored",summary:"Approval path still needs checking",evidence:[{sourceId:"f1",sourceRevision:"2",quote:"Needs manager approval"}]}],positive:[],gaps:[],mistakes:[],uncertain:[],actions:[]}} as unknown as VisitAdviceReportView;
 const md=visitMarkdown(bundle,report);
 assert.match(md,/Original goal/);assert.match(md,/Needs manager approval/);assert.match(md,/f1 \/ 2/);assert.match(md,/fingerprint/);
 assert.ok(!md.includes("AFTER_VISIT_EDIT"));assert.ok(!md.includes("PRIVATE_TEXT"));assert.ok(!md.includes("PRIVATE_NOTE"));
 assert.ok(md.includes("\u5386\u53f2\u7248\u672c"));assert.ok(md.includes("\u5148\u63a2\u7d22"));
});
test("plain preparation export has no invented analysis or feedback",()=>{
 const bundle={visit:{subject:"Visit",visitNo:"VIS-2",revision:1,currentPlanId:null,confirmedPlanId:null},plans:[],feedback:[{interaction:{rawNote:"Feedback not requested in this preparation"}}],actions:[]} as unknown as VisitBundle;
 const md=visitMarkdown(bundle);assert.ok(!md.includes("Feedback not requested"));assert.ok(!md.includes("\u5b9e\u9645\u7ed3\u679c"));
});

test("a review without a pre-visit baseline never exports a later confirmed or draft goal",()=>{
 const bundle={visit:{subject:"Historical visit",visitNo:"VIS-3",revision:6,currentPlanId:"draft",confirmedPlanId:"late"},plans:[{id:"late",content:{goals:[{id:"g",text:"LATE_CONFIRMED_GOAL",expectation:"full",expectedResult:"UNADOPTED_RESULT"}],plannedAt:"LATE_TIME",timeZone:"Asia/Shanghai",durationMinutes:60}},{id:"draft",content:{goals:[{id:"d",text:"NEW_DRAFT_GOAL",expectation:"mostly",expectedResult:"NOT_ORIGINAL"}]}}],feedback:[],actions:[]} as unknown as VisitBundle;
 const report={id:"r3",planRevisionId:null,current:true,sourceFingerprint:"fingerprint",content:{capability:"account.visit.review",blocks:[],positive:[{text:"Evidence-based actual finding",evidence:[]}],gaps:[],mistakes:[],uncertain:[],actions:[]}} as unknown as VisitAdviceReportView;
 const md=visitMarkdown(bundle,report);assert.match(md,/Evidence-based actual finding/);assert.doesNotMatch(md,/LATE_CONFIRMED_GOAL|UNADOPTED_RESULT|LATE_TIME|NEW_DRAFT_GOAL|NOT_ORIGINAL/);
});
