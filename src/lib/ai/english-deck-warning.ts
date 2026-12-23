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

/** The sentence of a warning about the companion. */
function englishCompanionWarning(warning: CompanionWarning): string {
  switch (warning.kind) {
    case "companionBanned":
      return "Lutri is banned as a companion in Commander.";
    case "companionColors":
      return `Companion color identity (${warning.colors.join(", ")}) is outside commander identity`;
    case "companionManaValue": {
      const more = warning.hasMore ? ", …" : "";
      return `Companion needs mana value ≤ ${warning.max} on each permanent card; check: ${warning.names.join(", ")}${more}`;
    }
    case "companionOddManaValue":
      return `Companion needs even mana values on nonland cards; ${warning.count} card(s) have odd mana value`;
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
