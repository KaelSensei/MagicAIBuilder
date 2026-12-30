/**
 * The glossary page (`/help/glossary`, I-64 slice 2): its metadata in the
 * reader's language, and the terms it hands its view, in one language.
 *
 * `next-intl/server` is replaced because outside a request it throws; the
 * stand-in reads the real catalogs (`src/test/server-intl.ts`).
 */
import { describe, expect, it, vi } from "vitest";
import { GlossaryView } from "@/components/glossary/GlossaryView";
import { propsHandedTo } from "@/test/page-tree";
import { getTranslations } from "@/test/server-intl";

const { mockGetTranslations } = vi.hoisted(() => ({
  mockGetTranslations: vi.fn(),
}));

vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
}));

import GlossaryPage, { generateMetadata } from "./page";

mockGetTranslations.mockImplementation(getTranslations);

function paramsFor(locale: string) {
  return { params: Promise.resolve({ locale }) };
}

async function termsHandedTo(locale: string) {
  const tree = await GlossaryPage(paramsFor(locale));
  return propsHandedTo(tree, GlossaryView)?.terms ?? [];
}

describe("the glossary page's metadata", () => {
  it.each([
    { locale: "en", title: "Glossary", canonical: "/help/glossary" },
    { locale: "fr", title: "Glossaire", canonical: "/fr/help/glossary" },
  ])(
    "names the page and its versions in the reader's language: $locale",
    async ({ locale, title, canonical }) => {
      expect(await generateMetadata(paramsFor(locale))).toEqual({
        title,
        description: expect.stringContaining("Commander"),
        alternates: {
          canonical,
          languages: {
            en: "/help/glossary",
            fr: "/fr/help/glossary",
            "x-default": "/help/glossary",
          },
        },
        openGraph: expect.objectContaining({ title: title, url: canonical }),
        twitter: expect.objectContaining({ title: title }),
      });
    }
  );
});

describe("the glossary page", () => {
  it("hands its view the same words in each language, each in its own alphabet", async () => {
    const [english, french] = await Promise.all([
      termsHandedTo("en"),
      termsHandedTo("fr"),
    ]);

    expect(english[0]?.name).toBe("Banned list");
    expect(french[0]?.name).toBe("À considérer");
    expect(french.map(({ id }) => id).toSorted()).toEqual(
      english.map(({ id }) => id).toSorted()
    );
  });

  it("words the bracket limits in the reader's language", async () => {
    const terms = await termsHandedTo("fr");
    const bracket = terms.find(({ id }) => id === "bracket");

    expect(bracket?.definition).toContain("4 Haute puissance");
  });
});
