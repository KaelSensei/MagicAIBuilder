"use client";
// Records how a playtest went — the one thing the app cannot work out itself.
// The request itself lives in `useRecordPlaytestSession`; this file only
// collects the player's answer and renders the outcome.
import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/utils";
import { useRecordPlaytestSession } from "@/hooks/useRecordPlaytestSession";
import {
  MAX_SESSION_NOTES_LENGTH,
  MAX_PROPOSED_CHANGE_LENGTH,
} from "@/lib/playtest/session-input";
import {
  SESSION_DIFFICULTIES,
  SESSION_RESULTS,
  type SessionDifficulty,
} from "@/lib/playtest/session-enums";
import type { PlayedVersion } from "./SavedVersionName";

interface RecordResultBarProps {
  readonly deckId: string;
  readonly turns: number;
  readonly mulliganCount: number;
  readonly cardsSeen: number;
  readonly additionalCardsSeen: number;
  /** The saved version played, which the run is filed under; left out for the current deck. */
  readonly savedVersion?: PlayedVersion;
  /** The build played, whose list the run is filed under; left out for the main build. */
  readonly buildId?: string;
  /** Called once the session is stored. */
  readonly onRecorded: () => void;
  /** Called when the player skips the record; `onRecorded` when left out. */
  readonly onSkip?: () => void;
  /**
   * Why no result can be recorded yet, shown beside the disabled result
   * buttons. Omitted while the run's counts are settled and recordable.
   */
  readonly blockedReason?: string;
  /** Below `lg`, whether the player has opened the form; from `lg` on it is always shown. */
  readonly open: boolean;
  /** Opens or folds the form below `lg`. */
  readonly onToggle: () => void;
  /** Below `lg`, puts the form and its button away while the board needs the whole screen. */
  readonly away: boolean;
}

/**
 * The win / loss / draw bar shown during a playtest.
 *
 * The playtest is a solitaire goldfish with no opponent, so nothing in the app
 * can decide whether a run was a win — the player has to say. Skipping is a
 * first-class option: a run abandoned halfway is not a loss, and recording it
 * as one would poison the win rate it feeds.
 *
 * Below `lg` the form would cover 40% of a phone's screen, so it stays folded under one button
 * until the player opens it. It is hidden, never unmounted, so it keeps what was typed, and a
 * save that failed is told outside it, folded or not. There the bar's own box is gone
 * (`contents`): the button sits in the header's row, and the form and the alert each take a row
 * of their own under it.
 */
export function RecordResultBar({
  deckId,
  turns,
  mulliganCount,
  cardsSeen,
  additionalCardsSeen,
  savedVersion,
  buildId,
  onRecorded,
  onSkip = onRecorded,
  blockedReason,
  open,
  onToggle,
  away,
}: RecordResultBarProps) {
  const t = useTranslations("playtest");
  const formId = useId();
  const blockedReasonId = useId();
  const isBlocked = blockedReason !== undefined;
  // Empty means "not saying", which is a legitimate answer — the column is
  // nullable and the matchup breakdown simply skips those runs.
  const [difficulty, setDifficulty] = useState<SessionDifficulty | "">("");
  const [notes, setNotes] = useState("");
  const [proposedChange, setProposedChange] = useState("");
  const { record, pendingResult, failed } = useRecordPlaytestSession(
    deckId,
    onRecorded
  );

  return (
    <div className="contents lg:flex lg:min-w-0 lg:flex-1 lg:items-center lg:gap-2">
      <Button
        variant="secondary"
        aria-expanded={open}
        aria-controls={formId}
        onClick={onToggle}
        className={cn(
          "mr-auto px-3 py-1.5 text-xs lg:hidden",
          away && "hidden"
        )}
      >
        {t("openRecord")}
        <ChevronDown
          className={cn("h-3.5 w-3.5", open && "rotate-180")}
          aria-hidden="true"
        />
      </Button>
      <div
        id={formId}
        data-testid="playtest-result-bar"
        className={cn(
          "flex min-w-0 flex-1 flex-col gap-2 max-lg:order-1 max-lg:basis-full sm:flex-row sm:flex-wrap sm:items-center",
          (away || !open) && "max-lg:hidden"
        )}
      >
        <span className="text-xs text-[var(--text-secondary)]">
          {t("recordResult")}
        </span>
        <label className="sr-only" htmlFor="playtest-difficulty">
          {t("difficultyLabel")}
        </label>
        <select
          id="playtest-difficulty"
          value={difficulty}
          onChange={(event) => {
            const selectedDifficulty =
              SESSION_DIFFICULTIES.find(
                (value) => value === event.target.value
              ) ?? "";
            setDifficulty(selectedDifficulty);
          }}
          className="w-full rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--text-primary)] sm:w-auto"
        >
          <option value="">{t("difficultyUnset")}</option>
          {SESSION_DIFFICULTIES.map((value) => (
            <option key={value} value={value}>
              {t(`difficulty.${value}`)}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="playtest-notes">
          {t("notesLabel")}
        </label>
        <input
          id="playtest-notes"
          type="text"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          maxLength={MAX_SESSION_NOTES_LENGTH}
          placeholder={t("notesPlaceholder")}
          className="w-full min-w-0 flex-1 rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] sm:min-w-48"
        />
        <label className="sr-only" htmlFor="playtest-proposed-change">
          {t("proposedChangeLabel")}
        </label>
        <input
          id="playtest-proposed-change"
          type="text"
          value={proposedChange}
          onChange={(event) => setProposedChange(event.target.value)}
          maxLength={MAX_PROPOSED_CHANGE_LENGTH}
          placeholder={t("proposedChangePlaceholder")}
          className="w-full min-w-0 flex-1 rounded border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] sm:min-w-48"
        />
        {/* Side by side on a phone: stacked, the thumb-sized buttons would hide the game. */}
        <div className="flex flex-wrap items-center gap-2 sm:contents">
          {SESSION_RESULTS.map((result) => (
            <button
              key={result}
              type="button"
              disabled={pendingResult !== null || isBlocked}
              aria-describedby={isBlocked ? blockedReasonId : undefined}
              onClick={() =>
                record({
                  result,
                  turns,
                  mulliganCount,
                  cardsSeen,
                  additionalCardsSeen,
                  difficulty,
                  notes,
                  proposedChange,
                  snapshotId: savedVersion?.snapshotId,
                  buildId,
                })
              }
              className="px-2.5 py-1 rounded text-xs font-medium bg-[var(--surface-hover)] text-[var(--text-primary)] hover:bg-[var(--surface-hover)] disabled:opacity-40 transition-colors"
            >
              {pendingResult === result
                ? t("recording")
                : t(`result.${result}`)}
            </button>
          ))}
          {isBlocked && (
            <span
              id={blockedReasonId}
              className="text-xs text-[var(--text-secondary)]"
            >
              {blockedReason}
            </span>
          )}
          <button
            type="button"
            onClick={onSkip}
            className="px-2.5 py-1 rounded text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            {t("skipRecording")}
          </button>
        </div>
      </div>
      {failed && (
        <span
          role="alert"
          className="text-xs text-[var(--tone-danger)] max-lg:order-1 max-lg:basis-full"
        >
          {t("recordFailed")}
        </span>
      )}
    </div>
  );
}
