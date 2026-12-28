"use client";
// What the deck has done in past playtests — shown before you start another.
import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

import { usePlaytestHistory } from "@/hooks/usePlaytestHistory";
import {
  matchupRows,
  mulliganRows,
  trendDirection,
  type TrendDirection,
} from "@/lib/playtest/summary-view";
import { isSessionDifficulty } from "@/lib/playtest/session-enums";
import { PlaytestComparisonPanel } from "./PlaytestComparisonPanel";

interface PlaytestHistoryPanelProps {
  readonly deckId: string;
  /** The build whose runs to show; left out for the main build. */
  readonly buildId?: string;
}

/** @returns the icon for a trend verdict, or null when there is nothing to claim */
function TrendIcon({ direction }: { readonly direction: TrendDirection }) {
  if (direction === "improving")
    return <TrendingUp className="w-3.5 h-3.5 text-[var(--tone-success)]" />;
  if (direction === "declining")
    return <TrendingDown className="w-3.5 h-3.5 text-[var(--tone-danger)]" />;
  if (direction === "steady")
    return <Minus className="w-3.5 h-3.5 text-[var(--text-secondary)]" />;
  return null;
}

function Figure({
  label,
  value,
}: {
  readonly label: string;
  readonly value: string;
}) {
  return (
    <div className="text-center">
      <p className="text-lg font-semibold text-[var(--text-primary)]">{value}</p>
      <p className="text-[0.6875rem] text-[var(--text-secondary)]">
        {label}
      </p>
    </div>
  );
}

/**
 * The deck's recorded playtest history.
 *
 * Renders nothing at all until at least one session exists. An empty panel of
 * zeroes would read as "this deck loses every game" rather than "you have not
 * recorded anything yet", which is the opposite of the truth.
 */
export function PlaytestHistoryPanel({
  deckId,
  buildId,
}: PlaytestHistoryPanelProps) {
  const t = useTranslations("playtest");
  const format = useFormatter();
  const { data } = usePlaytestHistory(deckId, buildId);
  const recentSessions = useMemo(
    () => data?.sessions.slice(0, 10) ?? [],
    [data?.sessions]
  );

  const summary = data?.summary;
  if (!summary || summary.total === 0) return null;

  const direction = trendDirection(summary.trend);
  const rows = mulliganRows(summary.mulligans);
  const matchups = matchupRows(summary.matchups);

  /** Known difficulties get a translated label; anything else shows as stored. */
  const difficultyLabel = (value: string): string =>
    isSessionDifficulty(value) ? t(`difficulty.${value}`) : value;

  return (
    <div className="w-full max-w-md rounded-lg border border-[var(--line)] bg-[var(--surface-hover)] p-4">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs text-[var(--text-secondary)]">
          {t(buildId === undefined ? "history.title" : "build.record")}
        </p>
        <span className="flex items-center gap-1 text-[0.6875rem] text-[var(--text-secondary)]">
          <TrendIcon direction={direction} />
          {t(`history.trend.${direction}`)}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2 mb-3">
        <Figure label={t("history.games")} value={String(summary.total)} />
        <Figure
          label={t("history.winRate")}
          value={`${Math.round(summary.winRate)}%`}
        />
        <Figure
          label={t("history.avgWinTurns")}
          value={
            summary.averageWinTurns === 0
              ? "—"
              : format.number(summary.averageWinTurns, {
                  maximumFractionDigits: 1,
                })
          }
        />
      </div>
      <p className="mb-3 text-[0.6875rem] leading-relaxed text-[var(--text-secondary)]">
        {t("history.methodology")}
      </p>

      <div className="border-t border-[var(--line)] pt-2">
        <p className="text-[0.6875rem] text-[var(--text-secondary)] mb-1">
          {t("history.byMulligans")}
        </p>
        <ul className="space-y-0.5">
          {rows.map((row) => (
            <li
              key={row.mulligans}
              className="flex justify-between text-[0.6875rem] text-[var(--text-secondary)]"
            >
              <span>
                {t("history.mulliganLabel", { count: row.mulligans })}
              </span>
              <span>
                {t("history.mulliganValue", {
                  games: row.count,
                  winRate: Math.round(row.winRate),
                })}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Only once a run has said who it was against; otherwise there is
          nothing here but an empty heading. */}
      {matchups.length > 0 && (
        <div className="border-t border-[var(--line)] pt-2 mt-2">
          <p className="text-[0.6875rem] text-[var(--text-secondary)] mb-1">
            {t("history.byOpponent")}
          </p>
          <ul className="space-y-0.5">
            {matchups.map((row) => (
              <li
                key={row.difficulty}
                className="flex justify-between text-[0.6875rem] text-[var(--text-secondary)]"
              >
                <span>{difficultyLabel(row.difficulty)}</span>
                <span>
                  {t("history.matchupValue", {
                    wins: row.wins,
                    losses: row.losses,
                    winRate: Math.round(row.winRate),
                  })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {recentSessions.length > 0 && (
        <div className="border-t border-[var(--line)] pt-2 mt-2">
          <p className="text-[0.6875rem] text-[var(--text-secondary)] mb-1">
            {t("history.title")}
          </p>
          <ul className="space-y-1">
            {recentSessions.map((session) => (
              <li key={session.id} className="text-[0.6875rem] text-[var(--text-secondary)]">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={{ win: "text-[var(--tone-success)]", loss: "text-[var(--tone-danger)]", draw: "text-[var(--text-secondary)]" }[session.result] ?? "text-[var(--text-secondary)]"}
                  >
                    {t(`result.${session.result}`)}
                  </span>
                  <span className="truncate text-right">
                    {t("turn", { turn: session.turns })} ·{" "}
                    {t("mulliganCount", {
                      count: session.mulliganCount,
                    })}{" "}
                    ·{" "}
                    {format.dateTime(new Date(String(session.createdAt)), {
                      dateStyle: "medium",
                      timeZone: "UTC",
                    })}
                  </span>
                </div>
                {session.notes && (
                  <p className="mt-0.5 break-words text-[var(--text-secondary)]">
                    {session.notes}
                  </p>
                )}
                {session.proposedChange && (
                  <div className="mt-1 rounded border border-[var(--accent)] bg-[var(--accent-soft)] px-2 py-1">
                    <p className="text-[0.6875rem] text-[var(--accent-text)]">
                      {t("history.proposedChange")}
                    </p>
                    <p className="break-words text-[var(--accent-text)]">
                      {session.proposedChange}
                    </p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      <PlaytestComparisonPanel sessions={data.sessions} />
    </div>
  );
}
