"use client";
import { useEffect, useRef, useState } from "react";
import { Button, Checkbox, Drawer, EmptyState, Icon, Input, Label, NativeSelect, Section, ShellHeader, Tabs, TabsList, TabsTrigger, Textarea } from "@vxture/design-ui";
import { ShellBrand, useTheme } from "@vxture/design-system";
import { Tag } from "../../(app)/components/tag";
import { PRODUCT_MARK_SRC } from "../../(app)/lib/brand-assets";
import { MessagesProvider } from "../../(app)/lib/i18n/provider";
import { WorkspaceLayoutProvider } from "../../(app)/components/workspace-layout";
import { AssistantComposer, AssistantMessage, AssistantTranscript } from "../../(app)/components/assistant-conversation";
import { CollaborationFrame } from "../../(app)/components/collaboration-frame";
import workspaceStyles from "../../(app)/components/xiaoyu-workspace.module.css";
import { VisitPreparation, VisitGoalComparison, P, seedPlan, goalSummary, planMatches, type VisitPlan, type VisitBaseline } from "./visit-preparation";
import { REVIEW_DEMONSTRATIONS, VISIT_BLOCKS, type VisitFocus } from "./visit-workboard-template";
import { GOAL_GUIDES, MATERIALS } from "./visit-design-data";
import { CASES, T } from "./preview-copy";
import styles from "./position-preview.module.css";

type CaseId = typeof CASES[number]["id"];
type Step = keyof typeof T.steps;
type Mode = keyof typeof T.modes;
type View = keyof typeof T.views;
type Draft = { focus: VisitFocus; plan: VisitPlan; legacyPreparation: string; legacyWhen: string; legacyRevision: number; baseline: VisitBaseline | null; editing: boolean; note: string; recorded: string; actualWhen: string; recordedWhen: string; feedbackRevision: number; chatDraft: string; analysed: boolean; receipts: string[]; selected: string[]; done: boolean; nextRound: boolean; supplements: string[]; partialTried: boolean };
const KEY = "yucer.po00.design.v3";
const seed = (c: typeof CASES[number]): Draft => ({ focus: "all", plan: seedPlan(c), legacyPreparation: "", legacyWhen: "", legacyRevision: 0, baseline: null, editing: true, note: "", recorded: "", actualWhen: "2026-12-02T15:00", recordedWhen: "", feedbackRevision: 0, chatDraft: "", analysed: false, receipts: [], selected: [], done: false, nextRound: false, supplements: [], partialTried: false });
const initial = () => Object.fromEntries(CASES.map(c => [c.id, seed(c)])) as Record<CaseId, Draft>;

