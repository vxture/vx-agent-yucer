"use client";

import { runProgress } from "../../domains/copilot/lib/run-progress";
import { directBusinessIntent } from "../../domains/copilot/lib/direct-creation";
import { basicLookupFromInput } from "../../domains/copilot/lib/basic-lookup";
import { isInstalmentCreation } from "../../domains/delivery/lib/instalment-creation";

import { isMilestoneCreation } from "../../domains/delivery/lib/milestone-creation";

import { isCustomerCreation, isCustomerBasicsRequest } from "../../domains/account/lib/customer-draft";
import { isProjectCreation } from "../../domains/delivery/lib/project-creation";
import { isContractCreation } from "../../domains/delivery/lib/contract-creation";
import { isSolutionCreation } from "../../domains/catalog/lib/solution-creation";
import { isSegmentCreation } from "../../domains/strategy/lib/segment-creation";
import { isExecutionCreation } from "../../domains/campaign/lib/execution-creation";
import { isCampaignCreation } from "../../domains/campaign/lib/creation";
import { isVisitCreation } from "../../domains/account/lib/visit-draft";
import { isOpportunityCreation } from "../../domains/pipeline/lib/opportunity-draft";
import { isProductCreation } from "../../domains/catalog/lib/product-draft";
import { isContactCreation } from "../../domains/account/lib/contact-draft";
import { isLeadCreation } from "../../domains/signal/lib/lead-draft";
import { XiaoyuMarkdown } from "./xiaoyu-markdown";
import { useXiaoyuCatalog } from "./use-xiaoyu-catalog";
import { readableText } from "../../domains/copilot/lib/form-review";
import { XiaoyuInputTools } from "./xiaoyu-input-tools";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Banner, Button, Card, Collapsible, CollapsibleContent, CollapsibleTrigger, DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuSeparator, DropdownMenuTrigger, Icon, Popover, PopoverContent, StatusBadge,
  PopoverTrigger, Textarea,
} from "@vxture/design-ui";
import { AssistantComposer, AssistantMessage, AssistantTranscript } from "./assistant-conversation";
import { useXiaoyu, useXiaoyuContinuity } from "./xiaoyu-provider";
import { XiaoyuTaskContext } from "./xiaoyu-task-context";
import { XiaoyuDirectCreation } from "./xiaoyu-direct-creation";
import { XiaoyuOperationSummary } from "./xiaoyu-operation-summary";
import { TaskBriefPanel } from "./xiaoyu-task-brief";
import { useMessages } from "../lib/i18n/provider";
import { workspaceHref } from "../lib/xiaoyu-client";
import { UUID } from "../../domains/copilot/lib/task-contract";
import type { Dictionary } from "../lib/i18n/dictionary";
import type { TaskRecord } from "../../domains/copilot/task-store";
import { ConfirmDestructive } from "./confirm-destructive";
import { XiaoyuTopics } from "./xiaoyu-topics";
import { XiaoyuResearch } from "./xiaoyu-research";
import { XiaoyuFormLinks } from "./xiaoyu-form-link";
import { useXiaoyuExecution } from "./xiaoyu-execution-provider";
import { XiaoyuHandoff } from "./xiaoyu-handoff";
import { AssistantWidthToggle, useAssistantWidth } from "./assistant-width";
import { useAssistantVisibility } from "./assistant-visibility";
import { CollaborationFrame } from "./collaboration-frame";
import { WorkspaceContent } from "./workspace-layout";
import { AssistantMode } from "./assistant-mode";
import styles from "./xiaoyu-workspace.module.css";
import { taskWorkspaceView, type WorkspaceView } from "../../domains/copilot/lib/workspace-view";
import { historyDisplayStatus, XiaoyuHistoryState } from "./xiaoyu-history-state";

type Copy = Dictionary["XIAOYU_TEXT"];
const taskStatus = (t: Copy, status: TaskRecord["status"]) =>
  ({ active: t.statusActive, paused: t.statusPaused, completed: t.statusCompleted, cancelled: t.statusCancelled })[status];

