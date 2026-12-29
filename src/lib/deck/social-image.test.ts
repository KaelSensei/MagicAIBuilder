import { beforeEach, describe, expect, it, vi } from "vitest";

const mockDeckFindFirst = vi.hoisted(() => vi.fn());

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    deck: { findFirst: mockDeckFindFirst },
  });
});

import { DECK_IMAGE_SELECT, loadPublicDeckImage } from "./social-image";

/**
 * The data behind `/og/deck/{id}`.
 *
 * The image route answers anyone, signed out, with no rate limit, so what it
 * reads is what it can leak. These tests pin the two guarantees: the query
 * itself refuses private decks, and it reads only the columns the image prints.
 */

/** Columns a public surface must never read (I-36 requirement 1.4, plus secrets). */
const PRIVATE_COLUMNS = [
  "notes",
  "folderId",
  "budget",
  "shareToken",
  "shareEnabled",
  "manualBracket",
  "userId",
  "email",
  "description",
  // A fork's own copies of its original's names outlive that deck's visibility.
  "forkedFromDeckName",
  "forkedFromUserName",
  // Stored with no date, so the image has no price it could date.
  "price",
] as const;

function card(
  overrides: Partial<{
    name: string;
    quantity: number;
    colorIdentity: string[];
    isCommander: boolean;
    isPartner: boolean;
  }>
) {
  return {
    name: "Sol Ring",
    quantity: 1,
    colorIdentity: [],
    isCommander: false,
    isPartner: false,
    ...overrides,
  };
}

const PARTNER_DECK_ROW = {
  name: "Tymna Kraum Turbo",
  format: "commander",
  targetBracket: 4,
  forkedFromDeckId: null,
  user: { name: "Kael", username: "kael" },
  cards: [
    card({
      name: "Kraum, Ludevic's Opus",
      colorIdentity: ["U", "R"],
      isCommander: true,
      isPartner: true,
    }),
    card({ name: "Sol Ring" }),
    card({ name: "Island", quantity: 30, colorIdentity: ["U"] }),
    card({
      name: "Tymna the Weaver",
      colorIdentity: ["W", "B"],
      isCommander: true,
    }),
  ],
};

/** The deck {@link FORK_ROW} was forked from, as the database holds it. */
const ORIGINAL = {
  isPublic: true,
  name: "Turbo Naus",
  user: { name: "Alex", username: "alex" },
};

const FORK_ROW = { ...PARTNER_DECK_ROW, forkedFromDeckId: "original-1" };

interface DeckQuery {
  readonly where: { readonly id: string; readonly isPublic?: boolean };
}

/**
 * Stores a public fork, "fork-1", and its original, if it still exists. Reads
 * answer as the database does: every `where` column must match the row.
 */
function storeFork(
  original:
    | (Readonly<Omit<typeof ORIGINAL, "user">> & {
        readonly user: typeof ORIGINAL.user | null;
      })
    | null
): void {
  const rows = new Map<string, { readonly isPublic: boolean } | null>([
    ["fork-1", { ...FORK_ROW, isPublic: true }],
    ["original-1", original],
  ]);
  mockDeckFindFirst.mockImplementation(async ({ where }: DeckQuery) => {
    const row = rows.get(where.id) ?? null;
    const hidden =
      where.isPublic !== undefined && where.isPublic !== row?.isPublic;
    return hidden ? null : row;
  });
}

beforeEach(() => {
  mockDeckFindFirst.mockReset();
});

