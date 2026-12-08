import { test } from "node:test";
import assert from "node:assert/strict";
import { VisitTransport } from "./client";
test("lost create responses and successful repeated publication commands reuse one exact request identity",async()=>{
 const bodies:Record<string,unknown>[]=[];let lose=true;
 const transport=new VisitTransport(async(_url,init)=>{bodies.push(JSON.parse(String(init?.body)));if(lose){lose=false;throw Error("connection lost after commit");}return Response.json({ok:true});});
 const create={accountId:"account",subject:"Meeting",plan:{goals:[]}};
 await assert.rejects(transport.mutation("/api/visits","create",create),/connection lost/);
 await transport.mutation("/api/visits","create",create);assert.deepEqual(bodies[0],bodies[1]);
 await transport.mutation("/api/visits/v/advice","publish",{reportId:"r",blockIds:["a"],targetOpportunityId:null});
 await transport.mutation("/api/visits/v/advice","publish",{targetOpportunityId:null,blockIds:["a"],reportId:"r"});
 assert.deepEqual(bodies[2],bodies[3],"success does not mint another publication identity");
 assert.notEqual(bodies[0].requestId,(bodies[2].input as Record<string,unknown>).requestId);
});
test("changing a command version creates a separate request; retrying retains the chosen actual time",async()=>{
 const bodies:{input:Record<string,unknown>}[]=[];
 const transport=new VisitTransport(async(_url,init)=>{bodies.push(JSON.parse(String(init?.body)));return Response.json({});});
 const input={revision:4,actionId:"a",result:"Completed",occurredAt:"2026-11-30T06:00:00Z"};
 await transport.mutation("/api/visits/v","recordActionResult",input);await transport.mutation("/api/visits/v","recordActionResult",input);
 await transport.mutation("/api/visits/v","recordActionResult",{...input,revision:5});
 assert.equal(bodies[0].input.requestId,bodies[1].input.requestId);assert.equal(bodies[0].input.occurredAt,bodies[1].input.occurredAt);
 assert.notEqual(bodies[0].input.requestId,bodies[2].input.requestId);
});
test("transport enforces UTF-8 bytes before sending and preserves consumable error codes",async()=>{
 let calls=0;const transport=new VisitTransport(async()=>{calls++;return Response.json({code:"VISIT_VISIT_CONFLICT",message:"log only",retryable:false},{status:409});});
 await assert.rejects(transport.mutation("/api/visits","create",{subject:"\u5b57".repeat(11000)}),/VISIT_BODY_TOO_LARGE/);assert.equal(calls,0);
 await assert.rejects(transport.request("/api/visits/v"),/VISIT_VISIT_CONFLICT/);assert.equal(calls,1);
});
test("failed requests expose only bounded diagnostic codes and status without member data",async()=>{
 const warnings:unknown[][]=[];const original=console.warn;console.warn=(...values:unknown[])=>{warnings.push(values);};
 try {
  for(const code of ["VISIT_VISIT_ADVICE_INVALID_CITATION","SECRET_BODY_TOKEN"]) {
   const transport=new VisitTransport(async()=>Response.json({code,message:"PRIVATE_NOTE_SECRET",field:"PRIVATE_FIELD_SECRET",token:"PRIVATE_TOKEN_SECRET"},{status:400}));
   await assert.rejects(transport.request("/api/visits/PRIVATE_ID/advice",{note:"PRIVATE_REQUEST_SECRET"}));
  }
  assert.deepEqual(warnings,[
   ["[visit-request]",{status:400,code:"VISIT_VISIT_ADVICE_INVALID_CITATION"}],
   ["[visit-request]",{status:400,code:"unknown"}],
  ]);
  assert.doesNotMatch(JSON.stringify(warnings),/PRIVATE_|SECRET_/);
 } finally {console.warn=original;}
});
