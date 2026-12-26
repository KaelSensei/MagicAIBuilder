/**
 * Opening a sample deck (I-39 requirements 1.2, 4.2 and 4.3): a guest gets it
 * as the guest deck and keeps the one they had, a signed-in player gets a new
 * account deck.
 *
 * Sociable: the deck store, the browser storage and the lookups are real; MSW
 * stands for Scryfall and the deck API.
 */
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { countDeckCards } from "@/lib/deck/deck-size";
import {
  createGuestDeck,
  GUEST_DECK_ID,
  loadGuestDeck,
  saveGuestDeck,
} from "@/lib/deck/guest-deck";
import { readDecksAside } from "@/lib/deck/guest-decks-aside";
import { useDeckStore } from "@/lib/deck/store";
import { CALLING_ALL_ANGELS } from "@/lib/precon/foundations-commander/calling-all-angels";
import { aDeckCard } from "@/test/builders/card";
import { setupMsw } from "@/test/msw";
import { sampleCards } from "@/test/sample-cards";
import { bringBackDeckAside, openSampleDeck } from "./open-sample-deck";

const WORDS = {
  name: "Calling All Angels (sample)",
  description: "Sample deck.",
  tag: "sample",
};
const GUEST = {
  id: "calling-all-angels",
  isSignedIn: false,
  words: WORDS,
} as const;

const cards = sampleCards(CALLING_ALL_ANGELS);
let lookups = 0;
let posted: unknown[] = [];

const server = setupMsw(
  http.post("https://api.scryfall.com/cards/collection", () => {
    lookups += 1;
    return HttpResponse.json({ object: "list", not_found: [], data: cards });
  }),
  http.post("/api/decks", async ({ request }) => {
    posted.push(await request.json());
    return HttpResponse.json({ id: "deck-9", name: WORDS.name });
  })
);

/** The guest's own deck, with one card in it. */
function keepOwnDeck(): void {
  saveGuestDeck({
    ...createGuestDeck(),
    name: "My brew",
    cards: [aDeckCard({ name: "Island" })],
    createdAt: new Date("2026-12-01T10:00:00.000Z"),
  });
}

beforeEach(() => {
  lookups = 0;
  posted = [];
  localStorage.clear();
  useDeckStore.setState(useDeckStore.getInitialState(), true);
});
afterEach(() => vi.restoreAllMocks());

describe("a guest opens a sample", () => {
  it("gets its 100 cards as the guest deck, for one card request", async () => {
    const outcome = await openSampleDeck(GUEST);

    expect(outcome).toEqual({
      kind: "opened",
      deckId: GUEST_DECK_ID,
      setAside: null,
    });
    const kept = loadGuestDeck();
    expect(kept?.name).toBe("Calling All Angels (sample)");
    expect(kept && countDeckCards(kept)).toBe(100);
    expect(useDeckStore.getState().decks[GUEST_DECK_ID]?.commander?.name).toBe(
      "Giada, Font of Hope"
    );
    expect(lookups).toBe(1);
    expect(posted).toEqual([]);
  });

  it("keeps the deck they had, and brings it back with its cards", async () => {
    keepOwnDeck();

    const outcome = await openSampleDeck(GUEST);

    expect(outcome).toMatchObject({ kind: "opened", setAside: "My brew" });
    const [aside] = readDecksAside();
    expect(aside?.cards.map(({ name }) => name)).toEqual(["Island"]);

    expect(aside && bringBackDeckAside(aside)).toBe(true);
    expect(loadGuestDeck()?.name).toBe("My brew");
    expect(readDecksAside().map(({ name }) => name)).toEqual([
      "Calling All Angels (sample)",
    ]);
  });

  it("changes nothing when the browser cannot keep the deck they had", async () => {
    keepOwnDeck();
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });

    expect(await openSampleDeck(GUEST)).toEqual({ kind: "notKept" });
    expect(loadGuestDeck()?.name).toBe("My brew");
  });

  it("changes nothing when the cards cannot be read", async () => {
    keepOwnDeck();
    server.use(
      http.post("https://api.scryfall.com/cards/collection", () =>
        HttpResponse.json({ object: "list", not_found: [], data: [] })
      )
    );

    expect(await openSampleDeck(GUEST)).toEqual({ kind: "failed" });
    expect(loadGuestDeck()?.name).toBe("My brew");
    expect(readDecksAside()).toEqual([]);
  });
});

describe("a guest whose browser blocks storage", () => {
  it("still sees the sample when the builder opens the guest deck", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });

    expect(await openSampleDeck(GUEST)).toMatchObject({ kind: "opened" });
    await useDeckStore.getState().setActiveDeck(GUEST_DECK_ID);

    expect(useDeckStore.getState().decks[GUEST_DECK_ID]?.name).toBe(WORDS.name);
  });
});

describe("a signed-in player opens a sample", () => {
  it("gets a new deck of 100 cards, and the browser's guest deck stays", async () => {
    keepOwnDeck();

    const outcome = await openSampleDeck({ ...GUEST, isSignedIn: true });

    expect(outcome).toEqual({
      kind: "opened",
      deckId: "deck-9",
      setAside: null,
    });
    expect(loadGuestDeck()?.name).toBe("My brew");
    expect(posted).toHaveLength(1);
    expect(posted[0]).toMatchObject({
      name: "Calling All Angels (sample)",
      description: "Sample deck.",
      tags: ["sample"],
      commanderName: "Giada, Font of Hope",
    });
    expect(posted[0]).toHaveProperty("cards.length", cards.length);
  });

  it("is told when the account refuses the deck", async () => {
    server.use(
      http.post("/api/decks", () => HttpResponse.json({}, { status: 500 }))
    );

    expect(await openSampleDeck({ ...GUEST, isSignedIn: true })).toEqual({
      kind: "failed",
    });
  });
});
