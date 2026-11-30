import { test } from "node:test";
import assert from "node:assert/strict";
import { EXPECTATIONS,GOAL_PRESETS,GOAL_GUIDES,MATERIALS } from "./visit-design-data";
import { VISIT_BLOCKS,preparationBlocks,REVIEW_DEMONSTRATIONS } from "./visit-workboard-template";

test("preview cases retain distinct goals, independent opportunity scopes and explicit unknown outcomes",()=>{
 assert.deepEqual(Object.values(GOAL_PRESETS).map(goals=>goals.length),[2,3,2]);
 const goals=Object.values(GOAL_PRESETS).flat();assert.equal(new Set(goals.map(goal=>goal.id)).size,7);
 assert.deepEqual(Object.keys(GOAL_GUIDES).sort((a,b)=>a.localeCompare(b)),goals.map(goal=>goal.id).sort((a,b)=>a.localeCompare(b)));
 for(const goal of goals){assert.ok(goal.text&&goal.expectedResult);assert.equal(GOAL_GUIDES[goal.id].focus.length,2);}
 assert.equal(GOAL_PRESETS.multi.find(goal=>goal.id==="multi_boundary")?.opportunityId,"B");
 assert.equal(GOAL_PRESETS.multi.find(goal=>goal.id==="multi_budget")?.expectation,"explore");
 assert.equal(GOAL_GUIDES.multi_budget.outcome,"unknown");assert.ok(GOAL_PRESETS.customer.every(goal=>goal.opportunityId===""));
 assert.deepEqual(Object.values(MATERIALS).map(rows=>rows.length),[2,3,2]);
 assert.deepEqual(EXPECTATIONS.map(row=>row.value),["full","mostly","partial","explore"]);
});
test("preview templates retain versioned identities and explicit presentation commands",()=>{
 for(const [id,block] of Object.entries(VISIT_BLOCKS)){assert.equal(block.id,id);assert.equal(block.kind,id);assert.equal(block.templateVersion,1);}
 assert.equal(VISIT_BLOCKS.feedback.source,"confirmed-feedback");assert.equal(VISIT_BLOCKS.goals.source,"visit-draft");
 assert.deepEqual(preparationBlocks("goals").map(block=>block.id),["arrangement","goals"]);
 assert.deepEqual(preparationBlocks("talk").map(block=>block.id),["goal-preparation"]);
 assert.deepEqual(REVIEW_DEMONSTRATIONS.map(command=>command.focus),["all","goals","talk","materials"]);
 assert.ok(REVIEW_DEMONSTRATIONS.every(command=>command.step==="prepare"));
});
