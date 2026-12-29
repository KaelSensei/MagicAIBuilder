"use client";
/**
 * The runs recorded with the deck's builds, told beside the main build's record, which does not
 * count them (I-55 7.6). A build's own record is read from its own playtest.
 *
 * Playtest (ui). It shares the history's query, and shows nothing while no build was played.
 *
 * @module components/playtest/BuildRunsNote
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import { usePlaytestHistory } from "@/hooks/usePlaytestHistory";

/** Each build played, with how many runs it has. */
export function BuildRunsNote({ deckId }: { readonly deckId: string }) {
  const t = useTranslations("playtest.build");
  const titleId = useId();
  const builds = usePlaytestHistory(deckId).data?.builds ?? [];
  if (builds.length === 0) return null;
  return (
    <div className="w-full max-w-md rounded-lg border border-[var(--line)] p-4 text-xs text-[var(--text-secondary)]">
      <p id={titleId} className="mb-1">
        {t("runsTitle")}
      </p>
      <ul aria-labelledby={titleId} className="space-y-0.5">
        {builds.map(({ id, name, games, isDeleted }) => (
          <li key={id} className="flex justify-between gap-2">
            <span className="min-w-0 break-words text-[var(--text-primary)]">
              {isDeleted ? t("deleted", { name }) : name}
            </span>
            <span className="shrink-0">{t("games", { count: games })}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