function errorText(code: string, t: Copy) {
  code = code.toUpperCase();
  if (/SOURCE_CHANGED/.test(code)) return t.sourceChanged;
  if (/SOURCE_UNAVAILABLE|NOT_FOUND/.test(code)) return t.sourceUnavailable;
  if (/ACCESS_CHANGED|POLICY_DENIED|NOT_ENTITLED/.test(code)) return t.accessChanged;
  if (/CONFLICT/.test(code)) return t.conflict;
  if (/BUDGET_EXHAUSTED/.test(code)) return t.budgetExceeded;
  if (/VERIFICATION_UNAVAILABLE/.test(code)) return t.verificationUnavailable;
  if (/PERSISTENCE_FAILED/.test(code)) return t.persistenceFailed;
  if (/COMPLETION_FAILED/.test(code)) return t.completionFailed;
  if (/REQUEST_INTERRUPTED/i.test(code)) return t.stoppedGeneration;
  if (/MODEL_FAILED/.test(code)) return t.modelFailed;
  if (/INVALID_FORM_FIELDS/.test(code)) return t.formInputFailed;
  if (/TOOL_DENIED/.test(code)) return t.toolDenied;
  if (/QUOTA/.test(code)) return t.quota;
  if (/RULE_CHANGED/.test(code)) return t.ruleChanged;
  return t.unavailable;
}

function AgentMark({ large = false }: { readonly large?: boolean }) {
  return <span className={large ? styles.agentMarkLarge : styles.agentMark} aria-hidden="true">
    <Icon name="sparkles" size={large ? "lg" : "sm"} weight="fill" />
  </span>;
}

export function XiaoyuWorkspace({ initialTask, today = false, editor }: { readonly initialTask?: string; readonly today?: boolean; readonly editor?: ReactNode }) {
  const panel = useAssistantVisibility();
  const { client, loading, busy, notesDirty } = useXiaoyu();
  const selected = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (!initialTask || !UUID.test(initialTask) || loading || busy || notesDirty || selected.current === initialTask) return;
    selected.current = initialTask;
    if (client.getSnapshot().bundle?.task.id !== initialTask) void client.select(initialTask);
  }, [client, initialTask, loading, busy, notesDirty]);
  if (today) return <WorkspaceContent canvas><section className={styles.todayBoard} data-xiaoyu-board><XiaoyuTopics compact daily onDiscuss={panel.open} /></section></WorkspaceContent>;
  return <XiaoyuSurface full editor={editor} />;
}

