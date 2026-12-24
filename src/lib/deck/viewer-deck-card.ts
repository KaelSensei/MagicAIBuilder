/**
 * A stored row of a public or shared deck's page as a deck card, for the
 * visitor's export (`viewer-export-deck`) and text (`reader-deck-text`).
 *
 * Deck building, pure. It names every field it copies, so the owner's card notes
 * and prices reach neither, even on the owner's own public page, whose rows hold
 * them. Apart from the export, whose deck comes with the store's factories: the
 * text loads on a page that has none of them.
 *
 * @module deck/viewer-deck-card
 */
import type { CommandSlotFlags } from "./bulk-edit-command-zone";
import { isDeckZone } from "./drop-targets";
import { storedCategory } from "./shared-deck-curve-cards";
import type { DeckCard } from "./types";

/** What a visitor's export and text read from a stored row, public or shared. */
export type ViewerExportRow = CommandSlotFlags & {
  readonly id: string;
  readonly name: string;
  readonly quantity: number;
  readonly zone: string;
  /** The row's printing; absent where the page's allowlist leaves it out. */
  readonly scryfallId?: string;
};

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
