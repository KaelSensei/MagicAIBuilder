import { render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { siteUrl } from "@/lib/seo/alternates";
import { linkPreviewTags, TEST_ORIGIN } from "@/test/link-preview-tags";
import { getTranslations } from "@/test/server-intl";

const { mockGetTranslations } = vi.hoisted(() => ({
  mockGetTranslations: vi.fn(),
}));

// Outside a request `next-intl/server` throws; the stand-in reads the real
// catalogs (`src/test/server-intl.ts`).
vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
}));
vi.mock(import("@/components/landing/LandingPage"), () => ({
  LandingPage: () => <main>MagicAIBuilder</main>,
}));

import HomePage, { generateMetadata } from "./page";

mockGetTranslations.mockImplementation(getTranslations);

it("renders canonical French structured data without unverified pricing or AI claims", async () => {
  const home = await HomePage({ params: Promise.resolve({ locale: "fr" }) });
  const { container } = render(home);

  const structuredData = container.querySelector(
    'script[type="application/ld+json"]'
  );

  expect(structuredData).not.toBeNull();
  expect(JSON.parse(structuredData?.textContent ?? "")).toMatchObject({
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "MagicAIBuilder",
    url: `${siteUrl()}/fr`,
    description:
      "Commander deckbuilding for card search, collection tracking, goldfish playtesting, and sharing.",
  });
  expect(JSON.parse(structuredData?.textContent ?? "")).not.toHaveProperty(
    "offers"
  );
});

/**
 * The home page inherited the layout's preview, which holds no address, no
 * site name and no words for the image (I-46 requirement 2.1).
 */
it.each([
  {
    locale: "en",
    // Next writes the root's address without a slash, here as in the canonical.
    url: TEST_ORIGIN,
    title: "MagicAIBuilder: Commander Deck Builder",
    description:
      "Build Commander decks with live bracket scoring, AI suggestions, and Scryfall integration.",
  },
  {
    locale: "fr",
    url: `${TEST_ORIGIN}/fr`,
    title: "MagicAIBuilder : créateur de decks Commander",
    description:
      "Créez des decks Commander avec l’estimation du bracket en direct, des suggestions par IA et l’intégration de Scryfall.",
  },
])(
  "shows a chat app the home page's whole preview in the reader's language: $locale",
  async ({ locale, url, title, description }) => {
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
      ["og:image:alt", title],
      ["og:type", "website"],
      ["twitter:card", "summary_large_image"],
      ["twitter:title", title],
      ["twitter:description", description],
      ["twitter:image", image],
      ["twitter:image:width", "1200"],
      ["twitter:image:height", "630"],
      ["twitter:image:alt", title],
    ]);
  }
);
