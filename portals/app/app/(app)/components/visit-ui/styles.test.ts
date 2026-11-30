import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeVisitStyles } from "./styles";
test("shared visit atoms retain local CSS-module scopes for reviewed product and preview framing",()=>{
 const result=mergeVisitStyles({content:"shared-content",goalCard:"shared-goal"},{content:"product-content",shell:"product-shell"});
 assert.equal(result.content,"shared-content product-content");
 assert.equal(result.goalCard,"shared-goal");assert.equal(result.shell,"product-shell");
});
