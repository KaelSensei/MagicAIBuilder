/**
 * A card as Scryfall sends it, read as a printing a player may want.
 *
 * Collection context, pure: the one place the wanted list reads Scryfall's shape.
 *
 * @module collection/wanted/printing-of-card
 */
import { getCardImageUri } from "@/lib/scryfall/images";
import { toUsdPrice } from "@/lib/scryfall/price";
import { oracleIdOf, wholeNameOf } from "@/lib/scryfall/reversible";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { CARD_FINISHES } from "./wanted-item";
import type { PrintingRead } from "./wanted-printings";

/**
 * @param pricedAt - when Scryfall sent the card
 * @returns `gone` for a card Scryfall gives no Oracle id: nothing says which card it is
 */
export function printingOfCard(
  card: ScryfallCard,
  pricedAt: Date
): PrintingRead {
  const oracleId = oracleIdOf(card);
  if (oracleId === undefined) return { facts: { state: "gone" } };
  return {
    facts: {
      state: "served",
      setName: card.set_name ?? "",
      imageUri: getCardImageUri(card, "grid"),
      finishes: CARD_FINISHES.filter((finish) =>
        card.finishes?.includes(finish)
      ),
      prices: {
        nonfoil: toUsdPrice(card.prices?.usd),
        foil: toUsdPrice(card.prices?.usd_foil),
        etched: toUsdPrice(card.prices?.usd_etched),
      },
      pricedAt: pricedAt.toISOString(),
    },
    printing: {
      oracleId,
      cardName: wholeNameOf(card.name),
      scryfallId: card.id,
      setCode: card.set ?? "",
      collectorNumber: card.collector_number ?? "",
    },
  };
}
