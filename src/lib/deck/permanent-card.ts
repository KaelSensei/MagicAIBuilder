/**
 * Whether a card is a permanent card, the one definition the curve and the companion rules share.
 *
 * Deck building, pure.
 *
 * @module deck/permanent-card
 */
import { hasCardType } from "@/lib/deck-lab/card-faces";
import type { DeckCard } from "./types";

/** CR 110.4a: a card with one of these types is a permanent card. A land is one too. */
const PERMANENT_TYPES = [
  "Artifact",
  "Battle",
  "Creature",
  "Enchantment",
  "Land",
  "Planeswalker",
] as const;

/**
 * Whether the card could be put onto the battlefield. CR 712.6a: in the deck, a double-faced card
 * has only its front face's characteristics, so an instant with a land on its back is not one.
 *
 * @param card - its stored type line, `Front // Back` for a card of two parts
 * @returns true when the front has a permanent card type
 */
export function isPermanentCard({
  typeLine,
}: Pick<DeckCard, "typeLine">): boolean {
  const [front = ""] = typeLine.split(" // ", 1);
  return PERMANENT_TYPES.some((type) => hasCardType({ typeLine: front }, type));
}
