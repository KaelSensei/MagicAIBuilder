/**
 * A build read as a deck, for the parts of the editor that know decks only: Bulk Edit's text and
 * comparison, the printing selector (I-55 3.5).
 *
 * Deck building, pure. A row's id is its place in the build: the line's key, or the slot.
 *
 * @module deck/builds/build-deck
 */
import type { CommandSlot } from "@/lib/deck/bulk-edit-command-zone";
import { isDeckFormat } from "@/lib/deck/formats";
import { apiCardToDeckCard, createEmptyDeck } from "@/lib/deck/store-factories";
import { CARD_CATEGORIES, type Deck, type DeckCard } from "@/lib/deck/types";
import type { EditableBuild } from "./build-edit";
import type { BuildCard } from "./build-rows";
import { buildView } from "./build-view";

/** @param id - where the build has the card */
export const deckCardOf = (card: BuildCard, id: string): DeckCard =>
  apiCardToDeckCard({
    ...card,
    category:
      CARD_CATEGORIES.find((category) => category === card.category) ?? "other",
    id,
    deckId: "",
  });

/**
 * @param build - the build as its editor shows it
 * @param name - what the dialog calls it
 */
export function deckOfBuild(build: EditableBuild, name: string): Deck {
  const view = buildView(build);
  const inSlot = (wanted: CommandSlot): DeckCard | null => {
    const card = view.slots.find(({ slot }) => slot === wanted)?.card;
    return card ? deckCardOf(card, wanted) : null;
  };
  const cards = view.lines.map(({ key, card }) => deckCardOf(card, key));
  const format = isDeckFormat(build.format) ? build.format : undefined;
  return {
    ...createEmptyDeck("", name, format),
    commander: inSlot("commander"),
    partner: inSlot("partner"),
    companion: inSlot("companion"),
    cards,
    maybeboard: cards.filter(({ zone }) => zone === "maybeboard"),
  };
}
