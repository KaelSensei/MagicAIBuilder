/**
 * A player's decks and Scryfall's commanders in memory: the fakes of `ProjectDecks` and
 * `ProjectCommanders`.
 *
 * @module deck/projects/testing/in-memory-project-decks
 */
import {
  commanderReadOf,
  type ProjectCommanders,
} from "@/lib/deck/projects/project-commanders";
import type {
  OwnedDeck,
  ProjectDecks,
} from "@/lib/deck/projects/project-decks";
import type { ScryfallCard } from "@/lib/scryfall/types";

/** A white-blue Commander deck created on 1 March 2026, led by one card. */
export function anOwnedDeck(overrides: Partial<OwnedDeck> = {}): OwnedDeck {
  return {
    deckId: "deck-1",
    name: "Skies",
    commanders: ["Brago, King Eternal"],
    colorIdentity: ["W", "U"],
    createdAt: new Date("2026-03-01T00:00:00Z"),
    isCommanderDeck: true,
    hasCards: true,
    ...overrides,
  };
}

/** @param decksOf - every deck a player has now, whatever its format */
export const inMemoryProjectDecks = (
  decksOf: (userId: string) => readonly OwnedDeck[]
): ProjectDecks => ({
  read: async (userId, pinnedDeckIds) =>
    decksOf(userId).filter(
      ({ deckId, isCommanderDeck }) =>
        isCommanderDeck || pinnedDeckIds.includes(deckId)
    ),
});

/** @returns a catalogue of these cards, with no answer for the Oracle ids of `unanswered` */
export const inMemoryProjectCommanders = (
  cards: readonly ScryfallCard[],
  unanswered: readonly string[] = []
): ProjectCommanders => ({
  read: async (oracleId) => {
    if (unanswered.includes(oracleId)) return { state: "unknown" };
    const card = cards.find((candidate) => candidate.oracle_id === oracleId);
    return card ? commanderReadOf(card) : { state: "gone" };
  },
});
