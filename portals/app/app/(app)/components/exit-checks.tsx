import Link from "next/link";
import { ROW_EDGE, ROW_TEXT, SOURCE_CHIP, TONED_ROW } from "./deal-tone";
import { getMessages } from "../lib/i18n/server";
import type { CheckDetail, StageCheck } from "../../domains/pipeline/lib/exit-criteria";

// 推进进程 · 本阶段退出条件 (incr/0087, YC-069 §06): one line per criterion -
// its status, and in a few words why, pointing at the panel that owns the
// detail rather than repeating it ("1 行待批 -> 报价与审批").

const REASON_SLOTS = new Set(["pain", "metrics", "status_quo"]);

export async function ExitChecks({
  check,
  filledSlots,
  hrefPrefix = "",
}: {
  readonly check: StageCheck;
  readonly hrefPrefix?: string;
  /** Which slots are written - a met slot criterion says so, an unmet one points at its panel. */
  readonly filledSlots: ReadonlySet<string>;
}) {
  const { DEAL_PAGE_TEXT, DECISION_ROLE_LABEL, RISK_TEXT } = await getMessages();
  if (check.total === 0) return <p className="text-muted-foreground text-body-small">{DEAL_PAGE_TEXT.exitNone}</p>;
  const roles = (r: readonly string[]) =>
    r.length === 0 ? DEAL_PAGE_TEXT.exitAnyone : r.map((x) => DECISION_ROLE_LABEL[x] ?? x).join(" / ");
  const why = (d: CheckDetail): { text: string; href?: string } => {
    switch (d.kind) {
      case "role_present":
        return d.holders > 0
          ? { text: DEAL_PAGE_TEXT.exitHolders(d.holders) }
          : { text: DEAL_PAGE_TEXT.exitNoRole(roles(d.roles)), href: "#buying-roles-panel" };
      case "role_reached":
        return d.lastDays === null
          ? { text: DEAL_PAGE_TEXT.exitNeverReached(roles(d.roles)), href: "#comms" }
          : d.lastDays <= d.days
            ? { text: DEAL_PAGE_TEXT.exitReached(d.lastDays) }
            : { text: DEAL_PAGE_TEXT.exitReachedLate(d.lastDays, d.days), href: "#comms" };
      case "slot_filled":
        return filledSlots.has(d.slot)
          ? { text: DEAL_PAGE_TEXT.exitWritten }
          : REASON_SLOTS.has(d.slot)
            ? { text: DEAL_PAGE_TEXT.exitGoTo(DEAL_PAGE_TEXT.reasonsTitle), href: "#reasons" }
            : { text: DEAL_PAGE_TEXT.exitGoTo(DEAL_PAGE_TEXT.decisionTitle), href: "#buying-roles-panel" };
      case "lines_priced":
        return d.count === 0
          ? { text: DEAL_PAGE_TEXT.exitNoLines, href: "#deal-roster" }
          : d.pending > 0
            ? { text: DEAL_PAGE_TEXT.exitPendingLines(d.pending), href: "#deal-roster" }
            : { text: DEAL_PAGE_TEXT.exitPriced(d.count) };
      case "their_commitments_clear":
        return d.overdue > 0 ? { text: DEAL_PAGE_TEXT.exitOverdue(d.overdue), href: "#deal-commitments" } : { text: DEAL_PAGE_TEXT.exitNoOverdue };
      case "close_date_valid":
        return d.daysLeft === null
          ? { text: DEAL_PAGE_TEXT.exitNoDate }
          : d.daysLeft >= 0
            ? { text: DEAL_PAGE_TEXT.exitDaysLeft(d.daysLeft) }
            : { text: DEAL_PAGE_TEXT.exitDatePassed(-d.daysLeft) };
      case "unreadable":
        return { text: DEAL_PAGE_TEXT.exitUnreadable };
    }
  };
  // YC-072 .chk: the source chip, the criterion with its reason under it,
  // and the result word on the right - the edge carries the tone.
  return (
    <ol className="flex flex-col gap-2xs">
      {check.checks.map((c) => {
        const w = why(c.detail);
        const tone = c.status === "met" ? "good" : c.status === "unmet" ? "bad" : "none";
        return (
          <li
            data-deal-row="criterion"
            key={c.criterion.id}
            className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-sm text-body-small ${TONED_ROW} ${ROW_EDGE[tone]}`}
          >
            <span className={SOURCE_CHIP}>{RISK_TEXT.source.rule}</span>
            <span className="flex min-w-0 flex-col">
              <span className="text-foreground truncate">{c.criterion.name}</span>
              {w.href ? (
                <Link href={`${hrefPrefix}${w.href}`} className="text-primary truncate text-[11px] no-underline transition-colors hover:text-primary-text focus-visible:ring-2 focus-visible:ring-ring">
                  {w.text}
                </Link>
              ) : (
                <span className="text-muted-foreground truncate text-[11px]">{w.text}</span>
              )}
            </span>
            <span className={`text-[11.5px] font-bold whitespace-nowrap ${ROW_TEXT[tone]}`}>
              {c.status === "met" ? DEAL_PAGE_TEXT.exitMet : c.status === "unmet" ? DEAL_PAGE_TEXT.exitUnmet : DEAL_PAGE_TEXT.exitUnknown}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
