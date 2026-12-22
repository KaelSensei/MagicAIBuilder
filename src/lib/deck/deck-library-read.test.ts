import { describe, expect, it } from "vitest";
import { DECK_LISTING_MAX_PAGE_SIZE } from "./deck-listing-page-size";
import { readDeckLibrary, type DeckListingPage } from "./deck-library-read";

interface ListedDeck {
  readonly id: string;
}

/** `count` decks, `deck-1` first: the order the listing answers them in. */
function decksUpTo(count: number): readonly ListedDeck[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `deck-${index + 1}`,
  }));
}

/** The page of `library` that `GET /api/decks` answers. */
function pageOf(
  library: readonly ListedDeck[],
  page: number
): DeckListingPage<ListedDeck> {
  const start = page * DECK_LISTING_MAX_PAGE_SIZE;
  return {
    decks: library.slice(start, start + DECK_LISTING_MAX_PAGE_SIZE),
    total: library.length,
  };
}

describe("readDeckLibrary", () => {
  it("reads every deck of a library longer than two pages", async () => {
    const library = decksUpTo(123);

    const reading = await readDeckLibrary(async (page) =>
      pageOf(library, page)
    );

    expect(reading).toEqual({ kind: "whole", decks: library });
  });

  it.each([0, 1, 50])("asks once for a library of %i decks", async (count) => {
    const asked: number[] = [];

    const reading = await readDeckLibrary(async (page) => {
      asked.push(page);
      return pageOf(decksUpTo(count), page);
    });

    expect(asked).toEqual([0]);
    expect(reading.decks).toHaveLength(count);
  });

  // The count and the decks come from two queries: a deck created between them
  // is in one only.
  it("takes a single page as the whole library, though its count is one off", async () => {
    const reading = await readDeckLibrary(async (page) => {
      expect(page).toBe(0);
      return { decks: decksUpTo(3), total: 2 };
    });

    expect(reading).toEqual({ kind: "whole", decks: decksUpTo(3) });
  });

  it("keeps the decks that came back when a later page fails, and says how many the player owns", async () => {
    const library = decksUpTo(123);
    const refusal = new Error("[fetchDecks] HTTP 500");

    const reading = await readDeckLibrary(async (page) => {
      if (page === 1) throw refusal;
      return pageOf(library, page);
    });

    expect(reading).toEqual({
      kind: "partial",
      decks: [...library.slice(0, 50), ...library.slice(100)],
      total: 123,
      error: refusal,
    });
  });

  // Pages are cut by position, so an edit made while they are read (another
  // tab, another device) moves a deck to the front and shifts the others.
  it("reads the library again when a deck moved to the front between two pages", async () => {
    const before = decksUpTo(60);
    const after = [{ id: "deck-60" }, ...decksUpTo(59)];
    const answers = [
      pageOf(before, 0),
      pageOf(after, 1),
      pageOf(after, 0),
      pageOf(after, 1),
    ];

    const reading = await readDeckLibrary(
      async () => answers.shift() ?? never()
    );

    expect(reading).toEqual({ kind: "whole", decks: after });
  });

  it("reads the library again when a deck was deleted between two pages", async () => {
    const before = decksUpTo(60);
    const after = before.slice(1);
    const answers = [
      pageOf(before, 0),
      pageOf(after, 1),
      pageOf(after, 0),
      pageOf(after, 1),
    ];

    const reading = await readDeckLibrary(
      async () => answers.shift() ?? never()
    );

    expect(reading).toEqual({ kind: "whole", decks: after });
  });

  it("stops after a second reading that moved as well, and answers it as partial", async () => {
    const shifted = [{ id: "deck-60" }, ...decksUpTo(59)];
    const answers = [
      pageOf(decksUpTo(60), 0),
      pageOf(shifted, 1),
      pageOf(decksUpTo(60), 0),
      pageOf(shifted, 1),
    ];

    const reading = await readDeckLibrary(
      async () => answers.shift() ?? never()
    );

    expect(reading).toEqual({
      kind: "partial",
      decks: decksUpTo(59),
      total: 60,
      error: new Error("The deck list changed while it was read"),
    });
  });
});

/** Fails the test that asks for more pages than it serves. */
function never(): never {
  throw new Error("No more pages were expected");
}
