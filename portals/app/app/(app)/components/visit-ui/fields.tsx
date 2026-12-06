"use client";
import { OPPORTUNITY_ICON } from "../../lib/business-icons";
import { Button,DatePicker,Icon,Input,Label,NativeSelect,Textarea } from "@vxture/design-ui";
import { CellSignalFullIcon,CellSignalMediumIcon,CellSignalLowIcon,CompassIcon } from "@phosphor-icons/react";
import styles from "./preparation.module.css";

export function VisitDateTime({value,disabled,onChange,label,datePlaceholder=label}:{
 readonly value:string;readonly disabled:boolean;readonly onChange:(value:string)=>void;readonly label:string;readonly datePlaceholder?:string;
}) {
 const [day,clock]=value.split("T");const date=day?new Date(`${day}T12:00:00`):undefined;
 return <div className={styles.visitWhen} role="group" aria-label={label}>
  <DatePicker className={styles.visitDate} value={date} disabled={disabled} placeholder={datePlaceholder}
   onValueChange={next=>onChange(next?`${next.getFullYear()}-${String(next.getMonth()+1).padStart(2,"0")}-${String(next.getDate()).padStart(2,"0")}T${clock||"14:00"}`:"")}/>
  <Input type="time" aria-label={label} className={styles.visitClock} disabled={disabled} value={clock||""}
   onChange={e=>onChange(day&&e.target.value?`${day}T${e.target.value}`:"")}/>
 </div>;
}
export type GoalExpectation="full"|"mostly"|"partial"|"explore";
export interface GoalValue {id:string;text:string;opportunityId:string|null;expectation:GoalExpectation;expectedResult:string}
export interface GoalCardLabels {goal:string;remove:string;description:string;goalPlaceholder:string;project:string;noProject:string;expectation:string;expected:string;resultPlaceholder:string;colon:string}
export function VisitGoalCard({goal,index,opportunities,expectations,labels,disabled,onChange,onRemove,descriptionLimit,resultLimit}:{
 readonly goal:GoalValue;readonly index:number;readonly opportunities:readonly {id:string;name:string}[];
 readonly expectations:readonly {value:GoalExpectation;label:string;description?:string}[];
 readonly labels:GoalCardLabels;readonly disabled:boolean;readonly onChange:(change:Partial<GoalValue>)=>void;readonly onRemove:()=>void;
 readonly descriptionLimit?:number;readonly resultLimit?:number;
}) {
 const id=`visit-goal-${goal.id}`;const Graphic={full:CellSignalFullIcon,mostly:CellSignalMediumIcon,partial:CellSignalLowIcon,explore:CompassIcon}[goal.expectation];
 const detail=expectations.find(e=>e.value===goal.expectation)?.description;
 return <article className={styles.goalCard} data-visit-goal={goal.id} aria-label={`${labels.goal} ${index+1}`}>
  <header className={styles.goalCardHeader}><h3>{labels.goal}<span>{String(index+1).padStart(2,"0")}</span></h3>
   <Button size="icon-md" variant="ghost" disabled={disabled} aria-label={`${labels.remove} ${index+1}`} onClick={onRemove}><Icon name="x" size="xs"/></Button></header>
  <div className={styles.goalDescriptionRow}>
   <Label htmlFor={id} className={styles.goalFieldLabel}><Icon name="list-checks" size="sm" aria-hidden="true"/><span>{labels.description}{labels.colon}</span></Label>
   <Textarea id={id} aria-label={`${labels.description} ${index+1}`} className={styles.goalText} rows={1} maxLength={descriptionLimit} value={goal.text} placeholder={labels.goalPlaceholder} disabled={disabled} onChange={e=>onChange({text:e.target.value})}/>
   <div className={`${styles.goalProject} ${styles.iconSelect}`}><Icon name={OPPORTUNITY_ICON} size="sm" className={styles.selectIcon} aria-hidden="true"/>
    <NativeSelect className={`${styles.goalSelect} ${styles.selectWithIcon}`} aria-label={`${labels.project} ${index+1}`} title={labels.project} value={goal.opportunityId??""} disabled={disabled} onChange={e=>onChange({opportunityId:e.target.value||null})}>
     <option value="">{labels.noProject}</option>{opportunities.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</NativeSelect></div>
   <div className={`${styles.goalExpectation} ${styles.iconSelect}`}><Graphic className={styles.selectIcon} aria-hidden="true"/>
    <NativeSelect className={`${styles.goalSelect} ${styles.selectWithIcon}`} aria-label={`${labels.expectation} ${index+1}`} title={detail?`${labels.expectation}: ${detail}`:undefined} value={goal.expectation} disabled={disabled} onChange={e=>onChange({expectation:e.target.value as GoalExpectation})}>
     {expectations.map(e=><option key={e.value} value={e.value}>{e.label}</option>)}</NativeSelect></div>
  </div>
  <div className={styles.goalResultRow}><Label htmlFor={`${id}-result`} className={styles.goalFieldLabel}><Icon name="arrow-bend-up-right" size="sm" className={styles.expectationArrow} aria-hidden="true"/><span>{labels.expected}{labels.colon}</span></Label>
   <Textarea id={`${id}-result`} aria-label={`${labels.expected} ${index+1}`} className={styles.expectedText} rows={1} maxLength={resultLimit} value={goal.expectedResult} placeholder={labels.resultPlaceholder} disabled={disabled} onChange={e=>onChange({expectedResult:e.target.value})}/></div>
 </article>;
}
