/**
 * Undoing the removal of a card, from the store action to the stored row: a
 * reload after the undo shows the card as it was, note included.
 *
 * The other undo tests answer from a fake of the deck API
 * (`src/test/fake-deck-client.ts`), so they cannot see what the server keeps:
 * a note the add-card route dropped still looked restored on screen.
 * Here the store calls the real client API, a fetch stub hands each request to
 * the real route, and only Prisma and the session check are replaced.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { aDeckCard } from "@/test/builders/card";
import { CARDS_DECK, deckCardsDb } from "@/test/deck-cards-db-fake";
import { emptyApiDeck } from "@/test/in-memory-deck-api";
import { deckCard, type FakeDeckCard } from "@/test/playtest-db-fake";
import { recordToasts } from "@/test/toast-recorder";
import { recordedToasts } from "@/test/toast-text";

/** The session: the deck's owner is signed in. */
const { mockAuth } = vi.hoisted(() => ({ mockAuth: vi.fn() }));
vi.mock(import("@/lib/auth/config"), () => ({ auth: mockAuth }));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const { deckCardsDb: db } = await import("@/test/deck-cards-db-fake");
  return stubPrisma(await importOriginal(), db.prisma);
});

import { DELETE } from "@/app/api/decks/[id]/cards/[cardId]/route";
import { POST } from "@/app/api/decks/[id]/cards/route";
import { createGuestDeck, GUEST_DECK_ID, loadGuestDeck } from "./guest-deck";
import { useDeckStore } from "./store";

const toasts = recordToasts();
const store = () => useDeckStore.getState();

const CARD_PATH = /^\/api\/decks\/([^/]+)(\/cards(?:\/([^/]+))?)?$/;

/** The deck as `GET /api/decks/[id]` answers it: its columns and every row. */
function deckAnswer(): Response {
  return Response.json({
    ...emptyApiDeck(CARDS_DECK.id),
    ...deckCardsDb.deck(),
    cards: deckCardsDb.cards(),
  });
}

/** Hands a card write to its route and a deck read to the stored rows. */
async function serveDeckRoutes(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  const url = new URL(
    input instanceof Request ? input.url : String(input),
    "http://localhost"
  );
  const [, id, cards, cardId] = CARD_PATH.exec(url.pathname) ?? [];
  const request = `${init?.method ?? "GET"} ${url.pathname}`;
  if (id === undefined) throw new Error(`Unexpected request: ${request}`);
  if (init?.method === "DELETE" && cardId !== undefined) {
    return DELETE(new Request(url, init), {
      params: Promise.resolve({ id, cardId }),
    });
  }
  if (init?.method === "POST" && cards !== undefined) {
    return POST(new Request(url, init), { params: Promise.resolve({ id }) });
  }
  if (init?.method === undefined && cards === undefined) return deckAnswer();
  throw new Error(`Unexpected request: ${request}`);
}

/** In the main deck, with a price, a picture and a note. */
const RING = deckCard("Sol Ring", {
  scryfallId: "11111111-1111-4111-8111-111111111111",
  manaCost: "{1}",
  cmc: 1,
  typeLine: "Artifact",
  oracleText: "{T}: Add {C}{C}.",
  price: 1.25,
  priceEur: 1.05,
  imageUri: "https://cards.scryfall.io/large/front/1/1/ring.jpg",
  artCropUri: "https://cards.scryfall.io/art_crop/front/1/1/ring.jpg",
  category: "ramp",
  notes: "Borrowed from Ana, give back in June",
  printingSource: "explicit",
});
/** In Considering, in a category the player chose, with several copies. */
const RATS = deckCard("Relentless Rats", {
  scryfallId: "22222222-2222-4222-8222-222222222222",
  manaCost: "{1}{B}{B}",
  cmc: 3,
  typeLine: "Creature — Rat",
  oracleText: "A deck can have any number of cards named Relentless Rats.",
  power: "2",
  toughness: "2",
  colorIdentity: ["B"],
  isGameChanger: true,
  price: 0.5,
  imageUri: "https://cards.scryfall.io/large/front/2/2/rats.jpg",
  artCropUri: "https://cards.scryfall.io/art_crop/front/2/2/rats.jpg",
  category: "winCondition",
  quantity: 7,
  notes: "Cut two if the curve is too high",
  printingSource: "owned",
  zone: "maybeboard",
});
/** Saved without a picture, as a list created through the API can be. */
const PLAIN = deckCard("Arcane Signet", {
  scryfallId: "33333333-3333-4333-8333-333333333333",
  category: "ramp",
});

