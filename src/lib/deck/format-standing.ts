/**
 * What a card's Scryfall legality says of it in one deck format (I-42 requirement 2.1).
 *
 * Format rules, pure. Scryfall gives four values per format, and `restricted` changes meaning from
 * one to the next: `FORMAT_CONFIG.restrictedMeans` holds it, and every reader of a legality asks
 * here, so no surface calls a card banned as commander "not legal".
 * Not responsible for: the deck's verdict (`legality.ts`), or a companion ban, which Scryfall does
 * not carry (`companion.ts`).
 *
 * @module deck/format-standing
 */
import type { ScryfallCard } from "@/lib/scryfall/types";
import {
  FORMAT_CONFIG,
  type DeckFormat,
  type RestrictedMeaning,
} from "./formats";

/** A card's place in a format; `unknown` when Scryfall says nothing this build can read. */
export type FormatStanding =
  "legal" | "notLegal" | "banned" | "unknown" | RestrictedMeaning;

/**
 * Reads a card's standing in a format.
 *
 * @param format - the deck's format, whose Scryfall key is read
 * @param legalities - the card's `legalities`, absent when Scryfall sent none
 */
export function formatStanding(
  format: DeckFormat,
  legalities: ScryfallCard["legalities"]
): FormatStanding {
  const { scryfallLegality, restrictedMeans } = FORMAT_CONFIG[format];
  switch (legalities?.[scryfallLegality]) {
    case "legal":
      return "legal";
    case "not_legal":
      return "notLegal";
    case "banned":
      return "banned";
    case "restricted":
      return restrictedMeans;
    default:
      return "unknown";
  }
}

/**
 * Whether one copy of a card may be in the main deck.
 *
 * @returns null when its standing is not known
 */
export function isLegalInMainDeck(standing: FormatStanding): boolean | null {
  switch (standing) {
    case "legal":
    case "oneCopy":
    case "notAsCommander":
      return true;
    case "banned":
    case "notLegal":
      return false;
    case "unknown":
      return null;
    default: {
      const unreachable: never = standing;
      return unreachable;
    }
  }
}

/** A card about to enter the command zone, with the legalities Scryfall sent, if any. */
interface CommandZoneCandidate {
  readonly name: string;
  readonly legalities?: ScryfallCard["legalities"];
}

/**
 * Whether a format bans a card from the command zone while its main deck may hold it.
 *
 * @param format - the deck's format
 * @param card - the card; a row of a deck carries no legality
 * @param listedNames - the format's names banned as commander, read for a card without a legality;
 *   empty while they are not known, and then no such card is held to be banned
 */
export function isBannedAsCommander(
  format: DeckFormat,
  card: CommandZoneCandidate,
  listedNames: ReadonlySet<string>
): boolean {
  if (FORMAT_CONFIG[format].restrictedMeans !== "notAsCommander") return false;
  const standing = formatStanding(format, card.legalities);
  return standing === "unknown"
    ? listedNames.has(card.name)
    : standing === "notAsCommander";
}

/**
 * Keeps a commander or partner search to the cards a format takes in the command zone.
 *
 * `legal:duel` alone still finds the cards banned as commander
 * (https://api.scryfall.com/cards/search?q=is:commander+legal:duel, read 2026-12-24), so
 * `-restricted:duel` takes them out (I-42 requirement 3.3).
 *
 * @param format - the deck's format
 * @param query - the Scryfall search, whose terms join by an implicit AND
 * @returns the narrowed search; `query` itself in a format that bans no card as commander only
 */
export function commandZoneSearch(format: DeckFormat, query: string): string {
  const { scryfallLegality, restrictedMeans } = FORMAT_CONFIG[format];
  return restrictedMeans === "notAsCommander"
    ? `${query} legal:${scryfallLegality} -restricted:${scryfallLegality}`
    : query;
}
