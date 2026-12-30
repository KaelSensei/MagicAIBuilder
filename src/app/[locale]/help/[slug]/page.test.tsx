/**
 * A help article's page (`/help/<slug>`, I-64 slice 3): the addresses rendered
 * at build time, the metadata from the article itself, and what the view gets
 * in the reader's language, or when the article is in English only.
 *
 * `next-intl/server` is replaced because outside a request it throws; the
 * stand-in reads the real catalogs (`src/test/server-intl.ts`).
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  HelpArticleElsewhere,
  HelpArticleView,
} from "@/components/help/HelpArticleView";
import * as articles from "@/content/help/articles";
import { HELP_SLUGS } from "@/lib/help/help-paths";
import { propsHandedTo } from "@/test/page-tree";
import { getTranslations } from "@/test/server-intl";

const { mockGetTranslations, setRequestLocale } = vi.hoisted(() => ({
  mockGetTranslations: vi.fn(),
  setRequestLocale: vi.fn(),
}));

vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
  setRequestLocale,
}));

import HelpArticlePage, {
  generateMetadata,
  generateStaticParams,
} from "./page";

mockGetTranslations.mockImplementation(getTranslations);

function paramsFor(locale: string, slug = "share-a-deck") {
  return { params: Promise.resolve({ locale, slug }) };
}

/** The sharing article before its French was written. */
function shareInEnglishOnly(): void {
  const { texts, ...article } = articles.helpArticle("share-a-deck");
  vi.spyOn(articles, "helpArticle").mockReturnValue({
    ...article,
    texts: { en: texts.en },
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  mockGetTranslations.mockImplementation(getTranslations);
});

describe("the address of an article", () => {
  it("is rendered at build time for every article", () => {
    expect(generateStaticParams()).toEqual(
      HELP_SLUGS.map((slug) => ({ slug }))
    );
  });

  it("is not found when no article has it", async () => {
    await expect(
      HelpArticlePage(paramsFor("en", "no-such-article"))
    ).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    await expect(
      generateMetadata(paramsFor("en", "no-such-article"))
    ).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  });
});

describe("an article's metadata", () => {
  it("is its own title and summary, offered in English alone", async () => {
    expect(await generateMetadata(paramsFor("en"))).toEqual({
      title: "Share a deck",
      description: expect.stringContaining("Send a link"),
      alternates: {
        canonical: "/help/share-a-deck",
        languages: {
          en: "/help/share-a-deck",
          "x-default": "/help/share-a-deck",
        },
      },
      openGraph: expect.objectContaining({
        title: "Share a deck",
        description: expect.stringContaining("Send a link"),
        url: "/help/share-a-deck",
      }),
      twitter: expect.objectContaining({ title: "Share a deck" }),
    });
  });

  it("asks search engines to leave out the French until it is read (I-34 5.3)", async () => {
    expect(await generateMetadata(paramsFor("fr"))).toEqual({
      title: "Partager un deck",
      description: expect.stringContaining("Envoyez un lien"),
      robots: { index: false },
      openGraph: expect.objectContaining({
        title: "Partager un deck",
        description: expect.stringContaining("Envoyez un lien"),
        url: "/fr/help/share-a-deck",
      }),
      twitter: expect.objectContaining({ title: "Partager un deck" }),
    });
  });

  it("says that an article is in English only, and stays out of search engines", async () => {
    shareInEnglishOnly();

    expect(await generateMetadata(paramsFor("fr"))).toEqual({
      title: "Cet article n’existe qu’en anglais",
      robots: { index: false },
    });
  });
});

describe("an article's page", () => {
  it("names the controls as the reader's language does", async () => {
    const page = await HelpArticlePage(paramsFor("fr"));
    const props = propsHandedTo(page, HelpArticleView);

    expect(props?.article.title).toBe("Partager un deck");
    expect(JSON.stringify(props?.article.sections)).toContain(
      '{"kind":"label","text":"Copier le lien"}'
    );
    expect(props?.related.map((card) => card.title)).toEqual([
      "Exporter un deck",
      "Importer un deck",
    ]);
    // Without it the page would render per request instead of at build time.
    expect(setRequestLocale).toHaveBeenLastCalledWith("fr");
  });

  it("never shows the English text under a French address (I-64 8.3)", async () => {
    shareInEnglishOnly();
    const page = await HelpArticlePage(paramsFor("fr"));

    expect(propsHandedTo(page, HelpArticleView)).toBeNull();
    expect(propsHandedTo(page, HelpArticleElsewhere)).toEqual({
      slug: "share-a-deck",
      language: "en",
    });
  });
});
