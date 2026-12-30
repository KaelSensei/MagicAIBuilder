/**
 * The Game Changers page (`/rules/game-changers`) is offered to search
 * engines (I-34 slice 2): its title and description in the reader's locale,
 * its canonical address, and its English, French and default versions
 * (I-34 5.2), the same set the deck, profile and commander pages declare.
 *
 * `next-intl/server` is replaced because outside a request it throws; the
 * stand-in reads the real catalogs (`src/test/server-intl.ts`).
 */
import { describe, expect, it, vi } from "vitest";
import { getTranslations } from "@/test/server-intl";

const { mockGetTranslations } = vi.hoisted(() => ({
  mockGetTranslations: vi.fn(),
}));

vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
}));

import { linkPreviewTags, TEST_ORIGIN } from "@/test/link-preview-tags";
import { generateMetadata } from "./page";

mockGetTranslations.mockImplementation(getTranslations);

function paramsFor(locale: string) {
  return { params: Promise.resolve({ locale }) };
}

/** The page's address in each served locale, plus `x-default` (I-34 5.2). */
const LANGUAGES = {
  en: "/rules/game-changers",
  fr: "/fr/rules/game-changers",
  "x-default": "/rules/game-changers",
};

describe("the Game Changers page's metadata", () => {
  it("names its English address as canonical, and its English, French and default versions", async () => {
    expect(await generateMetadata(paramsFor("en"))).toEqual({
      title: "Game Changers & Banlist",
      description:
        "Browse the full list of Commander Game Changers and banned cards, with pagination.",
      alternates: { canonical: "/rules/game-changers", languages: LANGUAGES },
      openGraph: expect.anything(),
      twitter: expect.anything(),
    });
  });

  it("names its French address as canonical under /fr, with the same versions", async () => {
    expect(await generateMetadata(paramsFor("fr"))).toEqual({
      title: "Game Changers et cartes bannies",
      description:
        "Parcourez la liste complète des Game Changers et des cartes bannies en Commander, page par page.",
      alternates: {
        canonical: "/fr/rules/game-changers",
        languages: LANGUAGES,
      },
      openGraph: expect.anything(),
      twitter: expect.anything(),
    });
  });

  /**
   * The page used to inherit the layout's preview, so a link to it read as a
   * link to the home page (I-46 requirement 2.1).
   */
  it.each([
    {
      locale: "en",
      url: `${TEST_ORIGIN}/rules/game-changers`,
      title: "Game Changers & Banlist",
      description:
        "Browse the full list of Commander Game Changers and banned cards, with pagination.",
      alt: "MagicAIBuilder: Commander Deck Builder",
    },
    {
      locale: "fr",
      url: `${TEST_ORIGIN}/fr/rules/game-changers`,
      title: "Game Changers et cartes bannies",
      description:
        "Parcourez la liste complète des Game Changers et des cartes bannies en Commander, page par page.",
      alt: "MagicAIBuilder : créateur de decks Commander",
    },
  ])(
    "shows a chat app the page's own title, text and address, with the site's image: $locale",
    async ({ locale, url, title, description, alt }) => {
      const image = `${TEST_ORIGIN}/og-image.png`;

      expect(
        await linkPreviewTags(await generateMetadata(paramsFor(locale)))
      ).toEqual([
        ["og:title", title],
        ["og:description", description],
        ["og:url", url],
        ["og:site_name", "MagicAIBuilder"],
        ["og:image", image],
        ["og:image:width", "1200"],
        ["og:image:height", "630"],
        ["og:image:alt", alt],
        ["og:type", "website"],
        ["twitter:card", "summary_large_image"],
        ["twitter:title", title],
        ["twitter:description", description],
        ["twitter:image", image],
        ["twitter:image:width", "1200"],
        ["twitter:image:height", "630"],
        ["twitter:image:alt", alt],
      ]);
    }
  );
});
