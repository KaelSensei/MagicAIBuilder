"use client";
/**
 * The body of the `/stats` page: the signed-in player's statistics over the
 * decks active in the year they pick, or over all their decks (I-60 slice 2,
 * requirements 2.1 and 3.1). The year picker leaves under all decks, where it
 * would choose nothing; the year picked is kept for the way back.
 *
 * The page renders the current year on the server and hands it over; another
 * year, all decks, or a retry after a failed load, is read from
 * `GET /api/user/stats` through `usePlayerStats`. A failed load shows a
 * catalogue message and a retry, never the status code.
 *
 * @module components/stats/PlayerStatsView
 */
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { usePlayerStats } from "@/hooks/usePlayerStats";
import type {
  PlayerStatsReport,
  StatsScope,
} from "@/lib/deck/player-stats-report";
import { PlayerStatsSections } from "./PlayerStatsSections";

/** What the page hands over. */
export interface PlayerStatsViewProps {
  /** The current year's report read on the server, or null when that read failed */
  readonly initialReport: PlayerStatsReport | null;
  /** The year shown first: the current one */
  readonly initialYear: number;
}

/** The choice of decks to count and the statistics over them. */
export function PlayerStatsView({
  initialReport,
  initialYear,
}: PlayerStatsViewProps) {
  const t = useTranslations("stats");
  const pickerId = useId();
  const [year, setYear] = useState(initialYear);
  const [scope, setScope] = useState<StatsScope>("active");
  const allDecks = scope === "all";
  const query = usePlayerStats(
    allDecks ? { scope } : { scope, year },
    initialReport
  );
  const years = query.data?.years ?? initialReport?.years ?? [year];

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4 md:flex-nowrap">
        <div>
          <p className="text-xs font-medium text-[var(--accent-text)]">
            {t("eyebrow")}
          </p>
          <h1 className="mt-2 text-2xl font-bold">
            {allDecks ? t("allDecks.title") : t("title", { year })}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
            {t(allDecks ? "allDecks.description" : "description")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm md:shrink-0">
          {!allDecks && (
            <>
              <label htmlFor={pickerId}>{t("yearLabel")}</label>
              <select
                id={pickerId}
                value={year}
                onChange={(event) => setYear(Number(event.target.value))}
                className="rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 [@media(pointer:coarse)]:min-h-11"
              >
                {years.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </>
          )}
          <SegmentedControl
            aria-label={t("scope.label")}
            size="touch"
            className="border border-[var(--border)]"
            options={[
              { value: "active", label: t("scope.active") },
              { value: "all", label: t("scope.all") },
            ]}
            value={scope}
            onChange={setScope}
          />
        </div>
      </header>
      {query.isError && (
        <div role="alert" className="flex flex-wrap items-center gap-3 text-sm">
          <span>{t("loadFailed")}</span>
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="rounded border border-[var(--line)] px-3 py-1 [@media(pointer:coarse)]:min-h-11 hover:border-[var(--border)]"
          >
            {t("retry")}
          </button>
        </div>
      )}
      {query.isPending && (
        <output className="block text-sm text-[var(--text-secondary)]">
          {t("loading")}
        </output>
      )}
      {query.isSuccess && <PlayerStatsSections report={query.data} />}
    </>
  );
}
