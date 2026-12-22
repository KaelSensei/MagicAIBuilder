"use client";
/**
 * Where a legality verdict comes from (I-42 slice 2, requirement 2.3). The maintainer's own page
 * and its last change join it with the source register (requirement 2.5).
 *
 * Deck building (ui), inside `DeckLegalityPanel`.
 *
 * @module deck/LegalitySourceLine
 */
import { useFormatter, useTranslations } from "next-intl";
import { FORMAT_CONFIG } from "@/lib/deck/formats";
import type { CheckedDeckLegality } from "@/lib/deck/legality";

/** The list the verdict was read from, and when the server read it (requirement 2.3). */
export function LegalitySourceLine({
  verdict,
}: {
  readonly verdict: CheckedDeckLegality;
}) {
  const t = useTranslations("deck.cardLegality");
  const formatter = useFormatter();
  return (
    <p className="text-[var(--text-secondary)]">
      {t("source", {
        format: FORMAT_CONFIG[verdict.format].label,
        date: formatter.dateTime(new Date(verdict.source.fetchedAt), {
          dateStyle: "medium",
          timeStyle: "short",
        }),
      })}
    </p>
  );
}
