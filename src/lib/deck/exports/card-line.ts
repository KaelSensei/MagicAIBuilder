/**
 * The "quantity name" card line that most text exports share.
 *
 * Deck interchange. Used by the plain-text, Moxfield, Arena, MTGGoldfish and
 * EDHREC exporters. The name follows the target's name rule
 * (`name-rules.ts`). Not responsible for printing codes, which no export
 * writes yet.
 *
 * @module deck/exports/card-line
 */
import type { DeckCard } from "@/lib/deck/types";
import type { ExportTarget } from "./contract";
import { exportName } from "./name-rules";

/**
 * One card line, `"<qty> <name>"`, with the name the target reads.
 *
 * @param target - the export target the line is written for
 * @param card - the card to write; only its name and layout are read
 * @param qty - the number of copies; 1 for a command-zone card
 * @returns the line, without a line ending
 */
export function cardLine(
  target: ExportTarget,
  card: Pick<DeckCard, "name" | "layout">,
  qty = 1
): string {
  return `${qty} ${exportName(target, card)}`;
}
