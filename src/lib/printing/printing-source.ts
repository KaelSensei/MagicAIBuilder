/**
 * Why a deck row holds the printing it holds (I-57 requirement 2.4).
 *
 * Deck building, pure. The reason is stored on the row (`DeckCard.printingSource`)
 * and travels with it: a snapshot, a copy, a fork and an undo carry it, so that
 * applying a printing rule to a deck (I-57 slice 9) can leave the player's own
 * picks unchecked. A printing never changes because of its reason (requirement 2.6).
 *
 * @module printing/printing-source
 */

/**
 * The reasons, in the order of I-57 requirement 2.1. The column stores one as a
 * plain string, so renaming a value needs a data migration.
 *
 * - `explicit`: the player chose this printing, in the printing selector or by
 *   naming it in the deck's own text.
 * - `source`: the list the card came from names it: an imported decklist, a
 *   precon, a card package, another player's deck.
 * - `pin`: the player's pin for this card (slice 11 writes the first ones).
 * - `owned`: a printing in the player's collection.
 * - `rule`: the player's printing rule chose it (slice 5 writes the first ones).
 * - `fallback`: the rule's exclusions left no printing, so it ignored them.
 * - `legacy`: no reason was recorded: a row older than the column, or a card
 *   added by its name alone before the rule runs there.
 */
export const PRINTING_SOURCES = [
  "explicit",
  "source",
  "pin",
  "owned",
  "rule",
  "fallback",
  "legacy",
] as const;

/** One of {@link PRINTING_SOURCES}. */
export type PrintingSource = (typeof PRINTING_SOURCES)[number];

/**
 * Reads a stored reason: a database column, or a snapshot's JSON saved before
 * the column existed.
 *
 * @param value - the stored value, of any type
 * @returns the reason, `legacy` when there is none the app knows
 */
export function printingSourceOf(value: unknown): PrintingSource {
  return PRINTING_SOURCES.find((source) => source === value) ?? "legacy";
}

/**
 * The reason a fork's row records. A fork keeps the source deck's printings
 * (I-57 requirement 3.3), and an explicit pick stays one. The author's pins,
 * collection and rule are facts of their account: they are false of the player
 * who forks, and "owned" would tell them what the author owns. For that player
 * the deck they copied names the printing.
 *
 * @param stored - the source row's `printingSource`
 * @returns the reason to store on the copy
 */
export function forkedPrintingSource(stored: unknown): PrintingSource {
  const source = printingSourceOf(stored);
  switch (source) {
    case "explicit":
    case "source":
    case "legacy":
      return source;
    case "pin":
    case "owned":
    case "rule":
    case "fallback":
      return "source";
    default: {
      const unknownSource: never = source;
      return unknownSource;
    }
  }
}
