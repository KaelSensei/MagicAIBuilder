/**
 * The "quantity name" card line that most text exports share.
 *
 * Deck interchange. Used by the plain-text, Moxfield, Arena, MTGGoldfish and
 * EDHREC exporters. The name follows the target's name rule
 * (`name-rules.ts`), with the layout the export context holds. Not
 * responsible for printing codes: the Arena export appends its own
 * (`arena.ts`).
 *
 * @module deck/exports/card-line
 */
import type { ExportContext, ExportTarget } from "./contract";
import { exportName, type NamedCard } from "./name-rules";

/**
 * Writes one card line, `"<qty> <name>"`, without a line ending.
 *
 * @param card - the card to write; only its name and printing are read
 * @param qty - the number of copies; 1 for a command-zone card
 */
export type CardLineWriter = (card: NamedCard, qty?: number) => string;

/**
 * The card lines of one export: each name in the target's spelling, with the
 * layout `context` holds for the card's printing.
 *
 * @param target - the export target the lines are written for
 * @param context - the platform facts of the deck's printings
 * @returns the line writer
 */
export function cardLineWriter(
  target: ExportTarget,
  context: ExportContext
): CardLineWriter {
  return (card, qty = 1) => `${qty} ${exportName(target, card, context)}`;
}
