/**
 * The guest decks this browser keeps beside the open one, so opening another
 * never loses a guest's cards.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { createGuestDeck } from "./guest-deck";
import {
  forgetDeckAside,
  readDecksAside,
  setDeckAside,
} from "./guest-decks-aside";
import type { Deck } from "./types";

function guestDeck(name: string, createdAt: string): Deck {
  return {
    ...createGuestDeck(),
    name,
    cards: [aDeckCard({ name: "Island" })],
    createdAt: new Date(createdAt),
  };
}

const MINE = guestDeck("Mine", "2026-12-01T10:00:00.000Z");
const OTHER = guestDeck("Other", "2026-12-02T10:00:00.000Z");

const KEY = "magic-ai-builder:guest-decks-aside:v1";

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("guest decks set aside", () => {
  it("gives back every deck with its cards, oldest first", () => {
    expect(setDeckAside(MINE)).toBe(true);
    expect(setDeckAside(OTHER)).toBe(true);

    expect(readDecksAside()).toEqual([MINE, OTHER]);
  });

  it("keeps one copy of a deck set aside twice, the latest", () => {
    setDeckAside(MINE);
    setDeckAside({ ...MINE, name: "Mine, renamed" });

    expect(readDecksAside().map(({ name }) => name)).toEqual(["Mine, renamed"]);
  });

  it("forgets one deck and keeps the others", () => {
    setDeckAside(MINE);
    setDeckAside(OTHER);

    forgetDeckAside(MINE);

    expect(readDecksAside()).toEqual([OTHER]);
  });

  it("says when the browser refuses to keep the deck", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });

    expect(setDeckAside(MINE)).toBe(false);
  });

  it("keeps an entry this version cannot read, as it was", () => {
    const unreadable = ['{"id":"guest","schema":2}', { schema: 3 }];
    localStorage.setItem(KEY, JSON.stringify(unreadable));

    setDeckAside(MINE);
    setDeckAside(OTHER);
    forgetDeckAside(MINE);
    expect(readDecksAside()).toEqual([OTHER]);
    forgetDeckAside(OTHER);

    expect(JSON.parse(localStorage.getItem(KEY) ?? "null")).toEqual(unreadable);
  });

  it("refuses to write over a value it cannot read", () => {
    localStorage.setItem("magic-ai-builder:guest-decks-aside:v1", "{broken");

    expect(readDecksAside()).toEqual([]);
    expect(setDeckAside(MINE)).toBe(false);
    expect(localStorage.getItem("magic-ai-builder:guest-decks-aside:v1")).toBe(
      "{broken"
    );
  });
});
