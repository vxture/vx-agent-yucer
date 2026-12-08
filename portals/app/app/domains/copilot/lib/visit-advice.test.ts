import { test } from "node:test";
import assert from "node:assert/strict";
import { unwrap } from "../../shared/result";
import { admitVisitAdvice, buildVisitAdviceQuestion, visitAdviceSnapshot, type VisitAdviceInput, type VisitPreparationAdvice, type VisitReviewAdvice } from "./visit-advice";

export function adviceInput(): VisitAdviceInput {
  return {
    workspaceId: "workspace", visitId: "visit", planRevision: 2, feedbackRevision: 3,
    account: { id: "account", name: "Customer", facts: [{ id: "account-fact", revision: "a1", text: "Customer operates a factory.", state: "known" }] },
    opportunities: [
      { id: "deal-a", accountId: "account", name: "Machine trial", facts: [{ id: "fact-a", revision: "a1", text: "Recorded budget CNY 50000, still unapproved.", state: "known" }] },
      { id: "deal-b", accountId: "account", name: "Knowledge assistant", facts: [{ id: "fact-b", revision: "b1", text: "Recorded budget USD 90000.", state: "known" }] },
    ],
    goals: [{ id: "goal-a", opportunityId: "deal-a", text: "Clarify trial scope", expectation: "mostly", expectedResult: "Trial scope and sample owner", evidenceState: "available" }],
    attendees: [{ id: "contact-a", name: "Buyer", facts: [] }],
    feedback: [{ id: "feedback-a", revision: "3", text: "Buyer confirmed the trial line and sample owner. Budget remains unapproved.", state: "known", opportunityIds: ["deal-a"], goalIds: ["goal-a"] }],
  };
}
function prepare(): VisitPreparationAdvice {
  return { schemaVersion: 1, capability: "account.visit.prepare", visitId: "visit", accountId: "account", planRevision: 2, feedbackRevision: 3,
    blocks: [{ id: "goal-preparation:goal-a", type: "goal-preparation", schemaVersion: 1, goalId: "goal-a", opportunityId: "deal-a", attendeeIds: ["contact-a"], focus: ["Clarify trial scope"], opening: "Please walk through the trial scope.", questions: ["Who will provide samples?"], prepare: ["Bring the trial checklist."], fallback: "Record unresolved items and agree how to follow up.", sources: [] }] };
}
function review(): VisitReviewAdvice {
  return { schemaVersion: 1, capability: "account.visit.review", visitId: "visit", accountId: "account", planRevision: 2, feedbackRevision: 3,
    blocks: [{ id: "goal-comparison:goal-a", type: "goal-comparison", schemaVersion: 1, goalId: "goal-a", opportunityId: "deal-a", actual: "mostly", summary: "Trial scope and sample owner were confirmed; budget is still unapproved.", evidence: [{ sourceId: "feedback-a", sourceRevision: "3", quote: "Buyer confirmed the trial line and sample owner." }] }],
    positive: [], gaps: [], mistakes: [], uncertain: [], actions: [] };
}
const acceptedPrepare = (answer: unknown, input = adviceInput()) => admitVisitAdvice(JSON.stringify(answer), input, "account.visit.prepare");
const acceptedReview = (answer: unknown, input = adviceInput()) => admitVisitAdvice(JSON.stringify(answer), input, "account.visit.review");

test("preparation and review have separate capabilities and typed non-executing blocks", () => {
  assert.equal(acceptedPrepare(prepare()).ok, true);
  assert.equal(acceptedReview(review()).ok, true);
  assert.equal(acceptedReview(prepare()).ok, false);
  const result = review();
  result.actions.push({ type: "internal-action-suggestion", goalId: "goal-a", opportunityId: "deal-a", text: "Confirm the sample handoff.", evidence: [] });
  assert.equal(acceptedReview(result).ok, true);
  assert.equal(acceptedReview({ ...result, execute: true }).ok, false);
});

test("the model sees only the explicit business projection, never extra private fields", () => {
  const input = { ...adviceInput(), privateChat: "DO_NOT_SEND_CHAT", memory: "DO_NOT_SEND_MEMORY" };
  const account = { ...input.account, privateCoach: "DO_NOT_SEND_COACH" };
  const prompt = unwrap(buildVisitAdviceQuestion({ ...input, account }, "account.visit.prepare"));
  assert.doesNotMatch(prompt, /DO_NOT_SEND/);
  assert.match(prompt, /BUSINESS_SNAPSHOT/);
  assert.match(prompt, /account\.visit\.prepare/);
  assert.equal(unwrap(visitAdviceSnapshot(input)).goals[0]!.evidenceState, "available");
});

