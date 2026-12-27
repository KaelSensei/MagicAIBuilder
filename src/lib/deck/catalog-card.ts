/**
 * A deck's card in the Scryfall shape that the catalogue rules and the printing selector read.
 *
 * Deck building, pure. It carries only what the row stored; nothing is invented to fill the type.
 *
 * @module deck/catalog-card
 */
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { DeckCard } from "./types";

/** @returns the card, whose id is the row's printing, so the selector opens on the one held */
export function asCatalogCard(card: DeckCard): ScryfallCard {
  return {
    id: card.scryfallId ?? card.id,
    name: card.name,
    mana_cost: card.manaCost,
    cmc: card.cmc,
    type_line: card.typeLine,
    oracle_text: card.oracleText,
    color_identity: card.colorIdentity,
    power: card.power ?? undefined,
    toughness: card.toughness ?? undefined,
    layout: card.layout,
    image_uris: card.imageUri ? { grid: card.imageUri } : undefined,
    prices: card.price === null ? undefined : { usd: String(card.price) },
    card_faces: card.cardFaces?.map((face) => ({
      name: face.name,
      mana_cost: face.manaCost,
      type_line: face.typeLine,
      oracle_text: face.oracleText,
    })),
  };
}
