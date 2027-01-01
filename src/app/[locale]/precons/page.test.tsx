/**
 * The precon list (`/precons`, I-17): what a chat app shows for a link to it.
 *
 * `next-intl/server` is replaced because outside a request it throws; the
 * stand-in reads the real catalogs (`src/test/server-intl.ts`).
 */
import { expect, it, vi } from "vitest";
import { linkPreviewTags, TEST_ORIGIN } from "@/test/link-preview-tags";
import { getTranslations } from "@/test/server-intl";

const { mockGetTranslations } = vi.hoisted(() => ({
  mockGetTranslations: vi.fn(),
}));

vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
}));

import { generateMetadata } from "./page";

mockGetTranslations.mockImplementation(getTranslations);

/**
 * The page used to inherit the layout's preview, so a link to it read as a link
 * to the home page (I-46 requirement 2.1).
 */
it.each([
  {
    locale: "en",
    url: `${TEST_ORIGIN}/precons`,
    title: "Commander precons",
    description: "Dated official precon lists, read only.",
    alt: "MagicAIBuilder: Commander Deck Builder",
  },
  {
    locale: "fr",
    url: `${TEST_ORIGIN}/fr/precons`,
    title: "Precons Commander",
    description: "Listes officielles de precons datées, en lecture seule.",
    alt: "MagicAIBuilder : créateur de decks Commander",
  },
])(
  "shows a chat app the precon list's own title, text and address, with the site's image: $locale",
  async ({ locale, url, title, description, alt }) => {
    const image = `${TEST_ORIGIN}/og-image.png`;
    const metadata = await generateMetadata({
      params: Promise.resolve({ locale }),
    });

    expect(await linkPreviewTags(metadata)).toEqual([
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
