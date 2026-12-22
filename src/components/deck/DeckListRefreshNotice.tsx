"use client";

import { useTranslations } from "next-intl";
import { AlertTriangle, RefreshCw } from "lucide-react";

interface DeckListRefreshNoticeProps {
  /** The player's decks the list lacks, when that is known; 0 otherwise. */
  readonly missingDeckCount: number;
  readonly onRetry: () => void;
}

/**
 * Warns that the decks on screen are not all of them, or not up to date: a
 * page of the library, or the whole refresh, failed.
 */
export function DeckListRefreshNotice({
  missingDeckCount,
  onRetry,
}: DeckListRefreshNoticeProps) {
  const t = useTranslations("deck");
  const isIncomplete = missingDeckCount > 0;

  return (
    <div
      role="alert"
      className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3"
    >
      <AlertTriangle aria-hidden="true" className="h-5 w-5 shrink-0 text-amber-400" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-[var(--text-primary)]">
          {isIncomplete
            ? t("home.incompleteTitle", { count: missingDeckCount })
            : t("home.loadFailedTitle")}
        </p>
        <p className="text-sm text-[var(--text-secondary)]">
          {isIncomplete
            ? t("home.incompleteDescription", { count: missingDeckCount })
            : t("home.loadFailedDescription")}
        </p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-2 rounded-md border border-[var(--line)] px-3 py-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--surface)]"
      >
        <RefreshCw aria-hidden="true" className="h-4 w-4" />
        {t("home.retry")}
      </button>
    </div>
  );
}
