/**
 * What a deck row records about why it holds its printing (I-57 requirement
 * 2.4), for each way the deck store writes one. The player's own pick is the
 * fact the printing rule must never lose, so it survives a removal and its
 * undo, a refused swap and a later add of the same card by name.
 *
 * Sociable: the real deck store, deck client, Scryfall client and collection
 * store run; the in-memory deck API and the shared card cache answer over MSW,
 * and the assertions read the rows the API stored.
 */
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { useCollectionStore } from "@/lib/collection/store";
import type { ApiDeckCard } from "@/lib/db/deck-api";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckFormat } from "@/lib/deck/formats";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aDeckCard } from "@/test/builders/card";
import { aCollectionCard } from "@/test/builders/collection";
import { aScryfallCard } from "@/test/builders/scryfall";
import { deckApiHandlers } from "@/test/fake-deck-client";
import {
  createInMemoryDeckApi,
  DeckApiRefusal,
  emptyApiDeck,
} from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { recordToasts } from "@/test/toast-recorder";

const DECK_ID = "deck-1";
const BOLT_2XM = aScryfallCard({
  id: "00000000-0000-4000-8000-0000000002a0",
  name: "Lightning Bolt",
  type_line: "Instant",
});
const BOLT_M11 = aScryfallCard({
  ...BOLT_2XM,
  id: "00000000-0000-4000-8000-000000000a11",
});
const KRENKO = aScryfallCard({
  id: "00000000-0000-4000-8000-00000000c0de",
  name: "Krenko, Mob Boss",
  type_line: "Legendary Creature — Goblin Warrior",
  color_identity: ["R"],
});

const api = createInMemoryDeckApi();
setupMsw(
  ...deckApiHandlers(api),
  http.get("/api/cache/cards", ({ request }) =>
    new URL(request.url).searchParams.get("id") === BOLT_M11.id
      ? HttpResponse.json({ data: BOLT_M11 })
      : HttpResponse.json({ error: "miss" }, { status: 404 })
  )
);
recordToasts();

const store = () => useDeckStore.getState();
const savedRows = () => api.savedDeck(DECK_ID)?.cards ?? [];
/** The saved rows, as `"<printing> <source>"`. */
const savedSources = () =>
  savedRows().map((row) => `${row.scryfallId} ${row.printingSource}`);

/** Opens a saved deck of `format` with `rows`. */
async function openDeck(
  format: DeckFormat,
  rows: readonly ApiDeckCard[] = []
): Promise<void> {
  api.seedDeck({ ...emptyApiDeck(DECK_ID), format, cards: [...rows] });
  await store().setActiveDeck(DECK_ID);
}

/** One saved copy of the M11 Lightning Bolt. */
function boltRow(overrides: Partial<ApiDeckCard> = {}): ApiDeckCard {
  return {
    ...aDeckCard({ name: "Lightning Bolt", typeLine: "Instant" }),
    id: "bolt-row",
    deckId: DECK_ID,
    scryfallId: BOLT_M11.id,
    isCommander: false,
    isPartner: false,
    ...overrides,
  };
}

/** Puts one copy of each printing in the player's collection. */
function own(...printings: readonly ScryfallCard[]): void {
  useCollectionStore.setState({
    collectionCards: Object.fromEntries(
      printings.map(({ id, name }) => [
        id,
        aCollectionCard({ id: `owned-${id}`, scryfallId: id, name }),
      ])
    ),
  });
}

beforeEach(() => {
  api.reset();
  useCollectionStore.setState({ collectionCards: {}, collectionCardsFoil: {} });
  useDeckStore.setState({
    decks: {},
    activeDeckId: null,
    undoStack: [],
    gameChangerNames: new Set(),
    bannedNames: new Set(),
  });
});