function TaskResultPanel({ panel, labels }: { readonly panel: string; readonly labels: Record<string, string> }) {
  const { XIAOYU_TEXT: T, XIAOYU_FORMS: F } = useMessages();
  const { bundle } = useXiaoyu();
  if (panel === "context") return <TaskContext labels={labels}/>;
  if (panel === "forms") return <XiaoyuFormLinks/>;
  if (panel === "sources") return <XiaoyuResearch/>;
  if (panel === "activity") return <TaskActivity/>;
  const view = taskWorkspaceView(bundle);
  const latest = bundle?.messages.find(message => message.id === view.overviewMessageId);
  if (!latest) return null;
  return <Card className="gap-sm p-md">
          <h3 className="flex items-center gap-sm text-label"><Icon name="lightbulb" size="sm" />{T.boardConclusion}</h3>
          <Collapsible key={latest.id}>
            <div className={`${styles.reportPreview} line-clamp-4`}><XiaoyuMarkdown text={latest.content} labels={labels} unavailable={F.referenceUnavailable}/></div>
            <CollapsibleContent className="mt-sm"><XiaoyuMarkdown text={latest.content} labels={labels} unavailable={F.referenceUnavailable}/></CollapsibleContent>
            <CollapsibleTrigger asChild><Button size="md" variant="ghost" className={styles.reportToggle}>
              <span className={styles.expandReport}>{T.expandConclusion}</span><span className={styles.collapseReport}>{T.collapseConclusion}</span><Icon name="chevron-down" size="sm" />
            </Button></CollapsibleTrigger>
          </Collapsible>
        </Card>;
}
function TaskBoardResult({ outputKey, labels }: { readonly outputKey: string; readonly labels: Record<string, string> }) {
  const { XIAOYU_TEXT: T, HOME_OVERVIEW_TEXT: H } = useMessages();
  const { bundle, loading, recoveryTaskId, direct, directRequestId } = useXiaoyu();
  if (loading) return <output className="text-body text-muted-foreground">{H.taskRestoring}</output>;
  if (direct || directRequestId) return <XiaoyuOperationSummary/>;
  if (!outputKey) return <div className={styles.boardEmpty}>
    <Icon name="clipboard" size="lg" className="text-muted-foreground"/>
    <h2 className="text-label-medium">{T.boardEmpty}</h2>
    <p className="max-w-prose text-body text-muted-foreground">{T.boardEmptyHint}</p>
  </div>;
  return <>
    {recoveryTaskId ? <XiaoyuFormLinks/> : null}
    {taskWorkspaceView(bundle).panels.map(panel => <TaskResultPanel key={panel} panel={panel} labels={labels}/>)}
  </>;
}
function TaskBoard({ outputKey, editor, labels }: { readonly labels: Record<string, string>; readonly editor?: ReactNode; readonly outputKey: string }) {
  const { XIAOYU_TEXT: T, HOME_OVERVIEW_TEXT: H } = useMessages();
  const { bundle, busy, direct, directRequestId } = useXiaoyu();
  const short = !!direct || !!directRequestId;
  const view = taskWorkspaceView(bundle);
  if (busy && bundle?.task.status === "active") view.stage = "running";
  return <section data-xiaoyu-board className={styles.board} aria-label={T.boardTitle}>
    <header className={styles.boardHeader}>
      <div className="flex min-w-0 flex-1 items-center gap-md">
        <span className="flex shrink-0 items-center gap-sm"><Icon name="squares-four" size="sm"/><h1 className="text-heading-2">{H.workspace}</h1></span>
        {bundle && !short ? <TaskIdentity view={view}/> : null}
      </div>
      <Button asChild size="md" variant="ghost"><Link href="/copilot/today" aria-label={H.today}><span className={styles.sceneLinkLabel}>{H.today}</span><Icon name="arrow-right" size="sm"/></Link></Button>
    </header>
    <div className={styles.boardScroll}>
      {editor}
      {bundle && !short ? <TaskBriefPanel/> : null}
      <TaskBoardResult outputKey={outputKey} labels={labels}/>
      {busy ? <p className="text-body-small text-muted-foreground">{T.boardUpdating}</p> : null}
    </div>
  </section>;
}

function TaskContext({ labels }: { readonly labels: Record<string, string> }) {
  const { bundle, input } = useXiaoyu();
  const { HOME_OVERVIEW_TEXT: H, XIAOYU_FORMS: F } = useMessages();
  if (!bundle) return null;
  const notes = bundle.drafts.find(d => d.key === "notes" && d.contractVersion === "private-notes/1")?.text;
  const lastQuestion = bundle.messages.findLast(m => m.role === "user")?.content;
  return <Card className="gap-md p-lg" data-task-saved-context>
    <h2 className="flex items-center gap-sm text-label"><Icon name="clipboard" size="sm" />{H.taskContext}</h2>
    <XiaoyuMarkdown text={bundle.task.goal} labels={labels} unavailable={F.referenceUnavailable} />
    {notes ? <div className="space-y-xs"><h3 className="text-body-small text-muted-foreground">{H.savedNotes}</h3><XiaoyuMarkdown text={notes} labels={labels} unavailable={F.referenceUnavailable} /></div> : null}
    {lastQuestion || input ? <div className="space-y-xs"><h3 className="text-body-small text-muted-foreground">{input ? H.savedInput : H.continueTask}</h3><XiaoyuMarkdown text={input || lastQuestion!} labels={labels} unavailable={F.referenceUnavailable} /></div> : null}
    {bundle.references.length ? <p className="text-body-small text-muted-foreground">{H.savedReferences} \u00b7 {bundle.references.length}</p> : null}
    <p className="text-body-small text-muted-foreground">{H.taskContextHint}</p>
  </Card>;
}

