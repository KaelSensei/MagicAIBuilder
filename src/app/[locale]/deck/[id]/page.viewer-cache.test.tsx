/**
 * Pins, at the page boundary, that `/deck/[id]` never hands one viewer's deck
 * to the next (master plan COM-01, the safety net for COM-23, which rewrites
 * this page around a use case).
 *
 * The owner's whole deck and the public view share one URL, so the page reads
 * fresh for every viewer and never through Next's data cache. `page.test.tsx`
 * replaces the read and pins the metadata; this file is the one that runs the
 * real `findDeckForViewer` under the page. The database is a stub that answers
 * `deck.findUnique` by matching the query's `where` against one public deck,
 * and the page runs for one viewer after another, as production requests
 * arrive. React's `cache()` is per request, and outside a server request it is
 * a pass-through, so every run reads anew. The test reads what the page hands
 * its view (`@/test/page-tree`); the view's rendering is pinned by its own
 * tests.
 *
 * The last two cases pin the page's other read, the public forks of the deck
 * (I-08): it reaches the view, and it runs only once the deck is found, so a
 * missing or hidden deck costs no query on the unindexed `forkedFromDeckId`.
 * The stub answers `deck.findMany` and `deck.count` with no fork by default;
 * the store's filter and order are pinned by its contract suite.
 */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { JsonLd } from "@/components/JsonLd";
import { PublicDeckView } from "@/components/profile/PublicDeckView";
import { siteUrl } from "@/lib/seo/alternates";
import { dataCache } from "@/test/data-cache-stand-in";
import { propsHandedTo } from "@/test/page-tree";

const { mockDeckFindUnique, mockDeckFindMany, mockDeckCount, mockAuth } =
  vi.hoisted(() => ({
    mockDeckFindUnique: vi.fn(),
    mockDeckFindMany: vi.fn(),
    mockDeckCount: vi.fn(),
    mockAuth: vi.fn(),
  }));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const { anyAccount } = await import("@/test/any-account");
  return stubPrisma(await importOriginal(), {
    deckBuild: { findMany: async () => [] },
    user: { findUnique: anyAccount },
    deck: {
      findUnique: mockDeckFindUnique,
      findMany: mockDeckFindMany,
      count: mockDeckCount,
    },
  });
});
// Neither the page nor its read uses the data cache; the stand-in proves it stays so.
vi.mock(import("next/cache"), () => import("@/test/data-cache-stand-in"));
vi.mock(import("@/lib/auth/config"), () => ({ auth: mockAuth }));

import PublicDeckPage from "./page";

const OWNER = "owner-1";
const STRANGER = "stranger-1";
const ANONYMOUS = null;

/** The one deck in the database: public, owned by {@link OWNER}. */
const DECK_ROW = {
  id: "deck-1",
  userId: OWNER,
  isPublic: true,
  name: "Atraxa Superfriends",
  shareToken: "secret-token",
  forkedFromDeckId: null,
  forkedFromDeckName: null,
  forkedFromUserName: null,
  // Non-null in the schema; the deck read sends both on as ISO strings.
  createdAt: new Date("2026-03-03T09:00:00.000Z"),
  updatedAt: new Date("2026-11-19T12:00:00.000Z"),
  cards: [],
  user: { id: OWNER, name: "Deck Owner", username: "owner", image: null },
};

/** The `where` of the two queries the read builds. */
interface DeckQuery {
  readonly where: {
    readonly id: string;
    readonly userId?: string;
    readonly isPublic?: boolean;
  };
}

/** Answers like Postgres would: every `where` column must match the row. */
function deckRowFor(query: DeckQuery): typeof DECK_ROW | null {
  const { id, userId, isPublic } = query.where;
  if (id !== DECK_ROW.id) return null;
  if (userId !== undefined && userId !== DECK_ROW.userId) return null;
  if (isPublic !== undefined && isPublic !== DECK_ROW.isPublic) return null;
  return DECK_ROW;
}

/** Runs the page as one request from `viewerId` and returns the ownership it hands the view. */
async function ownershipShownTo(viewerId: string | null): Promise<boolean> {
  mockAuth.mockResolvedValue(
    viewerId === null ? null : { user: { id: viewerId } }
  );
  const tree = await PublicDeckPage({
    params: Promise.resolve({ locale: "en", id: DECK_ROW.id }),
  });
  const view = propsHandedTo(tree, PublicDeckView);
  expect(view).not.toBeNull();
  return view?.deck.isOwner ?? false;
}

