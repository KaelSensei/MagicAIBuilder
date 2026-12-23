"use client";
/**
 * The line under the search while the Companion pick is on.
 *
 * Deck-building context, UI. It says how to choose a companion, on a phone only: a wider screen
 * has the hint above the deck list (`CompanionZone`). In a format where no companion works it says
 * so at every width instead, before the player presses a card that the deck would refuse.
 *
 * @module components/builder/CompanionPickHint
 */
import { useTranslations } from "next-intl";
import { companionsWorkIn } from "@/lib/deck/companion";
import { getFormatConfig, type DeckFormat } from "@/lib/deck/formats";

const HINT_CLASS = "text-xs text-[var(--text-secondary)]";

/** @param props.format - the open deck's format */
export function CompanionPickHint({ format }: { readonly format: DeckFormat }) {
  const t = useTranslations();
  if (companionsWorkIn(format)) {
    return (
      <p className={`${HINT_CLASS} sm:hidden`}>
        {t("builder.searchToggles.companionHint")}
      </p>
    );
  }
  return (
    <p className={HINT_CLASS}>
      {t("deck.deckWarning.companionNotInFormat", {
        format: getFormatConfig(format).label,
      })}
    </p>
  );
}