function TaskIdentity({ view }: { readonly view: WorkspaceView }) {
  const { bundle } = useXiaoyu();
  const { XIAOYU_WORKSPACE: W } = useMessages();
  return <div className={styles.taskIdentity} role="group" aria-label={W.identity} data-task-identity>
    <span className={styles.taskType}>{W.kinds[view.kind]}</span>
    <span className={styles.taskName} title={readableText(bundle?.task.goal??"")}>{readableText(bundle?.task.goal??"")}</span>
    <span className={styles.taskStage} data-stage={view.stage}>{W.stages[view.stage]}</span>
  </div>;
}

function TaskActivity() {
  const { bundle } = useXiaoyu();
  const { XIAOYU_WORKSPACE: W } = useMessages();
  if (!bundle) return null;
  return <Card className="gap-sm p-md" data-task-activity>
    <h3 className="flex items-center gap-sm text-label"><Icon name="list-checks" size="sm" />{W.activity}</h3>
    <p className="text-body-small text-muted-foreground">{W.activityHint}</p>
    {bundle.turns.slice(-5).reverse().map(turn => <div key={turn.id} className="flex min-w-0 items-center gap-md border-t border-border pt-sm">
      <Icon name={turn.status === "failed" ? "warning" : turn.status === "succeeded" ? "check-circle" : "clock"} size="sm" className="shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1 truncate text-body">{readableText(bundle.messages.find(m=>m.id===turn.userMessageId)?.content ?? W.previousTurn)}</span>
      <StatusBadge tone={turn.status === "failed" ? "warning" : "neutral"} icon={false}>{W.turns[turn.status]}</StatusBadge>
    </div>)}
  </Card>;
}

function ConversationHistory() {
  const { XIAOYU_TEXT: T } = useMessages();
  const state = useXiaoyu();
  const { client, bundle, tasks, busy, loading, notesDirty, forkPending } = state;
  const historyStatus = historyDisplayStatus(state);
  const continuity = useXiaoyuContinuity();
  const executionPending = useXiaoyuExecution()?.pending;
  const [open, setOpen] = useState(false);
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <Button size="icon-default" variant="ghost" aria-label={T.history} title={T.history} data-assistant-history>
        <Icon name="list" size="sm" />
      </Button>
    </PopoverTrigger>
    <PopoverContent align="end" width="md" className={styles.history} aria-label={T.history}>
      <h3 className="mb-xs text-label">{T.history}</h3>
      {historyStatus === "ready" && tasks.length ? <nav className="flex flex-col gap-2xs" aria-label={T.history}>
        {tasks.map(row => <Button key={row.id} variant={bundle?.task.id === row.id ? "secondary" : "ghost"} size="md"
          data-control-size="preserve" className={styles.taskButton} disabled={busy || loading || notesDirty || executionPending || !!forkPending}
          aria-current={bundle?.task.id === row.id ? "true" : undefined}
          onClick={() => { setOpen(false); if (continuity) continuity.selectTask(row.id); else void client.select(row.id); }}>
          <span className="min-w-0">
            <span className="line-clamp-2 break-words text-body">{readableText(row.goal)}</span>
            <span className="block text-body-small text-muted-foreground">{taskStatus(T, row.status)}</span>
          </span>
        </Button>)}
      </nav> : <XiaoyuHistoryState status={historyStatus} disabled={busy || notesDirty || executionPending || !!forkPending} onRetry={() => void client.refreshList()} />}
    </PopoverContent>
  </Popover>;
}

function AgentReply({ children }: { readonly children: ReactNode }) {
  return <div className={styles.reply} data-role="assistant">
    <AgentMark />
    <div className={styles.replyContent}>{children}</div>
  </div>;
}

