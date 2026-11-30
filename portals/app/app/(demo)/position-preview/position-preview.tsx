"use client";
import { useEffect, useRef, useState } from "react";
import { Button, Checkbox, Drawer, EmptyState, Icon, Input, Label, NativeSelect, Section, ShellHeader, Tabs, TabsTrigger, Textarea } from "@vxture/design-ui";
import { ShellBrand, useTheme } from "@vxture/design-system";
import { Tag } from "../../(app)/components/tag";
import { TabsList } from "../../(app)/components/business-controls";
import { PRODUCT_MARK_SRC } from "../../(app)/lib/brand-assets";
import { MessagesProvider } from "../../(app)/lib/i18n/provider";
import { WorkspaceLayoutProvider } from "../../(app)/components/workspace-layout";
import { AssistantComposer, AssistantMessage, AssistantTranscript } from "../../(app)/components/assistant-conversation";
import { CollaborationFrame } from "../../(app)/components/collaboration-frame";
import workspaceStyles from "../../(app)/components/xiaoyu-workspace.module.css";
import { CASES, T } from "./preview-copy";
import styles from "./position-preview.module.css";

type CaseId = typeof CASES[number]["id"];
type Step = keyof typeof T.steps;
type Mode = keyof typeof T.modes;
type View = keyof typeof T.views;
type Draft = { purpose: string; goals: string; when: string; baseline: null | { goals: string; when: string; revision: number }; editing: boolean; note: string; recorded: string; actualWhen: string; recordedWhen: string; feedbackRevision: number; chatDraft: string; analysed: boolean; receipts: string[]; selected: string[]; done: boolean; nextRound: boolean; supplements: string[]; partialTried: boolean };
const KEY = "yucer.po00.design.v2";
const seed = (c: typeof CASES[number]): Draft => ({ purpose: c.purpose, goals: c.goals, when: "2026-12-02T14:00", baseline: null, editing: true, note: "", recorded: "", actualWhen: "2026-12-02T15:00", recordedWhen: "", feedbackRevision: 0, chatDraft: "", analysed: false, receipts: [], selected: [], done: false, nextRound: false, supplements: [], partialTried: false });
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
  const [drawer, setDrawer] = useState<"source" | "difference" | null>(null);
  const drawerTrigger = useRef<HTMLButtonElement | null>(null);
  function closeDrawer() { setDrawer(null); requestAnimationFrame(() => drawerTrigger.current?.focus()); }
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
    try { const value = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
      if (value?.version === 2 && CASES.every(x => typeof value.drafts?.[x.id]?.goals === "string" && Array.isArray(value.drafts[x.id].receipts))) setDrafts(value.drafts);
    } catch { /* Design state may be discarded without affecting business data. */ }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try { sessionStorage.setItem(KEY, JSON.stringify({ version: 2, drafts })); setStorageUnavailable(false); }
    catch { setStorageUnavailable(true); }
  }, [drafts, ready]);
  const enter = (s: Step = "prepare") => { setView("workspace"); setStep(s); setMobile("board"); setNotice(""); };
  const exampleFeedback = mode === "sparse" ? "\u4ea4\u6d41\u987a\u5229\uff0c\u5ba2\u6237\u8ba4\u53ef\u3002" : mode === "conflict" ? T.conflictText : c.feedback;
  const isExample = d.recorded === exampleFeedback && (!d.baseline || d.baseline.goals === c.goals);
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
    const content = `# ${c.title}\n\n${T.tag} - ${T.localOnly}\n\n${c.account}\n\n## ${T.goal}\n${d.baseline.goals}\n\n## ${T.agenda}\n${c.agenda.map(x => "- " + x).join("\n")}\n\n## ${T.talk}\n${c.deals.map(x => x.name + ": " + x.talk).join("\n\n")}\n\n${T.cutoff}\n`;
    const url = URL.createObjectURL(new Blob([content], { type: "text/markdown;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = `po00-${c.id}-prepare-p${d.baseline.revision}.md`; a.click(); URL.revokeObjectURL(url);
  }
  const sourceButton = <Button size="md" variant="ghost" onClick={e => { drawerTrigger.current = e.currentTarget; setDrawer("source"); }}><Icon name="book-open" size="xs"/>{T.source}</Button>;
  const feedback = <Section title={T.feedbackTitle} icon="edit">
    <Label htmlFor="actual">{T.actual}</Label><Input id="actual" type="datetime-local" disabled={pending} value={d.actualWhen} onChange={e => update({ actualWhen: e.target.value })} />
    <Label htmlFor="feedback">{T.note}</Label><Textarea id="feedback" rows={7} disabled={pending} value={d.note} onChange={e => update({ note: e.target.value, analysed: false })}/>
    <div className={styles.actions}><Button size="md" variant="secondary" disabled={pending} onClick={() => update({ note: exampleFeedback, analysed: false })}>{T.load}</Button><Button size="xl" disabled={pending || !canAct || !d.note.trim() || !d.actualWhen} onClick={() => localOperation(() => { update({ ...resetDerived, recorded: d.note, recordedWhen: d.actualWhen, feedbackRevision: d.feedbackRevision + 1 }); setNotice(T.saved); })}>{T.record}</Button></div>
    <p className={styles.muted}>{T.privacy}</p>
    <Section title={T.materialTitle}><p>{T.materialName}</p><p className={styles.muted}>{T.materialHint}</p>{mode === "material" ? <><p role="alert" className="text-warning-text">{T.materialFail}</p><Button size="md" variant="secondary" onClick={() => setMode("normal")}>{T.materialRetry}</Button></> : <Tag tone="info">{"\u793a\u4f8b\u5f15\u7528 \u00b7 \u7b2c2\u9875"}</Tag>}</Section>
    {d.recorded ? <div className={styles.callout}><Tag tone="success">{recordedLabel}</Tag><p>{T.actual}: {d.recordedWhen.replace("T", " ")}{" \u00b7 \u5317\u4eac\u65f6\u95f4"}</p><p>{d.baseline ? `${T.baseline} P${d.baseline.revision}: ${d.baseline.goals}` : T.noBaseline}</p><Button size="xl" onClick={analyse}>{T.analyse}</Button></div> : null}
  </Section>;
  const preparation = <>
    <Section title={T.goal} icon="target">
      <div className={styles.fields}><div><Label htmlFor="purpose">{T.purpose}</Label><Input id="purpose" disabled={!d.editing || pending} value={d.purpose} onChange={e => update({ purpose: e.target.value })}/></div><div><Label htmlFor="when">{T.when}</Label><Input id="when" type="datetime-local" disabled={!d.editing || pending} value={d.when} onChange={e => update({ when: e.target.value })}/></div></div>
      <Label htmlFor="goals">{T.goal}</Label><Textarea id="goals" rows={3} disabled={!d.editing || pending} value={d.goals} onChange={e => update({ ...resetDerived, goals: e.target.value })}/>
      <p className={styles.muted}>{T.snapshot}</p>
      <div className={styles.actions}><Button size="xl" variant="secondary" onClick={() => setNotice(T.saved)}>{T.draft}</Button>{d.editing ? <Button size="xl" disabled={!canAct || !d.goals.trim() || !d.when || !d.purpose.trim() || !!d.recorded} onClick={() => { update({ ...resetDerived, baseline: { goals: d.goals, when: d.when, revision: (d.baseline?.revision ?? 0) + 1 }, editing: false }); setNotice(T.confirmed); }}>{T.confirm}</Button> : <Button size="xl" variant="secondary" disabled={!!d.recorded} onClick={() => update({ editing: true })}>{T.edit}</Button>}</div>
    </Section>
    <Section title={T.fact} icon="buildings" action={sourceButton}><p>{c.risk}</p>{c.deals.map(deal => <div key={deal.id} className={styles.fact}><div className={styles.row}><strong>{deal.name}</strong><Tag>{deal.stage}</Tag></div><p className={styles.muted}>{deal.no}{" \u00b7 "}{deal.budget}</p><p>{deal.goal}</p></div>)}</Section>
    <Section title={T.people} icon="users"><ul className={styles.list}>{c.people.map(x => <li key={x}>{x}</li>)}</ul></Section>
    <Section title={T.talk} icon="chat-circle">{c.deals.length ? c.deals.map(deal => <div key={deal.id} className={styles.fact}><Tag>{deal.name}</Tag><p>{deal.talk}</p><p className={styles.muted}>{deal.person}</p></div>) : <p>{"\u201c\u73b0\u5728\u6700\u8017\u8d39\u65f6\u95f4\u7684\u6c47\u603b\u73af\u8282\u5728\u54ea\u91cc\uff1f\u80fd\u5426\u5148\u770b\u4e00\u4efd\u73b0\u884c\u6a21\u677f\uff0c\u4e86\u89e3\u95ee\u9898\u5f71\u54cd\uff1f\u201d"}</p>}</Section>
    <Section title={T.agenda} icon="list-checks"><ol className={styles.list}>{c.agenda.map(x => <li key={x}>{x}</li>)}</ol></Section>
    <div className={styles.actions}><Button size="xl" variant="secondary" disabled={!d.baseline || mode === "changed"} onClick={exportExample}>{T.export}</Button><Button size="xl" onClick={() => setStep("feedback")}>{T.toFeedback}<Icon name="arrow-right" size="xs"/></Button></div><p className={styles.muted}>{T.exportHint}</p>
  </>;
  const review = validAnalysis ? <>
    <Section title={T.reviewTitle} icon="scales" action={sourceButton}><p className={styles.muted}>{T.reviewHint}</p>{!d.baseline ? <p className="text-warning-text">{T.noBaseline}</p> : null}<div className={styles.callout}><h3>{T.goalCompare}</h3><Tag tone="warning">{mode === "sparse" || mode === "conflict" || !d.baseline ? T.unknown : T.partial}</Tag><p>{mode === "sparse" ? T.sparseText : mode === "conflict" ? T.conflictText : c.finding}</p></div></Section>
    {mode === "sparse" || mode === "conflict" ? <Section title={mode === "sparse" ? T.sparseTitle : T.conflictTitle}><p>{mode === "sparse" ? T.sparseText : T.conflictText}</p></Section> : <><Section title={T.positive} icon="check-circle"><p>{c.positive}</p>{sourceButton}</Section><Section title={T.gap} icon="search"><p>{c.gap}</p>{sourceButton}</Section><Section title={T.mistake} icon="warning"><p>{T.noMistake}</p></Section></>}
    <Section title={T.private} icon="lock"><p>{T.privateText}</p></Section>
    <Section title={T.businessReport}><p>{mode === "sparse" || mode === "conflict" ? T.unknown : c.business}</p><Button size="xl" disabled={mode === "sparse" || mode === "conflict"} onClick={() => { update({ selected: items.map(x => x.id) }); setStep("settle"); }}>{T.settleTitle}</Button></Section>
  </> : <Section title={T.notAnalysed}><p>{mode === "model" ? T.analyseFail : d.recorded && !isExample ? T.custom : T.notRecorded}</p><Button size="xl" disabled={!d.recorded || mode === "changed"} onClick={analyse}>{T.analyse}</Button>{mode === "model" ? <Button size="md" variant="secondary" onClick={() => setMode("normal")}>{T.retry}</Button> : null}</Section>;
  const settlement = canSettle ? <Section title={T.settleTitle} icon="clipboard"><p className={styles.muted}>{T.settleHint}</p>{items.map(item => <div key={item.id} className={styles.item}><label className={styles.row}><Checkbox checked={d.selected.includes(item.id)} disabled={pending || d.receipts.includes(item.id)} onCheckedChange={v => update({ selected: v === true ? [...d.selected, item.id] : d.selected.filter(x => x !== item.id) })}/><strong>{item.kind}</strong><Tag>{item.target}</Tag></label><p>{item.text}</p><div className={styles.row}><Button size="md" variant="ghost" onClick={e => { drawerTrigger.current = e.currentTarget; setDifferenceId(item.id); setDrawer("difference"); }}>{T.difference}</Button>{d.receipts.includes(item.id) ? <Tag tone="success">{T.receipt} R-{item.id}</Tag> : <Tag>{T.pending}</Tag>}</div></div>)}<div className={styles.actions}><Button size="xl" disabled={pending || !d.selected.length} onClick={apply}>{T.apply}</Button><Button size="xl" variant="secondary" onClick={() => setStep("action")}>{T.actionTitle}</Button></div></Section> : <EmptyState title={T.nothing}/>;
  const action = <Section title={T.actionTitle} icon="flag"><p className={styles.muted}>{T.actionHint}</p>{d.receipts.includes("action") ? <div className={styles.item}><Tag tone={d.done ? "success" : "info"}>{d.done ? T.done : T.pending}</Tag><h3>{c.action}</h3><p>{"\u8d1f\u8d23\u4eba\uff1a\u672c\u4eba \u00b7 2026-12-04 \u00b7 \u9a8c\u6536\uff1a\u53d6\u5f97\u5bf9\u65b9\u786e\u8ba4\u7684\u8d44\u6599\u4e0e\u4e0b\u4e00\u6b21\u6c9f\u901a\u5b89\u6392\u3002"}</p>{d.done ? <p>{"\u7ed3\u679c\u6837\u4f8b\uff1a\u5df2\u53d6\u5f97\u8d44\u6599\u6e05\u5355\uff0c\u7ea6\u5b9a\u4e0b\u4e00\u6b21\u6c9f\u901a\uff1b\u5546\u673a\u9636\u6bb5\u548c\u627f\u8bfa\u72b6\u6001\u4fdd\u6301\u539f\u6d41\u7a0b\u3002"}</p> : <Button size="xl" disabled={!canAct} onClick={() => update({ done: true })}>{T.markDone}</Button>}<Button size="xl" variant="secondary" disabled={!canAct} onClick={() => update({ nextRound: true })}>{T.nextVisit}</Button>{d.nextRound ? <div className={styles.callout}><Tag tone="info">{T.nextDraft}</Tag><p>{T.newRound}</p><p className={styles.muted}>{"\u5173\u8054\u672c\u6b21\u590d\u76d8\u793a\u4f8b\uff0c\u4e0d\u81ea\u52a8\u786e\u8ba4\u4e0b\u4e00\u6b21\u5b89\u6392\u3002"}</p></div> : null}</div> : <EmptyState title={T.nothing}/>}</Section>;
  const chatPanel = <section className={workspaceStyles.conversation} aria-label={T.chatTitle}>
    <div className={workspaceStyles.chatHeader}><span className={styles.row}><Icon name="sparkles" size="sm"/><strong>{"\u5c0f\u807f"}</strong><Tag>{"\u9010\u9879\u786e\u8ba4"}</Tag></span><div className={styles.row}><Button size="icon-xl" variant="ghost" aria-label={wide ? "\u4f7f\u7528\u7a84\u9762\u677f" : "\u4f7f\u7528\u5bbd\u9762\u677f"} onClick={() => setWide(v => !v)}><Icon name="arrow-left-right" size="sm"/></Button><Tag>{"\u672c\u5730\u4efb\u52a1\u793a\u4f8b"}</Tag></div></div>
    <div className={workspaceStyles.chatBody}><p className={styles.muted}>{c.account}{" / "}{c.title}</p><AssistantTranscript revision={d.supplements.length}><AssistantMessage role="assistant"><p>{T.chatWelcome}</p><p className={styles.muted}>{T.privateChat}</p></AssistantMessage>{d.supplements.map((x, i) => <AssistantMessage role="user" key={i}><p>{x}</p></AssistantMessage>)}</AssistantTranscript></div>
    <div className={workspaceStyles.composer}><AssistantComposer id="po00-chat-input" value={d.chatDraft} onChange={v => update({ chatDraft: v })} onSend={() => { update({ supplements: [...d.supplements, d.chatDraft], chatDraft: "" }); setNotice(T.chatKept); }} placeholder={T.chatPlaceholder} compact extra={<span className={styles.muted}>{"\u4e0d\u8c03\u7528\u6a21\u578b"}</span>}/></div>
  </section>;
  const native = <div className={styles.native}>
    <header className={styles.title}><Icon name={view === "account" ? "buildings" : view === "opportunity" ? "kanban" : "file-text"} size="lg"/><div><h1>{view === "account" ? c.account : view === "quote" ? T.quoteTitle : c.deals[0]?.name ?? T.customer}</h1><p className={styles.muted}>{T.entry}{" \u00b7 "}{T.localOnly}</p></div></header>
    {view === "quote" ? <><div className={styles.callout}>{T.quoteGap}</div><Section title={T.price}><p>{T.quotePrice}</p></Section><Section title={T.approval}><p>{T.quoteApproval}</p><Button size="xl" onClick={() => enter()}>{T.quoteAction}</Button></Section></> : <><div className={styles.summary}><span>{T.related} <strong>{c.deals.length}</strong></span><span>{T.state} <strong>{d.recorded ? recordedLabel : d.baseline ? T.confirmed : T.unconfirmed}</strong></span></div><Section title={T.summary}><p>{c.purpose}</p><div className={styles.actions}><Button size="xl" onClick={() => enter()}>{d.baseline ? T.continue : T.visit}</Button><Button size="xl" variant="secondary" onClick={() => enter("feedback")}>{T.toFeedback}</Button></div></Section><Section title={T.risk}><p>{c.risk}</p></Section><Section title={T.related}>{c.deals.length ? c.deals.map(deal => <div className={styles.fact} key={deal.id}><strong>{deal.name}</strong><div className={styles.row}><Tag>{deal.stage}</Tag><span>{deal.no}</span></div><p>{deal.goal}</p></div>) : <p>{"\u5c1a\u65e0\u5173\u8054\u5546\u673a\uff0c\u5ba2\u6237\u7ecf\u8425\u53ef\u4ee5\u72ec\u7acb\u5f00\u5c55\u3002"}</p>}</Section><Section title={T.history}><p>{c.title}</p><p className={styles.muted}>{T.cutoff}</p><Button size="md" variant="secondary" onClick={() => enter(d.recorded ? "review" : "prepare")}>{T.continue}</Button></Section></>}
  </div>;
  return <div className={styles.root} data-preview-ready={ready} aria-busy={pending}>
    <ShellHeader className={styles.shellHeader} leading={<ShellBrand logoSrc={PRODUCT_MARK_SRC} label={T.brand}/>} trailing={<div className={styles.row}><Tag tone="warning">{T.tag}</Tag><Button size="md" variant="ghost" aria-label={T.appearance} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}><Icon name="sun" size="sm"/></Button><div className={styles.fontControl}><NativeSelect aria-label={T.font} value={fontSize} onChange={e => setFontSize(e.target.value as "default" | "large")}><option value="default">{T.normalFont}</option><option value="large">{T.largeFont}</option></NativeSelect></div></div>}/>
    <div className={styles.previewBar}><div className={styles.row}>{deviceControl}<Label htmlFor="case">{T.caseLabel}</Label><div className={styles.selectControl}><NativeSelect id="case" disabled={pending} value={caseId} onChange={e => { setCaseId(e.target.value as CaseId); setMode("normal"); setNotice(""); setDrawer(null); setStep("prepare"); }}>{CASES.map(x => <option value={x.id} key={x.id}>{x.label}</option>)}</NativeSelect></div><Label htmlFor="mode">{T.modeLabel}</Label><div className={styles.selectControl}><NativeSelect id="mode" disabled={pending} value={mode} onChange={e => { setMode(e.target.value as Mode); setNotice(""); setDrawer(null); }}>{Object.entries(T.modes).map(([id, label]) => <option value={id} key={id}>{label}</option>)}</NativeSelect></div><Button size="md" variant="ghost" disabled={pending} onClick={() => { update(seed(c)); setStep("prepare"); setMode("normal"); setNotice(T.saved); }}>{T.reset}</Button></div><p className={styles.muted}>{T.boundary}</p></div>
    <div className={styles.entryBar}><Label htmlFor="entry">{"\u5165\u53e3\u4ea4\u63a5\u9884\u89c8"}</Label><div className={styles.selectControl}><NativeSelect id="entry" disabled={pending} value={view} onChange={e => setView(e.target.value as View)}>{Object.entries(T.views).map(([id,label]) => <option key={id} value={id}>{label}</option>)}</NativeSelect></div><span className={styles.muted}>{"\u5ba2\u6237\uff0f\u5546\u673a\u8fdb\u5165\u540c\u4e00\u534f\u4f5c\u7a7a\u95f4\uff0c\u4e0d\u65b0\u589e\u529f\u80fd\u5bfc\u822a"}</span></div>
    {view === "workspace" ? <CollaborationFrame width={wide ? "wide" : "narrow"} mobileView={mobile} onMobileViewChange={setMobile} conversationOpen onOpenConversation={() => setMobile("chat")} hasOutput labels={{title:T.title,conversation:T.mobileChat,boardLabel:T.mobileBoard,name:"\u5c0f\u807f"}} conversation={mode === "denied" ? <EmptyState title={T.deniedTitle}/> : chatPanel} board={<section className={workspaceStyles.board} data-xiaoyu-board>
      <header className={workspaceStyles.boardHeader}><div className={styles.row}><Icon name="squares-four" size="sm"/><h1 className="text-heading-2">{T.title}</h1><Tag tone="info">{"\u62dc\u8bbf\u4efb\u52a1\u793a\u4f8b"}</Tag></div><span className={styles.muted}>{"\u590d\u7528\u73b0\u6709 /copilot \u5de5\u4f5c\u6846\u67b6"}</span></header>
      <div className={workspaceStyles.boardScroll}>{mode !== "denied" ? <header className={styles.title}><Icon name="users" size="lg"/><div><h2 className="text-heading-3">{c.title}</h2><div className={styles.row}><span>{c.account}</span><Tag>{c.label}</Tag><Tag tone={d.baseline ? "info" : "neutral"}>{d.baseline ? `${T.confirmed} P${d.baseline.revision}` : T.unconfirmed}</Tag></div><p className={styles.muted}>{T.cutoff}</p></div></header> : null}
      <Tabs value={step} onValueChange={v => { if (!pending) setStep(v as Step); }}><TabsList aria-label={T.title} className={styles.tabs}>{Object.entries(T.steps).map(([id, label]) => <TabsTrigger key={id} value={id} disabled={pending}>{label}</TabsTrigger>)}</TabsList></Tabs>
      {storageUnavailable ? <p role="alert" className={styles.notice}>{T.storageUnavailable}</p> : null}
      {notice ? <p role="status" className={styles.notice}>{notice}</p> : null}
      {mode === "denied" ? <EmptyState title={T.deniedTitle} description={T.deniedText} action={<Button size="xl" onClick={() => setMode("normal")}>{T.restore}</Button>}/> : <>{mode === "changed" ? <div role="alert" className={styles.callout}><h2>{T.changedTitle}</h2><p>{T.changedText}</p><Button size="xl" onClick={() => { setMode("normal"); update({ analysed: false }); setNotice(T.revised); }}>{T.refreshSources}</Button></div> : null}<div className={styles.content}>{step === "prepare" ? preparation : step === "feedback" ? feedback : step === "review" ? review : step === "settle" ? settlement : action}</div></>}
      </div></section>}/> : <main className={styles.nativeScroll}>{mode === "denied" ? <EmptyState title={T.deniedTitle} description={T.deniedText}/> : native}</main>}

    {drawer && mode !== "denied" ? <Drawer open className="max-w-[100vw]" title={drawer === "source" ? T.sourceTitle : T.difference} width="md" onClose={closeDrawer} footer={<Button size="xl" variant="secondary" onClick={closeDrawer}>{T.close}</Button>}><div className={styles.content}>{drawer === "source" ? <><Tag>{T.sample}</Tag><h3>{T.baselineTitle}</h3><p>{d.baseline?.goals ?? T.noBaseline}</p><h3>{T.note}</h3><p>{d.recorded || T.feedbackEmpty}</p>{d.recordedWhen ? <p>{T.actual}: {d.recordedWhen.replace("T", " ")}</p> : null}</> : <><h3>{T.before}</h3><p>{"\u672a\u786e\u8ba4\u7684\u65b0\u4fe1\u606f\uff0c\u4e0d\u8986\u76d6\u73b0\u6709\u4e8b\u5b9e\u3002"}</p><h3>{T.after}</h3><p>{items.find(x => x.id === differenceId)?.text}</p><h3>{T.target}</h3><p>{items.find(x => x.id === differenceId)?.target}</p><h3>{T.evidence}</h3><p>{differenceId === "B" ? c.feedback.split("\u77e5\u8bc6\u52a9\u624b\u8bae\u9898\uff1a")[1] : differenceId === "A" ? c.feedback.split("\u77e5\u8bc6\u52a9\u624b\u8bae\u9898\uff1a")[0] : d.recorded || T.feedbackEmpty}</p><p className={styles.muted}>{T.localOnly}</p></>}</div></Drawer> : null}
  </div>;
}
