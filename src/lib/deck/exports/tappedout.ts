/**
 * The TappedOut deck export: commanders marked `*CMDR*`, then the main deck.
 *
 * Deck interchange. No source confirms a sideboard or Considering syntax for
 * TappedOut's paste box (searched 2026-11-19), so those cards are left out.
 *
 * @module deck/exports/tappedout
 */
import { deckAsItsFormatReadsIt } from "@/lib/deck/leftover-commander";
import type { Deck } from "@/lib/deck/types";
import {
  textDownload,
  type ExportContext,
  type ExportResult,
} from "./contract";
import { exportName } from "./name-rules";
import {
  droppedCompanion,
  droppedZone,
  leftoverCommandersMoved,
} from "./notices";

/**
 * TappedOut format — commanders marked with *CMDR*, then the main deck only.
 * No source confirms a sideboard or Considering syntax for TappedOut's paste
 * box (searched 2026-11-19), so those cards stay out of its main list.
 */
export function exportTappedOut(stored: Deck, context: ExportContext): string {
  const deck = deckAsItsFormatReadsIt(stored);
  const lines: string[] = [];
  for (const commander of [deck.commander, deck.partner]) {
    if (!commander) continue;
    lines.push(`1x ${exportName("tappedout", commander, context)} *CMDR*`);
  }
  for (const card of deck.cards) {
    if (card.zone !== "main") continue;
    lines.push(`${card.quantity}x ${exportName("tappedout", card, context)}`);
  }
  return lines.join("\n");
}

/**
 * The TappedOut export as an {@link ExportResult}: the companion, Sideboard
 * and Considering cards it leaves out each get a `cardDropped` notice.
 */
export function tappedOutExport(
  deck: Deck,
  context: ExportContext
): ExportResult {
  return {
    content: exportTappedOut(deck, context),
    ...textDownload(deck, "tappedout"),
    notices: [
      ...leftoverCommandersMoved(deck),
      ...droppedCompanion(deck),
      ...droppedZone(deck, "sideboard"),
      ...droppedZone(deck, "maybeboard"),
    ],
  };
}