type PageTools = { readonly label: string; readonly open: () => void };

export function XiaoyuConversation({ full, showResults, labels, outputKey, controls, pageTools }: {
  readonly full: boolean;
  readonly labels: Record<string,string>; readonly showResults: () => void;
  readonly outputKey: string;
  readonly controls?: ReactNode;
  readonly pageTools?: PageTools;
}) {
  const { XIAOYU_TEXT: T, XIAOYU_FORMS:F, XIAOYU_HANDOFF:H } = useMessages();
  const { width, toggle } = useAssistantWidth();
  const panel = useAssistantVisibility();
  const s = useXiaoyu();
  const continuity = useXiaoyuContinuity();
  const { client, bundle, busy, loading, notesDirty } = s;
  const execution = useXiaoyuExecution();
  const checkingReceipts = !!s.recoveryTaskId && execution?.view.availability === "loading";
  const executionPending = execution?.pending ?? false;
  const [showNotes, setShowNotes] = useState(false);
  const [cancel, setCancel] = useState(false);
  const [interrupt, setInterrupt] = useState(false);
  const task = bundle?.task;
  const ended = task?.status === "completed" || task?.status === "cancelled";
  const paused = task?.status === "paused" || bundle?.ruleChanged;
  const running = bundle?.turns.find(t => t.status === "running");
  const observingRun = !!s.run && (!s.run.finishedAt || s.run.events.some(event => event.phase === "transport_started") && (!s.run.upstream?.value || s.run.upstream.value.state === "running"));
  useEffect(() => {
    if (!s.generating && !s.pending && !running && !observingRun) return;
    const until=Date.now()+360000;
    let disposed = false, polls = 0, timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      const finished = await client.observeRun();
      if (!disposed && !finished && ++polls < 180 && Date.now()<until) timer = setTimeout(() => void poll(), 2000);
    };
    timer = setTimeout(() => void poll(), 2000);
    return () => { disposed = true; clearTimeout(timer); };
  }, [client, s.generating, s.pending?.requestId, running?.requestId, observingRun]);
  const frozen = busy || loading || !!running || executionPending || !!s.forkPending;
  const hasMessages = !!bundle?.messages.length;
  const latestTurn = bundle?.turns.at(-1);
  const failedTurn = !busy && ["failed", "interrupted"].includes(latestTurn?.status ?? "") ? latestTurn : null;
  const progress = s.run ? runProgress(s.run) : null;
  const failedQuestion = failedTurn && bundle?.messages.find(message => message.id === failedTurn.userMessageId)?.content;

  return <section className={styles.conversation} aria-label={T.conversation} data-xiaoyu-conversation>
    <header className={styles.chatHeader} data-assistant-header>
      {full ? <h2 className={styles.agentTitle}><Icon name="sparkles" size="sm" />{T.name}</h2> : <Link href={workspaceHref(task?.id)} className={styles.agentTitle} title={T.full} aria-label={`${T.name}: ${T.full}`} data-assistant-workbench><Icon name="sparkles" size="sm" /><span>{T.name}</span></Link>}
      <AssistantMode placement="header" />
      <span className="min-w-0 flex-1" />
      <span className={styles.widthControl}><AssistantWidthToggle wide={width === "wide"} onToggle={toggle} /></span>
      <Button size="icon-default" variant="secondary" className={styles.newChat} aria-label={T.newChat} title={T.newChat}
        disabled={busy || loading || notesDirty || executionPending || !!s.forkPending} onClick={() => continuity ? continuity.newTask() : void client.newTask()}>
        <Icon name="plus" size="sm" />
      </Button>
      <ConversationHistory />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="icon-default" variant="ghost" aria-label={T.moreActions} title={T.moreActions} data-assistant-more><Icon name="more-vertical" size="sm" /></Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" width="sm">
          {!full ? <DropdownMenuItem asChild><Link href={workspaceHref(task?.id)} data-assistant-workbench><Icon name="squares-four" size="sm" />{T.full}</Link></DropdownMenuItem> : null}
          {pageTools ? <DropdownMenuItem onSelect={pageTools.open}>{pageTools.label}</DropdownMenuItem> : null}
          <DropdownMenuItem disabled={busy || loading} onSelect={() => void client.refresh()}>
            <Icon name="refresh" size="sm" />{T.refresh}
          </DropdownMenuItem>
          {task ? <>
            <DropdownMenuItem asChild><a href={`/api/copilot/tasks/${task.id}/export`} download><Icon name="download" size="sm" />{T.exportCollaboration}</a></DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setShowNotes(v => !v)}><Icon name="clipboard" size="sm" />{showNotes ? T.hideNotes : T.openNotes}</DropdownMenuItem>
            {!ended ? <>
              <DropdownMenuItem disabled={frozen || notesDirty} onSelect={() => void client.change(paused
                ? { action: "resume", checkpointId: bundle?.checkpoint?.id }
                : { action: "status", status: "paused" })}>{paused ? T.resume : T.pause}</DropdownMenuItem>
              <DropdownMenuItem disabled={frozen || notesDirty} onSelect={() => void client.change({ action: "status", status: "completed" })}>{T.complete}</DropdownMenuItem>
              <DropdownMenuItem disabled={frozen || notesDirty} onSelect={() => setCancel(true)}>{T.cancel}</DropdownMenuItem>
            </> : null}
          </> : null}
          {full ? <>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild><Link href="/copilot?view=proposals">{T.proposals}</Link></DropdownMenuItem>
          </> : null}
        </DropdownMenuContent>
      </DropdownMenu>
      {controls ?? <Button size="icon-default" variant="ghost" aria-label={T.close} title={T.close} data-assistant-close onClick={panel.close}><Icon name="x" size="sm" /></Button>}
    </header>
    <XiaoyuTaskContext labels={labels} />
    <div className={styles.chatBody}>
      <AssistantTranscript key={task?.id ?? "new"} revision={bundle?.messages.length ?? 0} busy={busy}>
        {loading ? <output className="text-body text-muted-foreground">{T.loading}</output> : null}
        {!loading && !hasMessages && !busy && !s.recoveryTaskId && !s.directRequestId ? <div className={styles.greeting}>
          <AgentMark large />
          <h3 className="text-heading-3">{task ? T.readyToDiscuss : T.chatWelcome}</h3>
          <p className="max-w-prose text-body leading-relaxed text-muted-foreground">{task ? T.discussHint : T.chatWelcomeHint}</p>
        </div> : null}
        {!s.directRequestId ? bundle?.messages.map(message => message.role === "assistant"
          ? <AgentReply key={message.id}><XiaoyuMarkdown text={message.content} labels={labels} unavailable={F.referenceUnavailable}/></AgentReply>
          : <AssistantMessage key={message.id} role="user"><p className="whitespace-pre-wrap break-words">{readableText(message.content,labels,F.referenceUnavailable)}</p></AssistantMessage>) : null}
        <XiaoyuDirectCreation />
        {busy && s.pending && !bundle?.messages.some(m => m.role === "user" && m.content === s.pending?.question) ? (
          <AssistantMessage role="user"><p className="whitespace-pre-wrap break-words">{readableText(s.pending.question,labels,F.referenceUnavailable)}</p></AssistantMessage>
        ) : null}
        {busy && !s.directRequestId ? <AgentReply><output className="text-body-small text-muted-foreground">{T.thinking}</output></AgentReply> : null}
        {full && outputKey && !busy && !s.error ? <Button variant="ghost" size="md" className="self-start" onClick={showResults}>
          <Icon name="clipboard" size="sm" />{T.viewResults}
        </Button> : null}
        {checkingReceipts && !execution?.view.total ? <output className="text-body-small text-muted-foreground">{H.checking}</output> : null}
        {s.error && !((execution?.view.allSaved || checkingReceipts) && /SOURCE_CHANGED/i.test(s.error)) ? <Banner tone="warning" title={errorText(s.error, T)} /> : null}
        {failedTurn && !s.error && !s.pending ? <Banner tone="warning" title={errorText(failedTurn.errorCode ?? "MODEL_FAILED", T)} /> : null}
        {failedQuestion && !s.pending && !s.input && !frozen && !ended && !paused ? <Button size="default" variant="secondary" data-control-emphasis="primary" className="self-start"
          onClick={() => client.setInput(failedQuestion)}>{T.restoreQuestion}</Button> : null}
        {bundle?.ruleChanged ? <Banner tone="warning" title={T.ruleChanged} /> : null}
        {(s.pending || s.creation) && !busy ? <Banner tone="warning" title={bundle?.turns.some(t => t.requestId === s.pending?.requestId && t.status !== "running") ? T.failed : T.unknown} /> : null}
        {running && !busy ? <div className="flex flex-wrap items-center gap-sm">
          <p className="text-body-small text-muted-foreground">{T.interrupted}</p>
          <Button variant="secondary" size="md" onClick={() => setInterrupt(true)}>{T.markInterrupted}</Button>
        </div> : null}
        {s.creation && !busy ? <Button size="md" variant="secondary" className="self-start" onClick={() => void client.send()}>{T.recover}</Button> : null}
        {s.pending && !running && !busy ? <Button size="md" variant="secondary" className="self-start" onClick={() => void client.continueAfterFailure()}>{T.recover}</Button> : null}
        {!full ? <><XiaoyuResearch /><XiaoyuFormLinks /></> : null}
      </AssistantTranscript>
      {showNotes && task ? <Card className={styles.notes}>
        <h3 className="text-label">{T.notes}</h3>
        <Textarea value={s.notes} aria-label={T.notes} placeholder={T.notesPlaceholder} maxLength={10000} rows={3}
          disabled={frozen || ended} onChange={e => client.setNotes(e.target.value)} />
        <Button size="md" className="self-end" disabled={!notesDirty || frozen || ended} onClick={() => void client.saveNotes()}>{T.saveNotes}</Button>
      </Card> : null}
    </div>
    <XiaoyuHandoff />
    <div className={styles.composer}>
      {(s.generating || running || (s.pending && !s.run?.finishedAt)) ? <div className="flex flex-wrap items-center gap-sm mb-xs"><Button size="md" variant="secondary" onClick={() => void (s.stopping === "unknown" ? client.observeRun() : client.stopGeneration())}>{s.stopping === "unknown" ? T.checkStop : T.stopGeneration}</Button>{s.stopping ? <output className="text-body-small text-muted-foreground">{s.stopping === "requested" ? T.stopRequested : T.stopUnknown}</output> : null}</div> : null}
      {s.run && progress ? <details key={s.run.requestId} className="text-body-small text-muted-foreground mb-xs" data-xiaoyu-progress>
        <summary className="cursor-pointer">{T.runDetails} · {T.runStatuses[progress.status]}</summary>
        <p className="mt-xs">{T.runProgressHint}</p>
        <ol className="mt-xs list-inside list-decimal">{progress.steps.map((step, i) => <li key={`${step}:${i}`}>{T.runSteps[step]}</li>)}</ol>
        <Button size="sm" variant="ghost" onClick={() => void client.observeRun()}>{T.checkRun}</Button>
      </details> : null}
      {notesDirty ? <output className="text-body-small text-warning-text">{T.notesUnsaved}</output> : null}
      {ended ? <p className="text-body-small text-muted-foreground">{T.readOnly}</p> : null}
      {paused && !ended && !busy ? <Button size="md" variant="secondary" className="mb-xs"
        disabled={frozen || notesDirty} onClick={() => void client.change({ action: "resume", checkpointId: bundle?.checkpoint?.id })}>{T.resume}</Button> : null}
      <AssistantComposer id={full ? "xiaoyu-full-input" : "xiaoyu-dock-input"} value={s.input}
        onChange={client.setInput} onSend={() => void client.send()} placeholder={T.chatPlaceholder}
        disabled={executionPending || !!s.creation || !!s.forkPending || !s.directRequestId && (ended || paused) || !!running} busy={busy}
        sendDisabled={!!s.pending || notesDirty || (loading || s.revalidating) && !(basicLookupFromInput(s.input) || directBusinessIntent(s.input) || s.pageContext?.object?.kind === "account" && isCustomerBasicsRequest(s.input))}
        extra={<XiaoyuInputTools disabled={frozen || !!ended || !!paused || !!s.pending}/>} compact />
    </div>
    {cancel && task ? <ConfirmDestructive open onOpenChange={setCancel} verb={T.cancel} target={readableText(task.goal,labels,F.referenceUnavailable)}
      consequence={T.cancelDescription} onConfirm={() => client.change({ action: "status", status: "cancelled" })} /> : null}
    {interrupt && running ? <ConfirmDestructive open onOpenChange={setInterrupt} verb={T.markInterrupted} target={readableText(task?.goal ?? T.conversationFailed,labels,F.referenceUnavailable)}
      consequence={T.interruptDescription} onConfirm={() => client.change({ action: "interrupt", requestId: running.requestId })} /> : null}
  </section>;
}

