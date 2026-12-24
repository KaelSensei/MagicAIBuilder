/**
 * The text of a deck someone else built (I-37 requirement 2.8): the rows of its
 * public or shared page under the headings of the builder's text, and the list
 * to copy.
 *
 * Deck building, pure. `deck-text` decides the headings and writes the copy. The
 * groups are the page's own, so the Sideboard's and Considering's cards stay
 * where the page's list shows them, under their category; the copy puts them
 * under the heading of their zone. It names every field it reads, as the
 * visitor's export does (`viewer-export-deck`), so no note and no price reaches
 * the text.
 *
 * @module deck/reader-deck-text
 */
import { commandSlotOf, type CommandSlot } from "./bulk-edit-command-zone";
import { deckText, deckTextToCopy, type DeckTextPart } from "./deck-text";
import { isDeckFormat, type DeckFormat } from "./formats";
import { DEFAULT_SORT_PREFERENCE } from "./sort";
import { createEmptyDeck } from "./store-factories";
import type { DeckCard } from "./types";
import { viewerDeckCard, type ViewerExportRow } from "./viewer-export-deck";

/** What the text reads from a stored row, public or shared. */
export type ReaderTextRow = ViewerExportRow & {
  /** The cost as Scryfall writes it; empty for a land. */
  readonly manaCost: string;
};

/** What the page shows of the deck. */
export interface ReaderTextSource {
  /** The deck's stored format. */
  readonly format: string;
  /** The rows of the command slots; none while the page shows one category. */
  readonly commandZone: readonly ReaderTextRow[];
  /** The page's groups, by the category their rows store. */
  readonly groups: readonly {
    readonly id: string;
    readonly cards: readonly ReaderTextRow[];
  }[];
}

/** The deck's text for its reader. */
export interface ReaderDeckText {
  /** The format the text is read in: Commander when the stored one is unknown. */
  readonly format: DeckFormat;
  readonly parts: readonly DeckTextPart[];
  /** The list to copy, which the app's import reads back. */
  readonly copy: string;
}

function textCard(row: ReaderTextRow): DeckCard {
  return { ...viewerDeckCard(row), manaCost: row.manaCost };
}

/**
 * Reads the text of a deck from the rows its page shows.
 *
 * @param source - the format, the command zone and the groups on the page
 * @returns the headings with their cards, and the list to copy
 */
export function readerDeckText({
  format,
  commandZone,
  groups,
}: ReaderTextSource): ReaderDeckText {
  const cardIn = (slot: CommandSlot): DeckCard | null => {
    const row = commandZone.find((card) => commandSlotOf(card) === slot);
    return row ? textCard(row) : null;
  };
  const readFormat = isDeckFormat(format) ? format : "commander";
  // Its own cards stay empty: the page's groups hold them all, whatever their zone.
  const deck = {
    ...createEmptyDeck("", "", readFormat),
    commander: cardIn("commander"),
    partner: cardIn("partner"),
    companion: cardIn("companion"),
  };
  const parts = deckText({
    deck,
    groups: groups.map(({ id, cards }) => ({
      key: id,
      cards: cards.map(textCard),
    })),
    sort: DEFAULT_SORT_PREFERENCE,
  });
  return { format: readFormat, parts, copy: deckTextToCopy(deck, parts) };
}
