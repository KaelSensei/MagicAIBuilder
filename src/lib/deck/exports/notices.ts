/**
 * The notices an exporter builds for the cards its target cannot hold.
 *
 * Deck interchange. Each helper reads the deck and returns the notices in
 * deck order, so an exporter lists exactly the zones its format leaves out
 * and the result stays deterministic (I-50 requirements 1.2 and 1.5).
 *
 * @module deck/exports/notices
 */
import { leftoverCommandersOf } from "@/lib/deck/leftover-commander";
import type { Deck, DeckCard, DeckZone } from "@/lib/deck/types";
import type { ExportNotice } from "./contract";
import type { ZoneEntry } from "./sideboard";

/**
 * One `cardDropped` notice per card of `zone`, with its quantity.
 *
 * @param deck - the deck exported
 * @param zone - a zone outside the main deck that the target leaves out
 */
export function droppedZone(
  deck: Pick<Deck, "cards">,
  zone: Exclude<DeckZone, "main">
): ExportNotice[] {
  return deck.cards
    .filter((card) => card.zone === zone)
    .map((card): ExportNotice => ({
      kind: "cardDropped",
      cardName: card.name,
      quantity: card.quantity,
      from: zone,
    }));
}

/**
 * A `cardDropped` notice for the deck's companion, or none without one.
 * A companion starts the game outside it (CR 702.139a), so a target with no
 * companion or sideboard section has nowhere to put it.
 */
export function droppedCompanion(
  deck: Pick<Deck, "companion">
): ExportNotice[] {
  if (!deck.companion) return [];
  return [
    {
      kind: "cardDropped",
      cardName: deck.companion.name,
      quantity: 1,
      from: "companion",
    },
  ];
}

/**
 * A `printingMissing` notice for each card a target writes without a
 * printing, in the order of `entries`: the target then picks a printing by
 * the card's name (I-50 requirement 1.2).
 *
 * @param entries - the cards the file writes, in file order
 * @param writesNoPrinting - the target's rule: whether it writes `card`
 *   without a printing
 */
export function printingsMissing(
  entries: readonly ZoneEntry[],
  writesNoPrinting: (card: DeckCard) => boolean
): ExportNotice[] {
  return entries
    .filter(({ card }) => writesNoPrinting(card))
    .map(({ card, quantity }) => ({
      kind: "printingMissing",
      cardName: card.name,
      quantity,
    }));
}

/**
 * A `cardMoved` notice for each commander a target writes into its main deck
 * because its file has no command zone (CR 903.6: commanders start the game
 * in the command zone).
 */
export function commandersMovedToMainDeck(
  deck: Pick<Deck, "commander" | "partner">
): ExportNotice[] {
  return [deck.commander, deck.partner].flatMap((commander): ExportNotice[] =>
    commander
      ? [
          {
            kind: "cardMoved",
            cardName: commander.name,
            quantity: 1,
            from: "commandZone",
            to: "mainDeck",
          },
        ]
      : []
  );
}

/**
 * The same notice for the commanders the deck kept although its format has
 * none (CR 903.3); a target that has a command zone lists them in the main
 * deck too (`deckAsItsFormatReadsIt`).
 *
 * @param deck - the deck as the builder holds it, its slots still filled
 * @returns no notice in a format with a commander
 */
export function leftoverCommandersMoved(
  deck: Pick<Deck, "format" | "commander" | "partner">
): ExportNotice[] {
  return leftoverCommandersOf(deck).length > 0
    ? commandersMovedToMainDeck(deck)
    : [];
}
