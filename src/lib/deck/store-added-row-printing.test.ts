/**
 * I-01: a card added in the builder keeps its printing once its save answers.
 *
 * The save replaces the new row's `id` with the server's row id. The row's
 * printing must then still be in its `scryfallId`, as it is after a reload
 * (`apiDeckToStoreDeck`): every reader of `card.scryfallId ?? card.id` (the
 * collection badge, the shopping list, the acquisition plan) and every write
 * that sends it (an undo, "Set as commander", "Add to another deck", "Add to
 * my collection") would otherwise take the row id for a printing.
 *
 * Sociable: the real deck store, deck client, Scryfall client and collection
 * store, with the in-memory deck API, the shared card cache and a stand-in
 * collection route answering over MSW. No internal module is mocked. The
 * add-card bodies are read from the in-memory deck API, which receives each one
 * as the route would. The panel's writes (a shopping-list deferral, "Mark all
 * owned") are in `CollectionStatsPanel.added-row.test.tsx`.
 */
import { act } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { useAddRowToCollection } from "@/hooks/useAddRowToCollection";
import { useCollectionStore } from "@/lib/collection/store";
import { addCardToOtherDeck } from "@/lib/deck/add-to-other-deck-write";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckCard } from "@/lib/deck/types";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aDeckCard } from "@/test/builders/card";
import { aCollectionCard } from "@/test/builders/collection";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi, emptyApiDeck } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { renderHookWithProviders } from "@/test/render";

const DECK_ID = "deck-1";
const OTHER_DECK_ID = "deck-2";

/** The printing the player searched for. */
const SOL_RING = aScryfallCard({
  id: "00000000-0000-4000-8000-00000000501a",
  name: "Sol Ring",
  type_line: "Artifact",
  oracle_text: "{T}: Add {C}{C}.",
});

/** Another printing of the same card: the one the player owns. */
const OWNED_SOL_RING = aScryfallCard({
  ...SOL_RING,
  id: "00000000-0000-4000-8000-0000000050b2",
});

/** A legendary creature, so its row can be set as the commander. */
const KRENKO = aScryfallCard({
  id: "00000000-0000-4000-8000-00000000c0de",
  name: "Krenko, Mob Boss",
  type_line: "Legendary Creature — Goblin Warrior",
  color_identity: ["R"],
});

const deckApi = createInMemoryDeckApi();
/** The bodies `POST /api/collection` received, in order. */
const collectionBodies: unknown[] = [];
setupMsw(
  ...deckApiHandlers(deckApi),
  // The shared card cache answers the owned printing an add looks up.
  http.get("/api/cache/cards", ({ request }) =>
    new URL(request.url).searchParams.get("id") === OWNED_SOL_RING.id
      ? HttpResponse.json({ data: OWNED_SOL_RING })
      : HttpResponse.json({ error: "miss" }, { status: 404 })
  ),
  // The collection route saves any non-empty id (`api/collection/route.ts`),
  // so the body is the only place a row id taken for a printing shows.
  http.post("/api/collection", async ({ request }) => {
    const body: unknown = await request.json();
    collectionBodies.push(body);
    return HttpResponse.json(
      aCollectionCard({ scryfallId: SOL_RING.id, name: SOL_RING.name }),
      { status: 201 }
    );
  })
);

beforeEach(() => {
  collectionBodies.length = 0;
  deckApi.reset();
  deckApi.seedDeck(emptyApiDeck(DECK_ID));
  useCollectionStore.setState({ collectionCards: {}, collectionCardsFoil: {} });
  useDeckStore.setState({
    decks: { [DECK_ID]: aDeck({ id: DECK_ID }) },
    activeDeckId: DECK_ID,
    undoStack: [],
    gameChangerNames: new Set(),
    bannedNames: new Set(),
  });
});

/** Records `quantity` non-foil copies of `printing` in the player's collection. */
function own(printing: ScryfallCard, quantity: number): void {
  const copies = aCollectionCard({
    id: `collection-${printing.id}`,
    scryfallId: printing.id,
    name: printing.name,
    quantity,
  });
  useCollectionStore.setState({ collectionCards: { [printing.id]: copies } });
}