export function XiaoyuSurface({ full = false, controls, pageTools, editor }: { readonly editor?: ReactNode; readonly full?: boolean; readonly controls?: ReactNode; readonly pageTools?: PageTools }) {
  const { XIAOYU_TEXT: T } = useMessages();
  const {catalogs}=useXiaoyuCatalog();
  const labels=Object.values(catalogs)[0]?.labels??{};
  const { bundle, recoveryTaskId } = useXiaoyu();
  const [conversationOpen, setConversationOpen] = useState(true);
  useEffect(() => {
    const open = () => { setConversationOpen(true); setMobile("chat"); requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>("#xiaoyu-full-input")?.focus()); };
    window.addEventListener("xiaoyu:open-conversation", open);
    return () => window.removeEventListener("xiaoyu:open-conversation", open);
  }, []);
  const { width } = useAssistantWidth();
  const [mobile, setMobile] = useState<"chat" | "board">("chat");
  const [boardJump, setBoardJump] = useState(0);
  const drafts = bundle?.drafts.filter(d => d.contractVersion === "business-form/1").map(d => d.id) ?? [];
  const latest = bundle?.messages.findLast(m => m.role === "assistant");
  const lastTurn = bundle?.turns.at(-1);
  const hasOutput = !!bundle;
  const outputKey = recoveryTaskId ?? (hasOutput ? `${bundle?.task.id}:${drafts.join(",")}:${latest?.id ?? ""}:${lastTurn?.id ?? ""}:${boardJump}` : "");
  const closeControl = full ? <Button size="icon-default" variant="ghost" aria-label={T.close} title={T.close} data-assistant-close onClick={() => { setConversationOpen(false); setMobile("board"); requestAnimationFrame(() => document.querySelector<HTMLButtonElement>("[data-assistant-dock-trigger] button")?.focus()); }}><Icon name="x" size="sm" /></Button> : controls;
  const conversation = <XiaoyuConversation labels={labels} full={full} controls={closeControl} pageTools={pageTools} outputKey={outputKey} showResults={() => { setBoardJump(i => i + 1); setMobile("board"); }} />;
  if (full) return <CollaborationFrame
    board={<TaskBoard labels={labels} editor={editor} outputKey={outputKey} />}
    conversation={conversation} width={width} mobileView={mobile} onMobileViewChange={setMobile}
    conversationOpen={conversationOpen} onOpenConversation={() => setConversationOpen(true)}
    labels={T} hasOutput={!!outputKey} taskId={bundle?.task.id} />;
  return <div className={styles.dock} data-xiaoyu-surface="dock" data-task-id={bundle?.task.id ?? ""}
    data-conversation-width={width} data-conversation-open={conversationOpen}>
    <div className={styles.panes} data-mobile-view={mobile}>
      {conversation}
    </div>
  </div>;
}
