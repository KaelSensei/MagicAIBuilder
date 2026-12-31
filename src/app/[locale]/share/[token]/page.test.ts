/**
 * The share page (`/share/[token]`) reads the deck behind a share link
 * in-process. No HTTP server answers in this file: `fetch` refuses every
 * connection and `NEXT_PUBLIC_APP_URL` is unset, so a page that called its own
 * API would see every link as missing.
 */
import type { unstable_cache } from "next/cache";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { PUBLIC_CONTENT_TAG } from "@/lib/community/moderation/public-cache";
import type { ApiCard, ApiSharedDeck } from "@/lib/deck/share-types";
import { linkPreviewTags } from "@/test/link-preview-tags";

const { mockDeckFindUnique, mockUnstableCache } = vi.hoisted(() => ({
  mockDeckFindUnique: vi.fn(),
  mockUnstableCache: vi.fn(),
}));

type UnstableCache = typeof unstable_cache;

vi.stubGlobal("fetch", () =>
  Promise.reject(new TypeError("fetch failed: ECONNREFUSED"))
);
vi.stubEnv("NEXT_PUBLIC_APP_URL", undefined);
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    deckBuild: { findMany: async () => [] },
    deck: { findUnique: mockDeckFindUnique },
  });
});
// Outside a Next request there is no data cache, and `unstable_cache` would
// throw. The stand-in records the cache options and hands the read back as it
// is, so the test sees what the cache would have been asked to keep.
vi.mock(import("next/cache"), () => ({
  unstable_cache: <Read extends Parameters<UnstableCache>[0]>(
    read: Read,
    keyParts?: Parameters<UnstableCache>[1],
    options?: Parameters<UnstableCache>[2]
  ): Read => {
    mockUnstableCache(read, keyParts, options);
    return read;
  },
}));
vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock("next-intl/server", () => import("@/test/server-intl"));
vi.mock("@/components/deck/ShareDeckView", () => ({
  ShareDeckView: ({ deck }: { readonly deck: ApiSharedDeck }) =>
    createElement("h1", null, deck.name),
}));

import { logger } from "@/lib/logger";
import {
  SHARE_LINK_REVALIDATE_SECONDS,
  shareLinkCacheTag,
} from "@/lib/deck/share-link-cache";
import SharePage, { generateMetadata } from "./page";

/** A share token as `POST /api/decks/[id]/share` mints them: 12 base64url characters. */
const TOKEN = "abc123XYZ-_0";

/** A card row exactly as the share-link allowlist exposes it. */
function card(
  overrides: Partial<ApiCard> & Pick<ApiCard, "id" | "name">
): ApiCard {
  return {
    manaCost: "",
    cmc: 0,
    typeLine: "",
    colorIdentity: [],
    imageUri: `https://cards.scryfall.io/normal/${overrides.id}.jpg`,
    artCropUri: "",
    category: "other",
    quantity: 1,
    isCommander: false,
    isPartner: false,
    isGameChanger: false,
    zone: "main",
    ...overrides,
  };
}

/** A shared deck with partner commanders and one other card. */
const PARTNERS_DECK: ApiSharedDeck = {
  id: "deck-partners",
  name: "Partners in Crime",
  format: "commander",
  targetBracket: 2,
  budget: null,
  cards: [
    card({ id: "thrasios", name: "Thrasios, Triton Hero", isCommander: true }),
    card({
      id: "tymna",
      name: "Tymna the Weaver",
      isCommander: true,
      isPartner: true,
    }),
    card({ id: "sol-ring", name: "Sol Ring" }),
  ],
};

function pageParams(token: string, locale = "en") {
  return { params: Promise.resolve({ locale, token }) };
}

afterEach(() => {
  mockDeckFindUnique.mockReset();
  mockUnstableCache.mockReset();
  vi.restoreAllMocks();
});

// ─── The page reads the database in-process ───────────────────────────────────