/** The open deck's row of `name`, in any zone, as the builder holds it. */
function rowNamed(name: string): DeckCard {
  const deck = useDeckStore.getState().getActiveDeck();
  const row = [...(deck?.cards ?? []), ...(deck?.maybeboard ?? [])].find(
    (card) => card.name === name
  );
  if (!row) throw new Error(`The open deck holds no ${name} row`);
  return row;
}

/** The id the deck API gave the row of `name` when it saved it. */
function savedRowId(name: string): string | undefined {
  const savedRows = deckApi.savedDeck(DECK_ID)?.cards ?? [];
  return savedRows.find((card) => card.name === name)?.id;
}

/** The `scryfallId` of the last add-card body the deck API received. */
function lastAddedScryfallId(): string | undefined {
  return deckApi.addCard.mock.lastCall?.[1].scryfallId;
}

describe("a card added in the builder, once its save answers with a row id", () => {
  it("holds the server's row id and the added printing's Scryfall id", async () => {
    await useDeckStore.getState().addCard(SOL_RING);

    expect(rowNamed("Sol Ring")).toMatchObject({
      id: savedRowId("Sol Ring"),
      scryfallId: SOL_RING.id,
    });
  });

  it("holds the owned printing's Scryfall id when the add took the printing the player owns", async () => {
    own(OWNED_SOL_RING, 1);

    await useDeckStore.getState().addCard(SOL_RING);

    expect(rowNamed("Sol Ring")).toMatchObject({
      id: savedRowId("Sol Ring"),
      scryfallId: OWNED_SOL_RING.id,
    });
  });

  it("holds the owned printing's Scryfall id when an imported card takes the printing the player owns", async () => {
    own(OWNED_SOL_RING, 1);

    await useDeckStore.getState().addDeckCard(
      aDeckCard({
        id: SOL_RING.id,
        scryfallId: SOL_RING.id,
        name: "Sol Ring",
        typeLine: "Artifact",
      })
    );

    expect(rowNamed("Sol Ring")).toMatchObject({
      id: savedRowId("Sol Ring"),
      scryfallId: OWNED_SOL_RING.id,
    });
  });

  it("holds the added printing's Scryfall id when the card goes to the maybeboard", async () => {
    await useDeckStore.getState().addToMaybeboard(SOL_RING);

    expect(rowNamed("Sol Ring")).toMatchObject({
      id: savedRowId("Sol Ring"),
      scryfallId: SOL_RING.id,
    });
  });
});

describe("a later write of a just-added row sends its printing's Scryfall id, not its row id", () => {
  it("re-adds the printing when the player undoes the row's removal", async () => {
    const store = useDeckStore.getState();
    await store.addCard(SOL_RING);
    await store.removeCard(rowNamed("Sol Ring").id);

    await store.undo();

    expect(deckApi.addCard).toHaveBeenCalledTimes(2);
    expect(lastAddedScryfallId()).toBe(SOL_RING.id);
  });

  it("seats the printing when the player sets the row as the commander", async () => {
    const store = useDeckStore.getState();
    await store.addCard(KRENKO);

    await store.promoteToCommander(rowNamed(KRENKO.name).id);

    expect(deckApi.changeCommandZone.mock.lastCall?.[1]).toMatchObject({
      addCards: [{ scryfallId: KRENKO.id }],
      commandZone: { commanderId: KRENKO.id },
    });
  });

  it("adds the printing when the player adds the row to another deck", async () => {
    deckApi.seedDeck(emptyApiDeck(OTHER_DECK_ID));
    await useDeckStore.getState().addCard(SOL_RING);

    await addCardToOtherDeck({
      card: rowNamed("Sol Ring"),
      deckId: OTHER_DECK_ID,
      zone: "main",
    });

    expect(deckApi.addCard.mock.lastCall?.[0]).toMatchObject({
      deckId: OTHER_DECK_ID,
    });
    expect(lastAddedScryfallId()).toBe(SOL_RING.id);
  });

  it("adds the printing to the collection when the player picks Add to my collection", async () => {
    await useDeckStore.getState().addCard(SOL_RING);
    const { result } = renderHookWithProviders(() =>
      useAddRowToCollection(rowNamed("Sol Ring"))
    );

    await act(() => result.current.add());

    expect(collectionBodies).toEqual([
      expect.objectContaining({ scryfallId: SOL_RING.id, quantity: 1 }),
    ]);
  });
});
