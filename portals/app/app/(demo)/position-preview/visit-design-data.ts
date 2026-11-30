// PO-00 design fixtures only. Production atoms never import these values.
import data from "./visit-design-fixtures.json";
export type GoalExpectation = "full" | "mostly" | "partial" | "explore";
export type VisitGoal = { id:string; text:string; opportunityId:string; expectation:GoalExpectation; expectedResult:string };
export type GoalGuide = { focus:string[]; opening:string; questions:string[]; prepare:string[]; fallback:string; outcome:"full"|"mostly"|"partial"|"unknown"; evidence:string };
export type SuggestedMaterial = { title:string; summary:string; kind:string; readTime:string; opportunityId?:string };
export const DEFAULT_EXPECTATION:GoalExpectation="mostly";
const SCENARIOS=["single","multi","customer"] as const;
type Scenario=typeof SCENARIOS[number];
function expectation(value:string):GoalExpectation {
 if(value==="full"||value==="mostly"||value==="partial"||value==="explore")return value;
 throw Error("unknown preview expectation");
}
function outcome(value:string):GoalGuide["outcome"] {
 if(value==="unknown"||value==="full"||value==="mostly"||value==="partial")return value;
 throw Error("unknown preview outcome");
}
function scenarios<T,R>(source:Record<Scenario,T[]>,read:(value:T)=>R):Record<Scenario,R[]> {
 return Object.fromEntries(SCENARIOS.map(key=>[key,source[key].map(read)])) as Record<Scenario,R[]>;
}
export const EXPECTATIONS:readonly {value:GoalExpectation;label:string;description:string}[]=data.expectations.map(row=>({...row,value:expectation(row.value)}));
export const GOAL_PRESETS=scenarios(data.goalPresets,row=>({...row,expectation:expectation(row.expectation)}));
export const GOAL_GUIDES:Record<string,GoalGuide>=Object.fromEntries(Object.entries(data.goalGuides).map(([id,row])=>[id,{...row,outcome:outcome(row.outcome)}]));
export const MATERIALS:Record<Scenario,SuggestedMaterial[]>=scenarios(data.materials,row=>({...row}));
