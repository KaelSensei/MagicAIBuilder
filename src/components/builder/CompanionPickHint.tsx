"use client";
/**
 * The line under the search while the Companion pick is on.
 *
 * Deck-building context, UI. It says how to choose a companion or, in a format where none works,
 * says so before the player presses a card that the deck would refuse.
 *
 * @module components/builder/CompanionPickHint
 */
import { useTranslations } from "next-intl";
import { companionsWorkIn } from "@/lib/deck/companion";
import { getFormatConfig, type DeckFormat } from "@/lib/deck/formats";

/** @param props.format - the open deck's format */
export function CompanionPickHint({ format }: { readonly format: DeckFormat }) {
  const t = useTranslations();
  return (
    <p className="text-xs text-[var(--text-secondary)]">
      {companionsWorkIn(format)
        ? t("builder.searchToggles.companionHint")
        : t("deck.deckWarning.companionNotInFormat", {
            format: getFormatConfig(format).label,
          })}
    </p>
  );
}
