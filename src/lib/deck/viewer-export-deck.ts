/**
 * The deck a visitor exports from a public or shared deck's page (I-50
 * requirement 5.2): the page's stored rows, as the exporters read a deck.
 *
 * Deck interchange, pure. `viewerDeckCard` keeps the owner's card notes and
 * prices out of every file. Not responsible for: which targets those rows can
 * feed (`export-offer.ts`), or writing the files (`export.ts`).
 *
 * @module deck/viewer-export-deck
 */
import { isDeckFormat } from "./formats";
import { createEmptyDeck, partitionApiCards } from "./store-factories";
import type { Deck } from "./types";
import { viewerDeckCard, type ViewerExportRow } from "./viewer-deck-card";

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