it("renders the shared deck with no HTTP server and no NEXT_PUBLIC_APP_URL", async () => {
  mockDeckFindUnique.mockResolvedValue(PARTNERS_DECK);

  const page = await SharePage(pageParams(TOKEN));

  expect(renderToStaticMarkup(page)).toBe("<h1>Partners in Crime</h1>");
});

it("shows an unknown or revoked token as not found", async () => {
  mockDeckFindUnique.mockResolvedValue(null);

  await expect(SharePage(pageParams(TOKEN))).rejects.toThrow("NOT_FOUND");
});

it("shows a malformed token as not found without asking the database", async () => {
  await expect(SharePage(pageParams("not a token!"))).rejects.toThrow(
    "NOT_FOUND"
  );

  expect(mockDeckFindUnique).not.toHaveBeenCalled();
});

it("logs a database failure and shows the link as not found", async () => {
  const logged = vi.spyOn(logger, "error").mockImplementation(() => undefined);
  mockDeckFindUnique.mockRejectedValue(new Error("DB connection lost"));

  const metadata = await generateMetadata(pageParams(TOKEN));
  await expect(SharePage(pageParams(TOKEN))).rejects.toThrow("NOT_FOUND");

  expect(metadata.title).toBe("Deck not found");
  expect(logged).toHaveBeenCalledWith("DB connection lost", "/share/[token]");
});

// The page caches the deck for a minute per token. `DELETE /api/decks/[id]/share`
// purges that token's tag, so the tag here and there must be the same one
// (OD-12: a revoked link stops working at once).
it("reads the deck under its token's cache tag, so revoking the link purges the page at once", async () => {
  mockDeckFindUnique.mockResolvedValue(PARTNERS_DECK);

  await generateMetadata(pageParams("tagged-token"));

  expect(mockUnstableCache).toHaveBeenCalledWith(
    expect.any(Function),
    expect.any(Array),
    {
      revalidate: SHARE_LINK_REVALIDATE_SECONDS,
      tags: [shareLinkCacheTag("tagged-token"), PUBLIC_CONTENT_TAG],
    }
  );
});

// ─── Metadata and OG tags ─────────────────────────────────────────────────────

it("tells crawlers not to retain or index a valid share link", async () => {
  mockDeckFindUnique.mockResolvedValue({ ...PARTNERS_DECK, cards: [] });

  const metadata = await generateMetadata(pageParams("private-token"));

  expect(metadata.robots).toEqual({
    index: false,
    follow: false,
    noarchive: true,
  });
});

// The share page's rows name no artist, so the preview shows the whole card,
// which prints its own credit, not the art crop (I-46 requirement 2.3).
it("previews the commander's whole card at its size, in the JPEG every chat app reads", async () => {
  mockDeckFindUnique.mockResolvedValue({
    ...PARTNERS_DECK,
    cards: [
      card({
        id: "atraxa",
        name: "Atraxa",
        isCommander: true,
        imageUri:
          "https://cards.scryfall.io/grid/front/d/0/d0d33d52-3d28-4635-b985-51e126289259.webp?1599707796",
        artCropUri:
          "https://cards.scryfall.io/art/front/d/0/d0d33d52-3d28-4635-b985-51e126289259.webp?1599707796",
      }),
    ],
  });

  const tags = await linkPreviewTags(
    await generateMetadata(pageParams("share-token"))
  );

  const picture =
    "https://cards.scryfall.io/normal/front/d/0/d0d33d52-3d28-4635-b985-51e126289259.jpg?1599707796";
  expect(tags.filter(([name]) => name.includes(":image"))).toEqual([
    ["og:image", picture],
    ["og:image:width", "488"],
    ["og:image:height", "680"],
    ["og:image:alt", "Atraxa"],
    ["twitter:image", picture],
    ["twitter:image:width", "488"],
    ["twitter:image:height", "680"],
    ["twitter:image:alt", "Atraxa"],
  ]);
});

/**
 * The tags a chat app reads, after Next merged the page into the layout (I-46
 * requirement 2.1): the merge keeps nothing of the layout's, so a deck with no
 * card picture must bring the site's image itself.
 */
