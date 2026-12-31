/**
 * The table view of a shared deck (`/share/[token]/table`, I-50 requirement
 * 6.1): the same link rules as the share page, and closed to search engines.
 *
 * Sociable: the real token rules, cached read and metadata under the page. The
 * test reads what the page hands its view (`@/test/page-tree`); the view's
 * rendering is pinned by its own tests.
 */
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { TableDeckView } from "@/components/deck/TableDeckView";
import { PUBLIC_CONTENT_TAG } from "@/lib/community/moderation/public-cache";
import type { ApiSharedDeck } from "@/lib/deck/share-types";
import {
  SHARE_LINK_REVALIDATE_SECONDS,
  shareLinkCacheTag,
} from "@/lib/deck/share-link-cache";
import { dataCache } from "@/test/data-cache-stand-in";
import { linkPreviewTags } from "@/test/link-preview-tags";
import { propsHandedTo } from "@/test/page-tree";
import { getTranslations } from "@/test/server-intl";

const { mockDeckFindUnique, mockGetTranslations } = vi.hoisted(() => ({
  mockDeckFindUnique: vi.fn(),
  mockGetTranslations: vi.fn(),
}));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    deckBuild: { findMany: async () => [] },
    deck: { findUnique: mockDeckFindUnique },
  });
});
vi.mock(import("next/cache"), () => import("@/test/data-cache-stand-in"));
vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
}));

import ShareTablePage, { generateMetadata } from "./page";

/** What Next's `notFound()` throws: the app answers it with its 404 page. */
const NOT_FOUND = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };

/** A share token as `POST /api/decks/[id]/share` mints them: 12 base64url characters. */
const TOKEN = "abc123XYZ-_0";

const SHARED_DECK: ApiSharedDeck = {
  id: "deck-1",
  name: "Superfriends",
  format: "commander",
  targetBracket: 3,
  budget: null,
  cards: [],
};

function pageParams(token: string = TOKEN, locale = "en") {
  return { params: Promise.resolve({ locale, token }) };
}

beforeEach(() => {
  mockGetTranslations.mockImplementation(getTranslations);
  mockDeckFindUnique.mockResolvedValue(SHARED_DECK);
});

afterEach(() => {
  mockDeckFindUnique.mockReset();
  mockGetTranslations.mockReset();
  dataCache.reset();
});

it("shows the deck behind the link, with the way back to the share page", async () => {
  const view = propsHandedTo(await ShareTablePage(pageParams()), TableDeckView);

  expect(view?.deck.name).toBe("Superfriends");
  expect(view?.deckHref).toBe(`/share/${TOKEN}`);
});

it("answers an unknown, revoked or malformed token as not found", async () => {
  mockDeckFindUnique.mockResolvedValue(null);

  await expect(ShareTablePage(pageParams())).rejects.toMatchObject(NOT_FOUND);
  await expect(
    ShareTablePage(pageParams("not a token!"))
  ).rejects.toMatchObject(NOT_FOUND);
});

// `DELETE /api/decks/[id]/share` purges the token's tag (OD-12), so the table
// view must read under it too, or it would outlive the link by a minute.
it("reads the deck under its token's cache tag, so revoking the link closes this page at once", async () => {
  await ShareTablePage(pageParams());

  expect(dataCache.wraps.map((wrap) => wrap.options)).toEqual([
    {
      revalidate: SHARE_LINK_REVALIDATE_SECONDS,
      tags: [shareLinkCacheTag(TOKEN), PUBLIC_CONTENT_TAG],
    },
  ]);
});

it.each([
  ["en", "Superfriends, table view"],
  ["fr", "Superfriends, vue de table"],
])(
  "under %s, titles the view and keeps it out of search engines, with no canonical address",
  async (locale, title) => {
    const metadata = await generateMetadata(pageParams(TOKEN, locale));

    expect(metadata.title).toBe(title);
    expect(metadata.robots).toEqual({
      index: false,
      follow: false,
      noarchive: true,
    });
    expect(metadata.alternates).toBeUndefined();
  }
);

// A second look at the same deck, as the public deck's table view is.
it("previews in a chat as the shared deck itself, at the share page's address", async () => {
  const tags = await linkPreviewTags(await generateMetadata(pageParams()));

  expect(tags).toContainEqual(["og:title", "Superfriends"]);
  expect(tags).toContainEqual([
    "og:url",
    `https://site.example/share/${TOKEN}`,
  ]);
});

it("says a closed link's deck is not found", async () => {
  mockDeckFindUnique.mockResolvedValue(null);

  expect(await generateMetadata(pageParams())).toEqual({
    title: "Deck not found",
  });
});