beforeEach(() => {
  mockDeckFindUnique.mockImplementation(deckRowFor);
  // Nobody forked the deck, unless a case says otherwise.
  mockDeckFindMany.mockResolvedValue([]);
  mockDeckCount.mockResolvedValue(0);
});

afterEach(() => {
  mockDeckFindUnique.mockReset();
  mockDeckFindMany.mockReset();
  mockDeckCount.mockReset();
  mockAuth.mockReset();
  dataCache.reset();
});

it("tells a signed-out visitor who arrives after the owner that the deck is not theirs", async () => {
  expect(await ownershipShownTo(OWNER)).toBe(true);

  expect(await ownershipShownTo(ANONYMOUS)).toBe(false);
});

it("tells the owner who arrives after a signed-out visitor that the deck is theirs", async () => {
  expect(await ownershipShownTo(ANONYMOUS)).toBe(false);

  expect(await ownershipShownTo(OWNER)).toBe(true);
});

it("tells a signed-in stranger who arrives after the owner that the deck is not theirs", async () => {
  expect(await ownershipShownTo(OWNER)).toBe(true);

  expect(await ownershipShownTo(STRANGER)).toBe(false);
});

it("reads the deck anew for every viewer and never through the data cache", async () => {
  // Each render must reach the database. How many queries one read costs is
  // the visibility policy's business (COM-11), so only "at least one more per
  // render" is pinned here.
  for (const viewer of [ANONYMOUS, ANONYMOUS, OWNER]) {
    const before = mockDeckFindUnique.mock.calls.length;
    await ownershipShownTo(viewer);
    expect(mockDeckFindUnique.mock.calls.length).toBeGreaterThan(before);
  }
  expect(dataCache.wraps).toHaveLength(0);
  expect(dataCache.size).toBe(0);
});

it("hands the view the public forks of the deck it shows (I-08, AC-08-193)", async () => {
  mockAuth.mockResolvedValue(null);
  mockDeckFindMany.mockResolvedValue([
    {
      id: "fork-1",
      name: "Atraxa Toxic",
      user: { name: "Ana", username: "ana" },
    },
  ]);
  mockDeckCount.mockResolvedValue(1);

  const tree = await PublicDeckPage({
    params: Promise.resolve({ locale: "en", id: DECK_ROW.id }),
  });

  expect(propsHandedTo(tree, PublicDeckView)?.inspiredForks).toEqual({
    forks: [{ id: "fork-1", name: "Atraxa Toxic", author: "Ana" }],
    total: 1,
  });
  expect(mockDeckFindMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        forkedFromDeckId: DECK_ROW.id,
        isPublic: true,
        moderationState: "visible",
      },
    })
  );
});

it("looks for no forks of a deck it cannot find", async () => {
  mockAuth.mockResolvedValue(null);

  await expect(
    PublicDeckPage({ params: Promise.resolve({ locale: "en", id: "missing" }) })
  ).rejects.toThrow();

  expect(mockDeckFindMany).not.toHaveBeenCalled();
  expect(mockDeckCount).not.toHaveBeenCalled();
});

it("describes a public deck to a signed-out visitor with its name and update date (I-92)", async () => {
  mockAuth.mockResolvedValue(null);

  const tree = await PublicDeckPage({
    params: Promise.resolve({ locale: "fr", id: DECK_ROW.id }),
  });

  expect(propsHandedTo(tree, JsonLd)?.data).toEqual({
    "@context": "https://schema.org",
    "@type": "CreativeWork",
    name: "Atraxa Superfriends",
    url: `${siteUrl()}/fr/deck/deck-1`,
    dateModified: "2026-11-19T12:00:00.000Z",
  });
});

it("emits no structured data on the owner's view of a deck (I-92)", async () => {
  mockAuth.mockResolvedValue({ user: { id: OWNER } });

  const tree = await PublicDeckPage({
    params: Promise.resolve({ locale: "en", id: DECK_ROW.id }),
  });

  expect(propsHandedTo(tree, JsonLd)).toBeNull();
});