it.each([
  {
    locale: "en",
    url: `https://site.example/share/${TOKEN}`,
    description: "Commander: No commander · 0 cards · Bracket 2 · Commander",
    alt: "MagicAIBuilder: Commander Deck Builder",
  },
  {
    locale: "fr",
    url: `https://site.example/fr/share/${TOKEN}`,
    description:
      "Commandant : Aucun commandant · 0 carte · Bracket 2 · Commander",
    alt: "MagicAIBuilder : créateur de decks Commander",
  },
])(
  "shows a chat app the whole preview of a deck with no picture yet, in $locale",
  async ({ locale, url, description, alt }) => {
    mockDeckFindUnique.mockResolvedValue({ ...PARTNERS_DECK, cards: [] });

    const tags = await linkPreviewTags(
      await generateMetadata(pageParams(TOKEN, locale))
    );

    const image = "https://site.example/og-image.png";
    expect(tags).toEqual([
      ["og:title", "Partners in Crime"],
      ["og:description", description],
      ["og:url", url],
      ["og:site_name", "MagicAIBuilder"],
      ["og:image", image],
      ["og:image:width", "1200"],
      ["og:image:height", "630"],
      ["og:image:alt", alt],
      ["og:type", "website"],
      ["twitter:card", "summary_large_image"],
      ["twitter:title", "Partners in Crime"],
      ["twitter:description", description],
      ["twitter:image", image],
      ["twitter:image:width", "1200"],
      ["twitter:image:height", "630"],
      ["twitter:image:alt", alt],
    ]);
  }
);

// Discord cuts a title over 70 bytes and a description over 350 itself, in the
// middle of a word (I-46 requirement 2.2). "é" takes two bytes.
it("cuts long commander names in a preview before the card count, the bracket and the format", async () => {
  mockDeckFindUnique.mockResolvedValue({
    ...PARTNERS_DECK,
    cards: [
      card({ id: "long", name: "é".repeat(200), isCommander: true }),
      card({ id: "tymna", name: "Tymna the Weaver", isPartner: true }),
    ],
  });

  const metadata = await generateMetadata(pageParams(TOKEN));

  const facts = " · 2 cards · Bracket 2 · Commander";
  expect(metadata.openGraph?.description).toMatch(/^Commander: é+… · /);
  expect(metadata.openGraph?.description?.endsWith(facts)).toBe(true);
  expect(
    new TextEncoder().encode(metadata.openGraph?.description).length
  ).toBeLessThanOrEqual(350);
  // The page itself has no such limit.
  expect(metadata.description).toBe(
    `Commander: ${"é".repeat(200)} + Tymna the Weaver${facts}`
  );
});

it("cuts a long deck name in a preview, and keeps it whole in the page's title", async () => {
  const name = "é".repeat(60);
  mockDeckFindUnique.mockResolvedValue({ ...PARTNERS_DECK, name });

  const metadata = await generateMetadata(pageParams(TOKEN));

  // 33 letters of two bytes, and the three bytes of "…": 69 of the 70.
  expect(metadata.openGraph?.title).toBe(`${"é".repeat(33)}…`);
  expect(metadata.title).toBe(name);
});

it("describes a shared deck in English", async () => {
  mockDeckFindUnique.mockResolvedValue(PARTNERS_DECK);

  const metadata = await generateMetadata(pageParams("private-token"));

  expect(metadata.title).toBe("Partners in Crime");
  expect(metadata.description).toBe(
    "Commander: Thrasios, Triton Hero + Tymna the Weaver · 3 cards · Bracket 2 · Commander"
  );
  // A capability URL: no canonical, no hreflang.
  expect(metadata.alternates).toBeUndefined();
});

