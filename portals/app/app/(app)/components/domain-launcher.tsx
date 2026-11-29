"use client";

import { HEADER_ICON_CONTROL } from "./header-ladder";
import { COLUMN_RULE } from "./launcher-layout";
import metricStyles from "./launcher-metric.module.css";

import Link from "next/link";
import { createContext, useContext, useRef, useState, type ComponentProps } from "react";
import { useRouter } from "next/navigation";
import { Icon, StatusBadge, Popover, PopoverTrigger, Tooltip, TooltipContent, TooltipTrigger } from "@vxture/design-ui";
import {
  ShellIconButton,
  ShellPanelContent,
  ShellPanelRow,
  ShellPanelSection,
} from "@vxture/design-system";
import {
  activeDomainKey,
  primaryHref,
  resolveCrosscutting,
  resolveFunctionalDomains,
  type ResolvedDomain,
  type ResolvedModule,
} from "../lib/functional-domains";
import type { BoardModuleCard } from "../lib/board";
import type { ResolvedNavEntry } from "../lib/navigation";
import { useMessages } from "../lib/i18n/provider";

// The functional-domain launcher - the app grid in the header.
//
// The launcher holds module switching and gated numerical summaries. Pages
// reserve local navigation for functions within the current module.
//
// NOT ShellLauncher, and the DS is the reason rather than a preference.
// ShellLauncher takes a FLAT item list and calls back with a key - it models
// "pick one of N places", which is the right shape for a suite switcher and the
// wrong one here: this panel's whole content is the two-level structure, five
// domains each holding their modules, and flattening it to 22 rows would delete
// the grouping that makes the names mean anything. The DS ships the parts for
// exactly this case and says so - ShellPanel.tsx's header calls itself a set
// of loose parts and tells products to assemble their own panels from them,
// with the business vocabulary passed in. So: DS parts, product structure, no
// local styling beyond layout.
//
// LINKS, NOT A CALLBACK. ShellLauncher's onSelect(key) means router.push, and
// a router push is not a link: no middle-click, no open-in-new-tab, no status
// bar showing where it goes, nothing for a crawler or a screen reader to
// announce as a destination. ShellPanelRow takes href + linkComponent, so
// these are real anchors rendered by next/link.

export interface DomainLauncherProps {
  /**
   * The member's resolved navigation. Passed in rather than resolved here:
   * resolveNavigation needs the entitlement and the permission holder, both of
   * which live on the server session, and this is a client component.
   */
  readonly nav: readonly ResolvedNavEntry[];
  /** The nav key of the route on screen, so its row and domain read as active. */
  readonly activeKey: string;
  readonly modules: Readonly<Record<string, BoardModuleCard>>;
}

/**
 * ONE TEMPLATE, USED TWICE. The crosscutting row and the domain columns are
 * two grids, so the only thing making 今日判断 exactly as wide as the block
 * under it is that both grids declare the same tracks. Naming it once is what
 * keeps that true - two copies of a column list is two chances to change one.
 *
 * FIVE ACROSS ONCE THERE IS ROOM FOR FIVE. The panel's width is capped by the
 * window, so on a narrow one the box shrinks while a fixed column count would
 * not: measured at an 800px window, five columns left 120px each and every
 * module name became an ellipsis. Viewport breakpoints are honest HERE, unlike
 * inside the fixed-width panes of the body - this element is portaled to the
 * document and its width really does follow the window.
 */
const COLUMNS = "grid grid-cols-2 gap-x-lg md:grid-cols-3 xl:grid-cols-5";

// Editorial recommendations, independent of usage counts and access gates.
const FEATURED_MODULE_KEYS = new Set(["signal", "pipeline"]);

/**
 * The dashed rule between domain columns.
 *
 * WRITTEN OUT, NOT COMPUTED. Tailwind reads SOURCE TEXT, so building this from
 * SHELL_PANEL_HAIRLINE at runtime - `xl:${hairline.replace("border-t",
 * "border-l")}` - produces class names that exist in the DOM and have no CSS
 * behind them. The first version of this line did exactly that and appeared to
 * work, because `border-dashed` and `border-primary/10` happen to be emitted
 * for other files. That is luck, not correctness, and the luck runs out the
 * day nothing else uses them.
 *
 * The colour and the dash still belong to the DS: domain-launcher.test.ts
 * asserts this string against SHELL_PANEL_HAIRLINE, so the two cannot drift
 * without CI saying so.
 *
 * ONLY AT xl, WHERE THE FIVE REALLY ARE ONE ROW. The rule is applied by INDEX,
 * and an index only maps to a column while nothing wraps. Measured at a 900px
 * window: the columns fall to three, index 3 lands at x=0 of the second row,
 * and it drew a dashed line down the panel's own left padding - a rule against
 * the edge rather than between two things. Below xl the columns are separated
 * by whitespace, which is what a wrapped layout can honestly say.
 */