test("malformed JSON, prose, code fences, unknown blocks and unknown fields fail closed", () => {
  for (const text of ["not JSON", "```json\n" + JSON.stringify(review()) + "\n```", "Advice: " + JSON.stringify(review()), JSON.stringify({ ...review(), score: 100 })]) assert.equal(admitVisitAdvice(text, adviceInput(), "account.visit.review").ok, false);
  const result = prepare();
  assert.equal(acceptedPrepare({ ...result, blocks: [{ ...result.blocks[0], type: "render-html", html: "<script/>" }] }).ok, false);
  assert.equal(acceptedPrepare({ ...result, blocks: [{ ...result.blocks[0], questions: [null] }] }).ok, false);
});

test("goal scope, stable block identity and complete goal coverage cannot be changed by the model", () => {
  const valid = prepare();
  for (const patch of [{ goalId: "unknown" }, { opportunityId: "deal-b" }, { id: "random-block" }, { attendeeIds: ["not-selected"] }]) assert.equal(acceptedPrepare({ ...valid, blocks: [{ ...valid.blocks[0], ...patch }] }).ok, false);
  assert.equal(acceptedPrepare({ ...valid, blocks: [] }).ok, false);
  assert.equal(acceptedPrepare({ ...valid, blocks: [...valid.blocks, ...valid.blocks] }).ok, false);
  assert.equal(acceptedPrepare({ ...valid, planRevision: 1 }).ok, false);
  assert.equal(acceptedPrepare({ ...valid, visitId: "other-visit" }).ok, false);
});

test("review quotes must match current real feedback and cannot cite a plan or another deal", () => {
  const valid = review();
  const original = valid.blocks[0]!.evidence[0]!;
  for (const patch of [{ quote: "Buyer approved the budget." }, { sourceId: "fact-a", quote: "Recorded budget CNY 50000, still unapproved." }, { sourceRevision: "2" }]) assert.equal(acceptedReview({ ...valid, blocks: [{ ...valid.blocks[0], evidence: [{ ...original, ...patch }] }] }).ok, false);
  const input = adviceInput();
  const wrongDeal = { ...input, feedback: [{ ...input.feedback[0]!, opportunityIds: ["deal-b"], goalIds: [] }] };
  assert.equal(acceptedReview(valid, wrongDeal).ok, false);
});

test("invented small money, cross-currency amounts, other-deal figures and probabilities are refused", () => {
  const valid = prepare();
  for (const text of ["Offer CNY 7.", "The budget is USD 50000.", "The budget is USD 90000.", "Win probability is 80%.", "Ask for https://invented.example/terms."]) assert.equal(acceptedPrepare({ ...valid, blocks: [{ ...valid.blocks[0], opening: text }] }).ok, false, text);
  assert.equal(acceptedPrepare({ ...valid, blocks: [{ ...valid.blocks[0], opening: "Recorded budget is CNY 50000; ask whether it is approved." }] }).ok, true);
});

test("desired numbers are not evidence of actual achievement", () => {
  const input = adviceInput();
  const goals = [{ ...input.goals[0]!, expectedResult: "Obtain CNY 70000 budget approval." }];
  const valid = review();
  assert.equal(acceptedReview({ ...valid, blocks: [{ ...valid.blocks[0], summary: "Buyer approved CNY 70000." }] }, { ...input, goals }).ok, false);
});

test("an unsplit multi-opportunity source requires a quote naming only the bound opportunity", () => {
  const input = adviceInput(), valid = review();
  const text = "Machine trial: buyer confirmed scope. Knowledge assistant: budget USD 90000 remains unknown.";
  const multi = { ...input, feedback: [{ ...input.feedback[0]!, text, opportunityIds: ["deal-a", "deal-b"] }] };
  const evidence = [{ sourceId: "feedback-a", sourceRevision: "3", quote: "Machine trial: buyer confirmed scope." }];
  assert.equal(acceptedReview({ ...valid, blocks: [{ ...valid.blocks[0], evidence }] }, multi).ok, true);
  for (const quote of ["Knowledge assistant: budget USD 90000 remains unknown.", text]) assert.equal(acceptedReview({ ...valid, blocks: [{ ...valid.blocks[0], evidence: [{ ...evidence[0], quote }] }] }, multi).ok, false);
  assert.equal(acceptedReview({ ...valid, blocks: [{ ...valid.blocks[0], evidence, summary: "Machine trial has budget USD 90000." }] }, multi).ok, false);
});