// CR 903.5a: a Commander deck is 100 cards, its commander included. Thirty
// Forests are one stored row, and the sideboard, the maybeboard and a
// companion (CR 702.139a) stay out, so a row count read this deck as 74 cards.
it("the share page's description says 100 cards", async () => {
  mockDeckFindUnique.mockResolvedValue({
    ...PARTNERS_DECK,
    cards: [
      card({ id: "talrand", name: "Talrand, Sky Summoner", isCommander: true }),
      card({ id: "forest", name: "Forest", quantity: 30, category: "land" }),
      ...Array.from({ length: 69 }, (_, index) =>
        card({ id: `spell-${index}`, name: `Spell ${index + 1}` })
      ),
      card({ id: "negate", name: "Negate", zone: "sideboard", quantity: 3 }),
      card({ id: "counter", name: "Counterspell", zone: "maybeboard" }),
      card({ id: "lutri", name: "Lutri", category: "companion" }),
    ],
  });

  const metadata = await generateMetadata(pageParams(TOKEN));

  expect(metadata.description).toBe(
    "Commander: Talrand, Sky Summoner · 100 cards · Bracket 2 · Commander"
  );
});

it("describes a shared deck in French under /fr", async () => {
  mockDeckFindUnique.mockResolvedValue(PARTNERS_DECK);

  const metadata = await generateMetadata(pageParams("private-token", "fr"));

  expect(metadata.title).toBe("Partners in Crime");
  expect(metadata.description).toBe(
    "Commandant : Thrasios, Triton Hero + Tymna the Weaver · 3 cartes · Bracket 2 · Commander"
  );
  expect(metadata.openGraph).toMatchObject({
    description:
      "Commandant : Thrasios, Triton Hero + Tymna the Weaver · 3 cartes · Bracket 2 · Commander",
  });
});

// CR 903.3 gives a commander to the Commander variants only, and brackets are a Commander scale.
it.each([
  ["en", "modern", "Modern · 60 cards"],
  ["fr", "pauper", "Pauper · 60 cartes"],
])(
  "describes in %s a shared %s deck by its format and card count",
  async (locale, format, description) => {
    mockDeckFindUnique.mockResolvedValue({
      ...PARTNERS_DECK,
      format,
      cards: [card({ id: "forest", name: "Forest", quantity: 60 })],
    });

    const metadata = await generateMetadata(pageParams(TOKEN, locale));

    expect(metadata.description).toBe(description);
    expect(metadata.openGraph?.description).toBe(description);
    expect(metadata.twitter?.description).toBe(description);
  }
);

it.each([
  ["brawl", "Brawl"],
  ["duel", "Duel Commander"],
])(
  "still says that a shared %s deck has no commander",
  async (format, label) => {
    mockDeckFindUnique.mockResolvedValue({
      ...PARTNERS_DECK,
      format,
      cards: [],
    });

    const metadata = await generateMetadata(pageParams(TOKEN));

    expect(metadata.description).toBe(
      `Commander: No commander · 0 cards · ${label}`
    );
  }
);

// Brackets are a scale of Commander alone; both formats still name their commander (CR 903.12c).
it.each([
  [
    "en",
    "oathbreaker",
    "Commander: Thrasios, Triton Hero + Tymna the Weaver · 3 cards · Oathbreaker",
  ],
  [
    "fr",
    "brawl",
    "Commandant : Thrasios, Triton Hero + Tymna the Weaver · 3 cartes · Brawl",
  ],
])(
  "says no bracket in %s for a shared %s deck, on the page and in its previews",
  async (locale, format, description) => {
    mockDeckFindUnique.mockResolvedValue({ ...PARTNERS_DECK, format });

    const metadata = await generateMetadata(pageParams(TOKEN, locale));

    expect(metadata.description).toBe(description);
    expect(metadata.openGraph?.description).toBe(description);
    expect(metadata.twitter?.description).toBe(description);
  }
);

it("says in French when a shared deck has no commander or cannot be found", async () => {
  mockDeckFindUnique.mockResolvedValueOnce({ ...PARTNERS_DECK, cards: [] });
  const empty = await generateMetadata(pageParams("private-token", "fr"));

  mockDeckFindUnique.mockResolvedValueOnce(null);
  const missing = await generateMetadata(pageParams("revoked-token", "fr"));

  expect(empty.description).toBe(
    "Commandant : Aucun commandant · 0 carte · Bracket 2 · Commander"
  );
  expect(missing.title).toBe("Deck introuvable");
});
