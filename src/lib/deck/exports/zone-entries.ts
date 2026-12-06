/**
 * The rows a deck file writes for the command zone and for the main deck: one
 * {@link ZoneEntry} per card, with the copies it holds.
 *
 * Deck interchange. XMage's `.dck` and Forge's `.dck` place these rows in
 * different sections depending on whether the deck's format has a commander,
 * so both read them here. Not responsible for: the sideboard
 * (`sideboard.ts`), the names a target writes (`name-rules.ts`) or the notices
 * (`notices.ts`).
 *
 * @module deck/exports/zone-entries
 */
import type { Deck, DeckCard } from "@/lib/deck/types";
import type { ZoneEntry } from "./sideboard";

/**
 * The main-deck rows, in deck order, each with its quantity.
 *
 * @param deck - the deck exported; only its card rows are read
 */
export function mainDeckEntries(
  deck: Pick<Deck, "cards">
): readonly ZoneEntry[] {
  return deck.cards
    .filter((card) => card.zone === "main")
    .map((card) => ({ card, quantity: card.quantity }));
}

/**
 * The commander and the partner or Background (CR 702.124a: two commanders),
 * one copy each, the first commander first.
 *
 * @param deck - the deck exported; only its commander and partner are read
 */
export function commanderEntries(
  deck: Pick<Deck, "commander" | "partner">
): readonly ZoneEntry[] {
  return [deck.commander, deck.partner]
    .filter((card): card is DeckCard => card !== null)
    .map((card) => ({ card, quantity: 1 }));
}
