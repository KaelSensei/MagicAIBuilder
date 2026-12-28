/**
 * How the printings of a list that just joined a deck were chosen: the add
 * summary (I-57 requirement 3.5).
 *
 * Deck building, pure. It compares the deck before and after, so it counts what
 * the deck holds and not what was asked: a copy added to a row the deck already
 * had keeps that row's printing, and is not counted.
 *
 * Not responsible for: whether there is anything to tell a player who saved no
 * rule (its callers ask for a summary only under a saved one), or the words.
 *
 * @module deck/added-printings
 */
import type { PrintingSource } from "@/lib/printing/printing-source";
import type { Deck, DeckCard } from "./types";
import { cardsFromZoneSource } from "./zone-source";

/** The parts of a deck that hold cards. */
export type DeckRows = Pick<
  Deck,
  "commander" | "partner" | "companion" | "cards" | "maybeboard"
>;

/** The copies one source chose the printing of, and the names of their cards. */
export interface PrintingsFrom {
  readonly copies: number;
  /** Each name once, in the deck's order. */
  readonly names: readonly string[];
}

/** The new rows of a deck by the source of their printing; a source without a row is absent. */
export type AddedPrintings = ReadonlyMap<PrintingSource, PrintingsFrom>;

const rowsOf = (deck: DeckRows): readonly DeckCard[] =>
  [
    deck.commander,
    deck.partner,
    deck.companion,
    ...cardsFromZoneSource(deck),
  ].filter((row) => row !== null);

/**
 * @param before - the deck before a list joined it
 * @param after - the same deck once every card is saved
 * @returns the rows it gained, the command zone first
 */
export function addedRows(
  before: DeckRows,
  after: DeckRows
): readonly DeckCard[] {
  const held = new Set(rowsOf(before).map(({ id }) => id));
  return rowsOf(after).filter(({ id }) => !held.has(id));
}

/**
 * @param before - the deck before the list joined it
 * @param after - the same deck once every card is saved
 * @returns the rows it gained, by the source of their printing; `legacy` holds
 *   the cards the player's rule could not decide
 */
export function addedPrintings(
  before: DeckRows,
  after: DeckRows
): AddedPrintings {
  const added = new Map<PrintingSource, PrintingsFrom>();
  for (const row of addedRows(before, after)) {
    const { name, quantity, printingSource = "legacy" } = row;
    const { copies = 0, names = [] } = added.get(printingSource) ?? {};
    added.set(printingSource, {
      copies: copies + quantity,
      names: names.includes(name) ? names : [...names, name],
    });
  }
  return added;
}

/**
 * The part of a summary a player who saved no rule reads: the cards they pinned. The others got the
 * usual printing, of which nothing is said (D-46).
 */
export const pinnedAmong = (added: AddedPrintings): AddedPrintings =>
  new Map([...added].filter(([source]) => source === "pin"));
