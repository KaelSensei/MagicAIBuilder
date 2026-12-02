/**
 * I-01: the Owned / Buy badge of a card the player has just added reads the
 * printing that card was added as, as it does after a reload.
 *
 * QA saw a just-added card the player owns read "Buy: 1 more copy… 0 in your
 * collection", with no free line, until the page was reloaded: the badge looked
 * the server's row id up in the collection instead of the printing's Scryfall id.
 *
 * Sociable: the card is added through the real deck store and deck client, the
 * in-memory deck API saves it over MSW, and the badge renders the row the store
 * then holds. The commitment index is served over MSW too.
 */
import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { DeckCardOwnershipBadge } from "@/components/collection/DeckCardOwnershipBadge";
import type { PrintingCommitment } from "@/lib/collection/commitment-index";
import { useCopyCommitmentStore } from "@/lib/collection/copy-commitment-store";
import { useCollectionStore } from "@/lib/collection/store";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckCard } from "@/lib/deck/types";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi, emptyApiDeck } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";

const DECK_ID = "deck-1";

const SOL_RING = aScryfallCard({
  id: "00000000-0000-4000-8000-00000000501a",
  name: "Sol Ring",
  type_line: "Artifact",
  oracle_text: "{T}: Add {C}{C}.",
});

/** Two copies owned, one of them now committed to the open deck. */
const SOL_RING_COMMITMENT: PrintingCommitment = {
  scryfallId: SOL_RING.id,
  owned: 2,
  committed: 1,
  free: 1,
  decks: [{ deckId: DECK_ID, deckName: "Test Deck", quantity: 1 }],
};

const deckApi = createInMemoryDeckApi();
setupMsw(
  ...deckApiHandlers(deckApi),
  http.get("/api/collection/commitments", () =>
    HttpResponse.json({ printings: [SOL_RING_COMMITMENT] })
  )
);

beforeEach(() => {
  deckApi.reset();
  deckApi.seedDeck(emptyApiDeck(DECK_ID));
  useCopyCommitmentStore.setState({ status: "idle", byId: new Map() });
  useCollectionStore.setState({
    collectionCards: {
      [SOL_RING.id]: {
        id: "collection-sol-ring",
        scryfallId: SOL_RING.id,
        name: SOL_RING.name,
        quantity: 2,
        foil: false,
        condition: null,
        acquiredAt: null,
        price: null,
        imageUri: "",
        createdAt: new Date(0),
      },
    },
    collectionCardsFoil: {},
  });
  useDeckStore.setState({
    decks: { [DECK_ID]: aDeck({ id: DECK_ID }) },
    activeDeckId: DECK_ID,
    undoStack: [],
    gameChangerNames: new Set(),
    bannedNames: new Set(),
  });
});

/** The open deck's row of `name`, as the deck list renders it. */
function rowNamed(name: string): DeckCard {
  const row = useDeckStore
    .getState()
    .getActiveDeck()
    ?.cards.find((card) => card.name === name);
  if (!row) throw new Error(`The open deck holds no ${name} row`);
  return row;
}

describe("the ownership badge of a card the player has just added", () => {
  it("shows the owned count and the free copies, not Buy", async () => {
    await useDeckStore.getState().addCard(SOL_RING);

    renderWithProviders(<DeckCardOwnershipBadge card={rowNamed("Sol Ring")} />);

    expect(
      screen.getByText("Owned: 2 copies of this printing in your collection")
    ).toBeInTheDocument();
    expect(
      await screen.findByText("1 of 2 free, 0 in other decks")
    ).toBeInTheDocument();
    expect(screen.queryByText("Buy")).not.toBeInTheDocument();
  });
});
