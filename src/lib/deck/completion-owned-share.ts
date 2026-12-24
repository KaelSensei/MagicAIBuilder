/**
 * How much of a deck its owner has, for the completion page's summary (I-76 requirement 7.4).
 *
 * Deck building, pure. A card is owned by its Oracle name, whatever the printing, as the owned pool
 * counts it (requirement 2.3), so a card the page proposes always counts as owned here. The builder's
 * collection panel counts exact printings (`collection/shopping-list.ts`) and may say fewer.
 *
 * Not responsible for: whether an owned copy is free, or what the missing cards cost.
 *
 * @module deck/completion-owned-share
 */
import { oracleNameKey } from "@/lib/collection/owned-oracle-names";
import type { OwnedPoolCard } from "@/lib/collection/owned-pool";
import { isBasicLand } from "@/lib/scryfall/type-line";
import { playedDeckCards } from "./played-deck-cards";
import type { Deck } from "./types";

/** The copies a player owns of one card, every printing and finish together. */
export type OwnedCopies = Pick<OwnedPoolCard, "cardKey" | "owned">;

/** Copies of the played deck: how many there are, and how many of them the player owns. */
export interface OwnedShare {
  readonly owned: number;
  readonly total: number;
}

/**
 * Counts the owned copies of the command zone and the main deck. Basic lands count as owned, as the
 * page assumes for those it proposes and the collection panel for every deck.
 *
 * @param deck - the deck, or the deck with the proposed cards
 * @param copies - what the player owns; a card it does not list is not owned
 */
export function ownedShareOf(
  deck: Pick<Deck, "commander" | "partner" | "cards">,
  copies: readonly OwnedCopies[]
): OwnedShare {
  // Copies no row has taken yet: a card may stand on several rows, one per printing.
  const left = new Map(copies.map(({ cardKey, owned }) => [cardKey, owned]));
  let owned = 0;
  let total = 0;
  for (const { name, typeLine, quantity } of playedDeckCards(deck)) {
    total += quantity;
    if (isBasicLand(typeLine)) {
      owned += quantity;
      continue;
    }
    const cardKey = oracleNameKey(name);
    const available = left.get(cardKey) ?? 0;
    const taken = Math.min(quantity, available);
    left.set(cardKey, available - taken);
    owned += taken;
  }
  return { owned, total };
}
