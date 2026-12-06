/**
 * The one land definition: whether a deck card counts as a land, as a spell that can be a land,
 * or as a spell (I-58 requirement 2.7). The stats' land count, the Mana base check and the
 * playtest's opening-hand land test all call it, so one card never counts as a land in one place
 * and not in another.
 *
 * Context: deck analysis, mana base (I-58 slice 3). It reads the card types printed on each face
 * through Deck Lab's face reader (`deck-lab/card-faces.ts`), never the category the player filed
 * the card under: a category is a label in the builder, the card type is the game's rule.
 * Not responsible for: what a land makes or how it enters (`land-classifier.ts`), or reading a
 * card's rarity, which deck rows do not store yet (the land catalogue, I-58 slice 5, will).
 *
 * @module deck/land-shape
 */
import { facesOf, hasCardType, type FaceText } from "@/lib/deck-lab/card-faces";

import { mdfcWeights, type MdfcRarity } from "./mana-base-tables";
import type { DeckCard } from "./types";

/** What one copy of a card counts for in a land count. */
export type LandShape =
  | { readonly kind: "land"; readonly landShare: 1 }
  | {
      readonly kind: "spell-that-can-be-a-land";
      /** Karsten's share of a land for it [2], by rarity (`mdfcWeights`) */
      readonly landShare: number;
      /** The rarity the weight was read for; `unknown` takes the non-mythic weight */
      readonly rarity: MdfcRarity | "unknown";
    }
  | { readonly kind: "spell"; readonly landShare: 0 };

const LAND: LandShape = { kind: "land", landShare: 1 };
const SPELL: LandShape = { kind: "spell", landShare: 0 };

/**
 * The words of an ability that turns a nonmodal double-faced card over: "transform", "convert",
 * or entering "transformed" or "converted" (CR 712.2).
 */
const TURNS_OVER = /\b(?:transform|convert)/i;

/**
 * Whether a double-faced card is modal (CR 712.3), so that its back can be played as a land
 * (CR 712.12). Scryfall's layout decides when the row kept it, as a card just added does. A row
 * read back from a saved deck has no layout, since the database stores none: a front face that
 * transforms or converts is then nonmodal (CR 712.2), and any other is taken as modal.
 *
 * @param layout - Scryfall's layout, when the row kept it
 * @param front - the card's front face
 */
function isModal(layout: string | undefined, front: FaceText): boolean {
  if (layout !== undefined) return layout === "modal_dfc";
  return !TURNS_OVER.test(front.oracleText);
}

/**
 * A spell that can be a land at Karsten's weight [2]. An unknown rarity takes the non-mythic
 * weight, the one most such cards carry, and says so through `rarity`.
 *
 * @param rarity - the card's rarity, when known
 */
function spellThatCanBeALand(rarity: MdfcRarity | undefined): LandShape {
  return {
    kind: "spell-that-can-be-a-land",
    landShare: mdfcWeights(rarity ?? "non-mythic").land,
    rarity: rarity ?? "unknown",
  };
}

/**
 * What a deck card counts for in a land count.
 *
 * - A card whose front face has the land card type (CR 205.2a) is a land: it can be played as a
 *   land from the hand (CR 305.1). A land on both faces, such as a pathway, is one.
 * - A modal double-faced card whose back face is a land is a spell that can be a land: it is
 *   cast as its spell or played as its land face (CR 712.11b, 712.12). It counts at Karsten's
 *   published weight, 0.38 or 0.74 when mythic [2]: neither a full land nor zero.
 * - Any other card is a spell. A nonmodal card that transforms into a land, such as Treasure
 *   Map, has only its front face's characteristics in the hand and the library (CR 712.8a), so
 *   it cannot be played as a land.
 *
 * Sources: [2] Frank Karsten, "How Many Lands Do You Need in Your Deck? An Updated Analysis",
 * TCGplayer, 2022-07-29, updated 2025-02-13, read 2026-11-10.
 *
 * @example
 * landShapeOf(shatterskullSmashing, "mythic");
 * // → { kind: "spell-that-can-be-a-land", landShare: 0.74, rarity: "mythic" }
 *
 * @param card - a deck card, as added or as read back from a saved deck
 * @param rarity - the card's rarity, when the caller knows it; deck rows do not store it yet
 * @returns its shape and its share of a land
 */
export function landShapeOf(card: DeckCard, rarity?: MdfcRarity): LandShape {
  const { front, back } = facesOf(card);
  // No type line stored: Scryfall sends none at card level for a reversible card, and the saved
  // row keeps "". The card types are then unknown, so the row's category answers, as it did
  // before this definition.
  if (front.typeLine === "") return card.category === "land" ? LAND : SPELL;
  if (hasCardType(front, "Land")) return LAND;
  if (back === undefined || !hasCardType(back, "Land")) return SPELL;
  return isModal(card.layout, front) ? spellThatCanBeALand(rarity) : SPELL;
}
