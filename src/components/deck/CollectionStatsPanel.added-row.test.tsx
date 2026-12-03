/**
 * I-01: the deck collection panel's writes of a card the player has just added
 * send that card's printing, not the row id its save answered with.
 *
 * Neither route these writes reach checks the shape of the id: the acquisition
 * intent route and the collection route save any non-empty string. A row id
 * sent as a `scryfallId` was therefore saved, keyed on no printing, and stayed
 * after a reload. The request bodies are the evidence.
 *
 * Sociable: the card is added through the real deck store and deck client, the
 * in-memory deck API saves it over MSW, and the panel the builder renders
 * (`builder/[deckId]/page.tsx`) gets the deck the store then holds. The real
 * collection store and acquisition intent hook send the writes; MSW stands in
 * for their routes.
 */
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import type { Session } from "next-auth";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CollectionStatsPanel } from "@/components/deck/CollectionStatsPanel";
import { useCollectionStore } from "@/lib/collection/store";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import { aCollectionCard } from "@/test/builders/collection";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi, emptyApiDeck } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";

const DECK_ID = "deck-1";

const PLAYER: Session = {
  user: { id: "player-1", name: "Kael" },
  expires: "2099-01-01T00:00:00.000Z",
};

/** The printing the player adds; they own no copy of it. */
const SOL_RING = aScryfallCard({
  id: "00000000-0000-4000-8000-00000000501a",
  name: "Sol Ring",
  type_line: "Artifact",
  oracle_text: "{T}: Add {C}{C}.",
});

/** The bodies `PUT /api/decks/deck-1/acquisition-intent` received, in order. */
const intentBodies: unknown[] = [];
/** The bodies `POST /api/collection` received, in order. */
const collectionBodies: unknown[] = [];

const deckApi = createInMemoryDeckApi();
setupMsw(
  ...deckApiHandlers(deckApi),
  http.get(`/api/decks/${DECK_ID}/acquisition-intent`, () =>
    HttpResponse.json({ intents: [] })
  ),
  http.put(`/api/decks/${DECK_ID}/acquisition-intent`, async ({ request }) => {
    const body: unknown = await request.json();
    intentBodies.push(body);
    return HttpResponse.json({ mode: "buy_later" });
  }),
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
  // jsdom does not implement scrollTo; framer-motion calls it while measuring the panel's entry.
  vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
  intentBodies.length = 0;
  collectionBodies.length = 0;
  deckApi.reset();
  deckApi.seedDeck(emptyApiDeck(DECK_ID));
  useCollectionStore.setState({
    collectionCards: {},
    collectionCardsFoil: {},
    isSyncing: false,
  });
  useDeckStore.setState({
    decks: { [DECK_ID]: aDeck({ id: DECK_ID }) },
    activeDeckId: DECK_ID,
    undoStack: [],
    gameChangerNames: new Set(),
    bannedNames: new Set(),
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** The open deck, as the builder page hands it to the panel. */
function openDeck(): Deck {
  const deck = useDeckStore.getState().getActiveDeck();
  if (!deck) throw new Error("No deck is open");
  return deck;
}

/** Adds Sol Ring, waits for its save, and opens the panel on the deck. */
async function addSolRingAndExpandPanel(
  user: ReturnType<typeof userEvent.setup>
): Promise<void> {
  await useDeckStore.getState().addCard(SOL_RING);
  renderWithProviders(<CollectionStatsPanel deck={openDeck()} />, {
    session: PLAYER,
  });
  await user.click(screen.getByRole("button", { name: "Deck collection 0/1" }));
}

describe("the deck collection panel's writes of a card the player has just added", () => {
  it("defers the printing when the player marks the card Buy later on the shopping list", async () => {
    const user = userEvent.setup();
    await addSolRingAndExpandPanel(user);

    await user.click(
      await screen.findByRole("button", { name: "Shopping list (1 card)" })
    );
    await user.click(
      await screen.findByRole("button", { name: "Buy later: Sol Ring" })
    );

    await waitFor(() => {
      expect(intentBodies).toEqual([
        { scryfallId: SOL_RING.id, mode: "buy_later" },
      ]);
    });
  });

  it("adds the printing to the collection when the player marks all cards owned", async () => {
    const user = userEvent.setup();
    await addSolRingAndExpandPanel(user);

    await user.click(
      await screen.findByRole("button", { name: "Mark all owned" })
    );

    await waitFor(() => {
      expect(collectionBodies).toEqual([
        expect.objectContaining({ scryfallId: SOL_RING.id, quantity: 1 }),
      ]);
    });
  });
});