export function PositionPreview({ embedded = false }: { readonly embedded?: boolean }) {
  const [device, setDevice] = useState("desktop");
  const deviceControl = <><Label htmlFor="device">{"\u9884\u89c8\u5c3a\u5bf8"}</Label><div className={styles.selectControl}><NativeSelect id="device" value={device} onChange={e => setDevice(e.target.value)}><option value="desktop">{"\u684c\u9762"}</option><option value="390">390px</option><option value="320">320px</option></NativeSelect></div></>;
  return <MessagesProvider locale="zh-CN"><WorkspaceLayoutProvider width="wide" leftOpen={false}>{device === "desktop" ? <VisitPreviewContent deviceControl={embedded ? null : deviceControl}/> : <div className={styles.deviceReview}><div className={styles.row}>{deviceControl}<span>{"\u72ec\u7acb\u7a84\u5c4f\u9884\u89c8\u7a97\u53e3 \u00b7 844px\u9ad8"}</span></div><iframe title="PO-00 narrow collaboration preview" src="/position-preview?embedded=1" style={{width:Number(device),height:844}}/></div>}</WorkspaceLayoutProvider></MessagesProvider>;
}
function VisitPreviewContent({ deviceControl }: { readonly deviceControl?: import("react").ReactNode }) {
  const [caseId, setCaseId] = useState<CaseId>("multi");
  const [view, setView] = useState<View>("workspace");
  const [step, setStep] = useState<Step>("prepare");
  const [mode, setMode] = useState<Mode>("normal");
  const [drafts, setDrafts] = useState(initial);
  const [ready, setReady] = useState(false);
  const [mobile, setMobile] = useState<"board" | "chat">("board");
  const [wide, setWide] = useState(false);
  const [drawer, setDrawer] = useState<"source" | "difference" | "background" | "material" | null>(null);
  const drawerTrigger = useRef<HTMLButtonElement | null>(null);
  function closeDrawer() { setDrawer(null); requestAnimationFrame(() => drawerTrigger.current?.focus()); }
  const [materialIndex, setMaterialIndex] = useState(0);
  const [differenceId, setDifferenceId] = useState("account");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const pendingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (pendingTimer.current) clearTimeout(pendingTimer.current); }, []);
  const { mode: theme, setMode: setTheme, fontSize, setFontSize } = useTheme();
  const c = CASES.find(x => x.id === caseId)!;
  const d = drafts[caseId];
  const update = (patch: Partial<Draft>) => setDrafts(prev => ({ ...prev, [caseId]: { ...prev[caseId], ...patch } }));
  useEffect(() => {
    try {
      const value = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
      if (value?.version === 3 && CASES.every(x => Array.isArray(value.drafts?.[x.id]?.plan?.goals) && Array.isArray(value.drafts[x.id].plan.people) && Array.isArray(value.drafts[x.id].receipts))) setDrafts(Object.fromEntries(CASES.map(x=>[x.id,{...seed(x),...value.drafts[x.id]}])) as Record<CaseId,Draft>);
      else {
        const previous = JSON.parse(sessionStorage.getItem("yucer.po00.design.v2") ?? "null");
        if (previous?.version === 2) setDrafts(Object.fromEntries(CASES.map(x => {
          const old = previous.drafts?.[x.id]; const fresh = seed(x);
          if (!old || typeof old.note !== "string") return [x.id, fresh];
          return [x.id, { ...fresh, note: old.note, recorded: old.recorded ?? "", actualWhen: old.actualWhen ?? fresh.actualWhen, recordedWhen: old.recordedWhen ?? "", feedbackRevision: old.feedbackRevision ?? 0, chatDraft: old.chatDraft ?? "", supplements: old.supplements ?? [], legacyPreparation: old.baseline?.goals ?? "", legacyWhen: old.baseline?.when ?? "", legacyRevision: old.baseline?.revision ?? 0, plan: { ...fresh.plan, when: old.when ?? fresh.plan.when, goals: old.goals && old.goals !== x.goals ? [{ id: "imported-goal", text: old.goals, opportunityId: "", expectation: "mostly", expectedResult: "" }] : fresh.plan.goals } }];
        })) as Record<CaseId, Draft>);
      }
    } catch { /* Previous design input remains in its original storage key. */ }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try { sessionStorage.setItem(KEY, JSON.stringify({ version: 3, drafts })); setStorageUnavailable(false); }
    catch { setStorageUnavailable(true); }
  }, [drafts, ready]);
  const enter = (s: Step = "prepare") => { setView("workspace"); setStep(s); setMobile("board"); setNotice(""); };
  const exampleFeedback = mode === "sparse" ? "\u4ea4\u6d41\u987a\u5229\uff0c\u5ba2\u6237\u8ba4\u53ef\u3002" : mode === "conflict" ? T.conflictText : c.feedback;
  const isExample = d.recorded === exampleFeedback && (!d.baseline || planMatches(c, d.baseline));
  const resetDerived = { analysed: false, receipts: [], selected: [], done: false, nextRound: false, partialTried: false };
  function localOperation(effect: () => void) {
    if (pending) return;
    setPending(true); setNotice(T.saving);
    pendingTimer.current = setTimeout(() => { effect(); setPending(false); pendingTimer.current = null; }, 600);
  }
  const validAnalysis = d.analysed && isExample && !["model", "changed", "denied"].includes(mode);
  const canSettle = validAnalysis && !["sparse", "conflict"].includes(mode);
  const canAct = !["changed", "denied"].includes(mode);
  const recordedLabel = `${T.recorded} F${d.feedbackRevision}`;
  const items = [
    { id: "account", target: c.account, kind: "\u5ba2\u6237\u7ecf\u8425\u6458\u8981", text: c.business },
    ...c.deals.map(deal => ({ id: deal.id, target: deal.name, kind: "\u5546\u673a\u8bc1\u636e", text: deal.id === "A" ? "\u4e00\u53f7\u548c\u4e8c\u53f7\u4ea7\u7ebf\u5f00\u5c55\u9a8c\u8bc1\uff0c\u6570\u636e\u5de5\u7a0b\u5e08\u5468\u4e94\u63d0\u4f9b\u6837\u672c\uff1b\u9884\u7b97\u5c1a\u672a\u5ba1\u6279\u3002" : "\u77e5\u8bc6\u8d44\u6599\u8bbf\u95ee\u6743\u9650\u9700IT\u786e\u8ba4\uff0c\u672a\u786e\u8ba4\u9884\u7b97\u548c\u51b3\u7b56\u65e5\u671f\u3002" })),
    { id: "action", target: c.account, kind: "\u5185\u90e8\u884c\u52a8", text: c.action },
  ];
  function analyse() {
    if (!d.recorded) { setNotice(T.notRecorded); return; }
    if (mode === "model") { setNotice(T.analyseFail); return; }
    update({ analysed: isExample }); setStep("review");
    setNotice(isExample ? T.reviewHint : T.custom);
  }
  function apply() {
    if (!canSettle) return;
    const pending = d.selected.filter(id => !d.receipts.includes(id));
    if (!pending.length) { setNotice(T.duplicates); return; }
    const partial = mode === "partial" && !d.partialTried && pending.length > 1;
    localOperation(() => {
      update({ receipts: [...d.receipts, ...(partial ? pending.slice(0, 1) : pending)], partialTried: partial || d.partialTried });
      setNotice(partial ? T.partialFail : T.saved);
    });
  }
  function exportExample() {
    if (!d.baseline || ["denied", "changed"].includes(mode)) return;
    const people = d.baseline.people.filter(x=>d.baseline!.attendeeIds.includes(x.id)).map(x=>x.name).join("\u3001");
    const content = `# ${c.title}\n\n${T.tag} - ${T.localOnly}\n\n${c.account}\n${P.attendees}: ${people}\n${P.when}: ${d.baseline.when.replace("T"," ")} (${P.timeZone})\n${P.duration}: ${d.baseline.duration}${P.minutes}\n${P.mode}: ${d.baseline.mode === "solo" ? P.solo : `${P.partner}: ${d.baseline.partners} / ${d.baseline.partnerRole}`}\n\n## ${P.goal}\n${d.baseline.goals.map(g=>`- ${g.text} / ${c.deals.find(x=>x.id===g.opportunityId)?.name??P.noProject} / ${goalSummary([g])}\n  ${P.expected}: ${g.expectedResult}`).join("\n")}\n\n## ${T.agenda}\n${d.baseline.goals.map((g,i)=>`${i+1}. ${g.text}`).join("\n")}\n\n## ${T.talk}\n${d.baseline.goals.map(g=>`${g.text}: ${planMatches(c,{...d.baseline!,goals:[g]}) ? GOAL_GUIDES[g.id]?.opening ?? P.guidePending : P.guidePending}`).join("\n\n")}\n\n${T.cutoff}\n`;
    const url = URL.createObjectURL(new Blob([content], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = `po00-${c.id}-prepare-p${d.baseline.revision}.md`; a.click(); URL.revokeObjectURL(url);
  }
  const material = MATERIALS[c.id][materialIndex];
  const materialGoals = d.plan.goals.filter(g=>!material.opportunityId || g.opportunityId===material.opportunityId);
  const sourceButton = <Button size="md" variant="ghost" onClick={e => { drawerTrigger.current = e.currentTarget; setDrawer("source"); }}><Icon name="book-open" size="xs"/>{T.source}</Button>;
  const feedback = <div data-workboard-block={VISIT_BLOCKS.feedback.id} data-template-version={VISIT_BLOCKS.feedback.templateVersion}><Section title={T.feedbackTitle} icon="edit">
    <Label htmlFor="actual">{T.actual}</Label><Input id="actual" type="datetime-local" disabled={pending} value={d.actualWhen} onChange={e => update({ actualWhen: e.target.value })} />
    <Label htmlFor="feedback">{T.note}</Label><Textarea id="feedback" rows={7} disabled={pending} value={d.note} onChange={e => update({ note: e.target.value, analysed: false })}/>
    <div className={styles.actions}><Button size="md" variant="secondary" disabled={pending} onClick={() => update({ note: exampleFeedback, analysed: false })}>{T.load}</Button><Button size="xl" disabled={pending || !canAct || !d.note.trim() || !d.actualWhen} onClick={() => localOperation(() => { update({ ...resetDerived, recorded: d.note, editing: false, recordedWhen: d.actualWhen, feedbackRevision: d.feedbackRevision + 1 }); setNotice(T.saved); })}>{T.record}</Button></div>
    <p className={styles.muted}>{T.privacy}</p>
    <Section title={T.materialTitle}><p>{T.materialName}</p><p className={styles.muted}>{T.materialHint}</p>{mode === "material" ? <><p role="alert" className="text-warning-text">{T.materialFail}</p><Button size="md" variant="secondary" onClick={() => setMode("normal")}>{T.materialRetry}</Button></> : <Tag tone="info">{"\u793a\u4f8b\u5f15\u7528 \u00b7 \u7b2c2\u9875"}</Tag>}</Section>
    {d.recorded ? <div className={styles.callout}><Tag tone="success">{recordedLabel}</Tag><p>{T.actual}: {d.recordedWhen.replace("T", " ")}{" \u00b7 \u5317\u4eac\u65f6\u95f4"}</p><p>{d.baseline ? `${T.baseline} P${d.baseline.revision}: ${goalSummary(d.baseline.goals)}` : T.noBaseline}</p><Button size="xl" onClick={analyse}>{T.analyse}</Button></div> : null}
  </Section></div>;
  const preparation = <VisitPreparation focus={d.focus} c={c} plan={d.plan} baseline={d.baseline} editing={d.editing} pending={pending} locked={!!d.recorded} sourceChanged={!canAct}
    onChange={plan=>update({...resetDerived,plan})} onSave={()=>setNotice(T.saved)} onEdit={()=>update({editing:true})}
    onConfirm={()=>{ update({...resetDerived, baseline: structuredClone({...d.plan,revision:(d.baseline?.revision??0)+1}),editing:false}); setNotice(P.confirmed); }}
    onBackground={button=>{drawerTrigger.current=button;setDrawer("background");}}
    onMaterial={(index,button)=>{drawerTrigger.current=button;setMaterialIndex(index);setDrawer("material");}}
    onExport={exportExample} onFeedback={()=>setStep("feedback")}/>;
  const review = <div data-workboard-block={VISIT_BLOCKS["goal-comparison"].id} data-template-version="1">{validAnalysis ? <>
    <Section title={T.reviewTitle} icon="scales" action={sourceButton}><p className={styles.muted}>{T.reviewHint}</p>{!d.baseline ? <p className="text-warning-text">{T.noBaseline}</p> : null}<VisitGoalComparison c={c} baseline={d.baseline} sparse={mode==="sparse"} conflict={mode==="conflict"}/><p>{mode === "sparse" ? T.sparseText : mode === "conflict" ? T.conflictText : c.finding}</p></Section>
    {mode === "sparse" || mode === "conflict" ? <Section title={mode === "sparse" ? T.sparseTitle : T.conflictTitle}><p>{mode === "sparse" ? T.sparseText : T.conflictText}</p></Section> : <><Section title={T.positive} icon="check-circle"><p>{c.positive}</p>{sourceButton}</Section><Section title={T.gap} icon="search"><p>{c.gap}</p>{sourceButton}</Section><Section title={T.mistake} icon="warning"><p>{T.noMistake}</p></Section></>}
    <Section title={T.private} icon="lock"><p>{T.privateText}</p></Section>
    <Section title={T.businessReport}><p>{mode === "sparse" || mode === "conflict" ? T.unknown : c.business}</p><Button size="xl" disabled={mode === "sparse" || mode === "conflict"} onClick={() => { update({ selected: items.map(x => x.id) }); setStep("settle"); }}>{T.settleTitle}</Button></Section>
  </> : <Section title={T.notAnalysed}><p>{mode === "model" ? T.analyseFail : d.recorded && !isExample ? T.custom : T.notRecorded}</p><Button size="xl" disabled={!d.recorded || mode === "changed"} onClick={analyse}>{T.analyse}</Button>{mode === "model" ? <Button size="md" variant="secondary" onClick={() => setMode("normal")}>{T.retry}</Button> : null}</Section>}</div>;
  const settlement = <div data-workboard-block={VISIT_BLOCKS.settlement.id} data-template-version="1">{canSettle ? <Section title={T.settleTitle} icon="clipboard"><p className={styles.muted}>{T.settleHint}</p>{items.map(item => <div key={item.id} className={styles.item}><label className={styles.row}><Checkbox checked={d.selected.includes(item.id)} disabled={pending || d.receipts.includes(item.id)} onCheckedChange={v => update({ selected: v === true ? [...d.selected, item.id] : d.selected.filter(x => x !== item.id) })}/><strong>{item.kind}</strong><Tag>{item.target}</Tag></label><p>{item.text}</p><div className={styles.row}><Button size="md" variant="ghost" onClick={e => { drawerTrigger.current = e.currentTarget; setDifferenceId(item.id); setDrawer("difference"); }}>{T.difference}</Button>{d.receipts.includes(item.id) ? <Tag tone="success">{T.receipt} R-{item.id}</Tag> : <Tag>{T.pending}</Tag>}</div></div>)}<div className={styles.actions}><Button size="xl" disabled={pending || !d.selected.length} onClick={apply}>{T.apply}</Button><Button size="xl" variant="secondary" onClick={() => setStep("action")}>{T.actionTitle}</Button></div></Section> : <EmptyState title={T.nothing}/>}</div>;
  const action = <div data-workboard-block={VISIT_BLOCKS.actions.id} data-template-version="1"><Section title={T.actionTitle} icon="flag"><p className={styles.muted}>{T.actionHint}</p>{d.receipts.includes("action") ? <div className={styles.item}><Tag tone={d.done ? "success" : "info"}>{d.done ? T.done : T.pending}</Tag><h3>{c.action}</h3><p>{"\u8d1f\u8d23\u4eba\uff1a\u672c\u4eba \u00b7 2026-12-04 \u00b7 \u9a8c\u6536\uff1a\u53d6\u5f97\u5bf9\u65b9\u786e\u8ba4\u7684\u8d44\u6599\u4e0e\u4e0b\u4e00\u6b21\u6c9f\u901a\u5b89\u6392\u3002"}</p>{d.done ? <p>{"\u7ed3\u679c\u6837\u4f8b\uff1a\u5df2\u53d6\u5f97\u8d44\u6599\u6e05\u5355\uff0c\u7ea6\u5b9a\u4e0b\u4e00\u6b21\u6c9f\u901a\uff1b\u5546\u673a\u9636\u6bb5\u548c\u627f\u8bfa\u72b6\u6001\u4fdd\u6301\u539f\u6d41\u7a0b\u3002"}</p> : <Button size="xl" disabled={!canAct} onClick={() => update({ done: true })}>{T.markDone}</Button>}<Button size="xl" variant="secondary" disabled={!canAct} onClick={() => update({ nextRound: true })}>{T.nextVisit}</Button>{d.nextRound ? <div className={styles.callout}><Tag tone="info">{T.nextDraft}</Tag><p>{T.newRound}</p><p className={styles.muted}>{"\u5173\u8054\u672c\u6b21\u590d\u76d8\u793a\u4f8b\uff0c\u4e0d\u81ea\u52a8\u786e\u8ba4\u4e0b\u4e00\u6b21\u5b89\u6392\u3002"}</p></div> : null}</div> : <EmptyState title={T.nothing}/>}</Section></div>;
  function demonstrate(id: string) {
    if (pending || !canAct) return;
    const demo=REVIEW_DEMONSTRATIONS.find(x=>x.id===id);
    if (!demo) return;
    update({focus:demo.focus,supplements:[...d.supplements,demo.message]});
    setStep(demo.step); setMobile("board"); setNotice("");
  }
  const chatPanel = <section className={workspaceStyles.conversation} aria-label={T.chatTitle}>
    <div className={workspaceStyles.chatHeader}><span className={styles.row}><Icon name="sparkles" size="sm"/><strong>{"\u5c0f\u807f"}</strong><Tag>{"\u9010\u9879\u786e\u8ba4"}</Tag></span><div className={styles.row}><Button size="icon-xl" variant="ghost" aria-label={wide ? "\u4f7f\u7528\u7a84\u9762\u677f" : "\u4f7f\u7528\u5bbd\u9762\u677f"} onClick={() => setWide(v => !v)}><Icon name="arrow-left-right" size="sm"/></Button><Tag>{"\u672c\u5730\u4efb\u52a1\u793a\u4f8b"}</Tag></div></div>
    <div className={workspaceStyles.chatBody}><p className={styles.muted}>{c.account}{" / "}{c.title}</p><AssistantTranscript revision={d.supplements.length}><AssistantMessage role="assistant"><p>{T.chatWelcome}</p><p className={styles.muted}>{T.privateChat}</p></AssistantMessage>{d.supplements.map((x, i) => <AssistantMessage role="user" key={i}><p>{x}</p></AssistantMessage>)}</AssistantTranscript><div className={styles.conversationShortcuts}><span className={styles.muted}>{"\u6f14\u793a\u5bf9\u8bdd\u8054\u52a8 \u00b7 \u672c\u5730\u793a\u4f8b"}</span><div>{REVIEW_DEMONSTRATIONS.map(x=><Button key={x.id} size="md" variant="ghost" disabled={pending || !canAct} onClick={()=>demonstrate(x.id)}>{x.label}</Button>)}</div><p className={styles.muted}>{"\u9009\u62e9\u4e00\u53e5\u793a\u4f8b\u6c9f\u901a\uff0c\u67e5\u770b\u5de5\u4f5c\u677f\u5982\u4f55\u8c03\u6574\uff1b\u81ea\u7531\u8f93\u5165\u76ee\u524d\u53ea\u4fdd\u7559\u8349\u7a3f\u3002"}</p></div></div>
    <div className={workspaceStyles.composer}><AssistantComposer id="po00-chat-input" value={d.chatDraft} onChange={v => update({ chatDraft: v })} onSend={() => { update({ supplements: [...d.supplements, d.chatDraft], chatDraft: "" }); setNotice(T.chatKept); }} placeholder={T.chatPlaceholder} compact extra={<span className={styles.muted}>{"\u4e0d\u8c03\u7528\u6a21\u578b"}</span>}/></div>
  </section>;
  const native = <div className={styles.native}>
    <header className={styles.title}><Icon name={view === "account" ? "buildings" : view === "opportunity" ? "kanban" : "file-text"} size="lg"/><div><h1>{view === "account" ? c.account : view === "quote" ? T.quoteTitle : c.deals[0]?.name ?? T.customer}</h1><p className={styles.muted}>{T.entry}{" \u00b7 "}{T.localOnly}</p></div></header>
    {view === "quote" ? <><div className={styles.callout}>{T.quoteGap}</div><Section title={T.price}><p>{T.quotePrice}</p></Section><Section title={T.approval}><p>{T.quoteApproval}</p><Button size="xl" onClick={() => enter()}>{T.quoteAction}</Button></Section></> : <><div className={styles.summary}><span>{T.related} <strong>{c.deals.length}</strong></span><span>{T.state} <strong>{d.recorded ? recordedLabel : d.baseline ? T.confirmed : T.unconfirmed}</strong></span></div><Section title={T.summary}><p>{c.purpose}</p><div className={styles.actions}><Button size="xl" onClick={() => enter()}>{d.baseline ? T.continue : T.visit}</Button><Button size="xl" variant="secondary" onClick={() => enter("feedback")}>{T.toFeedback}</Button></div></Section><Section title={T.risk}><p>{c.risk}</p></Section><Section title={T.related}>{c.deals.length ? c.deals.map(deal => <div className={styles.fact} key={deal.id}><strong>{deal.name}</strong><div className={styles.row}><Tag>{deal.stage}</Tag><span>{deal.no}</span></div><p>{deal.goal}</p></div>) : <p>{"\u5c1a\u65e0\u5173\u8054\u5546\u673a\uff0c\u5ba2\u6237\u7ecf\u8425\u53ef\u4ee5\u72ec\u7acb\u5f00\u5c55\u3002"}</p>}</Section><Section title={T.history}><p>{c.title}</p><p className={styles.muted}>{T.cutoff}</p><Button size="md" variant="secondary" onClick={() => enter(d.recorded ? "review" : "prepare")}>{T.continue}</Button></Section></>}
  </div>;
  return <div className={styles.root} data-preview-ready={ready} aria-busy={pending}>
    <ShellHeader className={styles.shellHeader} leading={<ShellBrand logoSrc={PRODUCT_MARK_SRC} label={T.brand}/>} trailing={<div className={styles.row}><Tag tone="warning">{T.tag}</Tag><Button size="md" variant="ghost" aria-label={T.appearance} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}><Icon name="sun" size="sm"/></Button><div className={styles.fontControl}><NativeSelect aria-label={T.font} value={fontSize} onChange={e => setFontSize(e.target.value as "default" | "large")}><option value="default">{T.normalFont}</option><option value="large">{T.largeFont}</option></NativeSelect></div></div>}/>
    <div className={styles.previewBar}><div className={styles.row}>{deviceControl}<Label htmlFor="case">{T.caseLabel}</Label><div className={styles.selectControl}><NativeSelect id="case" disabled={pending} value={caseId} onChange={e => { setCaseId(e.target.value as CaseId); setMode("normal"); setNotice(""); setDrawer(null); setStep("prepare"); }}>{CASES.map(x => <option value={x.id} key={x.id}>{x.label}</option>)}</NativeSelect></div><Label htmlFor="mode">{T.modeLabel}</Label><div className={styles.selectControl}><NativeSelect id="mode" disabled={pending} value={mode} onChange={e => { setMode(e.target.value as Mode); setNotice(""); setDrawer(null); }}>{Object.entries(T.modes).map(([id, label]) => <option value={id} key={id}>{label}</option>)}</NativeSelect></div><Button size="md" variant="ghost" disabled={pending} onClick={() => { update(seed(c)); setStep("prepare"); setMode("normal"); setNotice(""); }}>{T.reset}</Button></div><p className={styles.muted}>{T.boundary}</p></div>
    <div className={styles.entryBar}><Label htmlFor="entry">{"\u5165\u53e3\u4ea4\u63a5\u9884\u89c8"}</Label><div className={styles.selectControl}><NativeSelect id="entry" disabled={pending} value={view} onChange={e => setView(e.target.value as View)}>{Object.entries(T.views).map(([id,label]) => <option key={id} value={id}>{label}</option>)}</NativeSelect></div><span className={styles.muted}>{"\u5ba2\u6237\uff0f\u5546\u673a\u8fdb\u5165\u540c\u4e00\u534f\u4f5c\u7a7a\u95f4\uff0c\u4e0d\u65b0\u589e\u529f\u80fd\u5bfc\u822a"}</span></div>
    {view === "workspace" ? <CollaborationFrame width={wide ? "wide" : "narrow"} mobileView={mobile} onMobileViewChange={setMobile} conversationOpen onOpenConversation={() => setMobile("chat")} hasOutput labels={{title:T.title,conversation:T.mobileChat,boardLabel:T.mobileBoard,name:"\u5c0f\u807f"}} conversation={mode === "denied" ? <EmptyState title={T.deniedTitle}/> : chatPanel} board={<section className={`${workspaceStyles.board} ${styles.visitBoard}`} data-xiaoyu-board>
      <header className={`${workspaceStyles.boardHeader} ${styles.phaseHeader}`}>
        <div className={styles.workspaceIdentity}><div className={styles.workspaceName}><Icon name="squares-four" size="sm"/><h1 className="text-heading-2">{T.title}</h1></div>
        {mode !== "denied" ? <Button size="md" variant="ghost" className={styles.visitContext} aria-label={`${P.background}: ${c.account} / ${c.title}`} onClick={e=>{drawerTrigger.current=e.currentTarget;setDrawer("background");}}><span><strong title={c.account}>{c.account}</strong><small title={c.title}>{c.title}</small></span><Tag className={styles.identityStatus} tone={d.baseline?"info":"neutral"}>{d.baseline?`P${d.baseline.revision}`:T.unconfirmed}</Tag></Button> : null}</div>
        <Tabs value={step} onValueChange={v=>{if(!pending){setStep(v as Step);if(v==="prepare")update({focus:"all"});}}} className={styles.phaseNav}><TabsList aria-label={"\u62dc\u8bbf\u5de5\u4f5c\u73af\u8282"} className={styles.phaseList}>{Object.entries(T.steps).map(([id,label])=><TabsTrigger className={styles.phase} key={id} value={id} disabled={pending}>{label}</TabsTrigger>)}</TabsList></Tabs>
        <div className={styles.mobilePhase}><NativeSelect aria-label={"\u5f53\u524d\u62dc\u8bbf\u73af\u8282"} disabled={pending} value={step} onChange={e=>{setStep(e.target.value as Step);if(e.target.value==="prepare")update({focus:"all"});}}>{Object.entries(T.steps).map(([id,label])=><option key={id} value={id}>{label}</option>)}</NativeSelect></div>
      </header>
      <div className={workspaceStyles.boardScroll}>
      {d.legacyPreparation && mode !== "denied" ? <p className={styles.muted}>{P.legacy}</p> : null}
      {storageUnavailable ? <p role="alert" className={styles.notice}>{T.storageUnavailable}</p> : null}
      {step==="prepare" && d.focus!=="all" && mode!=="denied" ? <div className={styles.focusNote}><span>{"\u5f53\u524d\u805a\u7126\uff1a"}{REVIEW_DEMONSTRATIONS.find(x=>x.focus===d.focus)?.label}</span><Button size="md" variant="ghost" onClick={()=>update({focus:"all"})}>{"\u5c55\u5f00\u5b8c\u6574\u51c6\u5907"}</Button></div> : null}
      {notice ? <p role="status" className={styles.notice}>{notice}</p> : null}
      {mode === "denied" ? <EmptyState title={T.deniedTitle} description={T.deniedText} action={<Button size="xl" onClick={() => setMode("normal")}>{T.restore}</Button>}/> : <>{mode === "changed" ? <div role="alert" className={styles.callout}><h2>{T.changedTitle}</h2><p>{T.changedText}</p><Button size="xl" onClick={() => { setMode("normal"); update({ analysed: false }); setNotice(T.revised); }}>{T.refreshSources}</Button></div> : null}<div className={styles.content}>{step === "prepare" ? preparation : step === "feedback" ? feedback : step === "review" ? review : step === "settle" ? settlement : action}</div></>}
      </div></section>}/> : <main className={styles.nativeScroll}>{mode === "denied" ? <EmptyState title={T.deniedTitle} description={T.deniedText}/> : native}</main>}

    {drawer && mode !== "denied" ? <Drawer open className="max-w-[100vw]" title={drawer === "background" ? P.background : drawer === "material" ? P.document : drawer === "source" ? T.sourceTitle : T.difference} width="lg" onClose={closeDrawer} footer={<Button size="xl" variant="secondary" onClick={closeDrawer}>{T.close}</Button>}><div className={styles.content}>
      {drawer === "background" ? <div data-workboard-block={VISIT_BLOCKS.background.id} data-template-version="1"><p className={styles.muted}>{P.backgroundHint}{" \u00b7 \u5408\u6210\u6837\u4f8b"}</p><Section title={c.account} icon="buildings"><p>{c.risk}</p><p>{c.purpose}</p></Section>{c.deals.map(deal=><Section key={deal.id} title={deal.name} icon="kanban"><div className={styles.row}><Tag>{deal.stage}</Tag><span className={styles.muted}>{deal.no}</span></div><p>{deal.budget}</p><p>{deal.goal}</p><div className={styles.backgroundPerson}><Icon name="user" size="sm"/><span>{deal.person}</span></div></Section>)}<Section title={T.people} icon="users">{d.plan.people.map(person=><div key={person.id} className={styles.backgroundPerson}><Icon name="user" size="sm"/><div><strong>{person.name}</strong><p>{person.detail}</p>{person.temporary?<Tag>{"\u672c\u6b21\u4e34\u65f6\u8865\u5145 \u00b7 \u8eab\u4efd\u5f85\u6838\u5b9e"}</Tag>:null}</div></div>)}</Section></div>
      : drawer === "material" ? <><Tag>{P.sample}</Tag><h2>{material.title}</h2><p>{material.summary}</p><p className={styles.muted}>{"\u4ee5\u4e0b\u662f\u8d44\u6599\u7ed3\u6784\u5efa\u8bae\uff0c\u4e0d\u662f\u5df2\u4e0a\u4f20\u7684\u5ba2\u6237\u6587\u4ef6\u3002"}</p><h3>{P.goal}</h3><ul className={styles.list}>{materialGoals.map(g=><li key={g.id}>{g.text}{" / "}{g.expectedResult}</li>)}</ul><h3>{P.prepare}</h3><ul className={styles.list}>{materialGoals.flatMap(g=>planMatches(c,{...d.plan,goals:[g]})?GOAL_GUIDES[g.id]?.prepare??[]:[P.guidePending]).map((text,index)=><li key={index}>{text}</li>)}</ul></>
      : drawer === "source" ? <><Tag>{T.sample}</Tag><h3>{T.baselineTitle}</h3>{d.baseline?<><p>{goalSummary(d.baseline.goals)}</p><p>{d.baseline.when.replace("T"," ")}{" \u00b7 "}{d.baseline.duration}{P.minutes}</p></>:<p>{T.noBaseline}</p>}{d.legacyPreparation?<><h3>{"\u4e0a\u4e00\u7248\u51c6\u5907\u76ee\u6807"}</h3><p>{d.legacyPreparation}</p><p className={styles.muted}>{d.legacyWhen.replace("T"," ")}{" / P"}{d.legacyRevision}</p><p className={styles.muted}>{P.legacy}</p></>:null}<h3>{T.note}</h3><p>{d.recorded || T.feedbackEmpty}</p>{d.recordedWhen?<p>{T.actual}: {d.recordedWhen.replace("T"," ")}</p>:null}</>
      : <><h3>{T.before}</h3><p>{"\u672c\u6b21\u62df\u8865\u5145\u7684\u65b0\u4fe1\u606f\uff0c\u73b0\u6709\u8bb0\u5f55\u4fdd\u7559\u3002"}</p><h3>{T.after}</h3><p>{items.find(x=>x.id===differenceId)?.text}</p><h3>{T.target}</h3><p>{items.find(x=>x.id===differenceId)?.target}</p><h3>{T.evidence}</h3><p>{differenceId === "B" ? c.feedback.split("\u77e5\u8bc6\u52a9\u624b\u8bae\u9898\uff1a")[1] : differenceId === "A" ? c.feedback.split("\u77e5\u8bc6\u52a9\u624b\u8bae\u9898\uff1a")[0] : d.recorded || T.feedbackEmpty}</p><p className={styles.muted}>{T.localOnly}</p></>}
    </div></Drawer> : null}
  </div>;
}
