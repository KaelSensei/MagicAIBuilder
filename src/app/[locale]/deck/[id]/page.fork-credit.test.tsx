/**
 * Pins, at the page boundary, whom the public page of a copied deck credits
 * (I-36 requirement 6.3): the original as it stands today, with a link, while
 * it is public; the names stored with the copy, without a link, otherwise.
 *
 * The database is a stub that holds the copy and answers for its original by
 * the query's own `where`. The test reads what the page hands its view
 * (`@/test/page-tree`); the credit's wording and link are pinned by
 * `PublicDeckActions.test.tsx`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PublicDeckView } from "@/components/profile/PublicDeckView";
import { logger } from "@/lib/logger";
import { propsHandedTo } from "@/test/page-tree";

const { mockAuth, mockFindUnique, mockFindFirst } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  mockFindUnique: vi.fn(),
  mockFindFirst: vi.fn(),
}));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    deckBuild: { findMany: async () => [] },
    deck: {
      findUnique: mockFindUnique,
      findFirst: mockFindFirst,
      findMany: async () => [],
      count: async () => 0,
    },
  });
});
vi.mock(import("@/lib/auth/config"), () => ({ auth: mockAuth }));

import PublicDeckPage from "./page";

/** A public deck copied from "Turbo Naus", as the copy stored it. */
const COPY = {
  id: "copy-1",
  userId: "user-2",
  isPublic: true,
  shareEnabled: false,
  name: "Tymna Kraum Turbo",
  description: null,
  format: "commander",
  targetBracket: 4,
  isAIGenerated: false,
  seekingFeedback: false,
  feedbackQuestion: null,
  forkedFromDeckId: "original-1",
  forkedFromDeckName: "Turbo Naus (old name)",
  forkedFromUserName: "Alex (old name)",
  createdAt: new Date("2026-03-03T09:00:00.000Z"),
  updatedAt: new Date("2026-11-19T12:00:00.000Z"),
  cards: [],
  user: null,
};

/** The original under its names of today. */
const ORIGINAL = {
  id: "original-1",
  isPublic: true,
  name: "Turbo Naus",
  user: { name: "Alex", username: "alex" },
};

interface DeckQuery {
  readonly where: { readonly id: string; readonly isPublic?: boolean };
}

/** Puts the original in the database, or nothing for a deleted one. */
function storeOriginal(original: typeof ORIGINAL | null) {
  mockFindFirst.mockImplementation(({ where }: DeckQuery) =>
    Promise.resolve(
      original?.id === where.id && original.isPublic === where.isPublic
        ? original
        : null
    )
  );
}

/** Whom the page of the stored copy credits. */
async function creditShown() {
  const tree = await PublicDeckPage({
    params: Promise.resolve({ locale: "en", id: COPY.id }),
  });
  return propsHandedTo(tree, PublicDeckView)?.forkCredit;
}

beforeEach(() => {
  mockAuth.mockResolvedValue(null);
  mockFindUnique.mockResolvedValue(COPY);
});

afterEach(() => {
  mockFindUnique.mockReset();
  mockFindFirst.mockReset();
  vi.restoreAllMocks();
});

describe("the original a copied deck's page credits", () => {
  it("is named as it stands today and linked while it is public", async () => {
    storeOriginal(ORIGINAL);

    expect(await creditShown()).toEqual({
      name: "Turbo Naus",
      author: "Alex",
      linkedDeckId: "original-1",
    });
  });

  it.each([
    ["private", { ...ORIGINAL, isPublic: false }],
    ["deleted", null],
  ])(
    "keeps its stored names without a link once it is %s",
    async (_state, original) => {
      storeOriginal(original);

      expect(await creditShown()).toEqual({
        name: "Turbo Naus (old name)",
        author: "Alex (old name)",
        linkedDeckId: null,
      });
    }
  );

  // I-38 slice 9: a copy must not go on naming what a moderator hid.
  it("is nobody once a moderator hid it", async () => {
    mockFindFirst.mockImplementation(({ where }: DeckQuery) =>
      Promise.resolve("isPublic" in where ? null : { id: ORIGINAL.id })
    );

    expect(await creditShown()).toBeNull();
  });

  it("keeps its stored names without a link, and the page still opens, when it cannot be read", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    mockFindFirst.mockRejectedValue(new Error("DB connection lost"));

    expect(await creditShown()).toEqual({
      name: "Turbo Naus (old name)",
      author: "Alex (old name)",
      linkedDeckId: null,
    });
  });

  it("is nobody for a deck that is not a copy", async () => {
    mockFindUnique.mockResolvedValue({
      ...COPY,
      forkedFromDeckId: null,
      forkedFromDeckName: null,
      forkedFromUserName: null,
    });

    expect(await creditShown()).toBeNull();
    expect(mockFindFirst).not.toHaveBeenCalled();
  });
});
