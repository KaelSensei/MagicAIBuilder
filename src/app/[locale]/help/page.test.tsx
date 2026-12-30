/**
 * The help index (`/help`, I-64 slice 3): its metadata, and the articles it
 * hands its view in the reader's language.
 *
 * `next-intl/server` is replaced because outside a request it throws; the
 * stand-in reads the real catalogs (`src/test/server-intl.ts`).
 */
import { describe, expect, it, vi } from "vitest";
import { HelpIndexView } from "@/components/help/HelpIndexView";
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

import HelpIndexPage, { generateMetadata } from "./page";

mockGetTranslations.mockImplementation(getTranslations);

function paramsFor(locale: string) {
  return { params: Promise.resolve({ locale }) };
}

describe("the help index's metadata", () => {
  it("offers the English page to search engines, in English alone", async () => {
    expect(await generateMetadata(paramsFor("en"))).toEqual({
      title: "Help",
      description: expect.stringContaining("Commander"),
      alternates: {
        canonical: "/help",
        languages: { en: "/help", "x-default": "/help" },
      },
      openGraph: expect.objectContaining({ title: "Help", url: "/help" }),
      twitter: expect.objectContaining({ title: "Help" }),
    });
  });

  it("asks search engines to leave out the French page until its French is read (I-34 5.3)", async () => {
    expect(await generateMetadata(paramsFor("fr"))).toEqual({
      title: "Aide",
      description: expect.stringContaining("Commander"),
      robots: { index: false },
      openGraph: expect.objectContaining({ title: "Aide", url: "/fr/help" }),
      twitter: expect.objectContaining({ title: "Aide" }),
    });
  });
});

describe("the help index", () => {
  it.each([
    ["en", "Import a deck"],
    ["fr", "Importer un deck"],
  ])(
    "lists the articles in the reader's language: %s",
    async (locale, title) => {
      const props = propsHandedTo(
        await HelpIndexPage(paramsFor(locale)),
        HelpIndexView
      );

      expect(props?.cards.map((card) => card.title)).toContain(title);
      // Without it the page would render per request instead of at build time.
      expect(setRequestLocale).toHaveBeenLastCalledWith(locale);
    }
  );

  it.each([
    ["en", "One of Wizards’ 5 levels"],
    ["fr", "L’un des 5 niveaux de Wizards"],
  ])(
    "hands its search every article and the glossary, the facts filled in: %s",
    async (locale, definition) => {
      const props = propsHandedTo(
        await HelpIndexPage(paramsFor(locale)),
        HelpIndexView
      );

      expect(props?.searchIndex.articles.map(({ card }) => card)).toEqual(
        props?.cards
      );
      expect(
        props?.searchIndex.terms.find(({ term }) => term.id === "bracket")?.term
          .definition
      ).toContain(definition);
    }
  );
});
