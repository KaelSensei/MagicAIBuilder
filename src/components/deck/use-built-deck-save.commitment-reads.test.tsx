/**
 * I-16 slice 6: the AI wizard's save reads the commitment index once its last
 * card is saved, not once per lookup between its writes.
 *
 * The save creates a deck, opens it, looks its commander up on Scryfall, then
 * looks its cards up in batches and adds them one at a time, an owned
 * printing looked up in the shared card cache before each card the player
 * owns in another printing. Every lookup goes over the network, so each one
 * leaves a gap between two writes.
 *
 * Sociable at the HTTP boundary: the real save hook, deck store, Scryfall
 * client, commitment store and note. MSW serves the in-memory deck API
 * (`deckApiHandlers`), a commitment route computed from what that API holds,
 * and Scryfall and the card cache, each lookup with a network latency. A
 * request no handler serves fails the test.
 */
import { act, screen } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import type { BuildResult } from "@/hooks/useAIDeckBuild";
import { CopyAvailabilityNote } from "@/components/collection/CopyAvailabilityNote";
import type { PrintingCommitment } from "@/lib/collection/commitment-index";
import { useCopyCommitmentStore } from "@/lib/collection/copy-commitment-store";
import { useCollectionStore } from "@/lib/collection/store";
import type { CollectionCard } from "@/lib/collection/types";
import { useDeckStore } from "@/lib/deck/store";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aScryfallCard } from "@/test/builders/scryfall";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { renderHookWithProviders, renderWithProviders } from "@/test/render";
import { useBuiltDeckSave } from "./use-built-deck-save";

/** How long each Scryfall and card-cache lookup takes, as a request over the network does. */
const LOOKUP_LATENCY_MS = 20;

const deckApi = createInMemoryDeckApi();
let commitmentReads = 0;
let ownedPrintingLookups = 0;

const URZA = aScryfallCard({
  id: "urza",
  name: "Urza, Lord High Artificer",
  type_line: "Legendary Creature — Human Artificer",
  color_identity: ["U"],
});
const MIND_STONE = aScryfallCard({
  id: "mind-stone",
  name: "Mind Stone",
  type_line: "Artifact",
});

/** Ninety-eight artifacts other than Mind Stone. */
const OTHER_ARTIFACTS: readonly ScryfallCard[] = Array.from(
  { length: 98 },
  (_, index) =>
    aScryfallCard({
      id: `artifact-${index + 1}`,
      name: `Artifact ${index + 1}`,
      type_line: "Artifact",
    })
);

/** The cards Scryfall knows, by name. */
const CARD_BY_NAME: ReadonlyMap<string, ScryfallCard> = new Map(
  [...OTHER_ARTIFACTS, MIND_STONE].map((card) => [card.name, card])
);

/** The printing the player owns of each of the first ten artifacts: same name, another Scryfall id. */
const OWNED_OTHER_PRINTINGS: readonly ScryfallCard[] = OTHER_ARTIFACTS.slice(
  0,
  10
).map((card) =>
  aScryfallCard({
    id: `${card.id}-owned`,
    name: card.name,
    type_line: "Artifact",
  })
);

/** A finished 99-card build: Urza, then 99 distinct names, so Scryfall is asked in two batches (75 + 24). */
const NINETY_NINE_CARD_BUILD: BuildResult = {
  commander: URZA.name,
  cards: [...OTHER_ARTIFACTS, MIND_STONE].map(({ name }) => ({
    name,
    category: "other",
    quantity: 1,
  })),
  source: "ai",
  corrections: [],
  verdict: { status: "passed", correctionCount: 0 },
  reproduction: null,
};

/** One collection row of `copies` copies of `card`. */
function ownedRow(card: ScryfallCard, copies: number): CollectionCard {
  return {
    id: `owned-${card.id}`,
    scryfallId: card.id,
    name: card.name,
    quantity: copies,
    foil: false,
    condition: null,
    acquiredAt: null,
    price: null,
    imageUri: "",
    createdAt: new Date("2026-11-01T00:00:00.000Z"),
  };
}

