/**
 * The sideboard a deck file writes when the target's sideboard is a real
 * sideboard, not the command zone: the companion first, then the deck's
 * sideboard rows (I-50 requirement 1.3).
 *
 * Deck interchange. Cockatrice's `side` zone and XMage's `SB:` lines for a
 * format with no commander hold the same cards in the same order, so both
 * read them here. A target that writes the companion apart and leaves the
 * sideboard out, as XMage does for a Commander deck, reads the deck without
 * the companion's rows here, so its notices never list a card it writes.
 * Not responsible for: XMage's Commander sideboard, which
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

/**
 * The deck's cards without the one copy that is the companion, for a target
 * that writes the companion apart: a deck may hold its companion in the
 * sideboard too, and that copy is written as the companion, so it is neither
 * dropped nor reported. Other copies of the card in the sideboard are
 * sideboard cards like any other. A deck that holds no such row is returned
 * as it is.
 *
 * @param deck - the deck exported; only its companion and its card rows are
 *   read
 */
export function withoutCompanionCopy(
  deck: Pick<Deck, "cards" | "companion">
): Pick<Deck, "cards"> {
  const companionName = deck.companion?.name;
  const row = deck.cards.find(
    (card) => card.zone === "sideboard" && card.name === companionName
  );
  if (row === undefined) return { cards: deck.cards };
  return {
    cards: deck.cards.flatMap((card) => {
      if (card !== row) return [card];
      return card.quantity > 1
        ? [{ ...card, quantity: card.quantity - 1 }]
        : [];
    }),
  };
}

/**
 * The sideboard rows in deck order, without the copy that is the companion: what
 * a target writes as the sideboard when it writes the companion apart, and
 * only when the player includes the sideboard. The export dialog offers that
 * choice only when this holds a card.
 *
 * @param deck - the deck exported; only its companion and its card rows are
 *   read
 */
export function sideboardApartFromCompanion(
  deck: Pick<Deck, "cards" | "companion">
): readonly ZoneEntry[] {
  return withoutCompanionCopy(deck)
    .cards.filter((card) => card.zone === "sideboard")
    .map((card) => ({ card, quantity: card.quantity }));
}