describe("the printing source of an added card", () => {
  it("is the player's pick when they chose the printing, whatever they own", async () => {
    own(BOLT_M11);
    await openDeck("commander");

    await store().addCard(BOLT_2XM, { printing: "explicit" });

    expect(savedSources()).toEqual([`${BOLT_2XM.id} explicit`]);
  });

  it("is the decklist when an imported line names the printing", async () => {
    own(BOLT_M11);
    await openDeck("commander");

    await store().addCard(BOLT_2XM, { printing: "source" });

    expect(savedSources()).toEqual([`${BOLT_2XM.id} source`]);
  });

  it("is the collection when an owned printing takes the place of the one found by name", async () => {
    own(BOLT_M11);
    await openDeck("commander");

    await store().addCard(BOLT_2XM);

    expect(savedSources()).toEqual([`${BOLT_M11.id} owned`]);
  });

  it("is the collection when the printing found by name is the one owned", async () => {
    own(BOLT_2XM);
    await openDeck("commander");

    await store().addCard(BOLT_2XM);

    expect(savedSources()).toEqual([`${BOLT_2XM.id} owned`]);
  });

  it("is legacy when only the name was given: no rule has chosen it yet", async () => {
    await openDeck("commander");

    await store().addCard(BOLT_2XM);

    expect(savedSources()).toEqual([`${BOLT_2XM.id} legacy`]);
  });

  it("is the collection for a built deck's card the player owns, legacy otherwise", async () => {
    own(BOLT_M11);
    await openDeck("commander");

    await store().addDeckCard(
      aDeckCard({ scryfallId: BOLT_2XM.id, name: "Lightning Bolt" })
    );
    await store().addDeckCard(
      aDeckCard({ id: "sol", scryfallId: "sol-ring", name: "Sol Ring" })
    );

    expect(savedSources()).toEqual([`${BOLT_M11.id} owned`, "sol-ring legacy"]);
  });

  it("is kept by a commander whose printing the imported list names", async () => {
    await openDeck("commander");

    await store().setCommander(KRENKO, "source");

    expect(savedSources()).toEqual([`${KRENKO.id} source`]);
  });
});

describe("the printing source of a row the deck holds", () => {
  it("becomes the player's pick when they swap the printing", async () => {
    await openDeck("commander", [boltRow()]);

    await store().swapCardPrinting("bolt-row", BOLT_2XM);

    expect(savedSources()).toEqual([`${BOLT_2XM.id} explicit`]);
    expect(store().decks[DECK_ID]?.cards[0]?.printingSource).toBe("explicit");
  });

  it("goes back with the printing when the swap is refused", async () => {
    await openDeck("commander", [boltRow({ printingSource: "owned" })]);
    api.updateCardPrinting.mockRejectedValueOnce(new DeckApiRefusal(500));

    await store().swapCardPrinting("bolt-row", BOLT_2XM);

    expect(store().decks[DECK_ID]?.cards[0]).toMatchObject({
      scryfallId: BOLT_M11.id,
      printingSource: "owned",
    });
  });

  it("becomes the player's pick when they pick the printing it already holds", async () => {
    await openDeck("modern", [boltRow({ printingSource: "legacy" })]);

    await store().addCard(BOLT_M11, { printing: "explicit" });

    expect(savedRows()).toMatchObject([
      { quantity: 2, printingSource: "explicit" },
    ]);
    expect(store().decks[DECK_ID]?.cards[0]?.printingSource).toBe("explicit");
  });

  it("stays as it was in the store when that pick is refused", async () => {
    await openDeck("modern", [boltRow({ printingSource: "legacy" })]);
    api.updateCardQuantity.mockRejectedValueOnce(new DeckApiRefusal(500));

    await store().addCard(BOLT_M11, { printing: "explicit" });

    expect(store().decks[DECK_ID]?.cards[0]).toMatchObject({
      quantity: 1,
      printingSource: "legacy",
    });
  });

  it.each([undefined, "source" as const])(
    "stays the player's pick when a later add gives %s",
    async (printing) => {
      await openDeck("modern", [boltRow({ printingSource: "explicit" })]);

      await store().addCard(BOLT_M11, { printing });

      expect(savedRows()).toMatchObject([
        { quantity: 2, printingSource: "explicit" },
      ]);
    }
  );

  it("comes back with the row when a removal is undone", async () => {
    await openDeck("commander", [boltRow({ printingSource: "explicit" })]);

    await store().removeCard("bolt-row");
    await store().undo();

    expect(savedSources()).toEqual([`${BOLT_M11.id} explicit`]);
  });

  it("follows a card promoted to commander", async () => {
    await openDeck("commander", [
      boltRow({
        name: KRENKO.name,
        typeLine: KRENKO.type_line,
        scryfallId: KRENKO.id,
        printingSource: "explicit",
      }),
    ]);

    await store().promoteToCommander("bolt-row");

    expect(savedSources()).toEqual([`${KRENKO.id} explicit`]);
  });
});
