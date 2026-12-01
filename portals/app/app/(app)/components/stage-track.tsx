import { getMessages } from "../lib/i18n/server";
import { resolveLocale } from "../lib/i18n/locale";
import { selectStageTrack } from "../lib/deal-stage-track";
import type { StageDefinition } from "../../domains/pipeline/lib/stage";
import type { StageMove } from "./change-history";

// 推进进程 · 阶段轨 (YC-072 prototype .track): the workspace's open stages in
// order, a bar each - filled for the stages behind, gradient for the current
// one - and under each what the journal kept when it was left (incr/0088):
// "离开时 2/3", "有理由" when it was moved past unmet criteria, "未记录" when
// the move predates the snapshot. The current stage shows today's check.

export async function StageTrack({
  stage,
  open,
  stageDefinitions,
  moves,
  current,
}: {
  readonly stage: string;
  readonly open: boolean;
  readonly stageDefinitions: readonly StageDefinition[];
  readonly moves: readonly StageMove[];
  readonly current: { readonly met: number; readonly total: number } | null;
}) {
  const { DEAL_PAGE_TEXT } = await getMessages();
  const locale = await resolveLocale();
  const recordedWithoutExit = locale === "zh-CN" ? "\u5df2\u5230\u8fbe\uff0c\u672a\u8bb0\u5f55\u9000\u51fa\u6838\u9a8c" : "Reached; exit check not recorded";
  const stages = selectStageTrack(stage, open, stageDefinitions, moves);
  return (
    <ol className="grid gap-sm" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 8rem), 1fr))" }}>
      {stages.map(({ definition: s, state, departure: left }) => {
        const note =
          state === "current"
            ? current && current.total > 0
              ? DEAL_PAGE_TEXT.trackCurrent(current.met, current.total)
              : DEAL_PAGE_TEXT.trackHere
            : state === "done" || state === "recorded"
              ? left?.exitCheck
                ? [
                    DEAL_PAGE_TEXT.historyExit(
                      left.exitCheck.met.length,
                      left.exitCheck.met.length + left.exitCheck.unmet.length + left.exitCheck.unknown.length,
                    ),
                    ...(left.exitCheck.unmet.length > 0 && left.reason ? [DEAL_PAGE_TEXT.trackWithReason] : []),
                  ].join(" · ")
                : state === "recorded" ? recordedWithoutExit : DEAL_PAGE_TEXT.trackUnrecorded
              : state === "unknown" ? DEAL_PAGE_TEXT.trackUnrecorded : "";
        return (
          <li key={s.code} className="flex min-w-0 flex-col gap-3xs" aria-current={state === "current" ? "step" : undefined}>
            <span
              className={`h-[5px] rounded-full ${
                state === "done" ? "bg-primary" : state === "current" ? "from-primary to-primary/30 bg-gradient-to-r" : state === "recorded" ? "border border-primary/40 bg-primary/10" : state === "unknown" ? "border border-dashed border-border" : "bg-muted"
              }`}
            />
            <span
              className={`break-words text-body-small font-medium ${state === "current" ? "text-primary-text" : "text-muted-foreground"}`}
            >
              {s.name}
            </span>
            {note ? <span className="text-muted-foreground break-words text-body-small">{note}</span> : null}
          </li>
        );
      })}
    </ol>
  );
}
