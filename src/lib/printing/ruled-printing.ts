/**
 * What `POST /api/printings/resolve` takes and answers: the printings the
 * player's saved rule gives to cards nobody named a printing for (I-57 slice 5).
 *
 * Deck building, pure and safe in the browser.
 *
 * @module printing/ruled-printing
 */
import type { PrintingColumns } from "@/lib/deck/types";

/** Most names one request holds: a Commander deck, which the resolver answers in 8 searches. */
export const MAX_RULED_NAMES = 100;

/** The printing of one card, as the columns of its deck row. */
export interface RuledPrinting {
  /** The name as it was asked. */
  readonly name: string;
  /** Its `printingSource` is `owned`, `rule` or `fallback`. */
  readonly columns: PrintingColumns;
}

/** The route's answer. */
export interface RuledPrintingsAnswer {
  /** False when the player saved no rule: their cards keep the printing they get without one. */
  readonly hasRule: boolean;
  /**
   * The cards decided. One is left out when it has no paper printing or when
   * Scryfall did not answer: it keeps the printing it has.
   */
  readonly printings: readonly RuledPrinting[];
}
