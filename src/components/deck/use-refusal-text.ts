"use client";
/**
 * The rules that refuse a suggested card, in the player's words (I-02 slice 4).
 *
 * AI copilot (ui), loaded with the suggestions panel.
 *
 * @module components/deck/use-refusal-text
 */
import { useFormatter, useTranslations } from "next-intl";
import type { LegalityFailure } from "@/lib/ai/suggestion-review";
import { releaseDayText } from "./release-day-text";

/** @returns every rule given, on one line, each naming the deck's format where it depends on it */
export function useRefusalText(): (
  reasons: readonly LegalityFailure[]
) => string {
  const t = useTranslations("deck.ai.legality");
  const formatName = useTranslations("deck.format.name");
  const format = useFormatter();

  const ruleText = (reason: LegalityFailure): string => {
    switch (reason.kind) {
      case "unknownCard":
      case "colorIdentity":
      case "commandZone":
        return t(reason.kind);
      case "formatLegality":
      case "banned":
        return t(reason.kind, { format: formatName(reason.format) });
      case "preview":
        return t(reason.kind, {
          format: formatName(reason.format),
          date: releaseDayText(format, reason.releasesOn),
        });
      case "copyLimit":
        return t(reason.kind, { limit: reason.limit });
      default: {
        const unhandled: never = reason;
        return unhandled;
      }
    }
  };
  return (reasons) => reasons.map(ruleText).join(" · ");
}
