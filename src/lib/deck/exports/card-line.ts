/**
 * The "quantity name" card line that most text exports share.
 *
 * Deck interchange. Used by the plain-text, Moxfield, Arena, MTGGoldfish and
 * EDHREC exporters, and by the text of the wanted list. The name follows the target's name rule
 * (`name-rules.ts`), with the layout the export context holds. Not
 * responsible for printing codes: the Arena export appends its own
 * (`arena.ts`).
 *
 * @module deck/exports/card-line
 */
import {
  finishMark,
  printingText,
  type MarkedFinish,
  type SourcePrinting,
} from "@/lib/deck/line-printing";
import {
  NO_EXPORT_CONTEXT,
  type ExportContext,
  type ExportTarget,
} from "./contract";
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

/** A card of a list that is not a deck: a printing and a finish only where the list asks for them. */
export interface ListedCard {
  readonly quantity: number;
  /** Its whole English name. */
  readonly name: string;
  readonly printing?: SourcePrinting;
  readonly finish?: MarkedFinish;
}

const plainLine = cardLineWriter("plaintext", NO_EXPORT_CONTEXT);

/**
 * Writes a card in the app's plain text with what the line can say beside the name:
 * `2 Sol Ring (CMM) 396 *F*`. `readDecklistLine` reads the same card back.
 */
export function listedCardLine({
  quantity,
  name,
  printing,
  finish,
}: ListedCard): string {
  return [
    plainLine({ name }, quantity),
    ...(printing ? [printingText(printing)] : []),
    ...(finish ? [finishMark(finish)] : []),
  ].join(" ");
}
