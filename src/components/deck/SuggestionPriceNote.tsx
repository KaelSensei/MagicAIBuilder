"use client";
/**
 * Whose price an AI suggestion shows, and where it stands against the player's limit per card (I-57
 * slice 7).
 *
 * Deck building (ui), under the price in `SuggestionEvidenceDetails`.
 *
 * @module components/deck/SuggestionPriceNote
 */
import { useFormatter, useTranslations } from "next-intl";
import { StatusIcon } from "@/components/ui/StatusIcon";
import type { SuggestionPricing } from "@/lib/ai/suggestion-evidence";
import type { PrintingSource } from "@/lib/printing/printing-source";

/** The reasons worth a word; the others are of printings no suggestion gets, or of the usual one. */
const WORDED_SOURCES = ["pin", "owned", "rule", "fallback"] as const;

const wordedSource = (source: PrintingSource) =>
  WORDED_SOURCES.find((worded) => worded === source);

/** Says nothing of a card's usual printing within the limit. */
export function SuggestionPriceNote({
  pricing: { source, limit },
}: {
  readonly pricing: SuggestionPricing;
}) {
  const t = useTranslations("deck.ai.evidence");
  const format = useFormatter();
  const worded = wordedSource(source);
  return (
    <>
      {worded && <p className="col-span-2">{t(`pricedAs.${worded}`)}</p>}
      {limit && limit.standing !== "within" && (
        <p className="col-span-2 flex items-start gap-1 text-[var(--tone-warning)]">
          <StatusIcon status="warn" className="mt-0.5 h-3 w-3" />
          <span>
            {t(limit.standing === "over" ? "overLimit" : "limitUnchecked", {
              limit: format.number(limit.maxPerCard, {
                style: "currency",
                currency: "USD",
              }),
            })}
          </span>
        </p>
      )}
    </>
  );
}
