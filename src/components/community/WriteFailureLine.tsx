"use client";
/**
 * One line under a community form or button whose write did not go through,
 * read out at once by a screen reader.
 *
 * Community context (ui). The caller words its own failure; a write sent too
 * fast reads the same everywhere (I-38 requirement 5.3).
 *
 * @module components/community/WriteFailureLine
 */
import { useTranslations } from "next-intl";
import type { WriteFailure } from "@/lib/community/write-failure";

interface WriteFailureLineProps {
  /** Null shows nothing: no write failed since the last one started. */
  readonly failure: WriteFailure | null;
  /** What to say for any failure but the rate limit. */
  readonly failedText: string;
}

/** The line, or nothing while there is no failure. */
export function WriteFailureLine({
  failure,
  failedText,
}: WriteFailureLineProps) {
  const t = useTranslations("common.error");
  if (failure === null) return null;
  return (
    <p role="alert" className="text-xs text-[var(--tone-danger)]">
      {failure === "rate-limited" ? t("tooManyRequests") : failedText}
    </p>
  );
}