/** What a row holds, whatever id the database gave it. */
function contentOf(row: FakeDeckCard): FakeDeckCard {
  return { ...row, id: "any" };
}

/** The stored rows, by name: the database promises no order. */
function storedRows(): readonly FakeDeckCard[] {
  return deckCardsDb
    .cards()
    .map(contentOf)
    .toSorted((a, b) => a.name.localeCompare(b.name));
}

/** The note of a card on screen; undefined once the card has left. */
function shownNote(name: string): string | null | undefined {
  return store().decks[CARDS_DECK.id]?.cards.find((card) => card.name === name)
    ?.notes;
}

beforeEach(async () => {
  mockAuth.mockReset();
  mockAuth.mockResolvedValue({ user: { id: CARDS_DECK.userId } });
  vi.stubGlobal("fetch", vi.fn(serveDeckRoutes));
  deckCardsDb.reset([RING, RATS, PLAIN]);
  useDeckStore.setState(useDeckStore.getInitialState(), true);
  await store().setActiveDeck(CARDS_DECK.id);
  toasts.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const ALL_ROWS = [PLAIN, RATS, RING].map(contentOf);

describe("undoing the removal of one card", () => {
  it.each([
    ["a card with a note", RING],
    ["a Considering card with its category and copies", RATS],
    ["a card saved without a picture", PLAIN],
  ])("stores %s exactly as it was", async (_case, row) => {
    await store().removeCard(row.id);
    expect(storedRows()).toHaveLength(2);

    await store().undo();

    expect(storedRows()).toEqual(ALL_ROWS);
    expect(recordedToasts(toasts)).toEqual([["info", "↩ Undo applied"]]);
  });

  it("shows the note after a reload", async () => {
    await store().removeCard(RING.id);
    await store().undo();

    await store().reloadActiveDeck();

    expect(shownNote("Sol Ring")).toBe(RING.notes);
  });

  it("says so when the server refuses, and restores the note on the next try", async () => {
    await store().removeCard(RING.id);
    deckCardsDb.failNextCardWrite();

    await store().undo();

    expect(shownNote("Sol Ring")).toBeUndefined();
    expect(recordedToasts(toasts)).toEqual([
      ["error", "Could not undo card removal. Please retry."],
    ]);

    await store().undo();
    expect(storedRows()).toEqual(ALL_ROWS);
  });
});

describe("undoing the removal of several cards", () => {
  it("stores every card exactly as it was", async () => {
    await store().bulkRemoveCards([RING.id, RATS.id, PLAIN.id]);
    expect(storedRows()).toEqual([]);

    await store().undo();

    expect(storedRows()).toEqual(ALL_ROWS);
    expect(recordedToasts(toasts)).toEqual([["info", "↩ Undo applied"]]);
  });
});

describe("undoing a removal in the guest deck", () => {
  it("keeps the note in this browser and sends no request", async () => {
    const guest = {
      ...createGuestDeck(),
      cards: [aDeckCard({ id: "ring", name: "Sol Ring", notes: RING.notes })],
    };
    useDeckStore.setState({
      decks: { [GUEST_DECK_ID]: guest },
      activeDeckId: GUEST_DECK_ID,
    });
    vi.mocked(fetch).mockClear();

    await store().removeCard("ring");
    await store().undo();

    expect(loadGuestDeck()?.cards.map((card) => card.notes)).toEqual([
      RING.notes,
    ]);
    expect(fetch).not.toHaveBeenCalled();
  });
});
