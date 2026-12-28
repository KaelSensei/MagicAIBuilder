/**
 * The table view of a public deck (`/deck/[id]/table`, I-50 requirement 6.1):
 * who may open it, what it hands the browser, and the address search engines
 * are given.
 *
 * Sociable: the real visibility policy, deck read and metadata under the page.
 * The database is a stub that answers `deck.findUnique` by matching the
 * query's `where` against one stored deck, a fork, and `deck.findFirst` with
 * the public deck it was forked from. The test reads what the page hands
 * its view (`@/test/page-tree`); the view's rendering is pinned by its own
 * tests.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TableDeckView } from "@/components/deck/TableDeckView";
import { propsHandedTo } from "@/test/page-tree";
import { getTranslations } from "@/test/server-intl";

const { mockDeckFindUnique, mockDeckFindFirst, mockAuth, mockGetTranslations } =
  vi.hoisted(() => ({
    mockDeckFindUnique: vi.fn(),
    mockDeckFindFirst: vi.fn(),
    mockAuth: vi.fn(),
    mockGetTranslations: vi.fn(),
  }));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const { anyAccount } = await import("@/test/any-account");
  return stubPrisma(await importOriginal(), {
    deckBuild: { findMany: async () => [] },
    user: { findUnique: anyAccount },
    deck: { findUnique: mockDeckFindUnique, findFirst: mockDeckFindFirst },
  });
});
vi.mock(import("@/lib/auth/config"), () => ({ auth: mockAuth }));
vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
}));

import DeckTablePage, { generateMetadata } from "./page";

/** What Next's `notFound()` throws: the app answers it with its 404 page. */
const NOT_FOUND = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };

const OWNER = "owner-1";

const SOL_RING_ROW = {
  id: "row-sol-ring",
  scryfallId: "scryfall-sol-ring",
  name: "Sol Ring",
  manaCost: "{1}",
  cmc: 1,
  colorIdentity: [],
  price: 1.5,
  imageUri: "https://cards.example/sol-ring.webp",
  artCropUri: "",
  category: "artifact",
  quantity: 1,
  isCommander: false,
  isPartner: false,
  isGameChanger: false,
  zone: "main",
  notes: "the owner's private note",
};

/** The one deck in the database, owned by {@link OWNER}. */
const DECK_ROW = {
  id: "deck-1",
  userId: OWNER,
  isPublic: true,
  shareEnabled: false,
  name: "Superfriends",
  description: null,
  format: "commander",
  targetBracket: 3,
  isAIGenerated: false,
  forkedFromDeckId: "original-1",
  createdAt: new Date("2026-03-03T09:00:00.000Z"),
  updatedAt: new Date("2026-11-19T12:00:00.000Z"),
  cards: [SOL_RING_ROW],
  user: { id: OWNER, name: "Deck Owner", username: "owner", image: null },
};

/** The `where` of the queries the read builds. */
interface DeckQuery {
  readonly where: { readonly id: string; readonly isPublic?: boolean };
}

/** Stores the deck, public or private. */
function storeDeck({ isPublic }: { readonly isPublic: boolean }): void {
  const row = { ...DECK_ROW, isPublic };
  mockDeckFindUnique.mockImplementation(({ where }: DeckQuery) => {
    const matches =
      where.id === row.id &&
      (where.isPublic === undefined || where.isPublic === isPublic);
    return Promise.resolve(matches ? row : null);
  });
}

/** Stores the public deck this one was forked from, or none that is public. */
function storeOriginal(name: string | null): void {
  mockDeckFindFirst.mockResolvedValue(
    name === null ? null : { name, user: null }
  );
}

/** Signs the request's viewer in, or out with null. */
function viewAs(viewerId: string | null): void {
  mockAuth.mockResolvedValue(
    viewerId === null ? null : { user: { id: viewerId } }
  );
}

function pageParams(id: string = DECK_ROW.id, locale = "en") {
  return { params: Promise.resolve({ locale, id }) };
}

beforeEach(() => {
  mockGetTranslations.mockImplementation(getTranslations);
  storeDeck({ isPublic: true });
  storeOriginal(null);
  viewAs(null);
});

afterEach(() => {
  mockDeckFindUnique.mockReset();
  mockDeckFindFirst.mockReset();
  mockAuth.mockReset();
  mockGetTranslations.mockReset();
});

describe("the deck a visitor is shown", () => {
  it("shows a public deck to a signed-out visitor, with the way back to its page", async () => {
    const view = propsHandedTo(
      await DeckTablePage(pageParams()),
      TableDeckView
    );

    expect(view?.deck.name).toBe("Superfriends");
    expect(view?.deckHref).toBe("/deck/deck-1");
  });

  it("answers a stranger's private deck like a missing one", async () => {
    storeDeck({ isPublic: false });
    viewAs("stranger-1");

    await expect(DeckTablePage(pageParams())).rejects.toMatchObject(NOT_FOUND);
    await expect(DeckTablePage(pageParams("missing"))).rejects.toMatchObject(
      NOT_FOUND
    );
  });

  it("shows the owner their private deck, without their notes or prices", async () => {
    storeDeck({ isPublic: false });
    viewAs(OWNER);

    const view = propsHandedTo(
      await DeckTablePage(pageParams()),
      TableDeckView
    );

    expect(view?.deck.groups).toEqual([
      {
        id: "artifact",
        count: 1,
        cards: [
          {
            id: "row-sol-ring",
            name: "Sol Ring",
            quantity: 1,
            imageUri: "https://cards.example/sol-ring.webp",
          },
        ],
      },
    ]);
  });
});

describe("the page's metadata", () => {
  it.each([
    ["en", "Superfriends, table view", "/deck/deck-1"],
    ["fr", "Superfriends, vue de table", "/fr/deck/deck-1"],
  ])(
    "under %s, titles the view and gives the deck's page as its address",
    async (locale, title, canonical) => {
      const metadata = await generateMetadata(pageParams("deck-1", locale));

      expect(metadata.title).toBe(title);
      expect(metadata.alternates).toEqual({ canonical });
      expect(metadata.openGraph).toMatchObject({ url: canonical });
    }
  );

  it("gives the preview image a new address once the fork's original stops being public", async () => {
    // A chat app keeps an image by its address: under the same one it would go
    // on showing the name of a deck its owner made private.
    const imagesOf = async () =>
      (await generateMetadata(pageParams())).openGraph?.images;
    storeOriginal("Turbo Naus");
    const credited = await imagesOf();

    storeOriginal(null);
    const uncredited = await imagesOf();

    expect(uncredited).toBeDefined();
    expect(uncredited).not.toEqual(credited);
  });

  it("says a private deck is not found, and gives no address", async () => {
    storeDeck({ isPublic: false });

    expect(await generateMetadata(pageParams())).toEqual({
      title: "Deck not found",
    });
  });

  it("says the deck is unavailable when the database is", async () => {
    mockDeckFindUnique.mockRejectedValue(new Error("DB connection lost"));

    expect(await generateMetadata(pageParams())).toEqual({
      title: "Deck unavailable",
    });
  });
});
