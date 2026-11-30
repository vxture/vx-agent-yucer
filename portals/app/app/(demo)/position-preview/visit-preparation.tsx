"use client";
import { Button, DatePicker, Icon, Input, Label, NativeSelect, Textarea } from "@vxture/design-ui";
import { CellSignalFullIcon, CellSignalMediumIcon, CellSignalLowIcon, CompassIcon } from "@phosphor-icons/react";
import { Tag } from "../../(app)/components/tag";
import { CASES, T } from "./preview-copy";
import { DEFAULT_EXPECTATION, EXPECTATIONS, GOAL_GUIDES, GOAL_PRESETS, MATERIALS, type VisitGoal, type GoalExpectation } from "./visit-design-data";
import { VisitAttendees, type VisitPerson } from "./visit-attendees";
import { preparationBlocks, VISIT_BLOCKS, type VisitFocus } from "./visit-workboard-template";
import styles from "./position-preview.module.css";

type VisitCase = typeof CASES[number];
export type VisitPlan = { goals: VisitGoal[]; people: VisitPerson[]; attendeeIds: string[]; mode: "solo" | "partner"; partners: string; partnerRole: string; when: string; duration: number };
export type VisitBaseline = VisitPlan & { revision: number };
export const P = {
 arrangement: VISIT_BLOCKS.arrangement.title, arrangementLabel: "\u62dc\u8bbf\u5b89\u6392", topic: "\u62dc\u8bbf\u4e3b\u9898", goalSection: VISIT_BLOCKS.goals.title, goalFocus: "\u76ee\u6807\u91cd\u70b9",
 goalDescription: "\u76ee\u6807\u63cf\u8ff0", expectedResult: "\u671f\u671b\u7ed3\u679c",
 visitDate: "\u62dc\u8bbf\u65e5\u671f", visitClock: "\u62dc\u8bbf\u65f6\u95f4",
 goal: "\u76ee\u6807\u4e0e\u9884\u671f", attendees: "\u62dc\u8bbf\u5bf9\u8c61", mode: "\u62dc\u8bbf\u65b9\u5f0f", solo: "\u5355\u72ec\u62dc\u8bbf", partner: "\u4f19\u4f34\u534f\u540c", when: "\u62dc\u8bbf\u65f6\u95f4", duration: "\u9884\u8ba1\u65f6\u957f", minutes: "\u5206\u949f", timeZone: "\u5317\u4eac\u65f6\u95f4 \u00b7 Asia/Shanghai",
 partners: "\u540c\u884c\u4f19\u4f34", partnerRole: "\u534f\u540c\u5206\u5de5", partnerHint: "\u540c\u884c\u5b89\u6392\u4ec5\u4fdd\u7559\u5728\u672c\u6b21\u62dc\u8bbf\u4e2d\uff0c\u8d44\u6599\u5206\u4eab\u53ef\u53e6\u5916\u9009\u62e9\u3002", partnerPlaceholder: "\u540c\u4e8b\u6216\u5408\u4f5c\u4f19\u4f34\u59d3\u540d", rolePlaceholder: "\u4f8b\u5982\uff1a\u7531\u4f19\u4f34\u4ecb\u7ecd\u4e1a\u52a1\u80cc\u666f\uff0c\u6211\u8d1f\u8d23\u9700\u6c42\u6c9f\u901a",
 task: "\u5177\u4f53\u76ee\u6807", project: "\u5173\u8054\u9879\u76ee", expectation: "\u4e8b\u524d\u9884\u671f", noProject: "\u4e0d\u5173\u8054\u9879\u76ee", expected: "\u5e0c\u671b\u5e26\u56de", add: "\u6dfb\u52a0\u76ee\u6807", remove: "\u79fb\u9664\u76ee\u6807", goalPlaceholder: "\u8fd9\u6b21\u62dc\u8bbf\u5e0c\u671b\u63a8\u8fdb\u4ec0\u4e48\uff1f", expectedPlaceholder: "\u5e0c\u671b\u5e26\u56de\u4ec0\u4e48\uff0c\u54ea\u4e9b\u7ec6\u8282\u53ef\u4ee5\u4e0b\u6b21\u518d\u804a\uff1f",
 expectationHint: "\u6309\u672c\u6b21\u5e0c\u671b\u63a8\u8fdb\u7684\u7a0b\u5ea6\u8bbe\u5b9a\u9884\u671f\uff0c\u6bcf\u9879\u76ee\u6807\u53ef\u4ee5\u4e0d\u540c\u3002", confirm: "\u786e\u8ba4\u672c\u6b21\u51c6\u5907", edit: "\u8c03\u6574\u62dc\u8bbf\u51c6\u5907", draft: "\u4fdd\u7559\u8349\u7a3f", snapshot: "\u786e\u8ba4\u540e\u4fdd\u7559\u8fd9\u4efd\u76ee\u6807\u4e0e\u9884\u671f\uff0c\u65b9\u4fbf\u62dc\u8bbf\u540e\u4e00\u8d77\u56de\u770b\u3002", confirmed: "\u5df2\u786e\u8ba4\u7684\u62dc\u8bbf\u51c6\u5907", empty: "\u5148\u5199\u4e0b\u4e00\u4e2a\u5177\u4f53\u76ee\u6807\uff0c\u51c6\u5907\u4f1a\u66f4\u6709\u65b9\u5411\u3002",
 background: "\u62dc\u8bbf\u80cc\u666f", backgroundHint: "\u5ba2\u6237\u3001\u9879\u76ee\u4e0e\u6c9f\u901a\u5bf9\u8c61\u7684\u76f8\u5173\u4fe1\u606f", openBackground: "\u67e5\u770b\u62dc\u8bbf\u80cc\u666f", talk: VISIT_BLOCKS["goal-preparation"].title, talkHint: "\u4ece\u5e0c\u671b\u53d6\u5f97\u7684\u8fdb\u5c55\u51fa\u53d1\uff0c\u51c6\u5907\u91cd\u70b9\u8bdd\u672f\u3001\u8ffd\u95ee\u548c\u6750\u6599\u3002\u4ee5\u4e0b\u4e3a\u5f53\u524d\u76ee\u6807\u7684\u51c6\u5907\u793a\u4f8b\u3002", opening: "\u5efa\u8bae\u5f00\u573a", questions: "\u91cd\u70b9\u8ffd\u95ee", prepare: "\u63d0\u524d\u5907\u597d", fallback: "\u6536\u53e3\u4e0e\u5907\u9009", exploreHint: "\u672c\u6b21\u4ee5\u4e86\u89e3\u60c5\u51b5\u4e3a\u4e3b\uff0c\u5148\u53d6\u5f97\u53ef\u4fe1\u7ebf\u7d22\u3002", custom: "\u8fd9\u9879\u76ee\u6807\u5df2\u8c03\u6574\u3002\u53ef\u4ee5\u5148\u8865\u5145\u60f3\u95ee\u7684\u95ee\u9898\u548c\u51c6\u5907\u6750\u6599\uff1b\u5f53\u524d\u539f\u578b\u53ea\u5c55\u793a\u9884\u8bbe\u76ee\u6807\u7684\u5efa\u8bae\u793a\u4f8b\u3002",
 materials: VISIT_BLOCKS.materials.title, materialHint: "\u6309\u9700\u51c6\u5907\uff0c\u5148\u9884\u89c8\u518d\u51b3\u5b9a\u662f\u5426\u5e26\u5165\u8d44\u6599\u5305\u3002", sample: "\u5efa\u8bae\u8d44\u6599 \u00b7 \u793a\u4f8b", preview: "\u9884\u89c8\u8d44\u6599", agenda: "\u4ea4\u6d41\u987a\u5e8f\u5efa\u8bae", document: "\u8d44\u6599\u5efa\u8bae", readTime: "\u9605\u8bfb", export: "\u4e0b\u8f7d\u51c6\u5907\u5305\u6837\u4f8b\uff08Markdown\uff09", feedback: "\u8bb0\u5f55\u62dc\u8bbf\u53cd\u9988", exportHint: "\u6837\u4f8b\u4e0b\u8f7d\u5305\u542b\u5df2\u786e\u8ba4\u7684\u51c6\u5907\u5185\u5bb9\uff1b\u6b63\u5f0f\u6750\u6599\u53ca PDF \u5bfc\u51fa\u5728\u540e\u7eed\u6279\u6b21\u63a5\u5165\u3002",
 compare: "\u5bf9\u7167\u4e8b\u524d\u9884\u671f", actual: "\u5b9e\u9645\u7ed3\u679c", evidence: "\u53cd\u9988\u4f9d\u636e", relation: "\u4e0e\u539f\u9884\u671f\u76f8\u6bd4", meets: "\u7b26\u5408\u672c\u6b21\u9884\u671f", exceeds: "\u8d85\u51fa\u672c\u6b21\u9884\u671f", below: "\u4ecd\u6709\u5dee\u8ddd", unknown: "\u8fd8\u9700\u8981\u66f4\u591a\u4fe1\u606f", exploratory: "\u56de\u770b\u63a2\u7d22\u6536\u83b7", full: "\u5df2\u8fbe\u6210", mostly: "\u57fa\u672c\u8fbe\u6210", partial: "\u90e8\u5206\u8fbe\u6210", noBaseline: "\u672c\u6b21\u672a\u8bb0\u5f55\u4e8b\u524d\u9884\u671f\uff0c\u53ef\u4ee5\u5148\u6574\u7406\u53cd\u9988\u548c\u6536\u83b7\u3002", noScore: "\u9010\u9879\u76ee\u6807\u56de\u770b\u8fdb\u5c55\uff0c\u6682\u4e0d\u5408\u5e76\u6210\u62dc\u8bbf\u8bc4\u5206\u3002", legacy: "\u4e0a\u4e00\u7248\u51c6\u5907\u76ee\u6807\u5df2\u4fdd\u7559\u5728\u6765\u6e90\u4e2d\uff1b\u672c\u7248\u65b0\u589e\u7684\u9010\u9879\u9884\u671f\u4e0d\u4f1a\u8865\u5199\u5230\u8fc7\u53bb\u3002",
 levelLead: "\u8fd9\u9879\u76ee\u6807\u7684\u9884\u671f", criteria: "\u5f53\u65f6\u5e0c\u671b\u5e26\u56de", guidePending: "\u51c6\u5907\u5efa\u8bae\u5f85\u8865\u5145", notConfirmed: "\u8bf7\u5148\u786e\u8ba4\u62dc\u8bbf\u51c6\u5907\uff0c\u518d\u4e0b\u8f7d\u8fd9\u4efd\u6837\u4f8b\u3002",
};
export function seedPlan(c: VisitCase): VisitPlan {
 const people = c.people.map((text, i) => { const [name, ...detail] = text.split("\uff5c"); return { id: `${c.id}-person-${i}`, name, detail: detail.join("\uff5c") }; });
 return { goals: GOAL_PRESETS[c.id].map(g => ({...g})), people, attendeeIds: people.map(p => p.id), mode: "solo", partners: "", partnerRole: "", when: "2026-12-02T14:00", duration: 60 };
}
export function goalSummary(goals: readonly VisitGoal[]) { return goals.map(g => `${g.text}\uff08${EXPECTATIONS.find(x=>x.value===g.expectation)?.label}\uff09`).join("\uff1b"); }
export function goalMatches(c: VisitCase, g: VisitGoal) {
 return GOAL_PRESETS[c.id].some(p => p.id === g.id && p.text === g.text && p.opportunityId === g.opportunityId && p.expectedResult === g.expectedResult);
}
export function planMatches(c: VisitCase, plan: VisitPlan) { return plan.goals.length > 0 && plan.goals.every(g => goalMatches(c, g)); }
export function VisitDateTime({value,disabled,onChange,label=P.when}:{readonly value:string;readonly disabled:boolean;readonly onChange:(value:string)=>void;readonly label?:string}) {
 const [day,clock] = value.split("T");
 const date = day ? new Date(`${day}T12:00:00`) : undefined;
 return <div className={styles.visitWhen} role="group" aria-label={label}>
  <DatePicker className={styles.visitDate} value={date} disabled={disabled} placeholder={P.visitDate} onValueChange={next=>onChange(next?`${next.getFullYear()}-${String(next.getMonth()+1).padStart(2,"0")}-${String(next.getDate()).padStart(2,"0")}T${clock||"14:00"}`:"")}/>
  <Input className={styles.visitClock} type="time" aria-label={label} value={clock||""} disabled={disabled} onChange={e=>onChange(day&&e.target.value?`${day}T${e.target.value}`:"")}/>
 </div>;
}
function ExpectationIcon({value}:{readonly value:GoalExpectation}) {
 const Graphic = {full:CellSignalFullIcon,mostly:CellSignalMediumIcon,partial:CellSignalLowIcon,explore:CompassIcon}[value];
 return <Graphic className={styles.selectIcon} aria-hidden="true"/>;
}
function VisitGoalCard({ goal, index, deals, disabled, onChange, onRemove }: {
 readonly goal: VisitGoal; readonly index: number; readonly deals: VisitCase["deals"]; readonly disabled: boolean;
 readonly onChange: (change: Partial<VisitGoal>) => void; readonly onRemove: () => void;
}) {
 const titleId = `visit-goal-${goal.id}`;
 const resultId = `${titleId}-result`;
 return <article className={styles.goalCard} data-visit-goal={goal.id} aria-label={`${P.task} ${index+1}`}>
  <header className={styles.goalCardHeader}><h3>{P.task}<span>{String(index+1).padStart(2,"0")}</span></h3><Button size="icon-md" variant="ghost" disabled={disabled} aria-label={`${P.remove} ${index+1}`} onClick={onRemove}><Icon name="x" size="xs"/></Button></header>
  <div className={styles.goalDescriptionRow}>
   <Label htmlFor={titleId} className={styles.goalFieldLabel}><Icon name="list-checks" size="sm" aria-hidden="true"/><span>{P.goalDescription}{"\uff1a"}</span></Label>
   <Textarea id={titleId} aria-label={`${P.goalDescription} ${index+1}`} className={styles.goalText} rows={1} placeholder={P.goalPlaceholder} value={goal.text} disabled={disabled} onChange={e=>onChange({text:e.target.value})}/>
   <div className={`${styles.goalProject} ${styles.iconSelect}`}><Icon name="kanban" size="sm" className={styles.selectIcon} aria-hidden="true"/><NativeSelect className={`${styles.goalSelect} ${styles.selectWithIcon}`} aria-label={`${P.project} ${index+1}`} title={P.project} value={goal.opportunityId} disabled={disabled} onChange={e=>onChange({opportunityId:e.target.value})}><option value="">{P.noProject}</option>{deals.map(deal=><option key={deal.id} value={deal.id}>{deal.name}</option>)}</NativeSelect></div>
   <div className={`${styles.goalExpectation} ${styles.iconSelect}`}><ExpectationIcon value={goal.expectation}/><NativeSelect className={`${styles.goalSelect} ${styles.selectWithIcon}`} aria-label={`${P.expectation} ${index+1}`} value={goal.expectation} disabled={disabled} title={`${P.expectation}: ${EXPECTATIONS.find(x=>x.value===goal.expectation)?.description}`} onChange={e=>onChange({expectation:e.target.value as GoalExpectation})}>{EXPECTATIONS.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</NativeSelect></div>
  </div>
  <div className={styles.goalResultRow}>
   <Label htmlFor={resultId} className={styles.goalFieldLabel}><Icon name="arrow-bend-up-right" size="sm" className={styles.expectationArrow} aria-hidden="true"/><span>{P.expectedResult}{"\uff1a"}</span></Label>
   <Textarea id={resultId} aria-label={`${P.expectedResult} ${index+1}`} className={styles.expectedText} rows={1} placeholder={P.expectedPlaceholder} value={goal.expectedResult} disabled={disabled} onChange={e=>onChange({expectedResult:e.target.value})}/>
  </div>
 </article>;
}
function VisitGoalPreparation({ c, goal, index }: { readonly c: VisitCase; readonly goal: VisitGoal; readonly index: number }) {
 const guide = goalMatches(c,goal) ? GOAL_GUIDES[goal.id] : null;
 return <article className={styles.talkGoal} data-visit-goal-preparation={goal.id}>
  <header><span className={styles.documentNumber}>{String(index+1).padStart(2,"0")}</span><div><h3>{goal.text}</h3><div className={styles.row}><span className={styles.muted}>{c.deals.find(x=>x.id===goal.opportunityId)?.name ?? "\u5ba2\u6237\u7ecf\u8425"}</span><Tag>{EXPECTATIONS.find(x=>x.value===goal.expectation)?.label}</Tag></div></div></header>
  <p className={styles.goalIntention}>{P.expectedResult}{"\uff1a"}{goal.expectedResult || P.expectedPlaceholder}</p>
  {guide ? <>
   <div className={styles.analysisFocus}><h4>{P.goalFocus}</h4><ul>{guide.focus.map(x=><li key={x}>{x}</li>)}</ul></div>
   <div className={styles.opening}><span>{P.opening}</span><blockquote>{guide.opening}</blockquote></div>
   <div className={styles.talkColumns}><div className={styles.readingGuide}><h4>{P.questions}</h4><ol>{guide.questions.map(q=><li key={q}>{q}</li>)}</ol></div><div className={styles.readingGuide}><h4>{P.prepare}</h4><ul>{guide.prepare.map(q=><li key={q}>{q}</li>)}</ul></div></div>
   <div className={styles.fallback}><Icon name="arrow-right" size="xs"/><span>{goal.expectation==="explore" ? `${P.exploreHint} ` : ""}{preparationFocus(goal.expectation)}{" "}{guide.fallback}</span></div>
  </> : <p className={styles.muted}>{P.custom}</p>}
 </article>;
}
export function VisitPreparation({ c, plan, baseline, editing, pending, locked, sourceChanged, focus, onChange, onSave, onConfirm, onEdit, onBackground, onMaterial, onExport, onFeedback }: {
 readonly c: VisitCase; readonly plan: VisitPlan; readonly baseline: VisitBaseline | null; readonly editing: boolean; readonly pending: boolean; readonly locked: boolean; readonly sourceChanged: boolean; readonly focus: VisitFocus;
 readonly onChange: (plan: VisitPlan) => void; readonly onSave: () => void; readonly onConfirm: () => void; readonly onEdit: () => void; readonly onBackground: (button: HTMLButtonElement) => void;
 readonly onMaterial: (index: number, button: HTMLButtonElement) => void; readonly onExport: () => void; readonly onFeedback: () => void;
}) {
 const disabled = !editing || pending || sourceChanged || locked;
 const blocks = preparationBlocks(focus);
 const show = (id: string) => blocks.some(b=>b.id===id);
 const patch = (change: Partial<VisitPlan>) => onChange({ ...plan, ...change });
 const changeGoal = (id: string, change: Partial<VisitGoal>) => patch({ goals: plan.goals.map(g => g.id === id ? {...g,...change}:g) });
 const canConfirm = plan.attendeeIds.length > 0 && plan.when && plan.duration > 0 && plan.goals.length > 0 && plan.goals.every(g=>g.text.trim() && g.expectedResult.trim()) && (plan.mode === "solo" || (plan.partners.trim() && plan.partnerRole.trim()));
 return <>
  {show("arrangement") ? <section className={styles.prepSection} data-workboard-block="arrangement" data-template-version="1" aria-labelledby="visit-arrangement-title">
   <header className={styles.sectionHeading}><div className={styles.row}><Icon name="users" size="lg"/><h2 id="visit-arrangement-title">{P.arrangement}</h2></div></header>
   <div className={styles.arrangementCard}>
   <div className={styles.arrangementRow}>
    <span className={styles.goalFieldLabel}><Icon name="buildings" size="sm" aria-hidden="true"/><span>{P.topic}{"\uff1a"}</span></span>
    <Button size="md" variant="ghost" className={styles.visitIdentity} aria-label={`${P.background}: ${c.account} / ${c.title}`} title={P.openBackground} onClick={e=>onBackground(e.currentTarget)}><span className={styles.visitIdentityCopy}><strong>{c.account}</strong><span>{c.title}</span></span><Tag className={styles.visitIdentityStatus} tone={baseline?"info":"neutral"}>{baseline?`P${baseline.revision}`:T.unconfirmed}</Tag><Icon name="book-open" size="sm"/></Button>
   </div>
   <div className={styles.arrangementRow}>
    <span className={styles.goalFieldLabel}><Icon name="users" size="sm" aria-hidden="true"/><span>{P.arrangementLabel}{"\uff1a"}</span></span>
    <div className={styles.visitMeta}>
     <div className={styles.visitPeople}><VisitAttendees people={plan.people} selected={plan.attendeeIds} disabled={disabled} onChange={attendeeIds=>patch({attendeeIds})} onAdd={person=>patch({people:[...plan.people,person],attendeeIds:[...plan.attendeeIds,person.id]})}/></div>
     <VisitDateTime value={plan.when} disabled={disabled} onChange={when=>patch({when})}/>
     <div className={styles.durationField}><Input id="visit-duration" aria-label={P.duration} type="number" min={15} max={480} step={15} value={plan.duration} disabled={disabled} onChange={e=>patch({duration:Number(e.target.value)})}/><span>{P.minutes}</span></div>
     <NativeSelect id="visit-mode" wrapperClassName={styles.visitMode} className={styles.goalSelect} aria-label={P.mode} value={plan.mode} disabled={disabled} onChange={e=>patch({mode:e.target.value as VisitPlan["mode"]})}><option value="solo">{P.solo}</option><option value="partner">{P.partner}</option></NativeSelect>
    </div>
   </div>
   {plan.mode === "partner" ? <div className={styles.partnerFields}><div><Label htmlFor="visit-partners">{P.partners}</Label><Input id="visit-partners" placeholder={P.partnerPlaceholder} value={plan.partners} disabled={disabled} onChange={e=>patch({partners:e.target.value})}/></div><div><Label htmlFor="visit-partner-role">{P.partnerRole}</Label><Input id="visit-partner-role" placeholder={P.rolePlaceholder} value={plan.partnerRole} disabled={disabled} onChange={e=>patch({partnerRole:e.target.value})}/></div><p className={styles.muted}>{P.partnerHint}</p></div> : null}
   </div>
  </section> : null}
  {show("goals") ? <section className={styles.prepSection} data-workboard-block="goals" data-template-version="1" aria-labelledby="visit-goals-title">
   <header className={styles.sectionHeading}><div className={styles.row}><Icon name="target" size="lg"/><h2 id="visit-goals-title">{P.goalSection}</h2></div><Button size="md" variant="ghost" disabled={disabled} onClick={()=>patch({goals:[...plan.goals,{id:`custom-${crypto.randomUUID()}`,text:"",opportunityId:"",expectation:DEFAULT_EXPECTATION,expectedResult:""}]})}><Icon name="plus" size="sm"/>{P.add}</Button></header>
   <p className={styles.muted}>{P.expectationHint}</p>
   <div className={styles.goalList}>
    <div className={styles.goalGrid}>{plan.goals.map((g,i)=><VisitGoalCard key={g.id} goal={g} index={i} deals={c.deals} disabled={disabled} onChange={change=>changeGoal(g.id,change)} onRemove={()=>patch({goals:plan.goals.filter(x=>x.id!==g.id)})}/>)}</div>
    {!plan.goals.length ? <p className={styles.muted}>{P.empty}</p> : null}
   </div>
   <div className={styles.prepFooter}><p className={styles.muted}>{P.snapshot}</p><div className={styles.actions}><Button size="xl" variant="ghost" onClick={onSave}>{P.draft}</Button>{editing ? <Button size="xl" disabled={pending || sourceChanged || locked || !canConfirm} onClick={onConfirm}>{P.confirm}</Button> : <Button size="xl" variant="secondary" disabled={locked || sourceChanged} onClick={onEdit}>{P.edit}</Button>}</div></div>
  </section> : null}
  {show("goal-preparation") ? <section className={styles.prepSection} data-workboard-block="goal-preparation" data-template-version="1" aria-labelledby="visit-talk-title"><header className={styles.sectionHeading}><div className={styles.row}><Icon name="chat-circle" size="lg"/><h2 id="visit-talk-title">{P.talk}</h2></div><Tag>{"\u667a\u80fd\u51c6\u5907 \u00b7 \u793a\u4f8b"}</Tag></header><p className={styles.muted}>{P.talkHint}</p>
   <div className={styles.talkDocument}>{plan.goals.filter(g=>g.text.trim()).map((g,i)=><VisitGoalPreparation key={g.id} c={c} goal={g} index={i}/>)}</div>
  </section> : null}
  {show("materials") ? <section className={styles.prepSection} data-workboard-block="materials" data-template-version="1" aria-labelledby="visit-materials-title"><header className={styles.sectionHeading}><div className={styles.row}><Icon name="file-text" size="lg"/><h2 id="visit-materials-title">{P.materials}</h2></div><span className={styles.muted}>{"\u6309\u9700\u9009\u7528"}</span></header><p className={styles.muted}>{P.materialHint}</p><div className={styles.materialGrid}>{MATERIALS[c.id].map((m,i)=><article key={m.title} className={styles.materialCard}><Icon name="file-text" size="lg"/><div><p className={styles.muted}>{m.kind}{" \u00b7 "}{P.sample}</p><h3>{m.title}</h3><p>{m.summary}</p><div className={styles.materialFooter}><span className={styles.muted}>{P.readTime}{m.readTime}</span><Button size="md" variant="ghost" onClick={e=>onMaterial(i,e.currentTarget)}>{P.preview}<Icon name="arrow-right" size="xs"/></Button></div></div></article>)}</div><div className={styles.agendaSection}><h3 className={styles.agendaTitle}><Icon name="list-checks" size="sm"/>{P.agenda}</h3><div className={styles.agendaDocument}><ol>{c.agenda.map(x=><li key={x}>{x}</li>)}</ol></div></div></section> : null}
  <div className={styles.prepFooter}><p className={styles.muted}>{P.exportHint}</p><div className={styles.actions}><Button size="xl" variant="secondary" disabled={!baseline || sourceChanged} onClick={onExport}>{P.export}</Button><Button size="xl" onClick={onFeedback}>{P.feedback}<Icon name="arrow-right" size="xs"/></Button></div></div>
 </>;
}
function preparationFocus(expectation: GoalExpectation) {
 const copy = {
  full: "\u7ed3\u675f\u524d\u9010\u9879\u786e\u8ba4\u76ee\u6807\u91cc\u7684\u8303\u56f4\u3001\u8d23\u4efb\u4eba\u4e0e\u540e\u7eed\u5b89\u6392\uff0c\u8ba9\u9700\u8981\u660e\u786e\u7684\u4e8b\u9879\u90fd\u6709\u56de\u5e94\u3002",
  mostly: "\u4f18\u5148\u95ee\u6e05\u5173\u952e\u4e8b\u9879\uff0c\u5269\u4f59\u7ec6\u8282\u8bb0\u4e0b\u6765\uff0c\u5e76\u7ea6\u5b9a\u5408\u9002\u7684\u8865\u5145\u65b9\u5f0f\u3002",
  partial: "\u5148\u53d6\u5f97\u4e00\u9879\u53ef\u4ee5\u7ee7\u7eed\u63a8\u8fdb\u7684\u5177\u4f53\u8fdb\u5c55\uff0c\u628a\u672c\u6b21\u6682\u4e0d\u5c55\u5f00\u7684\u5185\u5bb9\u7559\u5230\u540e\u7eed\u3002",
  explore: "\u591a\u7528\u5f00\u653e\u5f0f\u95ee\u9898\u4e86\u89e3\u73b0\u72b6\uff0c\u5148\u5e26\u56de\u6709\u4ef7\u503c\u7684\u7ebf\u7d22\u548c\u9700\u8981\u7ee7\u7eed\u6838\u5b9e\u7684\u95ee\u9898\u3002",
 };
 return copy[expectation];
}
function comparison(expectation:GoalExpectation,actual:string) {
 if(expectation === "explore") return P.exploratory;
 if(actual === "unknown") return P.unknown;
 if(expectation === actual) return P.meets;
 if(actual === "full" || (actual === "mostly" && expectation === "partial")) return P.exceeds;
 return P.below;
}
function comparisonForGoal(c:VisitCase,g:VisitGoal,actual:string) {
 if(g.expectation === "explore") return P.exploratory;
 const original=GOAL_PRESETS[c.id].find(x=>x.id===g.id);
 if(!original || original.expectation!==g.expectation) return P.unknown;
 return comparison(g.expectation,actual);
}
export function VisitGoalComparison({c,baseline,sparse,conflict}:{readonly c:VisitCase;readonly baseline:VisitBaseline|null;readonly sparse:boolean;readonly conflict:boolean}) {
 if(!baseline) return <p className={styles.muted}>{P.noBaseline}</p>;
 return <div className={styles.comparisonList}>{baseline.goals.map(g=>{const guide=GOAL_GUIDES[g.id];const actual=sparse||conflict||!goalMatches(c,g)?"unknown":guide?.outcome??"unknown";return <article key={g.id} className={styles.comparisonItem}><h3>{g.text}</h3><div className={styles.row}><Tag>{c.deals.find(x=>x.id===g.opportunityId)?.name??"\u5ba2\u6237\u7ecf\u8425"}</Tag><span>{P.expectation}{": "}{EXPECTATIONS.find(x=>x.value===g.expectation)?.label}</span>{g.expectation!=="explore"?<span>{P.actual}{": "}{actual === "full"?P.full:actual === "mostly"?P.mostly:actual === "partial"?P.partial:P.unknown}</span>:null}<Tag tone={actual === "unknown"?"neutral":comparisonForGoal(c,g,actual)===P.below?"warning":"info"}>{comparisonForGoal(c,g,actual)}</Tag></div><p className={styles.muted}>{P.criteria}{": "}{g.expectedResult}</p>{!sparse&&!conflict&&guide?<blockquote>{guide.evidence}</blockquote>:null}</article>;})}<p className={styles.muted}>{P.noScore}</p></div>;
}
