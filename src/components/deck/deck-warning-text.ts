/**
 * Words a deck warning in the player's language (`deck.deckWarning` messages, I-04 AC-04-07).
 *
 * Deck building (ui), shared by the bracket panel (`GroupedDeckWarnings`) and the companion's row
 * (`CompanionZone`). Each kind of warning has one message under its own name. Card names stay as
 * the card data gives them, and colours stay in their letters (CR 107.4a).
 *
 * Not responsible for: the English the AI prompt reads (`lib/ai/english-deck-warning.ts`).
 *
 * @module components/deck/deck-warning-text
 */
import type { useTranslations } from "next-intl";
import type { CompanionWarning, DeckWarning } from "@/lib/deck/deck-warning";
import { getFormatConfig } from "@/lib/deck/formats";

/** Translator scoped to `deck.deckWarning`. */
type DeckWarningMessages = ReturnType<
  typeof useTranslations<"deck.deckWarning">
>;

/**
 * The sentence the player reads for one warning.
 *
 * @param t - translator scoped to `deck.deckWarning`
 * @param warning - a warning of the bracket score or of the companion check
 * @returns the sentence in the player's language
 */
export function deckWarningText(
  t: DeckWarningMessages,
  warning: DeckWarning
): string {
  switch (warning.kind) {
    case "bannedCards":
    case "colorIdentity":
      return t(warning.kind, { cards: warning.names.join(", ") });
    case "twoCardCombos":
    case "gameChangerFloor":
      return t(warning.kind, {
        count: warning.count,
        bracket: warning.bracket,
      });
    case "gameChangers":
      return t("gameChangers", {
        count: warning.count,
        cards: warning.names.join(", "),
      });
    case "lowRamp":
    case "lowDraw":
    case "lowLands":
      return t(warning.kind, { count: warning.count, ...warning.advised });
    case "incompleteDeck":
      return t("incompleteDeck", {
        count: warning.count,
        deckSize: warning.deckSize,
      });
    default:
      return companionWarningText(t, warning);
  }
}

/** The offending cards, with an ellipsis when there are more than the warning names. */
function namesOf({
  names,
  hasMore,
}: Extract<CompanionWarning, { hasMore: boolean }>): string {
  return [...names, ...(hasMore ? ["…"] : [])].join(", ");
}

/** The sentence of a warning about the companion. */
function companionWarningText(
  t: DeckWarningMessages,
  warning: CompanionWarning
): string {
  switch (warning.kind) {
    case "companionBanned":
    case "companionNotInFormat":
      return t(warning.kind, {
        format: getFormatConfig(warning.format).label,
      });
    case "companionColors":
      return t("companionColors", { colors: warning.colors.join(", ") });
    case "companionManaValue":
      return t(warning.kind, { max: warning.max, cards: namesOf(warning) });
    case "companionLowManaValue":
      return t(warning.kind, { min: warning.min, cards: namesOf(warning) });
    case "companionOddManaValue":
    case "companionEvenManaValue":
    case "companionRepeatedSymbol":
    case "companionCreatureType":
      return t(warning.kind, { cards: namesOf(warning) });
    case "companionNoSharedType":
      return t("companionNoSharedType");
    case "companionFixedDeckSize":
      return t("companionFixedDeckSize", {
        extra: warning.extra,
        deckSize: warning.deckSize,
      });
    case "companionTooFewCards":
      return t("companionTooFewCards", {
        needed: warning.needed,
        count: warning.count,
      });
    case "companionMulticolor":
      return t("companionMulticolor", { count: warning.count });
    case "companionNonlandLimit":
      return t("companionNonlandLimit", {
        max: warning.max,
        count: warning.count,
      });
    default: {
      const unreachable: never = warning;
      return unreachable;
    }
  }
}
