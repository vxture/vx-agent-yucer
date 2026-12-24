import { test } from "node:test";
import assert from "node:assert/strict";
import { emptyProjectCreation, isProjectCreation, projectDraftFromInput, projectSuggestionPatch, mergeProjectSuggestions } from "./project-creation";
const choices={accounts:[{id:"a",name:"\u7532\u516c\u53f8"},{id:"b",name:"\u4e59\u516c\u53f8"}],opportunities:[{id:"o",name:"\u5de1\u68c0",accountId:"a"}],members:[{sub:"one",name:"\u7ecf\u7406\u7532"}]};
test("literal project fields fill immediately with normalized supplied facts and unknowns empty",()=>{
 const local=projectDraftFromInput("\u8bf7\u65b0\u589e\u4ea4\u4ed8\u9879\u76ee\uff1b\u5ba2\u6237\uff1a\u7532\u516c\u53f8\uff1b\u7f16\u53f7\uff1aP-01\uff1b\u540d\u79f0\uff1a\u5de1\u68c0\u4e0a\u7ebf\uff1b\u7c7b\u578b\uff1a\u8ba2\u9605\uff1b\u91d1\u989d\uff1a2\u4e07\uff1b\u7ed3\u675f\u65e5\u671f\uff1a2027\u5e741\u67082\u65e5\uff1b\u7ecf\u7406\uff1a\u7ecf\u7406\u7532");
 assert.equal(local.literalOnly,true);assert.equal(local.patch.engagementType,"subscription");assert.equal(local.patch.contractAmount,"20000");assert.equal(local.patch.endsAt,"2027-01-02");
 const merged=mergeProjectSuggestions(emptyProjectCreation,local.patch,new Set(),choices);assert.equal(merged.accountId,"a");assert.equal(merged.managerSub,"one");assert.equal(merged.opportunityId,"");
});
test("name-only and unknown optional details remain editable without a guessed delivery type",()=>{
 assert.deepEqual(projectDraftFromInput("\u65b0\u589e\u9879\u76ee\u5de1\u68c0\u4e0a\u7ebf").patch,{name:"\u5de1\u68c0\u4e0a\u7ebf"});assert.equal(projectDraftFromInput("\u65b0\u589e\u9879\u76ee").literalOnly,true);assert.equal(emptyProjectCreation.engagementType,"");
 const p=projectDraftFromInput("\u540d\u79f0\uff1a\u9879\u76ee\uff1b\u91d1\u989d\uff1a\u5f85\u5b9a\uff1b\u7ed3\u675f\u65e5\u671f\uff1a\u660e\u5e74\uff1b\u7c7b\u578b\uff1a\u672a\u77e5");assert.deepEqual(p.patch,{name:"\u9879\u76ee"});assert.equal(p.literalOnly,true);
});
test("names resolve only uniquely; deal must belong to customer; manual edits and clears win",()=>{
 let v=mergeProjectSuggestions(emptyProjectCreation,{companyName:"\u7532\u516c\u53f8",opportunityName:"\u5de1\u68c0",managerName:"\u7ecf\u7406\u7532",accountId:"injected"},new Set(),choices);assert.equal(v.accountId,"a");assert.equal(v.opportunityId,"o");
 v={...v,name:"\u4eba\u5de5",contractAmount:"",managerSub:"",managerName:""};const next=mergeProjectSuggestions(v,{name:"\u8fdf\u5230",companyName:"\u4e59\u516c\u53f8",contractAmount:"900",managerName:"\u7ecf\u7406\u7532"},new Set(["name","accountId","contractAmount","managerSub"]),choices);assert.deepEqual(next,v);
 const d=mergeProjectSuggestions(v,{companyName:"\u4e59\u516c\u53f8",opportunityName:"\u5de1\u68c0"},new Set(),choices);assert.equal(d.accountId,"b");assert.equal(d.opportunityId,"");
 assert.deepEqual(mergeProjectSuggestions(v,{companyName:"\u4e59\u516c\u53f8",opportunityName:"other"},new Set(["opportunityId"]),choices),v);
 assert.equal(mergeProjectSuggestions(emptyProjectCreation,{managerName:"\u7ecf\u7406\u7532"},new Set(),{...choices,members:[...choices.members,{sub:"two",name:"\u7ecf\u7406\u7532"}]}).managerSub,"");
});
test("one extraction accepts only literal strings and cannot invent state, IDs or dates",()=>{
 const source="\u5de1\u68c0\u9879\u76ee\u4e3a\u8ba2\u9605\u670d\u52a1\uff0c\u91d1\u989d2\u4e07\uff0c\u9879\u76ee\u7ecf\u7406\u7ecf\u7406\u7532";
 assert.deepEqual(projectSuggestionPatch(JSON.stringify({fields:{name:"\u5de1\u68c0\u9879\u76ee",engagementType:"\u8ba2\u9605\u670d\u52a1",contractAmount:"2\u4e07",managerName:"\u7ecf\u7406\u7532",endsAt:"2027-01-01",status:"active",accountId:"bad"}}),source),{name:"\u5de1\u68c0\u9879\u76ee",contractAmount:"20000",managerName:"\u7ecf\u7406\u7532",engagementType:"subscription"});
 assert.deepEqual(projectSuggestionPatch('{"fields":{"managerName":"\u7ecf\u7406\u7532"}}',source,["managerSub"]),{});
});
test("explicit project creation excludes questions, negation, batches and milestone planning",()=>{
 for(const t of ["\u65b0\u589e\u9879\u76ee","\u767b\u8bb0\u4e00\u4e2a\u4ea4\u4ed8\u9879\u76ee","create a delivery project"])assert.equal(isProjectCreation(t),true,t);
 for(const t of ["\u4e0d\u8981\u65b0\u589e\u9879\u76ee","\u5982\u4f55\u521b\u5efa\u9879\u76ee","\u6279\u91cf\u65b0\u589e\u9879\u76ee","\u521b\u5efa\u91cc\u7a0b\u7891","\u5206\u6790\u4ea4\u4ed8\u9879\u76ee\u98ce\u9669","\u65b0\u5efa\u5408\u540c"])assert.equal(isProjectCreation(t),false,t);
});
