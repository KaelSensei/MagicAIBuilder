// @vitest-environment node
/**
 * What the two public answers of a deck say of its builds (I-55 9.1 to 9.4): the public API's and
 * the share link's, on their real routes. The database is a stub that holds one deck and applies
 * the filters each query names; the same filters run on PostgreSQL in
 * `builds/prisma-shown-builds.prisma.test.ts`.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  deck: vi.fn(),
  source: vi.fn(),
  builds: vi.fn(),
  auth: vi.fn(),
}));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const { anyAccount } = await import("@/test/any-account");
  return stubPrisma(await importOriginal(), {
    user: { findUnique: anyAccount },
    deck: { findUnique: db.deck, findFirst: db.source },
    deckBuild: { findMany: db.builds },
  });
});
vi.mock(import("next/cache"), () => import("@/test/data-cache-stand-in"));
vi.mock(import("@/lib/auth/config"), () => ({ auth: db.auth }));

import { GET as readDeck } from "@/app/api/deck/[id]/route";
import { GET as readShared } from "@/app/api/share/[token]/route";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { PUBLIC_DECK } from "@/lib/community/moderation/public-content";
import { logger } from "@/lib/logger";
import { dataCache } from "@/test/data-cache-stand-in";
import { buildCardOf, changesBetween } from "./builds/build-rows";
import { changeColumns } from "./builds/stored-change";
import { buildAskedFor, creditedBuildOf } from "./deck-on-build";
import { fetchSharedDeckOnBuild } from "./shared-deck-for-request";

type Row = Readonly<Record<string, unknown>>;

const OWNER = "owner-1";
const TOKEN = "abc123def456";
const CREATED = new Date("2026-12-01T10:00:00.000Z");
const MAIN = [
  newDeckCard("Forest", { quantity: 6 }),
  newDeckCard("Rhystic Study"),
];
const CHANGES = changesBetween(
  MAIN.map(buildCardOf),
  [newDeckCard("Forest", { quantity: 6 }), newDeckCard("Mystic Remora")].map(
    buildCardOf
  )
).map(changeColumns);

const aBuild = (slug: string, name: string, visibility: string) => ({
  slug,
  name,
  description: "For the shop",
  targetBracket: 2,
  visibility,
  changes: CHANGES,
});

let deck: Row;
let builds: readonly ReturnType<typeof aBuild>[];

const matches = (row: Row, where: unknown): boolean =>
  Object.entries(where ?? {}).every(([key, value]) => row[key] === value);

beforeEach(() => {
  dataCache.reset();
  deck = {
    id: "deck-1",
    userId: OWNER,
    name: "Atraxa counters",
    format: "commander",
    targetBracket: 4,
    isPublic: true,
    shareEnabled: true,
    shareToken: TOKEN,
    moderationState: "visible",
    forkedFromDeckId: null,
    createdAt: CREATED,
    updatedAt: CREATED,
    user: null,
    cards: MAIN,
  };
  builds = [
    aBuild("table-b2", "Table B2", "withDeck"),
    aBuild("secret-plan", "Secret plan", "private"),
    aBuild("budget", "Budget", "withDeck"),
  ];
  db.auth.mockResolvedValue(null);
  db.deck.mockImplementation(async ({ where }: { where: Row }) =>
    matches(deck, where) ? deck : null
  );
  db.builds.mockImplementation(async ({ where }: { where: Row }) => {
    const { deck: ofDeck, ...ofBuild } = where;
    return matches(deck, ofDeck)
      ? builds
          .filter((build) => matches(build, ofBuild))
          .map((build) => ({ ...build, deck: { cards: MAIN } }))
      : [];
  });
});

const query = (slug?: string) => (slug === undefined ? "" : `?build=${slug}`);
const surfaces = {
  "the public deck": (slug?: string) =>
    readDeck(new Request(`http://localhost/api/deck/deck-1${query(slug)}`), {
      params: Promise.resolve({ id: "deck-1" }),
    }),
  "the share link": (slug?: string) =>
    readShared(
      new Request(`http://localhost/api/share/${TOKEN}${query(slug)}`),
      {
        params: Promise.resolve({ token: TOKEN }),
      }
    ),
};
const cardNames = (body: { cards: readonly { name: string }[] }) =>
  body.cards.map(({ name }) => name).toSorted();

describe.each(Object.entries(surfaces))("%s", (_name, read) => {
  it("is the main build, with the choice of the builds shown", async () => {
    const body = await (await read()).json();

    expect(cardNames(body)).toEqual(["Forest", "Rhystic Study"]);
    expect(body.targetBracket).toBe(4);
    expect(body.builds.map(({ slug }: { slug: string }) => slug)).toEqual([
      "table-b2",
      "budget",
    ]);
    expect(body).not.toHaveProperty("shownBuild");
    expect(JSON.stringify(body)).not.toMatch(/secret/i);
  });

  it("is a shown build at its address, with what it changes", async () => {
    const body = await (await read("table-b2")).json();

    expect(cardNames(body)).toEqual(["Forest", "Mystic Remora"]);
    expect(body).toMatchObject({
      name: "Atraxa counters",
      targetBracket: 2,
      shownBuild: {
        name: "Table B2",
        description: "For the shop",
        changes: [
          { kind: "add", name: "Mystic Remora" },
          { kind: "out", name: "Rhystic Study" },
        ],
      },
    });
  });

  it("answers for a private build, a deleted one and an unknown address alike", async () => {
    const answers = [];
    for (const slug of ["secret-plan", "deleted", "%00", "main"]) {
      db.builds.mockClear();
      const response = await read(slug);
      answers.push({
        status: response.status,
        body: await response.text(),
        reads: db.builds.mock.calls.length,
      });
    }

    expect(new Set(answers.map((answer) => JSON.stringify(answer)))).toEqual(
      new Set([
        JSON.stringify({
          status: 404,
          body: JSON.stringify({ error: "Build not found" }),
          reads: 1,
        }),
      ])
    );
  });

  it("does not mention builds when none is shown", async () => {
    builds = builds.filter(({ visibility }) => visibility === "private");

    expect(await (await read()).json()).not.toHaveProperty("builds");
    expect((await read("table-b2")).status).toBe(404);
  });

  it("closes with its builds when a moderator hides the deck", async () => {
    deck = { ...deck, moderationState: "hidden" };

    for (const slug of [undefined, "table-b2", "no-such"]) {
      const response = await read(slug);
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ error: "Deck not found" });
    }
  });

  it("is still read when its builds cannot be, and offers none", async () => {
    const logged = vi.spyOn(logger, "error").mockReturnValue();
    db.builds.mockRejectedValue(new Error("the database is away"));

    const response = await read();

    expect(response.status).toBe(200);
    expect(await response.json()).not.toHaveProperty("builds");
    expect(logged.mock.calls).toEqual([
      [
        "Could not read the builds of a deck",
        "shownBuildsOf",
        new Error("the database is away"),
      ],
    ]);
    logged.mockRestore();
  });
});

describe("the owner on the public address", () => {
  beforeEach(() => {
    db.auth.mockResolvedValue({ user: { id: OWNER } });
    deck = { ...deck, isPublic: false, moderationState: "hidden" };
  });

  it("sees what others would, on a deck only they can open", async () => {
    const body = await (await surfaces["the public deck"]("table-b2")).json();

    expect(body.isOwner).toBe(true);
    expect(cardNames(body)).toEqual(["Forest", "Mystic Remora"]);
    expect(JSON.stringify(body.builds)).not.toMatch(/secret/i);
  });

  it("does not find a private build of theirs there", async () => {
    const response = await surfaces["the public deck"]("secret-plan");

    expect(response.status).toBe(404);
  });
});

describe("a read of builds", () => {
  const askedOf = async (viewer: string | null) => {
    db.auth.mockResolvedValue(viewer && { user: { id: viewer } });
    db.builds.mockClear();
    await surfaces["the public deck"]("table-b2");
    return db.builds.mock.calls.map(([{ where }]) => where.deck);
  };

  it("names the deck as this reader may open it, for the choice and for the build", async () => {
    const asVisitor = { id: "deck-1", ...PUBLIC_DECK };
    const asOwner = { id: "deck-1", userId: OWNER };

    expect(await askedOf(null)).toEqual([asVisitor, asVisitor]);
    expect(await askedOf("player-2")).toEqual([asVisitor, asVisitor]);
    expect(await askedOf(OWNER)).toEqual([asOwner, asOwner]);
  });
});

describe("the share page", () => {
  it("keeps the deck and each shown build under the tag that hiding one purges", async () => {
    await fetchSharedDeckOnBuild(TOKEN, "table-b2");
    db.builds.mockClear();

    const again = await fetchSharedDeckOnBuild(TOKEN, "table-b2");

    expect(again?.deck.shownBuild?.name).toBe("Table B2");
    expect(again?.main.shownBuild).toBeUndefined();
    expect(db.builds).not.toHaveBeenCalled();
    for (const { options } of dataCache.wraps) {
      expect(options).toEqual({
        revalidate: 60,
        tags: [`share-link:${TOKEN}`, "public-content"],
      });
    }
  });

  it("keeps nothing for an address the deck does not show", async () => {
    await fetchSharedDeckOnBuild(TOKEN, null);
    const kept = dataCache.wraps.length;

    const asked = await fetchSharedDeckOnBuild(TOKEN, "made-up");

    expect(asked).toMatchObject({ isBuildMissing: true });
    expect(asked?.deck).toEqual(asked?.main);
    // The deck's own entry is asked for again, and no other.
    expect(dataCache.wraps.length).toBe(kept + 1);
  });

  it("is nothing for a link that opens nothing", async () => {
    expect(await fetchSharedDeckOnBuild("unknown", "table-b2")).toBeNull();
  });
});

describe("the build an address asks for", () => {
  it.each([
    ["no parameter", undefined, null],
    ["an API address without it", null, null],
    ["an empty one", "", null],
    ["one", "table-b2", "table-b2"],
    ["the first of several", ["table-b2", "budget"], "table-b2"],
    ["an empty list", [], null],
  ])("is read from %s", (_what, parameter, slug) => {
    expect(buildAskedFor(parameter)).toBe(slug);
  });
});

describe("the build a fork credits (9.5)", () => {
  it("is read among those visitors of the original may read", async () => {
    db.builds.mockResolvedValue([{ slug: "table-b2", name: "Table B2" }]);

    expect(await creditedBuildOf("fork-1", "deck-1")).toEqual({
      slug: "table-b2",
      name: "Table B2",
    });
    expect(db.builds).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          forks: { some: { deckId: "fork-1" } },
          visibility: "withDeck",
          deck: { id: "deck-1", ...PUBLIC_DECK },
        },
      })
    );
  });

  it("is nobody's for a deck that is no fork, without a read", async () => {
    db.builds.mockClear();

    expect(await creditedBuildOf("deck-1", null)).toBeNull();
    expect(db.builds).not.toHaveBeenCalled();
  });

  it("is left out, and the failure logged, when it cannot be read", async () => {
    const logged = vi.spyOn(logger, "error").mockReturnValue(undefined);
    const lost = new Error("DB connection lost");
    db.builds.mockRejectedValue(lost);

    expect(await creditedBuildOf("fork-1", "deck-1")).toBeNull();
    expect(logged).toHaveBeenCalledWith(
      "Could not read the build of a fork",
      "creditedBuildOf",
      lost
    );
  });
});
