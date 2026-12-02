"use client";
import type { PlanningYearOption } from "../../domains/planning/plan-years";
import { useTaskFormReview } from "../components/xiaoyu-form-review";
import { useXiaoyuForm, XiaoyuFormNotice } from "../components/use-xiaoyu-form";
import { initializeNewLogoEstimates } from "../lib/planning-autofill";
import { StrategyHandoffPanel } from "./strategy-handoff-panel";
import { CommitmentSupport } from "./commitment-overview";
import { companyPlanningRevision, regionalPlanningRevision } from "../../domains/planning/plan-workflow";
import { PlanDraftAssistant } from "./plan-draft-assistant";
import { MemberPicker } from "../components/member-picker";
import { planningHref } from "../lib/planning-workspace";
import { MemberName } from "../lib/member-names";
import { Section } from "../components/help-section";
import { TitleHelp } from "../components/title-help";
import { planningFindings } from "../../domains/planning/plan-checks";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Button,
  MetricListCard,
  Checkbox,
  Drawer,
  EmptyState,
  Field,
  FieldLabel,
  Input,
  NativeSelect,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
} from "@vxture/design-ui";
import { ConfirmDestructive } from "../components/confirm-destructive";
import { RowActions } from "../components/table-fittings";
import { Tag } from "../components/tag";
import { PageActionButton } from "../components/page-header-actions";
import { NewEntryButton } from "../components/form-page";
import { ModuleHeadline } from "../components/module-headline";
import deploymentStyles from "../components/deployment-card.module.css";
import links from "../components/business-reference.module.css";
import { SalesPlanningModuleSummary } from "../components/deployment-module-summary";
import { useLocale, useMessages } from "../lib/i18n/provider";
import {
  excludePlanningRegion,
  planningReleaseTimeError,
} from "../lib/planning-operations";
import { previewTargetDelta } from "../lib/planning-preview";
import { attainmentHref } from "../lib/attainment-workspace";
import {
  checkSalesPlanDraftAction,
  salesPlanCommandAction,
} from "./plan-actions";
import {
  planVersions,
  comparePlanContents,
} from "../../domains/planning/plan-state";
import type { PlanCommand } from "../../domains/planning/plan-service";
import type { PlanContent, SalesPlan } from "../../domains/planning/plan-model";
import type { PlanSources } from "./plan-data";
import {
  CompanyTargetAllocation,
  RegionTargetAllocation,
} from "./company-target-summary";
import { PlanTargets } from "./plan-targets";
import { PlanSupport } from "./plan-support";
import { PlanRegions } from "./plan-regions";
import { PlanAssumptions } from "./plan-assumptions";
import {
  prerequisiteGroups,
  readPrerequisites,
} from "../../domains/planning/plan-prerequisites";
function NativePlanningVersionPanel({
  initialPlan,
  availableYears = [],
  initialNow,
  previewContent,
  year,
  canEdit,
  sources,
  legacyIds,
  legacyCompanyIds,
  initialRevision,
  initialPreview = false,
  initialRegion,
  initialPeriod,
}: {
  initialPlan: SalesPlan | null;
  availableYears?: PlanningYearOption[];
  initialNow: string;
  previewContent: PlanContent;
  year: number;
  canEdit: boolean;
  sources: PlanSources;
  legacyIds: string[];
  legacyCompanyIds: string[];
  initialRevision?: string;
  initialPreview?: boolean;
  initialRegion?: string;
  initialPeriod?: string;
}) {
  const locale = useLocale();
  const {
    PLAN_WORKSPACE_TEXT: W,
    REGIONAL_PLANNING_TEXT: R,
    STRATEGY_HANDOFF_TEXT: H,
    PLAN_VERSION_TEXT: T,
    PLAN_VERSION_ERROR: E,
    PLANNING_TEXT: P,
    DS_LABELS,
    PLANNING_COMMITMENT_TEXT: C,
  } = useMessages();
  const router = useRouter();
  const [plan, setPlan] = useState(initialPlan);
  const [pendingCommand, transition] = useTransition();
  const [assistantBusy, setAssistantBusy] = useState(false);
  const pending = pendingCommand || assistantBusy;
  const [now, setNow] = useState(initialNow);
  const state = useMemo(
    () =>
      plan
        ? planVersions(plan, now)
        : {
            current: null,
            baseline: null,
            scheduled: null,
            draft: null,
            closed: false,
            eventNo: 0,
          },
    [plan, now],
  );
  useEffect(() => {
    if (!state.scheduled) return;
    const release = plan?.events.find(
      (e) => e.kind === "release" && e.revisionId === state.scheduled!.id,
    );
    if (!release) return;
    const timer = setTimeout(
      () => {
        setNow(new Date().toISOString());
        router.refresh();
      },
      Math.min(
        60_000,
        Math.max(50, new Date(release.effectiveAt).getTime() - Date.now() + 50),
      ),
    );
    return () => clearTimeout(timer);
  }, [plan, state.scheduled, now, router]);
  // A saved draft is an explicit editing session, never the daily landing view.
  const [view, setView] = useState(initialRevision ?? "current");
  const [draftPreview, setDraftPreview] = useState(initialPreview);
  const revision =
    view === "current"
      ? state.current
      : view === "baseline"
        ? state.baseline
        : (plan?.revisions.find((r) => r.id === view) ?? null);
  const [content, setContent] = useState<PlanContent | null>(
    initialPlan?.revisions.find((r) => r.state === "draft")?.content ?? null,
  );
  const editing =
    !!state.draft &&
    revision?.id === state.draft.id &&
    canEdit &&
    !state.closed && !draftPreview;
  const readonlyVersion = !!revision && revision.state === "sealed" && revision.id !== state.current?.id;
  const c = editing
    ? (content ?? state.draft!.content)
    : (revision?.content ?? previewContent);
  const companyEditing = editing && c?.releaseScope === "company";
  const regionalEditing = editing && c?.releaseScope === "regions";
  const companyRevision =
    plan && revision
      ? companyPlanningRevision(plan, revision)
      : plan && state.current
        ? companyPlanningRevision(plan, state.current)
        : null;
  const regionalReference = revision?.state === "draft" ? state.current ?? revision : revision;
  const regionalBasis = plan && regionalReference ? regionalPlanningRevision(plan, regionalReference) : null;
  const managedLegacyIds =
    companyEditing && !c?.regions.length ? legacyCompanyIds : legacyIds;
  const publishLabel = companyEditing
    ? T.publishCompany
    : regionalEditing
      ? T.publishRegions
      : T.publish;
  let draftStateLabel: string = T.draft;
  if (companyEditing) draftStateLabel = W.scopeCompany;
  if (regionalEditing) draftStateLabel = W.scopeRegions;
  const companyDraftBadge = draftPreview ? T.previewDraft : T.draft;
  const dirty =
    editing && JSON.stringify(c) !== JSON.stringify(state.draft?.content);
  const [diffSection, setDiffSection] = useState("all");
  const [regionId, setRegionId] = useState<string | null>(
    initialRegion ?? null,
  );
  useEffect(() => {
    setView(initialRevision ?? "current");
    setDraftPreview(initialPreview);
    setRegionId(initialRegion ?? null);
  }, [initialRevision, initialRegion, initialPreview]);
  const [reason, setReason] = useState("");
  const [effective, setEffective] = useState("");
  const [when, setWhen] = useState("immediate");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [confirm, setConfirm] = useState<
    "release" | "discard" | "close" | "cancel" | "lock" | null
  >(null);
  const [excludeId, setExcludeId] = useState<string | null>(null);
  const [adopt, setAdopt] = useState(false);
  const [lockPeriod, setLockPeriod] = useState(`${year}Q1`);
  const [checksOpen, setChecksOpen] = useState(false);
  const [manageHandoff, setManageHandoff] = useState(false);
  const [handoffRequest, setHandoffRequest] = useState(0);
  const [showHandoffRequest, setShowHandoffRequest] = useState(0);
  const [checkError, setCheckError] = useState("");
  const [panel, setPanel] = useState<"diff" | "history" | "version" | null>(
    null,
  );
  const lockedPeriods = (plan?.events ?? [])
    .filter((event) => event.kind === "lock")
    .map((event) => event.period!);
  const estimatedDraft = useRef<string | null>(null);
  useEffect(() => {
    if (!companyEditing || !state.draft || estimatedDraft.current === state.draft.id) return;
    estimatedDraft.current = state.draft.id;
    const filled = initializeNewLogoEstimates(c, lockedPeriods);
    if (filled !== c) setContent(filled);
  }, [companyEditing, state.draft?.id]);
  const lockablePeriods =
    state.current?.content.periods.filter(
      (period) => period.parent && period.end <= now.slice(0, 10),
    ) ?? [];
  const selectedLockPeriod = lockablePeriods.find(
    (period) => period.key === lockPeriod,
  );
  const releaseTimeError =
    when === "future"
      ? planningReleaseTimeError(effective, year, Date.now())
      : null;
  useEffect(() => {
    if (!lockablePeriods.some((period) => period.key === lockPeriod))
      setLockPeriod(
        lockablePeriods.find((period) => !lockedPeriods.includes(period.key))
          ?.key ?? "",
      );
  }, [lockablePeriods.map((period) => period.key).join("|"), lockPeriod]);
  useEffect(() => {
    if (!dirty) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    const leavePage = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element)?.closest("a");
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const destination = new URL(link.href, window.location.href);
      if (destination.pathname === window.location.pathname && destination.search === window.location.search) return;
      if (!window.confirm(W.leaveDraft)) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", leavePage, true);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      document.removeEventListener("click", leavePage, true);
    };
  }, [dirty, W.leaveDraft]);
  const inFlight = useRef(false);
  const requests = useRef(new Map<string, string>());
  const edit = editing
    ? (next: PlanContent) => {
        setContent(next);
        setError("");
      }
    : null;
  const checkDraft = async (candidate: SalesPlan, publish: boolean) => {
    const draft = planVersions(candidate, new Date().toISOString()).draft;
    if (!draft) return;
    try {
      const checked = await checkSalesPlanDraftAction({
        year,
        revisionId: draft.id,
        editToken: draft.editToken,
      });
      setCheckError(
        checked.ok ? "" : (E[checked.error] ?? E.plan_save_failed!),
      );
      setChecksOpen(!publish || !checked.ok);
      setPanel(publish && checked.ok ? "version" : null);
    } catch {
      setCheckError(E.plan_save_failed!);
      setChecksOpen(true);
    }
  };
  const run = (
    command: PlanCommand,
    afterSave?: "publish" | "browse" | "check" | "preview" | "handoff",
  ) => {
    if (inFlight.current) return;
    inFlight.current = true;
    transition(async () => {
      setError("");
      setMessage("");
      const fingerprint = JSON.stringify({ command, event: state.eventNo });
      let requestKey = requests.current.get(fingerprint);
      if (!requestKey) {
        requestKey = crypto.randomUUID();
        requests.current.set(fingerprint, requestKey);
      }
      try {
        const result = await salesPlanCommandAction({
          year,
          expectedEventNo: state.eventNo,
          requestKey,
          command,
        });
        if (!result.ok) {
          setError(E[result.error] ?? E.plan_save_failed!);
          return;
        }
        setPlan(result.plan);
        setNow(new Date().toISOString());
        const s = planVersions(result.plan, new Date().toISOString());
        if (command.kind !== "cancel" && command.kind !== "lock") {
          setContent(s.draft?.content ?? null);
          const nextView = (command.kind === "draft" || command.kind === "save") && afterSave !== "browse" ? (s.draft?.id ?? "current") : "current";
          setView(nextView);
          setDraftPreview(afterSave === "preview");
          const nextContent = nextView === "current" ? s.current?.content : s.draft?.content;
          const nextRegion = nextContent?.releaseScope !== "company" && nextContent?.regions.some(r => r.id === regionId) ? regionId : null;
          setRegionId(nextRegion);
          window.history.replaceState(null, "", planningHref({ year, revision: nextView, region: nextRegion, period: initialPeriod, preview: afterSave === "preview" }));
        }
        setMessage(command.kind === "save" ? T.saved : T.done);
        setConfirm(null);
        setPanel(null);
        switch (afterSave) {
          case "publish":
          case "check":
            await checkDraft(result.plan, afterSave === "publish");
            break;
          case "handoff":
            setHandoffRequest(value => value + 1);
            break;
          default:
            break;
        }
        router.refresh();
      } catch {
        setError(E.plan_save_failed!);
      } finally {
        inFlight.current = false;
      }
    });
  };
  const choose = (value: string, editDraft = false) => {
    if (dirty) {
      setError(T.saveFirst);
      return false;
    }
    setView(value);
    const preview = value === state.draft?.id && !editDraft;
    setDraftPreview(preview);
    const targetRevision = value === "baseline" ? state.baseline?.id : value;
    window.history.replaceState(null, "", planningHref({ year, revision: targetRevision, preview }));
    setError("");
    setMessage("");
    setRegionId(null);
    return true;
  };
  const selectRegion = (id: string | null) => {
    setRegionId(id);
    window.history.replaceState(null, "", planningHref({ year, revision: view === "baseline" ? state.baseline?.id : view, region: id, period: initialPeriod, preview: draftPreview }));
  };
  const metricName: Record<string, string> = {
    revenue: P.metricRevenue,
    pipeline: P.metricPipeline,
    new_logo: P.metricNewLogo,
    margin: P.metricMargin,
  };
  const format = (s: string | null | undefined) =>
    s === null || s === undefined
      ? "—"
      : Number(s).toLocaleString(locale, { maximumFractionDigits: 2 });
  const findings = useMemo(() => {
    try {
      return revision ? planningFindings(c) : [];
    } catch {
      return null;
    }
  }, [c, revision]);
  const diff = c ? comparePlanContents(state.current?.content ?? null, c) : [];
  const sectionLabel: Record<string, string> = {
    regions: T.regions,
    periods: T.period,
    targets: T.target,
    budgets: T.customerBudget,
    contributions: T.contribution,
    team: T.team,
    actions: T.actions,
    strategyAcceptances: H.handoff,
    assumptions: T.assumptions,
    allocationNote: T.allocationNote,
    capacityNote: T.capacityNote,
  };
  const describe = (r: Record<string, unknown> | null, section: string) => {
    if (!r) return "—";
    if ("scope" in r)
      return `${r.scope === "workspace" ? T.company : (c?.regions.find((x) => `territory:${x.id}` === r.scope)?.name ?? "—")} · ${r.period} · ${metricName[String(r.metric)] ?? r.metric} · ${T.floor} ${format(r.floor as string)} / ${T.target} ${format(r.target as string)} / ${T.stretch} ${format(r.stretch as string)} ${r.currency ?? T.count}`;
    if ("objective" in r) return `${r.objective} · ${r.due}`;
    if ("memberSub" in r)
      return (
        <span className="inline-flex flex-wrap items-center gap-xs">
          <MemberName
            sub={r.memberSub as string | null}
            name={r.memberName as string | null}
            fallback={T.demand}
          />
          <span>
            {String(r.role)}
            {" \u00b7 "}
            {String(r.percent)}%{" \u00b7 "}
            {String(r.start)} - {String(r.end)}
          </span>
        </span>
      );
    if ("budgetKey" in r)
      return `${c?.budgets.find((b) => b.key === r.budgetKey)?.name ?? T.customer} · ${format(r.amount as string)}`;
    if ("name" in r)
      return `${r.name}${r.amount ? ` · ${format(r.amount as string)}` : ""}${"included" in r ? ` · ${r.included ? T.included : T.excluded}` : ""}`;
    if ("text" in r && section === "assumptions") {
      const groups = readPrerequisites(String(r.text || ""));
      return (
        prerequisiteGroups
          .filter((group) => groups[group].length)
          .map(
            (group) =>
              `${T.prerequisiteLabels[group]}: ${groups[group].join("; ")}`,
          )
          .join(" / ") || "—"
      );
    }
    if ("text" in r) return String(r.text || "—");
    return `${r.key ?? ""} · ${r.start ?? ""} — ${r.end ?? ""}`;
  };
  const refreshRegions = () => {
    if (!c || !edit || pending || lockedPeriods.length) return;
    const next = structuredClone(c);
    for (const source of sources.regions) {
      const held = next.regions.find((r) => r.id === source.id);
      if (held) Object.assign(held, source);
      else {
        next.regions.push({
          ...source,
          included: false,
          reason: "",
          ownerSub: null,
        });
      }
    }
    edit(next);
  };
  const currentRegion = companyEditing ? undefined : c?.regions.find((r) => r.id === regionId);
  const companyTarget = c?.targets.find(
    (t) =>
      t.scope === "workspace" &&
      t.period === `Y${year}` &&
      t.metric === "revenue",
  );
  const needsSourceRefresh =
    c &&
    sources.regions.some((r) => {
      const old = c.regions.find((x) => x.id === r.id);
      return (
        !old ||
        old.name !== r.name ||
        JSON.stringify(old.provinces) !== JSON.stringify(r.provinces)
      );
    });
  const confirmVersion = (kind: NonNullable<typeof confirm>) => {
    setError("");
    if (kind === "release" && when === "future") {
      const code = planningReleaseTimeError(effective, year, Date.now());
      if (code) {
        setError(E[code]!);
        return;
      }
    }
    setPanel(null);
    setConfirm(kind);
  };
  const cancelConfirm = () => {
    if (!pending) {
      setConfirm(null);
      setPanel("version");
    }
  };
  const confirmLabel =
    confirm === "release"
      ? publishLabel
      : confirm === "discard"
        ? T.discard
        : confirm === "cancel"
          ? T.cancelSchedule
          : confirm === "lock"
            ? T.lock
            : T.close;
  const inspectPlan = () => {
    if (editing && dirty)
      run({ kind: "save", revisionId: state.draft!.id, editToken: state.draft!.editToken, content: c! }, "check");
    else if (editing && plan)
      transition(async () => { await checkDraft(plan, false); });
    else {
      setCheckError("");
      setChecksOpen(true);
    }
  };
  const auxiliaryActions = [
    ...(readonlyVersion && state.current ? [{ id: "current", label: T.current, icon: "arrow-right" as const, onSelect: () => choose("current") }] : []),
    ...(!editing && revision ? [{ id: "inspect", label: T.insights, icon: "list-checks" as const, onSelect: inspectPlan }] : []),
    ...(editing
      ? [
          {
            id: "browse",
            label: T.browse,
            icon: "eye" as const,
            onSelect: () => {
              if (dirty)
                run(
                  {
                    kind: "save",
                    revisionId: state.draft!.id,
                    editToken: state.draft!.editToken,
                    content: c!,
                  },
                  "browse",
                );
              else choose("current");
            },
          },
        ]
      : []),
    ...(revision
      ? [
          {
            id: "diff",
            label: T.diff,
            icon: "git-branch" as const,
            onSelect: () => {
              setDiffSection("all");
              setPanel("diff");
            },
          },
        ]
      : []),
    {
      id: "history",
      label: T.history,
      icon: "clock-counter-clockwise" as const,
      onSelect: () => setPanel("history"),
    },
    ...(canEdit && !readonlyVersion &&
    !state.closed &&
    (state.draft || state.current || state.scheduled)
      ? [
          {
            id: "version",
            label: T.version,
            icon: "settings" as const,
            onSelect: () => setPanel("version"),
          },
        ]
      : []),
  ];
  return (
    <div className="@container flex flex-col gap-xl">
      <ModuleHeadline
        moduleKey="planning"
        description={<SalesPlanningModuleSummary content={c} revision={revision} regionalPublished={!!regionalBasis}
          draft={!!state.draft} editing={editing} dirty={dirty}
          historical={readonlyVersion && revision.id !== state.scheduled?.id} scheduled={readonlyVersion && revision.id === state.scheduled?.id}
          onOpenDraft={!editing && canEdit && state.draft && !state.closed ? () => choose(state.draft!.id, true) : undefined}/>}
        help={
          companyEditing
            ? T.companyFlowHint
            : regionalEditing
              ? T.regionFlowHint
              : T.companyFlowHint
        }
        tags={
          <>
            <StatusBadge tone="info">Y{year}</StatusBadge>
            {state.closed ? <Tag>{T.closed}</Tag> : null}
            {editing ? (
              <StatusBadge tone="warning">
                {dirty ? T.dirty : draftStateLabel}
              </StatusBadge>
            ) : revision?.state === "draft" ? (
              <StatusBadge tone="warning">{T.previewDraft}</StatusBadge>
            ) : revision ? (
              <StatusBadge tone="info">
                {T.published} V{revision.version}
              </StatusBadge>
            ) : null}
          </>
        }
        pageActions={{
          context: (
            <>
              <NativeSelect
                wrapperClassName="w-auto"
                aria-label={T.year}
                value={year}
                disabled={pending || dirty}
                onChange={(e) => router.push(`/planning?year=${e.target.value}`)}
              >
                {[...new Set([year - 1, year, year + 1, ...availableYears.map(y => y.year)])].sort((a,b) => b-a).map((y) => (
                  <option key={y} value={y}>
                    Y{y}{availableYears.find(x => x.year === y)?.published ? ` \u00b7 ${T.published}` : availableYears.find(x => x.year === y)?.draft ? ` \u00b7 ${T.draft}` : ""}
                  </option>
                ))}
              </NativeSelect>
              <NativeSelect
                wrapperClassName="w-40"
                aria-label={T.version}
                value={view}
                disabled={pending || dirty}
                onChange={(e) => choose(e.target.value)}
              >
                <option value="current">
                  {T.current}
                  {state.current ? ` · V${state.current.version}` : ""}
                </option>
                {state.baseline ? (
                  <option value="baseline">
                    {T.baseline} · V{state.baseline.version}
                  </option>
                ) : null}
                {plan?.revisions
                  .filter(
                    (r) =>
                      r.state === "sealed" ||
                      (canEdit && r.id === state.draft?.id),
                  )
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.state === "draft"
                        ? T.previewDraft
                        : `V${r.version} · ${r.id === state.scheduled?.id ? T.scheduled : T.snapshot}`}
                    </option>
                  ))}
              </NativeSelect>
            </>
          ),
          secondary: (
            <>
              {editing ? <PageActionButton onClick={inspectPlan} disabled={pending}>
                {T.insights}
                {findings?.length ? ` · ${findings.length}` : ""}
              </PageActionButton> : null}
              {!editing &&
              !readonlyVersion &&
              !state.draft &&
              state.current &&
              canEdit &&
              !state.closed ? (
                <PageActionButton
                  disabled={pending}
                  onClick={() => {
                    setReason(T.planRegions);
                    run({
                      kind: "draft",
                      content: {} as PlanContent,
                      scope: "regions",
                    });
                  }}
                >
                  {T.planRegions}
                </PageActionButton>
              ) : null}
              {editing ? <PageActionButton disabled={pending} onClick={() => {
                if (dirty) run({ kind: "save", revisionId: state.draft!.id, editToken: state.draft!.editToken, content: c! }, "preview");
                else choose(state.draft!.id);
              }}>{dirty ? T.savePreviewDraft : T.previewDraft}</PageActionButton> : null}
              {editing ? (
                <PageActionButton
                  disabled={pending || !dirty}
                  onClick={() =>
                    run({
                      kind: "save",
                      revisionId: state.draft!.id,
                      editToken: state.draft!.editToken,
                      content: c!,
                    })
                  }
                >
                  {T.save}
                </PageActionButton>
              ) : null}
            </>
          ),
          primary: (
            <>
              {canEdit && !editing && !readonlyVersion && !state.closed ? (
                state.draft || state.current ? (
                  <PageActionButton intent="primary" disabled={pending} onClick={() =>
                    state.draft ? choose(state.draft.id, true) : run({
                      kind: "draft",
                      content: {} as PlanContent,
                      scope: "company",
                    })
                  }>
                    {state.draft ? T.resume : T.adjustCompany}
                  </PageActionButton>
                ) : (
                  <NewEntryButton label={T.create} disabled={pending} onClick={() =>
                    run({ kind: "draft", content: {} as PlanContent, scope: "company" })
                  } />
                )
              ) : null}
              {editing ? (
                <PageActionButton
                  intent="primary"
                  disabled={pending}
                  onClick={() => {
                    if (dirty)
                      run(
                        {
                          kind: "save",
                          revisionId: state.draft!.id,
                          editToken: state.draft!.editToken,
                          content: c!,
                        },
                        "publish",
                      );
                    else if (plan)
                      transition(async () => {
                        await checkDraft(plan, true);
                      });
                  }}
                >
                  {publishLabel}
                </PageActionButton>
              ) : null}
            </>
          ),
          more: auxiliaryActions.length ? (
            <RowActions
              label={`${T.version} · Y${year}`}
              items={auxiliaryActions}
              disabled={pending}
            />
          ) : undefined,
        }}
      />
      {error ? (
        <p className="text-body-small text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="text-body-small text-muted-foreground" role="status">
          {message}
        </p>
      ) : null}
      {state.scheduled ? (
        <p className="text-body-small text-muted-foreground">
          {T.scheduled} · V{state.scheduled.version} ·{" "}
          {
            plan?.events.find(
              (e) =>
                e.kind === "release" && e.revisionId === state.scheduled!.id,
            )?.effectiveAt
          }{" "}
          <Button
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => choose(state.scheduled!.id)}
          >
            {T.version}
          </Button>
        </p>
      ) : null}
      {draftPreview && revision?.state === "draft" ? <p className="text-body-small text-muted-foreground" role="note">{T.previewDraftHint}</p> : null}
      {!revision && !editing ? (
        <EmptyState title={W.noPublication} description={state.draft ? W.draftAvailable : W.noPublicationHint} />
      ) : (
        <>
          {edit && (companyEditing || (regionalEditing && currentRegion?.included)) ? (
            <PlanDraftAssistant key={`${state.draft!.id}|${state.draft!.editToken}|${regionId ?? "company"}`} content={c}
              context={{ year, revisionId: state.draft!.id, editToken: state.draft!.editToken, regionId: regionId ?? undefined }}
              edit={edit} disabled={pendingCommand} onBusy={setAssistantBusy}/>
          ) : null}
          {needsSourceRefresh && edit && !companyEditing ? (
            <div className="flex items-center gap-md text-body-small text-muted-foreground">
              {T.sourceChanged}
              <Button
                size="md"
                variant="secondary"
                disabled={pending || !!lockedPeriods.length}
                title={lockedPeriods.length ? T.lockedHint : undefined}
                onClick={refreshRegions}
              >
                {T.refreshSources}
              </Button>
            </div>
          ) : null}
          <StrategyHandoffPanel content={c} sources={sources} edit={edit} regionId={regionId} disabled={pending} lockedPeriods={lockedPeriods}
            isDraft={revision?.state === "draft"} manageRequest={handoffRequest} expandRequest={showHandoffRequest}
            onManage={canEdit && !readonlyVersion && !state.closed ? () => setManageHandoff(true) : undefined}/>
          <Section
            collapsible
            className="@container"
            icon="target"
            title={currentRegion ? currentRegion.name : regionalEditing ? R.basis : T.company}
            help={currentRegion ? R.regionHelp : regionalEditing ? R.companyReadOnly : T.targetHint}
            action={
              <div className="flex min-w-0 flex-wrap items-center justify-end gap-sm">
                {currentRegion ? <span className="inline-flex min-w-0 max-w-full flex-wrap items-center justify-end gap-sm" data-region-context-actions>
                  {edit ? <>
                  <NativeSelect
                    id="plan-region-participation"
                    aria-label={T.participation}
                    wrapperClassName="w-auto shrink-0"
                    className="w-auto"
                    value={currentRegion.included ? "yes" : "no"}
                    disabled={pending || !!lockedPeriods.length}
                    title={lockedPeriods.length ? T.lockedHint : T.participation}
                    onChange={(e) => {
                      const included = e.target.value === "yes";
                      const next = structuredClone(c);
                      next.regions = next.regions.map((r) =>
                        r.id === regionId ? { ...r, included } : r,
                      );
                      if (!included) {
                        setExcludeId(currentRegion.id);
                        return;
                      } else if (
                        !next.targets.some(
                          (t) =>
                            t.scope === `territory:${regionId}` &&
                            t.period === `Y${year}` &&
                            t.metric === "revenue",
                        )
                      )
                        next.targets.push({
                          key: crypto.randomUUID(),
                          scope: `territory:${regionId}`,
                          period: `Y${year}`,
                          metric: "revenue",
                          currency: sources.currency,
                          floor: null,
                          target: null,
                          stretch: null,
                          note: "",
                        });
                      edit(next);
                    }}
                  >
                    <option value="yes">{T.included}</option>
                    <option value="no">{T.excluded}</option>
                  </NativeSelect>
                  <span className="inline-flex min-w-0 max-w-full" title={T.owner}><MemberPicker id="plan-region-owner" className="w-auto max-w-56" label={T.owner} value={currentRegion.ownerSub} disabled={pending || !sources.canTeam || !!lockedPeriods.length}
                    options={sources.canTeam ? sources.members.map(m => ({ value: m.sub, label: m.name })) : null}
                    onValueChange={sub => edit({ ...c, regions: c.regions.map(r => r.id === currentRegion.id ? { ...r, ownerSub: sub || null } : r) })}/></span>
                  </> : <span title={T.owner} className="text-body text-muted-foreground"><MemberName sub={currentRegion.ownerSub} fallback={W.ownerPending}/></span>}
                </span> : null}

                {!currentRegion && companyRevision ? (
                  <StatusBadge tone={companyEditing ? "warning" : "info"}>
                    {revision?.state === "draft" && c.releaseScope === "company" ? companyDraftBadge : `${C.publishedCommitment} V${companyRevision.version}`}
                  </StatusBadge>
                ) : null}
                {currentRegion ? (
                  <Button
                    size="md"
                    variant="secondary"
                    disabled={pending}
                    onClick={() => selectRegion(null)}
                  >
                    {T.back}
                  </Button>
                ) : null}
                {!editing && sources.canAttainment && revision?.state === "sealed" ? (
                  <Link
                    href={attainmentHref({
                      period: initialPeriod ?? `Y${year}`,
                      scope: currentRegion
                        ? `territory:${currentRegion.id}`
                        : "workspace",
                      planRevision: revision.id,
                    })}
                    className={`${links.textLink} text-body-small`}
                  >
                    {T.actual}
                  </Link>
                ) : null}
              </div>
            }
          >
                {currentRegion && edit && !currentRegion.included ? (
                  <Field className="w-full">
                    <FieldLabel htmlFor="plan-region-reason">
                      {T.exclusionReason}
                    </FieldLabel>
                    <Input
                      id="plan-region-reason"
                      value={currentRegion.reason}
                      disabled={pending || !!lockedPeriods.length}
                      maxLength={8000}
                      onChange={(e) =>
                        edit({
                          ...c,
                          regions: c.regions.map((r) =>
                            r.id === regionId
                              ? { ...r, reason: e.target.value }
                              : r,
                          ),
                        })
                      }
                    />
                  </Field>
                ) : null}
            {!currentRegion || currentRegion.included ? (
              <PlanTargets
                key={currentRegion?.id ?? "workspace"}
                initiallyOpen={!!initialPeriod && initialPeriod !== `Y${year}`}
                content={c}
                scope={
                  currentRegion ? `territory:${currentRegion.id}` : "workspace"
                }
                edit={regionalEditing && !currentRegion ? null : edit}
                disabled={pending}
                lockedPeriods={lockedPeriods}
                headerInfo={
                  !currentRegion ? (
                    <CompanyTargetAllocation
                      content={c}
                      target={companyTarget}
                      currency={sources.currency}
                    />
                  ) : (
                    <RegionTargetAllocation content={c} target={c.targets.find(t => t.scope === `territory:${currentRegion.id}` && t.period === `Y${year}` && t.metric === "revenue")}/>
                  )
                }

              />
            ) : (
              <p className="text-body-small text-muted-foreground">
                {currentRegion.reason}
              </p>
            )}
            {!currentRegion || currentRegion.included ? <CommitmentSupport content={c} regionId={currentRegion?.id} revisionId={revision?.id} draft={revision?.state === "draft"} canAttainment={!!sources.canAttainment} canCustomers={sources.canCustomers} onShowHandoff={() => setShowHandoffRequest(value => value + 1)}/> : null}
          </Section>
          {revision?.state === "draft" && c.releaseScope === "company" ? null : currentRegion ? (
            currentRegion.included ? (
              <PlanSupport
                key={currentRegion.id}
                content={c}
                regionId={currentRegion.id}
                sources={sources}
                lockedPeriods={lockedPeriods}
                edit={edit}
                disabled={pending}
              />
            ) : null
          ) : !revision && !editing ? (
            <EmptyState title={T.companyFirst} />
          ) : c.regions.length ? (
            <PlanRegions
              content={c}
              onSelect={selectRegion}
              basis={regionalEditing && companyRevision ? <span className="text-body-small text-muted-foreground">{R.basis} V{companyRevision.version}</span> : regionalBasis ? <span className="text-body-small text-muted-foreground">{W.regionalBasis} V{regionalBasis.version}</span> : undefined}
              onAttainment={
                !editing && sources.canAttainment && revision?.state === "sealed"
                  ? (id) =>
                      router.push(
                        attainmentHref({
                          period: `Y${year}`,
                          scope: `territory:${id}`,
                          planRevision: revision?.id,
                        }),
                      )
                  : undefined
              }
              editing={editing}
              edit={regionalEditing || editing && !c.releaseScope ? edit : null}
              disabled={pending}
              lockedPeriods={lockedPeriods}
            />
          ) : null}
          <PlanAssumptions
            content={c}
            edit={edit}
            disabled={pending}
            onReview={() => {
              setDiffSection("assumptions");
              setPanel("diff");
            }}
          />
        </>
      )}
      <ConfirmDestructive
        open={!!excludeId}
        onOpenChange={(open) => {
          if (!open) setExcludeId(null);
        }}
        verb={T.excludeRegion}
        target={
          c?.regions.find((region) => region.id === excludeId)?.name ??
          T.regions
        }
        consequence={T.excludeRegionHint}
        cancelLabel={T.cancel}
        titleTemplate={DS_LABELS.confirmTitleTemplate}
        onConfirm={() => {
          if (edit && c && excludeId && !pending && !lockedPeriods.length)
            edit(excludePlanningRegion(c, excludeId));
          setExcludeId(null);
        }}
      />
      <Drawer
        open={panel === "diff"}
        onClose={() => setPanel(null)}
        width="lg"
        title={T.diff}
        description={T.publishHint}
        closeLabel={T.cancel}
      >
        <div className="flex flex-col gap-lg">
          <NativeSelect
            wrapperClassName="w-40"
            aria-label={T.diff}
            value={diffSection}
            onChange={(e) => setDiffSection(e.target.value)}
          >
            <option value="all">{T.overview}</option>
            {Object.entries(sectionLabel).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </NativeSelect>
          <p className="mb-md text-body-small text-muted-foreground">
            {diff.length} {T.changes}
            {dirty ? ` · ${T.saveFirst}` : ""}
          </p>
          {diff.some(
            (item) => diffSection === "all" || item.section === diffSection,
          ) ? (
            <Table>
              <TableHeader>
                <TableRow>
                  {[T.item, T.before, T.after, T.targetChange].map((l) => (
                    <TableHead key={l}>{l}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {diff
                  .filter(
                    (d) => diffSection === "all" || d.section === diffSection,
                  )
                  .map((d) => (
                    <TableRow key={`${d.section}-${d.key}`}>
                      <TableCell>{sectionLabel[d.section]}</TableCell>
                      <TableCell className="text-body-small text-muted-foreground">
                        {describe(d.before, d.section)}
                      </TableCell>
                      <TableCell className="text-body-small">
                        {describe(d.after, d.section)}
                      </TableCell>
                      <TableCell className="text-body-small whitespace-nowrap">
                        {(() => {
                          const delta =
                            d.section === "targets" && d.before && d.after
                              ? previewTargetDelta(
                                  d.before.target as string | null,
                                  d.after.target as string | null,
                                )
                              : null;
                          return delta
                            ? `${delta.amount} ${d.after?.currency ?? T.count} · ${delta.percent ?? T.noPercent}`
                            : "—";
                        })()}
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-body-small text-muted-foreground">{T.noDiff}</p>
          )}
        </div>
      </Drawer>
      <Drawer
        open={checksOpen}
        onClose={() => setChecksOpen(false)}
        width="md"
        title={
          <span className="inline-flex items-center gap-xs">
            {T.insights}
            <TitleHelp topic={T.insights}>{T.insightsHint}</TitleHelp>
          </span>
        }
        closeLabel={T.cancel}
      >
        {checkError ? (
          <p className="mb-md text-body-small text-destructive" role="alert">
            {checkError}
          </p>
        ) : null}
        {findings === null ? (
          <EmptyState title={T.validation} description={T.checksInvalidHint} />
        ) : findings.length ? (
          <div className="flex flex-col gap-lg">
            {findings.map((f, i) => (
              <MetricListCard
                key={`${f.kind}-${f.regionId}-${i}`}
                title={f.subject}
                note={
                  f.kind === "missing_target"
                    ? T.checkMissingTarget(f.subject)
                    : f.kind === "customer_gap"
                      ? T.checkCustomerGap(
                          f.subject,
                          format(f.value),
                          f.currency ?? "",
                        )
                      : f.kind === "team_gap"
                        ? T.checkTeamGap(f.subject)
                        : f.kind === "over_capacity"
                          ? T.checkCapacity(f.subject, f.value ?? "")
                          : T.checkConcentration(
                              f.subject,
                              format(f.value),
                              f.currency ?? "",
                            )
                }
                footer={
                  f.regionId ? (
                    <Button
                      size="md"
                      variant="secondary"
                      onClick={() => {
                        selectRegion(f.regionId);
                        setChecksOpen(false);
                      }}
                    >
                      {T.regionDetail}
                    </Button>
                  ) : undefined
                }
              />
            ))}
          </div>
        ) : (
          <EmptyState title={T.checksEmpty} description={T.checksEmptyHint} />
        )}
      </Drawer>
      <Drawer open={manageHandoff} onClose={() => setManageHandoff(false)} width="md" className="max-w-full" title={C.editTitle} description={`Y${year}`} closeLabel={C.cancel}
        footer={<div className="flex flex-wrap justify-end gap-sm pb-3xl">
          <Button size="default" variant="secondary" onClick={() => setManageHandoff(false)}>{C.cancel}</Button>
          {state.draft?.content.releaseScope === "regions" ? <>
            <Button size="default" variant="secondary" disabled={pending || dirty} onClick={() => { if (choose(state.draft!.id, true)) { setManageHandoff(false); setPanel("version"); } }}>{C.versionManagement}</Button>
            <Button size="default" disabled={pending || dirty} onClick={() => { if (choose(state.draft!.id, true)) setManageHandoff(false); }}>{C.continueRegion}</Button>
          </> : <Button size="default" disabled={pending || dirty} onClick={() => {
            if (state.draft) {
              if (!choose(state.draft.id, true)) return;
              setHandoffRequest(value => value + 1);
            } else run({kind:"draft",content:{} as PlanContent,scope:"company"}, "handoff");
            setManageHandoff(false);
          }}>{state.draft ? C.companyDraft : C.newCompany}</Button>}
        </div>}>
        <div className="flex flex-col gap-lg pb-3xl text-body">
          {state.draft?.content.releaseScope === "regions" ? <><p className="font-medium">{C.regionDraft}</p><p>{C.regionConflict}</p></> : <p>{C.beginHelp}</p>}
          {dirty ? <output className="text-warning">{T.saveFirst}</output> : null}
        </div>
      </Drawer>
      {canEdit &&
      !state.closed &&
      (state.draft || state.current || state.scheduled) ? (
        <Drawer
          open={panel === "version"}
          onClose={() => {
            if (!pending) setPanel(null);
          }}
          width="md"
          title={editing ? publishLabel : T.version}
          description={T.reasonHint}
          closeLabel={T.cancel}
        >
          {error ? (
            <p className="mb-md text-body-small text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          <div className="flex flex-col gap-lg">
            <Field>
              <FieldLabel htmlFor="plan-change-reason" required={!!plan?.revisions.some(r => r.state === "sealed")}>{T.reason}</FieldLabel>
              <Textarea
                id="plan-change-reason"
                value={reason}
                maxLength={8000}
                rows={1}
                className="min-h-control-md field-sizing-content"
                disabled={pending}
                onChange={(e) => setReason(e.target.value)}
              />
            </Field>
            {editing ? (
              <div className="flex flex-wrap items-end gap-md">
                <Field>
                  <FieldLabel htmlFor="plan-effective-kind">
                    {T.effectiveAt}
                  </FieldLabel>
                  <NativeSelect
                    id="plan-effective-kind"
                    value={when}
                    disabled={pending}
                    onChange={(e) => setWhen(e.target.value)}
                  >
                    <option value="immediate">{T.immediate}</option>
                    <option value="future">{T.future}</option>
                  </NativeSelect>
                </Field>
                {when === "future" ? (
                  <Field>
                    <FieldLabel htmlFor="plan-effective-time">
                      {T.scheduled}
                    </FieldLabel>
                    <Input
                      type="datetime-local"
                      id="plan-effective-time"
                      value={effective}
                      disabled={pending}
                      aria-invalid={
                        (!!effective && !!releaseTimeError) || undefined
                      }
                      onChange={(e) => setEffective(e.target.value)}
                    />
                  </Field>
                ) : null}
                <Button data-control-kind="drawer-action"
                  size="default"
                  disabled={
                    pending ||
                    dirty ||
                    (plan?.revisions.some((r) => r.state === "sealed") &&
                      !reason.trim()) ||
                    !!state.scheduled ||
                    (when === "future" && !!releaseTimeError)
                  }
                  onClick={() => confirmVersion("release")}
                >
                  {publishLabel}
                </Button>
                <Button data-control-kind="drawer-action"
                  size="default"
                  variant="ghost"
                  disabled={pending}
                  onClick={() => confirmVersion("discard")}
                >
                  {T.discard}
                </Button>
              </div>
            ) : null}
            {editing && effective && releaseTimeError ? (
              <p className="text-body-small text-destructive" role="alert">
                {E[releaseTimeError]}
              </p>
            ) : null}
            {state.scheduled ? (
              <Button data-control-kind="drawer-action"
                size="default"
                variant="secondary"
                disabled={pending || !reason.trim()}
                onClick={() => confirmVersion("cancel")}
              >
                {T.cancelSchedule}
              </Button>
            ) : null}
            {revision?.state === "sealed" && !state.draft ? (
              <Button data-control-kind="drawer-action"
                size="default"
                variant="secondary"
                disabled={pending}
                onClick={() =>
                  run({
                    kind: "draft",
                    content: revision.content,
                    restoreId: revision.id,
                  })
                }
              >
                {T.restore} · V{revision.version}
              </Button>
            ) : null}
            {state.current ? (
              <div className="flex flex-wrap items-center gap-md">
                <NativeSelect
                  aria-label={T.quarters}
                  value={lockPeriod}
                  disabled={pending || !lockablePeriods.length}
                  onChange={(e) => setLockPeriod(e.target.value)}
                >
                  {!lockablePeriods.length ? (
                    <option value="">{T.noFinishedPeriods}</option>
                  ) : null}
                  {lockablePeriods.map((period) => (
                    <option
                      key={period.key}
                      value={period.key}
                      disabled={lockedPeriods.includes(period.key)}
                    >
                      {period.key}
                      {lockedPeriods.includes(period.key)
                        ? ` · ${T.lockedPeriod}`
                        : ""}
                    </option>
                  ))}
                </NativeSelect>
                <Button data-control-kind="drawer-action"
                  size="default"
                  variant="secondary"
                  disabled={
                    pending ||
                    !reason.trim() ||
                    dirty ||
                    !selectedLockPeriod ||
                    !!state.scheduled ||
                    plan?.events.some(
                      (e) => e.kind === "lock" && e.period === lockPeriod,
                    )
                  }
                  title={
                    dirty
                      ? T.saveFirst
                      : !selectedLockPeriod
                        ? T.noFinishedPeriods
                        : undefined
                  }
                  onClick={() => confirmVersion("lock")}
                >
                  {T.lock}
                </Button>
                <Button data-control-kind="drawer-action"
                  size="default"
                  variant="ghost"
                  disabled={pending || !reason.trim()}
                  onClick={() => confirmVersion("close")}
                >
                  {T.close}
                </Button>
              </div>
            ) : null}
          </div>
        </Drawer>
      ) : null}
      <Drawer
        open={panel === "history"}
        onClose={() => setPanel(null)}
        width="lg"
        title={
          <span className="inline-flex items-center gap-xs">
            {T.history}
            <TitleHelp topic={T.history}>{T.baselineHint}</TitleHelp>
          </span>
        }
        closeLabel={T.cancel}
      >
        {error ? (
          <p className="mb-md text-body-small text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        {plan?.events.some((e) => e.kind !== "draft" && e.kind !== "save") ? (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  {[T.version, T.item, T.effectiveAt, T.owner, T.reason].map(
                    (l) => (
                      <TableHead key={l}>{l}</TableHead>
                    ),
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...(plan?.events ?? [])]
                  .filter((e) => e.kind !== "draft" && e.kind !== "save")
                  .reverse()
                  .map((e) => (
                    <TableRow key={e.no}>
                      <TableCell>
                        {e.revisionId &&
                        plan.revisions.some(
                          (r) => r.id === e.revisionId && r.state === "sealed",
                        ) ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              if (choose(e.revisionId!)) setPanel(null);
                            }}
                          >
                            {plan?.revisions.find((r) => r.id === e.revisionId)
                              ?.version
                              ? `V${plan?.revisions.find((r) => r.id === e.revisionId)?.version}`
                              : T.draft}
                          </Button>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell>
                        {
                          {
                            release: T.publish,
                            cancel: T.canceled,
                            draft: T.draft,
                            save: T.save,
                            discard: T.abandoned,
                            lock: T.lockedPeriod,
                            close: T.closed,
                          }[e.kind]
                        }
                        {e.period ? ` · ${e.period}` : ""}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {new Date(e.effectiveAt).toLocaleString(locale, {
                          timeZone: "UTC",
                          hour12: false,
                        })}{" "}
                        UTC
                      </TableCell>
                      <TableCell>
                        <MemberName
                          sub={e.actor}
                          name={
                            sources.members.find((m) => m.sub === e.actor)?.name
                          }
                        />
                      </TableCell>
                      <TableCell>{e.reason || "—"}</TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </>
        ) : (
          <EmptyState title={T.empty} />
        )}
      </Drawer>
      <Drawer
        open={!!confirm}
        onClose={cancelConfirm}
        width="md"
        title={
          confirm === "release"
            ? companyEditing
              ? T.publishCompanyConfirm
              : regionalEditing
                ? T.publishRegionsConfirm
                : T.publishConfirm
            : confirm === "discard"
              ? T.discardConfirm
              : confirm === "cancel"
                ? T.cancelSchedule
                : confirm === "lock"
                  ? T.lock
                  : T.closeConfirm
        }
        description={
          confirm === "release"
            ? T.publishHint
            : confirm === "discard"
              ? T.discardHint
              : confirm === "cancel"
                ? T.cancelScheduleHint
                : confirm === "lock"
                  ? T.lockHint
                  : T.closeHint
        }
        closeLabel={T.cancel}
      >
        <div className="flex flex-col gap-lg">
          {error ? (
            <p className="text-body-small text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          <p className="text-body-small text-muted-foreground">
            {reason || T.baseline}
          </p>
          {confirm === "lock" ? (
            <p className="text-body-small">{lockPeriod}</p>
          ) : null}
          {confirm === "release" ? (
            <>
              <p className="text-body-small">
                {when === "future"
                  ? `${T.scheduled} · ${effective.replace("T", " ")}`
                  : T.immediate}
              </p>
              <p className="text-body-small">
                {T.diff} · {diff.length} {T.changes}
              </p>
              {managedLegacyIds.length ? (
                <>
                  <p className="text-body-small text-muted-foreground">
                    {T.adoptHint}
                  </p>
                  <label className="flex items-center gap-sm text-body-small">
                    <Checkbox
                      checked={adopt}
                      disabled={pending}
                      onCheckedChange={(value) => setAdopt(value === true)}
                    />
                    {T.adopt} · {managedLegacyIds.length}
                  </label>
                </>
              ) : null}
            </>
          ) : null}
          <div className={deploymentStyles.drawerFooter}>
            <Button data-control-kind="drawer-action"
              size="default"
              variant="secondary"
              disabled={pending}
              onClick={cancelConfirm}
            >
              {T.cancel}
            </Button>
            <Button data-control-kind="drawer-action"
              size="default"
              disabled={
                pending ||
                (confirm === "release" && managedLegacyIds.length > 0 && !adopt)
              }
              onClick={() => {
                if (confirm === "release" && state.draft) {
                  if (when === "future") {
                    const code = planningReleaseTimeError(
                      effective,
                      year,
                      Date.now(),
                    );
                    if (code) {
                      setError(E[code]!);
                      return;
                    }
                  }
                  run({
                    kind: "release",
                    revisionId: state.draft.id,
                    editToken: state.draft.editToken,
                    reason,
                    ...(when === "future" && effective
                      ? { effectiveAt: new Date(effective).toISOString() }
                      : {}),
                    ...(adopt
                      ? {
                          adoptions: managedLegacyIds.map((targetId) => ({
                            targetId,
                            snapshot: null,
                          })),
                        }
                      : {}),
                  });
                } else if (confirm === "discard" && state.draft)
                  run({
                    kind: "discard",
                    revisionId: state.draft.id,
                    editToken: state.draft.editToken,
                  });
                else if (confirm === "cancel") run({ kind: "cancel", reason });
                else if (confirm === "lock" && selectedLockPeriod)
                  run({ kind: "lock", period: lockPeriod, reason });
                else if (confirm === "close") run({ kind: "close", reason });
              }}
            >
              {confirmLabel}
            </Button>
          </div>
        </div>
      </Drawer>
    </div>
  );
}

// Private review uses the same native controls. Only an explicit Save enters
// the existing planning command service; loading this view never starts a draft.
export function PlanningVersionPanel(props:Parameters<typeof NativePlanningVersionPanel>[0]) {
  const review=useTaskFormReview();
  const {PLAN_VERSION_TEXT:T,PLAN_VERSION_ERROR:E,XIAOYU_FORMS:F}=useMessages();
  const router=useRouter();
  const [content,setContent]=useState<PlanContent|null>(null);
  const [regionId,setRegionId]=useState<string|null>(null);
  const [plan,setPlan]=useState(props.initialPlan);
  const [busy,start]=useTransition();
  const [error,setError]=useState("");
  const keys=useRef({draft:crypto.randomUUID(),save:crypto.randomUUID()});
  const binding=useXiaoyuForm("sales_plan",props.initialPlan?.id??null,{year:props.year,content:content??props.previewContent},fields=>{
    if(fields.content&&fields.year===props.year)setContent(fields.content as PlanContent);
  });
  if(binding.state==="off")return <NativePlanningVersionPanel {...props}/>;
  const state=plan?planVersions(plan,props.initialNow):{draft:null,closed:false,eventNo:0};
  const edit=props.canEdit&&!busy&&!state.closed?setContent:null;
  const save=()=>start(async()=>{
    setError("");
    try {
      await binding.sync();
      if(review){await review.commit();return;}
      let current=plan,version=current?planVersions(current,props.initialNow):{draft:null,eventNo:0};
      if(!version.draft) {
        const created=await salesPlanCommandAction({year:props.year,expectedEventNo:version.eventNo,requestKey:keys.current.draft,command:{kind:"draft",content:content!,scope:content!.releaseScope==="regions"?"regions":"company"}});
        if(!created.ok){setError(E[created.error]??F.unavailable);return;}
        current=created.plan;setPlan(current);version=planVersions(current,new Date().toISOString());
      }
      const result=await salesPlanCommandAction({year:props.year,expectedEventNo:version.eventNo,requestKey:keys.current.save,command:{kind:"save",revisionId:version.draft!.id,editToken:version.draft!.editToken,content:content!}});
      if(!result.ok){setError(E[result.error]??F.unavailable);return;}
      router.push(planningHref({year:props.year,revision:planVersions(result.plan,new Date().toISOString()).draft!.id}));router.refresh();
    }catch {setError(F.unavailable);}
  });
  return <div className="flex flex-col gap-xl pb-[var(--vx-content-bottom-inset)]" data-xiaoyu-planning-form>
    <ModuleHeadline moduleKey="planning" help={F.notSaved} pageActions={{primary:<PageActionButton intent="primary" disabled={!edit||!content||binding.state==="loading"||binding.state==="error"} onClick={save}>{T.save}</PageActionButton>}}/>
    <XiaoyuFormNotice binding={binding}/>
    {error?<p role="alert" className="text-body text-destructive">{error}</p>:null}
    {content?<>
      <StrategyHandoffPanel content={content} sources={props.sources} edit={edit} regionId={null} disabled={busy}/>
      <Section collapsible icon="target" title={T.company} help={T.targetHint}><PlanTargets content={content} scope="workspace" edit={content.releaseScope==="regions"?null:edit} disabled={busy}/></Section>
      {content.releaseScope!=="company"?<PlanRegions content={content} onSelect={setRegionId} edit={edit} editing={!!edit} disabled={busy}/>:null}
      {regionId&&content.regions.some(r=>r.id===regionId)?<Section collapsible icon="target" title={content.regions.find(r=>r.id===regionId)!.name}><PlanTargets content={content} scope={`territory:${regionId}`} edit={edit} disabled={busy}/><PlanSupport content={content} regionId={regionId} sources={props.sources} edit={edit} disabled={busy}/></Section>:null}
      <PlanAssumptions content={content} edit={edit} disabled={busy}/>
    </>:null}
  </div>;
}
