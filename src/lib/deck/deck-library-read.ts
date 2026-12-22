/**
 * Reads the whole deck library from a listing that answers one page at a time
 * (`GET /api/decks`).
 *
 * Why the whole library, rather than filters on the server: My Decks filters,
 * searches and sorts in the browser, and its folder tools and its deck
 * comparison also need every deck. A filter applied to one page answers for
 * that page only, which is how a player's twenty-first deck became unreachable
 * (I-01).
 *
 * Deck-building context, pure: the caller hands it the function that reads one
 * page. Not responsible for what the deck store does with the decks
 * (`deck-library-merge.ts`).
 *
 * @module deck/deck-library-read
 */
import { DECK_LISTING_MAX_PAGE_SIZE } from "@/lib/deck/deck-listing-page-size";

/** What the reading needs of one page of the listing. */
export interface DeckListingPage<TDeck> {
  readonly decks: readonly TDeck[];
  /** How many decks the player owns; the same on every page. */
  readonly total: number;
}

/**
 * What one reading of the library found: every deck, or the ones that came
 * back with the player's true deck count and why the others are missing.
 */
export type DeckLibraryReading<TDeck> =
  | { readonly kind: "whole"; readonly decks: readonly TDeck[] }
  | {
      readonly kind: "partial";
      readonly decks: readonly TDeck[];
      readonly total: number;
      readonly error: unknown;
    };

/** The numbers of the pages after the first, for a library of `total` decks. */
function laterPages(total: number): readonly number[] {
  const pageCount = Math.ceil(total / DECK_LISTING_MAX_PAGE_SIZE);
  return Array.from({ length: Math.max(0, pageCount - 1) }, (_, i) => i + 1);
}

/** Each deck once: a deck pushed onto the next page came back on both. */
function distinctDecks<TDeck extends { readonly id: string }>(
  pages: readonly DeckListingPage<TDeck>[]
): readonly TDeck[] {
  const decks = pages.flatMap((page) => page.decks);
  return [...new Map(decks.map((deck) => [deck.id, deck])).values()];
}

/**
 * Reads every page: the first alone, since it carries the count, then the
 * others together. Pages are cut by position in the "last edited first" order,
 * so a deck edited or deleted meanwhile (another tab, another device) shifts
 * the others and one can fall between two pages: the count then differs, and
 * the library is read again while `readingsLeft` allows it.
 */
async function readPages<TDeck extends { readonly id: string }>(
  readPage: (page: number) => Promise<DeckListingPage<TDeck>>,
  readingsLeft: number
): Promise<DeckLibraryReading<TDeck>> {
  const first = await readPage(0);
  const { total } = first;
  const later = await Promise.allSettled(
    laterPages(total).map((page) => readPage(page))
  );
  const cameBack = later.flatMap((page) =>
    page.status === "fulfilled" ? [page.value] : []
  );
  const decks = distinctDecks([first, ...cameBack]);
  const failed = later.find((page) => page.status === "rejected");
  if (failed) return { kind: "partial", decks, total, error: failed.reason };
  if (later.length === 0 || decks.length === total) {
    return { kind: "whole", decks };
  }
  if (readingsLeft > 1) return readPages(readPage, readingsLeft - 1);
  const error = new Error("The deck list changed while it was read");
  return { kind: "partial", decks, total, error };
}

/** One reading, and a second when the library changed during the first. */
const MAX_READINGS = 2;

/**
 * Reads the whole library. A library of one page costs one request.
 *
 * @param readPage - reads page `page`, counted from 0, of
 *   `DECK_LISTING_MAX_PAGE_SIZE` decks
 * @returns every deck, or `partial` when a later page failed or the library
 *   kept changing while it was read
 * @throws what `readPage` throws for the first page: nothing is known then
 */
export async function readDeckLibrary<TDeck extends { readonly id: string }>(
  readPage: (page: number) => Promise<DeckListingPage<TDeck>>
): Promise<DeckLibraryReading<TDeck>> {
  return readPages(readPage, MAX_READINGS);
}
