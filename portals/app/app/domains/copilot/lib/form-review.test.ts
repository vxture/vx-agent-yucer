import assert from "node:assert/strict";
import {test} from "node:test";
import {fieldPatch,pathValue,readableText,reviewValue,REVIEW_FIELDS,reviewFieldsFor,formReviewTitle,readableBusinessNumber} from "./form-review";
import {mergeForm,fieldsFor} from "./business-form";
const id="a0000000-0000-4000-a000-000000000001";
const missing="Needs review",labels={[id]:"Medium business",active:"Active"};
const copy={empty:"To supplement",unavailable:missing,yes:"Yes",no:"No",entries:"Details"};
test("visible reference text resolves names, suppresses unknown IDs and keeps canonical values unchanged",()=>{
  const form=mergeForm(null,"account",null,{name:"Customer",customerSizeId:id});
  assert.equal(reviewValue(form.fields.customerSizeId,labels,copy,0,"customerSizeId"),"Medium business");
  assert.equal(form.fields.customerSizeId,id);
  assert.equal(readableText(`Size ${id.toUpperCase()}`,labels,missing),"Size Medium business");
  assert.equal(readableText(`Not loaded: ${id}`,{},missing),"Not loaded: Needs review");
  assert.equal(reviewValue("unknown-member",{},copy,0,"ownerSub"),missing);
});
test("nested relation arrays are readable without raw JSON or UUIDs",()=>{
  const result=reviewValue([{productId:id,quantity:2,optional:false,note:null},{accountId:"b0000000-0000-4000-a000-000000000002"}],labels,copy);
  assert.match(result,/Medium business/);assert.match(result,/2/);assert.match(result,/No/);
  assert.doesNotMatch(result,/[{}]|[a-f0-9]{8}-[a-f0-9-]{27}/i);
  assert.equal(reviewValue([],labels,copy),copy.empty);
  assert.equal(reviewValue(undefined,labels,copy),copy.empty);
  assert.equal(reviewValue("active",labels,copy),"Active");
});
test("compact fields preserve the native nested aggregate and manual-edit protection",()=>{
  const previous=mergeForm(null,"segment",null,{name:"Market",criteria:{needSummary:"Existing",customerNeed:"Keep"}});
  const human=mergeForm(previous,"segment",null,fieldPatch("criteria.needSummary","Human"),true);
  assert.equal(pathValue(human.fields,"criteria.customerNeed"),"Keep");
  assert.equal(pathValue(mergeForm(human,"segment",null,{criteria:{needSummary:"Model"}}).fields,"criteria.needSummary"),"Human");
  for(const [module,fields] of Object.entries(REVIEW_FIELDS))for(const field of fields){
    if(["opportunity","visit","contract","project","instalment"].includes(module))continue;
    assert.doesNotThrow(()=>fieldsFor(module as keyof typeof REVIEW_FIELDS,fieldPatch(field.path,field.kind==="number"?2026:field.kind==="select"?(({tier:"standard",status:module==="execution"?"pending":"active",actionType:"outreach",novelty:"existing"} as Record<string,string>)[field.path]??null):"")));
  }
});
test("review of an existing customer exposes only editable basics and keeps create-only decisions out",()=>{
  const edit=mergeForm(null,"account",id,{name:"Customer revised"});
  assert.ok(!reviewFieldsFor(edit).some(field=>["tier","plan","parentId","childLinks"].includes(field.path)));
  assert.ok(reviewFieldsFor(mergeForm(null,"account",null,{name:"New customer"})).some(field=>field.path==="tier"));
});
test("opportunity reviews keep one immutable action and the fields belonging to that action",()=>{
  const cases=[
    {action:"edit",name:"Updated project",amount:800},
    {action:"advance",to:"negotiation",reason:"Customer confirmed scope"},
    {action:"commitment",statement:"Send the sample",direction:"we_owe",dueAt:"2026-12-08"},
  ];
  for(const fields of cases){
    const form=mergeForm(null,"opportunity",id,fields);
    const review=reviewFieldsFor(form);
    assert.equal(review.find(field=>field.path==="action")?.kind,"fixed");
    assert.equal(review.some(field=>field.path==="amount"),fields.action==="edit");
    assert.equal(review.some(field=>field.path==="to"),fields.action==="advance");
    assert.equal(review.some(field=>field.path==="statement"),fields.action==="commitment");
    assert.throws(()=>mergeForm(form,"opportunity",id,{action:fields.action==="edit"?"advance":"edit"},true),/form_action_changed/);
  }
});
test("action titles resolve the exact target's authorized name and never display its identifier",()=>{
  const form=mergeForm(null,"opportunity",id,{action:"advance",to:"negotiation"});
  assert.equal(formReviewTitle(form,{[id]:"Equipment pilot"},"Opportunity"),"Equipment pilot");
  assert.equal(formReviewTitle(form,{},"Opportunity"),"Opportunity");
  assert.equal(reviewValue("negotiation",{negotiation:"Negotiation"},copy,0,"to"),"Negotiation");
});
test("payment transition reviews clear settlement-only fields when a person chooses a different legal state",()=>{
  const form=mergeForm(null,"instalment",id,{action:"transition",to:"settled",actualAmount:500,at:"2026-12-06"});
  const changed=mergeForm(form,"instalment",id,{to:"invoiced"},true);
  assert.equal(changed.fields.actualAmount,undefined);assert.equal(changed.fields.at,undefined);
  assert.ok(!reviewFieldsFor(changed).some(field=>["actualAmount","at"].includes(field.path)));
});


test("generated record codes and model request hashes do not appear as business text", () => {
  for (const value of ["VIS-"+"a1".repeat(16), "CAMP-"+"B2".repeat(16), "a1".repeat(32), id]) {
    assert.equal(readableBusinessNumber(value), "");
    assert.doesNotMatch(readableText(value), /[a-f0-9]{32}|[a-f0-9]{8}-[a-f0-9-]{27}/i);
  }
  for (const value of ["ACC-0044", "OPP-00047", "HT-QA-20261230", "91610131634021401M"]) {
    assert.equal(readableText(value), value); assert.equal(readableBusinessNumber(value), value);
  }
});
