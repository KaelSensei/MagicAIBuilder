/**
 * The deck a visitor exports from a public or shared deck's page (I-50
 * requirement 5.2): the page's stored rows, as the exporters read a deck.
 *
 * Deck interchange, pure. It names every field it copies, so the owner's card
 * notes and prices never reach a file, even on the owner's own public page,
 * whose rows hold them. Not responsible for: which targets those rows can
 * feed (`export-offer.ts`), or writing the files (`export.ts`).
 *
 * @module deck/viewer-export-deck
 */
import type { CommandSlotFlags } from "./bulk-edit-command-zone";
import { isDeckZone } from "./drop-targets";
import { isDeckFormat } from "./formats";
import { storedCategory } from "./shared-deck-curve-cards";
import { createEmptyDeck, partitionApiCards } from "./store-factories";
import type { Deck, DeckCard } from "./types";

/** What a visitor's export reads from a stored row, public or shared. */
export type ViewerExportRow = CommandSlotFlags & {
  readonly id: string;
  readonly name: string;
  readonly quantity: number;
  readonly zone: string;
  /** The row's printing; absent where the page's allowlist leaves it out. */
  readonly scryfallId?: string;
};

/** What a visitor's export reads from a deck's page. */
export interface ViewerExportSource {
  readonly id: string;
  readonly name: string;
  readonly format: string;
  /** The deck's public description; absent where the page does not show it. */
  readonly description?: string | null;
  readonly cards: readonly ViewerExportRow[];
}

/**
 * One stored row as a deck card. No exporter reads the fields left at their
 * blank defaults: a card's name, printing and pictures come from its Scryfall
 * id. The visitor's text (`reader-deck-text`) adds the mana cost its page shows.
 */
export function viewerDeckCard(row: ViewerExportRow): DeckCard {
  return {
    id: row.id,
    scryfallId: row.scryfallId,
    name: row.name,
    category: storedCategory(row.category),
    quantity: row.quantity,
    zone: isDeckZone(row.zone) ? row.zone : "main",
    manaCost: "",
    cmc: 0,
    typeLine: "",
    oracleText: "",
    colorIdentity: [],
    isGameChanger: false,
    isBanned: false,
    price: null,
    imageUri: "",
    artCropUri: "",
  };
}

/**
 * The deck the exporters read, built from the rows of a deck's page, so that
 * a visitor's file is the owner's, card notes aside.
 *
 * @param source - the deck as its page received it; it is not changed
 * @returns a deck with its command zone read out of the rows, as the builder
 *   reads it (`partitionApiCards`)
 */
export function viewerExportDeck(source: ViewerExportSource): Deck {
  // The builder reads a deck's rows by id (`GET /api/decks/[id]`); the pages'
  // reads ask for no order, so the database may answer any.
  const rows = [...source.cards].sort((a, b) => a.id.localeCompare(b.id, "en"));
  const { commanderCard, partnerCard, companionCard, deckCards } =
    partitionApiCards(rows);
  return {
    ...createEmptyDeck(
      source.id,
      source.name,
      isDeckFormat(source.format) ? source.format : "commander"
    ),
    description: source.description ?? "",
    commander: commanderCard && viewerDeckCard(commanderCard),
    partner: partnerCard && viewerDeckCard(partnerCard),
    companion: companionCard && viewerDeckCard(companionCard),
    cards: deckCards.map(viewerDeckCard),
  };
}
