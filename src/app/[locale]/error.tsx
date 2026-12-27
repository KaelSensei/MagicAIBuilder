"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { RotateCcw } from "lucide-react";
import { ReportProblemLink } from "@/components/bug-report/ReportProblemLink";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { StatusIcon } from "@/components/ui/StatusIcon";
import * as Sentry from "@sentry/nextjs";

interface ErrorBoundaryProps {
  readonly error: Error & { readonly digest?: string };
  readonly reset: () => void;
}

/**
 * Route-level error boundary for every localised page.
 *
 * Without this file a render failure falls through to Next.js' default error
 * screen, which is untranslated and offers no way back into the app.
 *
 * It also leads to the report form with the error's codes, so that a player's
 * words reach the team beside the stack trace (I-52 requirement 2.2).
 */
export default function LocaleError({ error, reset }: ErrorBoundaryProps) {
  const t = useTranslations("common.error");
  const problemReport = useTranslations("problemReport");
  const [eventId, setEventId] = useState<string>();

  useEffect(() => {
    setEventId(Sentry.captureException(error));
  }, [error]);

  return (
    <main
      id="main-content"
      className="min-h-screen flex items-center justify-center px-6"
    >
      <div className="max-w-md w-full text-center">
        <StatusIcon status="error" className="w-10 h-10 mx-auto mb-4" />

        <h1 className="text-xl font-semibold text-[var(--text-primary)] mb-2">
          {t("title")}
        </h1>

        <p className="text-sm text-[var(--text-secondary)] mb-6">
          {t("description")}
        </p>

        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] text-sm font-medium transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            {t("retry")}
          </button>

          <Link
            href="/decks"
            className="px-4 py-2 rounded-lg border border-[var(--line)] hover:border-[var(--border)] text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            {t("backToDecks")}
          </Link>
        </div>

        <ReportProblemLink
          errorDigest={error.digest}
          errorEventId={eventId}
          className={`mt-6 inline-flex min-h-6 items-center text-sm text-[var(--text-secondary)] underline hover:text-[var(--text-primary)] ${TOUCH_MIN_HEIGHT}`}
        >
          {problemReport("title")}
        </ReportProblemLink>

        {error.digest && (
          <p className="mt-6 text-xs text-[var(--text-secondary)] opacity-60">
            {t("reference")}: {error.digest}
          </p>
        )}
      </div>
    </main>
  );
}
