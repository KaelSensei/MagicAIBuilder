"use client";
/**
 * The two screens My Decks (`/decks`) shows in place of the library when it
 * has no deck to show: the session request timed out, or the listing failed.
 *
 * Deck-building context, UI. Which one applies is decided by
 * `deriveLibraryView` (`lib/deck/deck-library-view.ts`).
 *
 * @module components/deck/LibraryFailurePanels
 */
import { motion } from "@/components/ui/motion";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";

/**
 * The session request timed out: nothing is listed until it is asked again.
 * An alert, so a screen reader announces it as it appears (WCAG 4.1.3).
 */
export function SessionTimeoutPanel({
  onRetry,
}: {
  readonly onRetry: () => void;
}) {
  const t = useTranslations("deck");
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center py-24 text-center"
    >
      <StatusIcon status="error" className="mb-4 h-12 w-12" />
      <h2 className="mb-2 text-lg font-semibold text-[var(--text-primary)]">
        {t("home.sessionTimeoutTitle")}
      </h2>
      <p className="mb-6 max-w-md text-sm text-[var(--text-secondary)]">
        {t("home.sessionTimeoutDescription")}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="flex [@media(pointer:coarse)]:min-h-11 items-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-hover)]"
      >
        <RefreshCw className="h-4 w-4" />
        {t("home.retry")}
      </button>
    </div>
  );
}

/**
 * The listing failed with no deck to fall back on. A failed listing must not
 * read as an empty account, so the failure is told with a reload. The raw
 * error is diagnostic English text: the store logs it, and the player reads
 * only the translated message (I-04). The panel is an alert, announced as it
 * appears, as the refresh notice over cached decks is (WCAG 4.1.3).
 */
export function LoadFailedPanel({ onRetry }: { readonly onRetry: () => void }) {
  const t = useTranslations("deck");
  return (
    <motion.div
      role="alert"
      className="flex flex-col items-center justify-center py-24 text-center"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <StatusIcon status="error" className="mb-4 h-12 w-12" />
      <h2 className="mb-2 text-lg font-semibold text-[var(--text-primary)]">
        {t("home.loadFailedTitle")}
      </h2>
      <p className="mb-6 max-w-md text-sm text-[var(--text-secondary)]">
        {t("home.loadFailedDescription")}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="flex [@media(pointer:coarse)]:min-h-11 items-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--on-accent)] shadow-[var(--lumen-shadow-sm)] transition-colors hover:bg-[var(--accent-hover)]"
      >
        <RefreshCw className="h-4 w-4" />
        {t("home.retry")}
      </button>
    </motion.div>
  );
}
