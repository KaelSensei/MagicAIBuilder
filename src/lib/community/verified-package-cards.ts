/**
 * Card-package rows checked against Scryfall card data before a preview or an
 * apply, because the stored package metadata is user input.
 *
 * @module community/verified-package-cards
 */
import { formatStanding } from "@/lib/deck/format-standing";
import type { DeckFormat } from "@/lib/deck/formats";
import { makeDeckCard } from "@/lib/deck/store-factories";
import type { DeckCard } from "@/lib/deck/types";
import { getCardCollection } from "@/lib/scryfall/client";
import { isBasicLand } from "@/lib/scryfall/type-line";
import { forEachSequential } from "@/lib/async/sequential";

export interface StoredPackageCard {
  readonly scryfallId: string;
  readonly name: string;
  readonly quantity: number;
  readonly colorIdentity: readonly string[];
  readonly isBanned: boolean;
  readonly isBasicLand: boolean;
}

export interface VerifiedPackageCard extends StoredPackageCard {
  readonly oracleText: string;
  /** Whether the format allows one copy of the card at most */
  readonly isRestricted: boolean;
  /** Scryfall's type line; a rulebreaker commander's exceptions read it (CR 903.5e) */
  readonly typeLine: string;
  /** Scryfall's mana value (CR 202.3), read by Maular's exception */
  readonly manaValue: number;
  /** The card as the builder adds it, with this package's quantity and this format's ban */
  readonly deckCard: DeckCard;
}

/** Resolve legality from Scryfall at review time; stored package metadata is user input. */
export async function verifyPackageCards(
  cards: readonly StoredPackageCard[],
  format: DeckFormat
): Promise<readonly VerifiedPackageCard[]> {
  const ids = [...new Set(cards.map((card) => card.scryfallId))];
  const verified = new Map<string, VerifiedPackageCard>();

  const offsets = Array.from({ length: Math.ceil(ids.length / 75) }, (_, index) => index * 75);
  await forEachSequential(offsets, async (offset) => {
    const result = await getCardCollection(
      ids.slice(offset, offset + 75).map((id) => ({ id }))
    );
    for (const card of result.data) {
      const legality = card.legalities?.[format];
      const isBanned = legality !== "legal" && legality !== "restricted";
      // The builder's card marks Commander's bans alone.
      const deckCard = { ...makeDeckCard(card), isBanned };
      verified.set(card.id, {
        scryfallId: card.id,
        name: card.name,
        quantity: 1,
        oracleText: deckCard.oracleText,
        colorIdentity: card.color_identity,
        isBanned,
        isRestricted: formatStanding(format, card.legalities) === "oneCopy",
        isBasicLand: isBasicLand(deckCard.typeLine),
        typeLine: deckCard.typeLine,
        manaValue: deckCard.cmc,
        deckCard,
      });
    }
  });

  return cards.map((stored) => {
    const card = verified.get(stored.scryfallId);
    if (!card) throw new Error("Unable to verify package card");
    const { quantity } = stored;
    return { ...card, quantity, deckCard: { ...card.deckCard, quantity } };
  });
}