describe("loadPublicDeckImage", () => {
  it("asks the database for a public deck only", async () => {
    mockDeckFindFirst.mockResolvedValue(null);

    await loadPublicDeckImage("deck-1");

    expect(mockDeckFindFirst).toHaveBeenCalledWith({
      where: { id: "deck-1", isPublic: true, moderationState: "visible" },
      select: DECK_IMAGE_SELECT,
    });
  });

  it("returns null when the deck is private or does not exist", async () => {
    // A private deck and a missing one are the same answer: the `isPublic`
    // filter in the query returns no row for either.
    mockDeckFindFirst.mockResolvedValue(null);

    expect(await loadPublicDeckImage("private-deck")).toBeNull();
  });

  it("skips the query for an id no deck can have", async () => {
    expect(await loadPublicDeckImage("x".repeat(51))).toBeNull();
    expect(await loadPublicDeckImage("")).toBeNull();
    expect(mockDeckFindFirst).not.toHaveBeenCalled();
  });

  it("projects the name, commanders, colour identity, card count, author and target bracket", async () => {
    mockDeckFindFirst.mockResolvedValue(PARTNER_DECK_ROW);

    expect(await loadPublicDeckImage("deck-1")).toEqual({
      name: "Tymna Kraum Turbo",
      commanders: ["Tymna the Weaver", "Kraum, Ludevic's Opus"],
      colorIdentity: ["W", "U", "B", "R"],
      cardCount: 33,
      author: "Kael",
      targetBracket: 4,
      forkedFrom: null,
    });
  });

  it("asks nothing more of the database for a deck that is not a fork", async () => {
    mockDeckFindFirst.mockResolvedValue(PARTNER_DECK_ROW);

    await loadPublicDeckImage("deck-1");

    expect(mockDeckFindFirst).toHaveBeenCalledTimes(1);
  });

  it("falls back to the username when the author has no display name", async () => {
    mockDeckFindFirst.mockResolvedValue({
      ...PARTNER_DECK_ROW,
      user: { name: null, username: "kael" },
    });

    expect((await loadPublicDeckImage("deck-1"))?.author).toBe("kael");
  });

  it("prints no author when the deck has none", async () => {
    mockDeckFindFirst.mockResolvedValue({ ...PARTNER_DECK_ROW, user: null });

    expect((await loadPublicDeckImage("deck-1"))?.author).toBeNull();
  });

  it("takes the colour identity from the cards when the deck has no commander", async () => {
    mockDeckFindFirst.mockResolvedValue({
      ...PARTNER_DECK_ROW,
      name: "Pauper Elves",
      user: null,
      cards: [
        card({ name: "Llanowar Elves", quantity: 4, colorIdentity: ["G"] }),
        card({ name: "Lightning Bolt", quantity: 4, colorIdentity: ["R"] }),
      ],
    });

    expect(await loadPublicDeckImage("deck-1")).toMatchObject({
      commanders: [],
      colorIdentity: ["R", "G"],
      cardCount: 8,
    });
  });

  it("drops colour codes that are not mana colours", async () => {
    mockDeckFindFirst.mockResolvedValue({
      ...PARTNER_DECK_ROW,
      cards: [
        card({
          name: "Odd",
          colorIdentity: ["G", "<b>", "W"],
          isCommander: true,
        }),
      ],
    });

    expect((await loadPublicDeckImage("deck-1"))?.colorIdentity).toEqual([
      "W",
      "G",
    ]);
  });
});

describe("the credit of a forked deck", () => {
  it("names the public original and its author as they are called today", async () => {
    storeFork(ORIGINAL);

    expect((await loadPublicDeckImage("fork-1"))?.forkedFrom).toEqual({
      name: "Turbo Naus",
      author: "Alex",
    });
  });

  it("names no author when the original has none", async () => {
    storeFork({ ...ORIGINAL, user: null });

    expect((await loadPublicDeckImage("fork-1"))?.forkedFrom).toEqual({
      name: "Turbo Naus",
      author: null,
    });
  });

  it.each([
    ["private", { ...ORIGINAL, isPublic: false }],
    ["deleted", null],
  ])(
    "is left out once the original is %s, its name and owner with it",
    async (_state, original) => {
      storeFork(original);

      const image = await loadPublicDeckImage("fork-1");

      expect(image?.name).toBe("Tymna Kraum Turbo");
      expect(image?.forkedFrom).toBeNull();
    }
  );

  it("reads the original's name and its author's public names, nothing else", async () => {
    storeFork(ORIGINAL);

    await loadPublicDeckImage("fork-1");

    expect(mockDeckFindFirst).toHaveBeenLastCalledWith({
      where: {
        id: "original-1",
        isPublic: true,
        moderationState: "visible",
      },
      select: {
        name: true,
        user: {
          select: { name: true, username: true, moderationState: true },
        },
      },
    });
  });

  it("is left out, and the deck still shown, when the original cannot be read", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    mockDeckFindFirst
      .mockResolvedValueOnce(FORK_ROW)
      .mockRejectedValueOnce(new Error("DB connection lost"));

    const image = await loadPublicDeckImage("fork-1");

    expect(image).toMatchObject({ name: FORK_ROW.name, forkedFrom: null });
    expect(logged).toHaveBeenCalledWith(
      "[findPublicForkSource]",
      "Could not read the original of a forked deck",
      expect.any(Error)
    );
    logged.mockRestore();
  });
});

describe("DECK_IMAGE_SELECT", () => {
  it("reads only the fields the image renders", () => {
    expect(DECK_IMAGE_SELECT).toEqual({
      name: true,
      format: true,
      targetBracket: true,
      forkedFromDeckId: true,
      user: {
        select: { name: true, username: true, moderationState: true },
      },
      cards: {
        where: { zone: "main" },
        select: {
          name: true,
          quantity: true,
          colorIdentity: true,
          isCommander: true,
          isPartner: true,
        },
      },
    });
  });

  it.each(PRIVATE_COLUMNS)("never reads %s", (column) => {
    expect(JSON.stringify(DECK_IMAGE_SELECT)).not.toContain(`"${column}"`);
  });
});
