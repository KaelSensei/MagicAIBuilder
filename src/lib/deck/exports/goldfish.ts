/**
 * The MTGGoldfish deck export: the main deck, a blank line, then the
 * command zone in the sideboard slot.
 *
 * Deck interchange.
 *
 * @module deck/exports/goldfish
 */
import { deckAsItsFormatReadsIt } from "@/lib/deck/leftover-commander";
import type { Deck } from "@/lib/deck/types";
import { cardLineWriter } from "./card-line";
import {
  textDownload,
  type ExportContext,
  type ExportResult,
} from "./contract";
import {
  droppedCompanion,
  droppedZone,
  leftoverCommandersMoved,
} from "./notices";

/**
 * MTGGoldfish format — their text import uses the MTGO convention: the main
 * deck, a blank line, then the commander (and partner) as the sideboard slot,
 * which Goldfish reads as the command zone for EDH decks.
 */
export function exportGoldfish(stored: Deck, context: ExportContext): string {
  const deck = deckAsItsFormatReadsIt(stored);
  const cardLine = cardLineWriter("goldfish", context);
  const main = deck.cards
    .filter((card) => card.zone === "main")
    .map((card) => cardLine(card, card.quantity));
  const side: string[] = [];
  if (deck.commander) side.push(cardLine(deck.commander));
  if (deck.partner) side.push(cardLine(deck.partner));
  return side.length > 0
    ? `${main.join("\n")}\n\n${side.join("\n")}`
    : main.join("\n");
}

/**
 * The MTGGoldfish export as an {@link ExportResult}. Its sideboard slot holds
 * the command zone, so the companion, Sideboard and Considering cards each
 * get a `cardDropped` notice.
 */
export function goldfishExport(
  deck: Deck,
  context: ExportContext
): ExportResult {
  return {
    content: exportGoldfish(deck, context),
    ...textDownload(deck, "goldfish"),
    notices: [
      ...leftoverCommandersMoved(deck),
      ...droppedCompanion(deck),
      ...droppedZone(deck, "sideboard"),
      ...droppedZone(deck, "maybeboard"),
    ],
  };
}