test("insufficient or conflicting evidence cannot be promoted to a definite actual result", () => {
  for (const evidenceState of ["insufficient", "conflicting"] as const) {
    const input = adviceInput();
    const goals = [{ ...input.goals[0]!, evidenceState }];
    assert.equal(acceptedReview(review(), { ...input, goals }).ok, false);
    const valid = review();
    valid.blocks[0]!.actual = "unknown";
    assert.equal(acceptedReview(valid, { ...input, goals }).ok, true);
  }
  const input = adviceInput();
  assert.equal(acceptedReview(review(), { ...input, feedback: input.feedback.map(row => ({ ...row, state: "unknown" as const })) }).ok, false);
  assert.equal(acceptedReview({ ...review(), blocks: [{ ...review().blocks[0], evidence: [] }] }).ok, false);
});

test("exploration has no achievement result or score", () => {
  const input = adviceInput();
  const goals = [{ ...input.goals[0]!, expectation: "explore" as const }];
  assert.equal(acceptedReview(review(), { ...input, goals }).ok, false);
  const valid = review(); valid.blocks[0]!.actual = "explored";
  assert.equal(acceptedReview(valid, { ...input, goals }).ok, true);
  assert.equal(acceptedReview({ ...valid, blocks: [{ ...valid.blocks[0], score: 0 }] }, { ...input, goals }).ok, false);
  assert.equal(acceptedReview({ ...valid, blocks: [{ ...valid.blocks[0], summary: "Score: 50000" }] }, { ...input, goals }).ok, false);
});

test("positive findings and mistakes need known feedback citations; uncertain and actions remain drafts", () => {
  const valid = review();
  const finding = { goalId: "goal-a", opportunityId: "deal-a", text: "The scope question produced a clear sample owner.", evidence: [] };
  for (const kind of ["positive", "mistakes"]) assert.equal(acceptedReview({ ...valid, [kind]: [finding] }).ok, false);
  assert.equal(acceptedReview({ ...valid, positive: [{ ...finding, evidence: valid.blocks[0]!.evidence }] }).ok, true);
  assert.equal(acceptedReview({ ...valid, uncertain: [finding] }).ok, true);
});
test("feedback-only reviews require substantive findings without inventing baseline goals or forced praise", () => {
 const input=adviceInput();input.planRevision=null;input.goals=[];input.feedback=input.feedback.map(row=>({...row,goalIds:[]}));
 const empty={...review(),planRevision:null,blocks:[]};
 const refused=acceptedReview(empty,input);
 assert.equal(refused.ok,false);
 if(!refused.ok)assert.equal(refused.violations[0]!.code,"visit_advice_empty_review");
 const feedback=input.feedback[0]!;
 const findings={...empty,uncertain:[{goalId:null,opportunityId:"deal-a",text:"Budget approval remains unresolved.",evidence:[{sourceId:feedback.id,sourceRevision:feedback.revision,quote:feedback.text}]}]};
 assert.equal(acceptedReview(findings,input).ok,true);
 assert.deepEqual(findings.positive,[]);assert.deepEqual(findings.mistakes,[]);
 assert.equal(acceptedReview({...findings,uncertain:[{...findings.uncertain[0],goalId:"goal-a"}]},input).ok,false);
 assert.match(unwrap(buildVisitAdviceQuestion(input,"account.visit.review")),/without baseline goals must still analyze the actual feedback/);
});

test("unprepared visits do not acquire a retrospective baseline", () => {
  const input = { ...adviceInput(), planRevision: null, goals: [], feedback: adviceInput().feedback.map(row => ({ ...row, goalIds: [] })) };
  const answer = { ...review(), planRevision: null, blocks: [], uncertain: [{goalId:null,opportunityId:"deal-a",text:"Budget approval remains unresolved.",evidence:review().blocks[0]!.evidence}] };
  assert.equal(acceptedReview(answer, input).ok, true);
  assert.equal(acceptedReview({ ...answer, blocks: review().blocks }, input).ok, false);
  assert.equal(buildVisitAdviceQuestion({ ...input, goals: adviceInput().goals }, "account.visit.review").ok, false);
});

test("invalid and oversized source projections fail without silent truncation", () => {
  assert.equal(visitAdviceSnapshot(null).ok, false);
  assert.equal(visitAdviceSnapshot({ ...adviceInput(), opportunities: [{ ...adviceInput().opportunities[0], accountId: "other-account" }] }).ok, false);
  const input = adviceInput();
  assert.equal(visitAdviceSnapshot({ ...input, goals: [...input.goals, ...input.goals] }).ok, false);
  assert.equal(visitAdviceSnapshot({ ...input, account: { ...input.account, facts: [{ ...input.account.facts[0], text: "x".repeat(8001) }] } }).ok, false);
  assert.equal(admitVisitAdvice("x".repeat(48001), input, "account.visit.review").ok, false);
});
