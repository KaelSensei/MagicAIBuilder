/**
 * The English sentence of a deck warning, as the AI suggestion prompt reads it.
 *
 * AI copilot, pure. The prompt is English in every locale, so this wording does not follow the
 * player's language, and a changed character changes the prompt: `suggest-payload.test.ts` pins
 * each sentence.
 *
 * Not responsible for: what the player reads (`components/deck/deck-warning-text.ts`).
 *
 * @module ai/english-deck-warning
 */
import type { CompanionWarning, DeckWarning } from "@/lib/deck/deck-warning";
import { getFormatConfig } from "@/lib/deck/formats";

/**
 * Words one warning for the prompt.
 *
 * @param warning - a warning of `BracketScore.warnings`
 * @returns its English sentence
 */
export function englishDeckWarning(warning: DeckWarning): string {
  switch (warning.kind) {
    case "bannedCards":
      return `Banned cards in deck: ${warning.names.join(", ")}`;
    case "colorIdentity":
      return `Color identity violations: ${warning.names.join(", ")}`;
    case "twoCardCombos": {
      const plural = warning.count > 1 ? "s" : "";
      return `${warning.count} infinite 2-card combo${plural} detected — Bracket ${warning.bracket} minimum: Brackets 1–3 allow none`;
    }
    case "gameChangerFloor":
      return `${warning.count} Game Changers detected — deck is Bracket ${warning.bracket} minimum`;
    case "gameChangers":
      return `${warning.count} Game Changer(s): ${warning.names.join(", ")}`;
    case "lowRamp":
      return `Low ramp count (${warning.count}) — recommend ${warning.advised.min}–${warning.advised.max}`;
    case "lowDraw":
      return `Low card draw (${warning.count}) — recommend ${warning.advised.min}–${warning.advised.max}`;
    case "lowLands":
      return `Low land count (${warning.count}) — recommend ${warning.advised.min}–${warning.advised.max}`;
    case "incompleteDeck":
      return `Deck has only ${warning.count}/${warning.deckSize} cards`;
    default:
      return englishCompanionWarning(warning);
  }
}

/** The cards that break a companion's rule, as the end of its sentence. */
function cardsToCheck({
  names,
  hasMore,
}: Extract<CompanionWarning, { hasMore: boolean }>): string {
  return `check: ${names.join(", ")}${hasMore ? ", …" : ""}`;
}

/** The sentence of a warning about the companion. */
function englishCompanionWarning(warning: CompanionWarning): string {
  switch (warning.kind) {
    case "companionBanned":
      return `Lutri is banned as a companion in ${getFormatConfig(warning.format).label}.`;
    case "companionNotInFormat":
      return "No companion works in Oathbreaker (rule 906.13)";
    case "companionColors":
      return `Companion color identity (${warning.colors.join(", ")}) is outside commander identity`;
    case "companionManaValue":
      return `Companion needs mana value ≤ ${warning.max} on each permanent card; ${cardsToCheck(warning)}`;
    case "companionLowManaValue":
      return `Companion needs mana value ≥ ${warning.min} on each nonland card; ${cardsToCheck(warning)}`;
    case "companionOddManaValue":
      return `Companion needs an even mana value on each nonland card; ${cardsToCheck(warning)}`;
    case "companionEvenManaValue":
      return `Companion needs an odd mana value on each nonland card; ${cardsToCheck(warning)}`;
    case "companionRepeatedSymbol":
      return `Companion needs mana costs that never repeat a mana symbol; ${cardsToCheck(warning)}`;
    case "companionCreatureType":
      return `Companion needs each creature card to be a Cat, Elemental, Nightmare, Dinosaur or Beast; ${cardsToCheck(warning)}`;
    case "companionNoSharedType":
      return "Companion needs a card type that every nonland card shares; the deck has none";
    case "companionFixedDeckSize":
      return `Companion can never be used here: it needs ${warning.extra} cards more than the minimum deck size, and this deck must hold exactly ${warning.deckSize}`;
    case "companionTooFewCards":
      return `Companion needs at least ${warning.needed} cards in the deck; it has ${warning.count}`;
    case "companionMulticolor":
      return `Companion needs mono-color identity on each card; ${warning.count} multicolor card(s)`;
    case "companionNonlandLimit":
      return `Companion allows at most ${warning.max} nonlands; you have ${warning.count}`;
    default: {
      const unreachable: never = warning;
      return unreachable;
    }
  }
}
