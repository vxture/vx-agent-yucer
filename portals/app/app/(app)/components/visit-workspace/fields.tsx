"use client";
import type { VisitGoal } from "../../../domains/account/lib/visit";
import { VisitDateTime as DateTimeField,VisitGoalCard as GoalCard } from "../visit-ui/fields";
import type { VisitOptions } from "./contract";
import { V,EXPECTATIONS } from "./copy";
export function VisitDateTime({value,disabled,onChange,label=V.when}:{readonly value:string;readonly disabled:boolean;readonly onChange:(value:string)=>void;readonly label?:string}) {
 return <DateTimeField value={value} disabled={disabled} onChange={onChange} label={label}/>;
}
export function VisitGoalCard({goal,index,options,disabled,onChange,onRemove}:{readonly goal:VisitGoal;readonly index:number;readonly options:VisitOptions;readonly disabled:boolean;readonly onChange:(change:Partial<VisitGoal>)=>void;readonly onRemove:()=>void}) {
 return <GoalCard goal={goal} index={index} opportunities={options.opportunities} disabled={disabled} onChange={onChange} onRemove={onRemove}
  expectations={EXPECTATIONS.map(value=>({value,label:V[value]}))} descriptionLimit={1000} resultLimit={2000}
  labels={{goal:V.goal,remove:V.remove,description:V.description,goalPlaceholder:V.goalPlaceholder,project:V.project,noProject:V.noProject,expectation:V.expectation,expected:V.expected,resultPlaceholder:V.resultPlaceholder,colon:":"}}/>;
}