/**
 * The same rule, on the crosscutting row, at EVERY width.
 *
 * COLUMN_RULE is `xl:`-only because below five columns the domain blocks wrap
 * and a rule would then divide two things that are not side by side. The first
 * row cannot wrap: the template's narrowest form is already two columns and
 * this row has exactly two entries, so the two are always neighbours and the
 * divider between them is always true.
 */
export const CROSSCUTTING_RULE =
  "border-l border-dashed border-primary/10 dark:border-primary/20 pl-md";

function moduleName(label: string, nativeTitle = true) {
  return <span className="truncate text-(length:--label-font-size) leading-(--label-line-height)" title={nativeTitle ? label : undefined}>{label}</span>;
}

type LauncherMetricHint = {readonly hint: NonNullable<BoardModuleCard["tooltip"]>; readonly moduleKey: string};
const LauncherMetricHints = createContext<Readonly<Record<string, LauncherMetricHint>>>({});

// ShellPanelRow keeps its DS layout; the actual link is also the tooltip trigger.
// This gives keyboard users one focus stop with both a description and navigation.
function LauncherMetricLink(props: ComponentProps<typeof Link>) {
  const hints = useContext(LauncherMetricHints);
  const entry = typeof props.href === "string" ? hints[props.href] : undefined;
  if (!entry) return <Link {...props} />;
  const {hint, moduleKey} = entry;
  return <Tooltip>
    <TooltipTrigger asChild><Link {...props} data-launcher-tooltip-trigger={moduleKey} /></TooltipTrigger>
    <TooltipContent variant="surface" side="bottom" align="end" className={metricStyles.tooltip} data-launcher-tooltip={moduleKey}>
      <p className={metricStyles.tooltipDescription}>{hint.description}</p>
      <dl className={metricStyles.tooltipRows}>{hint.rows.map((r, i) => <div key={`${r.label}:${i}`}><dt>{r.label}</dt><dd data-tone={r.tone}>{r.value}</dd></div>)}</dl>
      <p className={metricStyles.tooltipNote}>{hint.note}</p>
    </TooltipContent>
  </Tooltip>;
}

