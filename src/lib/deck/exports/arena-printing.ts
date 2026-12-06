/**
 * Where a deck card's stored printing stands on MTG Arena, and the set code
 * and collector number an Arena card line names it by (I-50 requirements 2.3
 * and 3.5).
 *
 * Deck interchange. Pure: it reads the export context only, never Scryfall.
 * The context holds facts per printing (`GET /api/cards/platform` reads the
 * Scryfall card of each stored `scryfallId`), so a printing Arena does not
 * list says nothing of the card's other printings. Choosing another printing
 * that Arena has (2.3's `printingSubstituted`) is not done here.
 *
 * @module deck/exports/arena-printing
 */
import type { CardPlatformInfo } from "@/lib/scryfall/card-platform";
import { platformFactsOf, type ExportContext } from "./contract";
import type { NamedCard } from "./name-rules";

/**
 * What the export context says of a card's stored printing on Arena.
 *
 * - `onArena`: the printing's `games` include `arena`. `setAndNumber` is the
 *   `(CODE) NUM` its line ends with, or null when the context lacks the set
 *   code or the collector number, or did not read the printing's set: Arena's
 *   importer needs both, and a wrong one fails the line (Draftsim, "How to
 *   Import and Copy Decks into MTG Arena", updated 2025-12-31,
 *   https://draftsim.com/mtg-arena-import-deck, read 2026-12-04).
 * - `notOnArena`: the printing's `games` lack `arena`.
 * - `unchecked`: the context has no facts for the printing: the card has no
 *   Scryfall id, the route did not find it, or the read failed.
 */
export type ArenaPrinting =
  | { readonly kind: "onArena"; readonly setAndNumber: string | null }
  | { readonly kind: "notOnArena" }
  | { readonly kind: "unchecked" };

const NOT_ON_ARENA: ArenaPrinting = { kind: "notOnArena" };
const UNCHECKED: ArenaPrinting = { kind: "unchecked" };

/**
 * Where `card`'s stored printing stands on Arena.
 *
 * @param card - the card written; only its printing is read
 * @param context - the platform facts of the deck's printings
 * @returns `onArena` with `(DAR) 207` for Teferi, Hero of Dominaria's
 *   Dominaria printing; `notOnArena` or `unchecked` otherwise
 */
export function arenaPrintingOf(
  card: NamedCard,
  context: ExportContext
): ArenaPrinting {
  const facts = platformFactsOf(card, context);
  if (facts === undefined) return UNCHECKED;
  if (!facts.games.includes("arena")) return NOT_ON_ARENA;
  return { kind: "onArena", setAndNumber: setAndNumberOf(facts) };
}

/**
 * `(CODE) NUM`: the set's Arena code when Scryfall gives one (Dominaria is
 * `dom` on Scryfall and `dar` on Arena), otherwise the Scryfall set code,
 * upper-cased either way (https://scryfall.com/docs/api/sets, read
 * 2026-11-10; Draftsim, as above). Neither when the set was not read: the
 * Scryfall code could then name a set Arena does not know, and Draftsim says
 * "Missing Card or Card Not Found" can mean "you’re trying to pull the card
 * from a set that it isn’t in" (read 2026-12-06).
 */
function setAndNumberOf(facts: CardPlatformInfo): string | null {
  if (facts.platformSetCodes === "unread") return null;
  const setCode = facts.arenaSetCode ?? facts.setCode;
  if (setCode === null || facts.collectorNumber === null) return null;
  return `(${setCode.toUpperCase()}) ${withoutLeadingZeros(facts.collectorNumber)}`;
}

/**
 * The collector number with no leading zero before another digit, `007` as
 * `7`. Draftsim: "Also, make sure to leave out any leading zeros as Arena
 * doesn’t like that in the import string."
 * (https://draftsim.com/mtg-arena-import-deck, updated 2025-12-31, read
 * 2026-12-06). A lone `0` stays.
 */
function withoutLeadingZeros(collectorNumber: string): string {
  return collectorNumber.replace(/^0+(?=\d)/, "");
}
