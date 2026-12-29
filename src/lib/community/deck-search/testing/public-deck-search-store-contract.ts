/**
 * The shared contract suite of the `PublicDeckSearchStore` port (ADR 0005), run against the
 * in-memory fake and, on a throwaway PostgreSQL, the Prisma adapter.
 *
 * @module community/deck-search/testing/public-deck-search-store-contract
 */
import { expect } from "vitest";
import {
  publicDeckSearchRow,
  type DeckForSearch,
  type PublicDeckSearchRow,
} from "@/lib/community/deck-search/public-deck-search-row";
import type { PublicDeckSearchStore } from "@/lib/community/deck-search/public-deck-search-store";
import { cardForSearch, deckForSearch } from "./deck-for-search";

/** One store under test. */
export interface PublicDeckSearchStoreHarness {
  readonly store: PublicDeckSearchStore;
  /** Stores the deck under an id, and for an owner, of the harness's own. @returns it as stored */
  readonly seedDeck: (deck: DeckForSearch) => Promise<DeckForSearch>;
}

/** One expectation of the contract. */
export interface PublicDeckSearchStoreCase {
  readonly name: string;
  readonly run: (harness: PublicDeckSearchStoreHarness) => Promise<void>;
}

const LISTED = new Date("2026-12-29T09:00:00.000Z");
const LATER = new Date("2027-01-15T09:00:00.000Z");

/** The row of a deck the case made listable. */
function rowOf(deck: DeckForSearch): PublicDeckSearchRow {
  const row = publicDeckSearchRow(deck);
  if (row === null) throw new Error("The seeded deck has no search row");
  return row;
}

/** Every case of the `PublicDeckSearchStore` contract. */
export const PUBLIC_DECK_SEARCH_STORE_CASES: readonly PublicDeckSearchStoreCase[] =
  [
    {
      name: "reads a deck with its owner's state and every card row",
      run: async ({ store, seedDeck }) => {
        const deck = await seedDeck(
          deckForSearch({
            cards: [
              cardForSearch("Atraxa, Praetors' Voice", {
                isCommander: true,
                colorIdentity: ["W", "U", "B", "G"],
              }),
              cardForSearch("Sol Ring", { price: null }),
              cardForSearch("Negate", { zone: "sideboard", quantity: 2 }),
            ],
          })
        );

        const [read] = await store.readDecks([deck.id]);

        const byName = (cards: DeckForSearch["cards"]) =>
          cards.toSorted((a, b) => a.name.localeCompare(b.name));
        expect(read && { ...read, cards: byName(read.cards) }).toEqual({
          ...deck,
          cards: byName(deck.cards),
        });
      },
    },
    {
      name: "says that a moderator hid the owner's profile",
      run: async ({ store, seedDeck }) => {
        const owner = { id: "hidden-player", moderationState: "hidden" };
        const deck = await seedDeck(deckForSearch({ owner }));

        const [read] = await store.readDecks([deck.id]);

        expect(read?.owner?.moderationState).toBe("hidden");
      },
    },
    {
      name: "reads no deck that is gone",
      run: async ({ store }) => {
        expect(await store.readDecks(["no-such-deck"])).toEqual([]);
      },
    },
    {
      name: "stores a row and reads it back whole",
      run: async ({ store, seedDeck }) => {
        const row = rowOf(await seedDeck(deckForSearch()));

        await store.save([row], LISTED);

        expect(await store.readRows([row.deckId])).toEqual([
          { ...row, listedAt: LISTED },
        ]);
      },
    },
    {
      name: "replaces every value of a row but the day it was listed",
      run: async ({ store, seedDeck }) => {
        const deck = await seedDeck(deckForSearch());
        await store.save([rowOf(deck)], LISTED);
        const edited = rowOf({
          ...deck,
          name: "Infect",
          commanderName: null,
          cards: [],
          updatedAt: LATER,
        });

        await store.save([edited], LATER);

        expect(await store.readRows([deck.id])).toEqual([
          { ...edited, listedAt: LISTED },
        ]);
      },
    },
    {
      name: "stores several rows at once, each with the day it was listed",
      run: async ({ store, seedDeck }) => {
        const [first, second] = [
          rowOf(await seedDeck(deckForSearch())),
          rowOf(await seedDeck(deckForSearch({ name: "Second" }))),
        ];
        await store.save([first], LISTED);
        const renamed = { ...first, name: "Renamed" };

        await store.save([renamed, second], LATER);

        expect(await store.readRows([first.deckId])).toEqual([
          { ...renamed, listedAt: LISTED },
        ]);
        expect(await store.readRows([second.deckId])).toEqual([
          { ...second, listedAt: LATER },
        ]);
      },
    },
    {
      name: "removes the rows named, and no other",
      run: async ({ store, seedDeck }) => {
        const [gone, kept] = [
          rowOf(await seedDeck(deckForSearch())),
          rowOf(await seedDeck(deckForSearch({ name: "Kept" }))),
        ];
        await store.save([gone, kept], LISTED);

        await store.remove([gone.deckId, "no-such-deck"]);

        const left = await store.readRows([gone.deckId, kept.deckId]);
        expect(left.map(({ deckId }) => deckId)).toEqual([kept.deckId]);
      },
    },
  ];
