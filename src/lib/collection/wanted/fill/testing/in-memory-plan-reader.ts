/**
 * Decks and owned copies in memory, counted by the real acquisition plan: the fake of `PlanReader`.
 *
 * @module collection/wanted/fill/testing/in-memory-plan-reader
 */
import { buildAcquisitionPlan } from "@/lib/collection/acquisition-plan";
import type { PlanDeckSeed, PlanReaderHarness } from "./plan-reader-contract";

/** The fake, with the ways to fill and change it. */
export interface InMemoryPlanReader extends PlanReaderHarness {
  /** Replaces what a deck says. */
  readonly changeDeck: (
    deckId: string,
    change: Partial<Omit<PlanDeckSeed, "ownerId">>
  ) => void;
}

/**
 * @param nameOf - the name a deck gives the card of a printing; the printing's own id unless told
 * @returns a reader of players without a deck
 */
export function inMemoryPlanReader(
  nameOf: (scryfallId: string) => string = (id) => id
): InMemoryPlanReader {
  const decks = new Map<string, PlanDeckSeed>();
  const owned = new Map<string, Record<string, number>>();
  let players = 0;
  const decksOf = (userId: string) =>
    [...decks].filter(([, { ownerId }]) => ownerId === userId);

  return {
    reader: {
      decks: async (userId) =>
        decksOf(userId)
          .map(([id, { name }]) => ({ id, name }))
          .toReversed(),

      async missing(userId, deckIds) {
        const mine = decksOf(userId);
        const ids = new Set(mine.map(([id]) => id));
        if (deckIds?.some((id) => !ids.has(id))) return null;
        const counted = mine.filter(([id]) => deckIds?.includes(id) ?? true);
        return buildAcquisitionPlan(
          counted.map(([id, { name, cards, choices }]) => ({
            id,
            name,
            commander: null,
            partner: null,
            intents: choices,
            cards: Object.entries(cards).map(([scryfallId, quantity]) => ({
              id: scryfallId,
              scryfallId,
              name: nameOf(scryfallId),
              quantity,
              price: null,
              typeLine: "Artifact",
              zone: "main",
            })),
          })),
          owned.get(userId) ?? {}
        );
      },
    },
    seedPlayer: async () => {
      players += 1;
      return `player-${players}`;
    },
    seedDeck: async (seed) => {
      const id = `deck-${decks.size + 1}`;
      decks.set(id, seed);
      return id;
    },
    seedOwned: async (ownerId, scryfallId, quantity) => {
      owned.set(ownerId, { ...owned.get(ownerId), [scryfallId]: quantity });
    },
    changeDeck: (deckId, change) => {
      const deck = decks.get(deckId);
      if (deck) decks.set(deckId, { ...deck, ...change });
    },
  };
}