/** Mind Stone in the commitment index: two owned, and the main-deck copies each deck the API holds commits. */
async function mindStoneIndex(): Promise<PrintingCommitment> {
  const listing = await deckApi.fetchDecks(0, 100);
  const perDeck = (listing ? listing.decks : []).flatMap(({ id }) => {
    const deck = deckApi.savedDeck(id);
    const quantity = (deck?.cards ?? [])
      .filter((row) => row.scryfallId === "mind-stone" && row.zone === "main")
      .reduce((sum, row) => sum + row.quantity, 0);
    return deck && quantity > 0
      ? [{ deckId: deck.id, deckName: deck.name, quantity }]
      : [];
  });
  const committed = perDeck.reduce((sum, deck) => sum + deck.quantity, 0);
  return {
    scryfallId: "mind-stone",
    owned: 2,
    committed,
    free: 2 - committed,
    decks: perDeck,
  };
}

const CollectionBody = z.object({
  identifiers: z.array(z.object({ name: z.string() })),
});

describe("the AI wizard's save, with a latency on every lookup", () => {
  setupMsw(
    http.get("/api/collection/commitments", async () => {
      commitmentReads += 1;
      return HttpResponse.json({ printings: [await mindStoneIndex()] });
    }),
    http.get("https://api.scryfall.com/cards/named", async () => {
      await delay(LOOKUP_LATENCY_MS);
      return HttpResponse.json(URZA);
    }),
    http.post(
      "https://api.scryfall.com/cards/collection",
      async ({ request }) => {
        const { identifiers } = CollectionBody.parse(await request.json());
        await delay(LOOKUP_LATENCY_MS);
        return HttpResponse.json({
          object: "list",
          not_found: [],
          data: identifiers.flatMap(({ name }) => {
            const card = CARD_BY_NAME.get(name);
            return card ? [card] : [];
          }),
        });
      }
    ),
    http.get("/api/cache/cards", async ({ request }) => {
      ownedPrintingLookups += 1;
      const id = new URL(request.url).searchParams.get("id");
      await delay(LOOKUP_LATENCY_MS);
      const printing = OWNED_OTHER_PRINTINGS.find((owned) => owned.id === id);
      return printing
        ? HttpResponse.json({ hit: true, data: printing })
        : HttpResponse.json({ error: "not-cached" }, { status: 404 });
    }),
    ...deckApiHandlers(deckApi)
  );

  beforeEach(() => {
    deckApi.reset();
    commitmentReads = 0;
    ownedPrintingLookups = 0;
    useCopyCommitmentStore.setState(
      useCopyCommitmentStore.getInitialState(),
      true
    );
    useDeckStore.setState(useDeckStore.getInitialState(), true);
    useCollectionStore.setState({
      collectionCards: Object.fromEntries(
        [
          ownedRow(MIND_STONE, 2),
          ...OWNED_OTHER_PRINTINGS.map((card) => ownedRow(card, 1)),
        ].map((row) => [row.scryfallId, row])
      ),
      collectionCardsFoil: {},
      isSyncing: false,
    });
  });

  it("reads the index at most twice for a 99-card build, and shows the count once its last card is saved", async () => {
    renderWithProviders(<CopyAvailabilityNote scryfallId="mind-stone" />);
    expect(
      await screen.findByText("2 of 2 free, 0 in other decks")
    ).toBeInTheDocument();
    const readsBefore = commitmentReads;
    const { result } = renderHookWithProviders(() => useBuiltDeckSave());

    await act(() =>
      result.current.save({
        name: "Urza artifacts",
        result: NINETY_NINE_CARD_BUILD,
        maxPerCard: null,
      })
    );

    expect(result.current.passedDeck).not.toBeNull();
    expect(ownedPrintingLookups).toBe(10);
    expect(
      await screen.findByText("1 of 2 free, 0 in other decks")
    ).toBeInTheDocument();
    expect(commitmentReads - readsBefore).toBeLessThanOrEqual(2);
  }, 20_000);
});
