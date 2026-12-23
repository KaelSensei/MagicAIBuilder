import { describe, expect, it, vi, beforeEach } from "vitest";
import {
  filterDecksByQuery,
  formatDecksSort,
  getStoredDecksSort,
  getStoredDecksViewMode,
  sortDecks,
  storeDecksSort,
  storeDecksViewMode,
} from "./deck-listing";
import type { Deck } from "./types";
import { aDeck } from "@/test/builders/deck";

const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => {
      store[key] = value;
    },
    clear: () => {
      store = {};
    },
  };
})();

function makeDeck(partial: Partial<Deck>): Deck {
  const now = new Date("2026-03-30T12:00:00.000Z");
  return aDeck({
    id: "d1",
    name: "Deck",
    createdAt: now,
    updatedAt: now,
    ...partial,
  });
}

describe("deck listing preferences", () => {
  beforeEach(() => {
    localStorageMock.clear();
    Object.defineProperty(globalThis, "localStorage", {
      value: localStorageMock,
      writable: true,
      configurable: true,
    });
    vi.restoreAllMocks();
  });

  it("returns null when nothing stored", () => {
    expect(getStoredDecksViewMode()).toBeNull();
  });

  it("stores and reads back valid mode", () => {
    storeDecksViewMode("list");
    expect(getStoredDecksViewMode()).toBe("list");
  });

  it("ignores invalid stored value", () => {
    localStorage.setItem("mab-decks-view-mode", "table");
    expect(getStoredDecksViewMode()).toBeNull();
  });

  it("reads back the sort the player chose last", () => {
    storeDecksSort({ key: "name", dir: "asc" });

    expect(getStoredDecksSort()).toEqual({ key: "name", dir: "asc" });
  });

  it.each(["price:asc", "name:up", "name", "", "name:asc:desc"])(
    "ignores the stored sort %j, which My Decks does not offer",
    (stored) => {
      localStorage.setItem("mab-decks-sort", stored);

      expect(getStoredDecksSort()).toBeNull();
    }
  );

  it.each([
    "updatedAt:desc",
    "updatedAt:asc",
    "name:desc",
    "bracket:asc",
    "bracket:desc",
  ])("reads back the stored sort %j", (stored) => {
    localStorage.setItem("mab-decks-sort", stored);

    const sort = getStoredDecksSort();

    expect(sort && formatDecksSort(sort)).toBe(stored);
  });

  // A browser that blocks site data throws on any use of localStorage.
  it("remembers no sort, and fails nothing, when the browser blocks storage", () => {
    Object.defineProperty(globalThis, "localStorage", {
      get: () => {
        throw new DOMException("The operation is insecure.", "SecurityError");
      },
      configurable: true,
    });

    expect(() => storeDecksSort({ key: "name", dir: "asc" })).not.toThrow();
    expect(getStoredDecksSort()).toBeNull();
  });
});

describe("filterDecksByQuery", () => {
  const decks = [
    { id: "a", name: "Direction B", commander: { name: "Atraxa, Grand Unifier" }, partner: null },
    { id: "b", name: "Lands", commander: null, partner: null },
  ] as const;

  it("returns every deck when the query is blank", () => {
    expect(filterDecksByQuery(decks, "  ")).toEqual(decks);
  });

  it("matches a deck name or a commander name", () => {
    expect(filterDecksByQuery(decks, "atraxa").map((deck) => deck.id)).toEqual(["a"]);
    expect(filterDecksByQuery(decks, "lands").map((deck) => deck.id)).toEqual(["b"]);
  });
});

describe("sortDecks", () => {
  it("sorts by updatedAt desc", () => {
    const a = makeDeck({ id: "a", name: "A", updatedAt: new Date("2026-03-30T10:00:00.000Z") });
    const b = makeDeck({ id: "b", name: "B", updatedAt: new Date("2026-03-30T11:00:00.000Z") });
    const result = sortDecks([a, b], "updatedAt", "desc");
    expect(result.map((d) => d.id)).toEqual(["b", "a"]);
  });

  it("sorts by name asc", () => {
    const a = makeDeck({ id: "a", name: "Zoo" });
    const b = makeDeck({ id: "b", name: "Alpha" });
    const result = sortDecks([a, b], "name", "asc");
    expect(result.map((d) => d.id)).toEqual(["b", "a"]);
  });

  it("sorts by bracket asc (manual overrides target)", () => {
    const a = makeDeck({ id: "a", name: "A" });
    const b = makeDeck({ id: "b", name: "B" });
    const c = makeDeck({ id: "c", name: "C" });
    a.targetBracket = 3;
    b.targetBracket = 2;
    c.targetBracket = 4;
    c.manualBracket = 1;

    const result = sortDecks([a, b, c], "bracket", "asc");
    expect(result.map((d) => d.id)).toEqual(["c", "b", "a"]);
  });

  // Brackets are Commander's (https://magic.wizards.com/en/formats/commander, read 2026-12-23):
  // the target every deck is stored with places no other format's deck.
  it("puts a deck without brackets below every bracket", () => {
    const modern = aDeck({ id: "modern", format: "modern", targetBracket: 5 });
    const low = aDeck({ id: "low", targetBracket: 1 });
    const high = aDeck({ id: "high", targetBracket: 4 });

    const inOrder = (dir: "asc" | "desc") =>
      sortDecks([high, modern, low], "bracket", dir).map((deck) => deck.id);

    expect(inOrder("asc")).toEqual(["modern", "low", "high"]);
    expect(inOrder("desc")).toEqual(["high", "low", "modern"]);
  });
});

