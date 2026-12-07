/**
 * The sideboard a deck file writes when the target's sideboard is a real
 * sideboard, not the command zone: the companion first, then the deck's
 * sideboard rows (I-50 requirement 1.3).
 *
 * Deck interchange. Cockatrice's `side` zone and XMage's `SB:` lines for a
 * format with no commander hold the same cards in the same order, so both
 * read them here. Not responsible for: XMage's Commander sideboard, which
 * holds the command zone instead, nor the Considering cards, which XMage
 * never writes and Cockatrice writes in its own `maybeboard` zone only when
 * the player includes them.
 *
 * @module deck/exports/sideboard
 */
import type { Deck, DeckCard } from "@/lib/deck/types";

/** One card a target writes in a zone, and how many copies the zone holds. */
export interface ZoneEntry {
  readonly card: DeckCard;
  readonly quantity: number;
}

/**
 * The companion, which starts the game outside it (CR 702.139a), then the
 * sideboard in deck order. A deck whose sideboard already holds the
 * companion's card writes it once, from the sideboard.
 *
 * @param deck - the deck exported; only its companion and its sideboard rows
 *   are read
 */
export function sideboardWithCompanion(
  deck: Pick<Deck, "cards" | "companion">
): readonly ZoneEntry[] {
  const sideboard = deck.cards
    .filter((card) => card.zone === "sideboard")
    .map((card) => ({ card, quantity: card.quantity }));
  const companion = deck.companion;
  if (
    companion === null ||
    sideboard.some(({ card }) => card.name === companion.name)
  ) {
    return sideboard;
  }
  return [{ card: companion, quantity: 1 }, ...sideboard];
}