export function DomainLauncher({
  nav,
  activeKey,
  modules,
}: DomainLauncherProps) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const lastRead = useRef(0);
  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (next && Date.now() - lastRead.current >= 30_000) {
      lastRead.current = Date.now();
      router.refresh();
    }
  };
  const closePanel = () => setOpen(false);
  const {
    DOMAIN_LABEL,
    DOMAIN_GROUP_LABEL,
    PLANNED_MODULE_LABEL,
    LAUNCHER_TEXT,
    TIER_LABEL,
  } = useMessages();

  const domains = resolveFunctionalDomains(nav);
  const crosscutting = resolveCrosscutting(nav);
  const here = activeDomainKey(activeKey);
  const metricHints: Record<string, LauncherMetricHint> = {};
  for (const module of domains.flatMap(d => d.modules)) {
    const hint = modules[module.key]?.tooltip;
    if (hint && module.kind === "built" && module.state !== "locked") {
      metricHints[module.href] = {hint, moduleKey: module.key};
    }
  }

  // One primary reading beside the title; secondary metrics stay in the hint.
  // An empty gated result stays absent. A measured zero remains visible.
  const moduleLabel = (key: string, showMetric = false) => {
    const label = DOMAIN_LABEL[key] ?? key;
    const metrics = showMetric ? modules[key]?.metrics : undefined;
    const primary = metrics?.[0];
    const unavailable = showMetric && modules[key]?.unavailable;
    const tooltip = showMetric ? modules[key]?.tooltip : undefined;
    const summary = metrics
      ?.map((metric) => `${metric.value}${metric.total === undefined ? "" : `/${metric.total}`} ${metric.label}`)
      .join(" \u00b7 ");
    const content = (
      <span className="inline-flex min-w-0 max-w-full items-center gap-xs align-middle" title={tooltip ? undefined : modules[key]?.hint}>
        {moduleName(label, !tooltip)}
        {primary?.value ? (
          <span
            className={metricStyles.metric}
            data-tone={primary.tone ?? "info"}
            aria-label={summary}
            title={tooltip ? undefined : summary}
          >
            {primary.value}
            {primary.total !== undefined ? <span className={metricStyles.total}>/{primary.total}</span> : null}
          </span>
        ) : null}
        {unavailable ? <span className="shrink-0 text-body-small text-muted-foreground" title={LAUNCHER_TEXT.unavailable} aria-label={LAUNCHER_TEXT.unavailable}>{"\u2014"}</span> : null}
        {FEATURED_MODULE_KEYS.has(key) ? (
          <img
            src="/assets/icons/fire.png"
            srcSet="/assets/icons/fire@2x.png 2x, /assets/icons/fire@3x.png 3x"
            width={16}
            height={16}
            className="size-4 shrink-0"
            alt={LAUNCHER_TEXT.featured}
            title={LAUNCHER_TEXT.featured}
          />
        ) : null}
      </span>
    );
    return content;
  };

  const row = (m: ResolvedModule) =>
    m.kind === "planned" ? (
      // disabled is the DS's third row state and its documented meaning is
      // exactly this one: "the feature is here, it just is not available".
      // A row that is absent instead would answer "does this product do
      // quoting" with "no" rather than "yes, not yet".
      <ShellPanelRow
        className="h-control-2xl"
        key={`planned-${m.key}`}
        icon={m.icon}
        label={moduleName(PLANNED_MODULE_LABEL[m.key] ?? m.key)}
        value={LAUNCHER_TEXT.planned}
        disabled
      />
    ) : m.kind === "section" ? (
      // A LIVE LINK, not a greyed row. It is built; it simply shares a page.
      <ShellPanelRow
        className="h-control-2xl"
        key={`section-${m.key}`}
        icon={m.icon}
        label={moduleName(PLANNED_MODULE_LABEL[m.key] ?? m.key)}
        value={LAUNCHER_TEXT.section}
        href={m.href}
        linkComponent={Link}
        onClick={closePanel}
        chevron={false}
      />
    ) : m.state === "locked" ? (
      // NOT disabled, unlike a planned row, and the difference is the whole
      // point of the two states. Planned means nobody can have it yet, so
      // there is nothing to click. Locked means this workspace has not bought
      // it - which is a thing they can act on, and the row is where they act.
      //
      // Show the plan as a compact badge; the row remains an upgrade link.
      //
      // IT OPENS THE MODULE'S UPGRADE PAGE, in this app (owner 2026-09-28):
      // what the module is for, what else the tier brings, and 【升级】 -
      // the pricing page is one deliberate click further, not the row's
      // destination. navigation.ts's rule still holds: an entitlement gap is
      // shown "with an upgrade path".
      <ShellPanelRow
        className="h-control-2xl"
        key={m.key}
        icon={m.icon}
        label={moduleLabel(m.key)}
        value={
          m.requiredTier ? (
            <StatusBadge size="xs" tone="neutral" icon={false}>
              {(TIER_LABEL[m.requiredTier] ?? m.requiredTier).toLowerCase()}
            </StatusBadge>
          ) : (
            LAUNCHER_TEXT.lockedNoTier
          )
        }
        href={`/upgrade/${m.key}`}
        linkComponent={Link}
        onClick={closePanel}
        chevron={false}
      />
    ) : m.key === "national" ||
      m.key === "enablement" ||
      m.key === "strategyDiag" ? (
      // 销售大屏 / 赋能分析 / 战略诊断 OPEN IN A NEW TAB (owner, 2026-09-13;
      // extended to 赋能分析 2026-09-17, 战略诊断 batch 11c - same (screen)
      // idiom, same reason). All three are meant to run on their own - not to
      // replace the tab you were working in, which `newTab` (the same DS flag
      // app-shell.tsx's account-centre link uses) is exactly for. trailingIcon
      // replaces the uniform `chevron={false}` other built rows get, the same
      // way the DS's own doc for the prop names this case: a row whose
      // destination differs from every other row in the panel is the one row
      // worth marking.
      <ShellPanelRow
        className="h-control-2xl"
        key={m.key}
        icon={m.icon}
        label={moduleLabel(m.key, true)}
        href={m.href}
        linkComponent={Link}
        onClick={closePanel}
        active={m.key === activeKey}
        newTab
        trailingIcon="external-link"
      />
    ) : (
      // NO CHEVRON. `chevron` defaults to true whenever a row has an href, and
      // that default is right for a panel of a few rows where the glyph says
      // "this one goes somewhere". Here EVERY row goes somewhere - twenty-two
      // of them, in five columns - so the glyph distinguishes nothing and only
      // takes the width the module names need. Turned off through the DS prop
      // rather than hidden with CSS.
      <ShellPanelRow
        className="h-control-2xl"
        key={m.key}
        icon={m.icon}
        label={moduleLabel(m.key, true)}
        href={m.href}
        linkComponent={LauncherMetricLink}
        onClick={closePanel}
        active={m.key === activeKey}
        chevron={false}
      />
    );

  // Hide the empty DS lead slot so domain titles align with module icons.
  // Domain names use a smaller, muted label without an icon or description.
  const domainHeading = (d: ResolvedDomain) => {
    const href = primaryHref(d);
    return (
      <ShellPanelRow
        label={
          <span className="text-label-small">
            {DOMAIN_GROUP_LABEL[d.key] ?? d.key}
          </span>
        }
        {...(href ? { href, linkComponent: Link, onClick: closePanel } : {})}
        active={d.key === here}
        chevron={false}
        className="h-control-2xl text-muted-foreground [&>span[aria-hidden=true]:empty]:hidden"
      />
    );
  };

  return (
    <LauncherMetricHints.Provider value={metricHints}>
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger asChild>
        <ShellIconButton
          className={HEADER_ICON_CONTROL}
          icon="app-grid"
          label={LAUNCHER_TEXT.buttonLabel}
        >
          {/* Match the DS ShellLauncher trigger: app-grid uses lg (24px). */}
          <Icon name="app-grid" size="lg" />
        </ShellIconButton>
      </PopoverTrigger>

      {/* WIDER THAN THE DEFAULT, on the DS's own instruction. ShellPanelContent
          is w-80 (320px) because most shell panels are one column of rows; the
          tokens file writes the rule for the other case beside
          --container-overlay-xl, where it caps a wide overlay and says that
          anything wider should split into columns or stop being an overlay.
          Five domains stacked in 320px is roughly 1200px of popover, which is
          not a map, it is a scroll. So: columns, and the width comes from the
          DS container scale (4xl = 56rem) rather than an invented number. 4xl and
          not 3xl because English module names run half again as long as the
          Chinese - three columns of 48rem truncated every one of them.

          Keep the panel outside the product's 32px operation-control tier.
          A 40px DS row plus an 8px gap preserves the existing 48px reading
          rhythm while giving hover and active states a larger hit area.
          Hairlines, typography and no-autofocus behaviour stay the DS's. */}
      <ShellPanelContent
        align="start"
        aria-label={LAUNCHER_TEXT.panelLabel}
        data-control-size="preserve"
        className="w-(--vx-container-7xl) max-w-(--radix-popover-content-available-width) pb-xl bg-gradient-to-b from-gradient-card-from to-gradient-card-to"
      >
        {/* TWO GRIDS, ONE COLUMN TEMPLATE, and that is the whole alignment
            story: the crosscutting row and the domain blocks declare the same
            tracks, so 今日判断 sits over the first domain column and 销售大屏
            over the second. Neither is a sixth column - they belong to no
            domain and read across all of them, which is what a first ROW says
            and what a column beside them did not.

            ONE SECTION, NOT TWO. The row is a single region with the grid
            INSIDE it, so the two entries are one thing with a divider between
            them rather than two sections that happen to be adjacent. The grid
            is on an inner element rather than on the section itself: the
            section sets its own display, and two competing display
            declarations on one element resolve by stylesheet order, which is
            not something to rely on.

            It was a full-width section before all this: one row stretched
            across the whole panel with its label at the far left and nothing
            else on the line. */}
        <div className="flex flex-col gap-md">
          {crosscutting.length > 0 ? (
            <ShellPanelSection divided={false} className="gap-md">
              <div className={COLUMNS}>
                {crosscutting.map((m, i) => (
                  <div
                    key={`cross-${m.key}`}
                    className={i === 0 ? "pr-md" : CROSSCUTTING_RULE}
                  >
                    {row(m)}
                  </div>
                ))}
              </div>
            </ShellPanelSection>
          ) : null}

          <ShellPanelSection
            divided={crosscutting.length > 0}
            className={crosscutting.length > 0 ? "pt-md" : undefined}
          >
            <div className={COLUMNS}>
              {domains.map((d, i) => (
                <div key={d.key} className={i === 0 ? "xl:pr-md" : COLUMN_RULE}>
                  {domainHeading(d)}
                  {/* AIR BETWEEN THE TWO LEVELS. The heading and the rows are the
                      same component now, so the gap is the only thing saying
                      "these five belong under that one" - at the section's own
                      spacing the domain name read as the first of six rows. */}
                  <div className="mt-xs">
                    <ShellPanelSection divided={false}>
                      {d.modules.map(row)}
                    </ShellPanelSection>
                  </div>
                </div>
              ))}
            </div>
          </ShellPanelSection>
        </div>
      </ShellPanelContent>
    </Popover>
    </LauncherMetricHints.Provider>
  );
}
