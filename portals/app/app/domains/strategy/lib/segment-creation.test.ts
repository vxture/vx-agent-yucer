import { test } from "node:test";
import assert from "node:assert/strict";
import { isSegmentCreation,segmentDraftFromInput,segmentSuggestionPatch,mergeSegmentSuggestions,hasUnmatchedSegmentChoices } from "./segment-creation";
import { segmentFillValues } from "./segment-draft";
const empty=segmentFillValues("",{industries:[],regions:[]}),vocab={industries:["\u96f6\u552e"],regions:["\u4e1c\u90e8"],sizes:["\u4e2d\u578b"],products:[],solutions:[]};
test("single segment intent excludes questions, negation and bulk",()=>{
 for(const v of ["\u65b0\u589e\u7ec6\u5206\u5e02\u573a","\u5e2e\u6211\u521b\u5efa\u4e00\u4e2a\u7ec6\u5206\u5e02\u573a\uff1b\u540d\u79f0\uff1a\u8fde\u9501\u96f6\u552e","Add a market segment"])assert.equal(isSegmentCreation(v),true,v);
 for(const v of ["\u4e0d\u8981\u521b\u5efa\u7ec6\u5206\u5e02\u573a","\u5982\u4f55\u65b0\u5efa\u7ec6\u5206\u5e02\u573a","\u6279\u91cf\u65b0\u589e\u7ec6\u5206\u5e02\u573a","\u7814\u7a76\u96f6\u552e\u5e02\u573a","\u6dfb\u52a0\u5ba2\u6237"])assert.equal(isSegmentCreation(v),false,v);
});
test("literal facts and bare intent are immediate; unknown choices and long input stay correctable",()=>{
 const r=segmentDraftFromInput("\u65b0\u589e\u7ec6\u5206\u5e02\u573a\uff1b\u540d\u79f0\uff1a\u8fde\u9501\u96f6\u552e\uff1b\u884c\u4e1a\uff1a\u96f6\u552e\uff1b\u9500\u552e\u533a\u57df\uff1a\u4e1c\u90e8\uff1b\u5171\u6027\u9700\u6c42\uff1a\u51cf\u5c11\u91cd\u590d\u5f55\u5165");assert.equal(r.literalOnly,true);assert.equal(r.patch.name,"\u8fde\u9501\u96f6\u552e");assert.deepEqual(r.patch.industries,["\u96f6\u552e"]);assert.deepEqual(r.patch.regions,["\u4e1c\u90e8"]);assert.equal(r.patch.needSummary,"\u51cf\u5c11\u91cd\u590d\u5f55\u5165");
 assert.equal(segmentDraftFromInput("\u65b0\u589e\u7ec6\u5206\u5e02\u573a").literalOnly,true);const long="\u540d".repeat(65);assert.equal(segmentDraftFromInput("\u540d\u79f0\uff1a"+long).patch.name,long);
 assert.equal(hasUnmatchedSegmentChoices({regions:["\u9655\u897f\u7701"]},vocab),true);assert.deepEqual(mergeSegmentSuggestions(empty,{regions:["\u9655\u897f\u7701"]},new Set(),vocab).regions,[]);
});
test("extraction cannot invent facts or IDs and delayed output cannot replace manual blanks",()=>{
 const patch=segmentSuggestionPatch(JSON.stringify({fields:{name:"\u8fde\u9501\u96f6\u552e\u5ba2\u6237",needSummary:"\u51cf\u5c11\u91cd\u590d\u5f55\u5165",industries:["\u96f6\u552e","\u5236\u9020"],regions:["\u4e1c\u90e8"],productIds:["forged"],entryBarrier:"\u6a21\u578b\u7f16\u9020"}}),"\u8fde\u9501\u96f6\u552e\u5ba2\u6237\u9700\u8981\u51cf\u5c11\u91cd\u590d\u5f55\u5165\uff0c\u884c\u4e1a\u96f6\u552e\uff0c\u9500\u552e\u533a\u57df\u4e1c\u90e8",["name"]);
 assert.equal(patch.name,undefined);assert.equal(patch.needSummary,"\u51cf\u5c11\u91cd\u590d\u5f55\u5165");assert.deepEqual(patch.industries,["\u96f6\u552e"]);assert.equal(patch.productIds,undefined);assert.equal(patch.entryBarrier,undefined);
 const r=mergeSegmentSuggestions({...empty,name:"\u624b\u6539",needSummary:""},{name:"\u65e7\u7ed3\u679c",needSummary:"\u65e7\u6458\u8981",regions:["\u4e1c\u90e8"]},new Set(["name","needSummary"]),vocab);assert.equal(r.name,"\u624b\u6539");assert.equal(r.needSummary,"");assert.deepEqual(r.regions,["\u4e1c\u90e8"]);
});
