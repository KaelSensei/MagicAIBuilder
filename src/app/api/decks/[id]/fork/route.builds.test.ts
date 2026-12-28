// @vitest-environment node
/**
 * Forking a public deck on the build being read (I-55 9.5): what the copy holds, whom it credits,
 * and what a build that is not shown answers. The main build's fork is in `route.test.ts`.
 *
 * The database is a stub that holds one public deck and applies the filters each query names.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  deck: vi.fn(),
  create: vi.fn(),
  builds: vi.fn(),
}));
vi.mock(import("@/lib/auth/config"), () => ({
  auth: vi.fn().mockResolvedValue({ user: { id: "forker-1" } }),
}));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const { anyAccount } = await import("@/test/any-account");
  return stubPrisma(await importOriginal(), {
    user: { findUnique: anyAccount },
    deck: { findUnique: db.deck, create: db.create },
    deckBuild: { findMany: db.builds },
  });
});

import {
  findManyBuilds,
  rowMatches,
  storedBuildRow,
} from "@/lib/deck/builds/testing/shown-build-rows";
import type { BuildVisibility } from "@/lib/deck/builds/build-visibility";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { POST } from "./route";

type Row = Readonly<Record<string, unknown>>;

const aCommander = (name: string) =>
  newDeckCard(name, {
    isCommander: true,
    category: "commander",
    typeLine: "Legendary Creature",
  });
const ATRAXA = aCommander("Atraxa, Praetors' Voice");
const KINNAN = aCommander("Kinnan, Bonder Prodigy");
const FOREST = newDeckCard("Forest", {
  quantity: 6,
  printingSource: "collection",
});
const REMORA = newDeckCard("Mystic Remora");
const MAIN = [ATRAXA, FOREST];

const DECK: Row = {
  id: "deck-1",
  name: "Atraxa counters",
  description: "Proliferate everything.",
  format: "commander",
  targetBracket: 4,
  commanderId: ATRAXA.scryfallId,
  commanderName: ATRAXA.name,
  partnerId: null,
  companionId: null,
  pairingType: "none",
  isPublic: true,
  moderationState: "visible",
  user: { id: "owner-1", name: "Deck Owner", moderationState: "visible" },
  cards: MAIN,
};

const aBuild = (
  slug: string,
  visibility: BuildVisibility,
  wanted: NewDeckCard[]
) =>
  storedBuildRow({
    slug,
    name: slug,
    visibility,
    main: MAIN,
    wanted,
    ...(slug === "table-b2" && { targetBracket: 2 }),
  });

let builds: ReturnType<typeof aBuild>[];
let deck: Row;

beforeEach(() => {
  db.create.mockReset();
  db.builds.mockClear();
  db.create.mockImplementation(async ({ data }: { data: Row }) => ({
    id: "fork-1",
    ...data,
  }));
  deck = DECK;
  builds = [
    aBuild("table-b2", "withDeck", [
      KINNAN,
      { ...FOREST, quantity: 4 },
      REMORA,
    ]),
    aBuild("budget", "withDeck", [ATRAXA, REMORA]),
    aBuild("secret", "private", [ATRAXA, REMORA]),
  ];
  db.deck.mockImplementation(async ({ where }: { where: Row }) =>
    rowMatches(deck, where) ? deck : null
  );
  db.builds.mockImplementation(findManyBuilds(() => ({ deck, builds })));
});

const fork = (body?: unknown) =>
  POST(
    new Request("http://localhost/api/decks/deck-1/fork", {
      method: "POST",
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: "deck-1" }) }
  );
/** What the fork stored, its cards as rows. */
const stored = () => {
  const { data } = db.create.mock.calls[0][0];
  return { ...data, cards: data.cards.create };
};

describe("forking the build being read", () => {
  it("makes its resolved list the copy's main build, credited to the deck and the build", async () => {
    const response = await fork({ build: "table-b2" });

    expect(response.status).toBe(201);
    const copy = stored();
    expect(
      copy.cards.map(({ name, quantity }: NewDeckCard) => [name, quantity])
    ).toEqual([
      ["Kinnan, Bonder Prodigy", 1],
      ["Forest", 4],
      ["Mystic Remora", 1],
    ]);
    expect(copy).toMatchObject({
      name: "Atraxa counters (Fork)",
      description: "Proliferate everything.",
      targetBracket: 2,
      commanderId: KINNAN.scryfallId,
      commanderName: KINNAN.name,
      forkedFromDeckId: "deck-1",
      forkedFromDeckName: "Atraxa counters",
      forkedFromUserName: "Deck Owner",
      forkedBuild: { create: { buildId: "id-of-table-b2" } },
      isPublic: false,
    });
    // How the owner came to a printing may tell what they own.
    expect(JSON.stringify(copy)).not.toContain('"collection"');
  });

  it("takes the deck's bracket for a build without one, and its commander for the same one", async () => {
    await fork({ build: "budget" });

    expect(stored()).toMatchObject({
      targetBracket: 4,
      commanderName: ATRAXA.name,
    });
  });

  it.each([
    ["hidden in the meantime", "secret"],
    ["deleted, or never there", "no-such"],
  ])(
    "copies nothing of a build %s, and says so alike",
    async (_what, build) => {
      const response = await fork({ build });

      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({
        error: "This build is not shown",
        reason: "build-not-shown",
      });
      expect(db.create).not.toHaveBeenCalled();
    }
  );

  it("copies nothing of a build deleted while the copy was made", async () => {
    db.create.mockRejectedValue(
      Object.assign(new Error("Foreign key"), { code: "P2003" })
    );

    expect((await fork({ build: "table-b2" })).status).toBe(409);
  });

  it("does not take a missing row of the main build's fork for a hidden build", async () => {
    db.create.mockRejectedValue(
      Object.assign(new Error("Foreign key"), { code: "P2003" })
    );

    expect((await fork()).status).toBe(500);
  });

  it.each([
    ["private", { isPublic: false }],
    ["hidden by a moderator", { moderationState: "hidden" }],
  ])("finds no build of a deck that is %s", async (_what, change) => {
    deck = { ...DECK, ...change };

    const response = await fork({ build: "table-b2" });

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Public deck not found" });
  });

  it("refuses an address no build can have", async () => {
    expect((await fork({ build: "Table B2\u0000" })).status).toBe(400);
    expect((await fork({ build: "" })).status).toBe(400);
  });

  it("reads no build to fork the main build, and credits none", async () => {
    expect((await fork({ printings: "source" })).status).toBe(201);

    expect(db.builds).not.toHaveBeenCalled();
    expect(stored()).not.toHaveProperty("forkedBuild");
    expect(stored().commanderName).toBe(ATRAXA.name);
  });
});
