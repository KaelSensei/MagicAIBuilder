/**
 * Builders of the decks a projection test starts from.
 *
 * Community context, deck search (test support).
 *
 * @module community/deck-search/testing/deck-for-search
 */
import type {
  CardForSearch,
  DeckForSearch,
} from "@/lib/community/deck-search/public-deck-search-row";

/** One copy of a colourless card in the main deck, priced at one dollar. */
export function cardForSearch(
  name: string,
  overrides: Partial<CardForSearch> = {}
): CardForSearch {
  return {
    name,
    colorIdentity: [],
    price: 1,
    quantity: 1,
    category: "other",
    zone: "main",
    isCommander: false,
    isPartner: false,
    isGameChanger: false,
    isBanned: false,
    ...overrides,
  };
}

/** The card that leads {@link deckForSearch}. */
export const ATRAXA = cardForSearch("Atraxa, Praetors' Voice", {
  colorIdentity: ["W", "U", "B", "G"],
  isCommander: true,
  category: "commander",
  price: 20,
});

/** A public Commander deck of a visible player: Atraxa and a Sol Ring. */
export function deckForSearch(
  overrides: Partial<DeckForSearch> = {}
): DeckForSearch {
  return {
    id: "deck-1",
    name: "Counters",
    format: "commander",
    description: "",
    targetBracket: 3,
    isPublic: true,
    listedInSearch: true,
    moderationState: "visible",
    seekingFeedback: false,
    isAIGenerated: false,
    forkedFromDeckId: null,
    commanderName: "Atraxa, Praetors' Voice",
    createdAt: new Date("2026-11-01T10:00:00.000Z"),
    updatedAt: new Date("2026-12-01T10:00:00.000Z"),
    owner: { id: "player-1", moderationState: "visible" },
    cards: [ATRAXA, cardForSearch("Sol Ring")],
    ...overrides,
  };
}
