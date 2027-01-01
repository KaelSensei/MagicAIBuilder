/**
 * The Comprehensive Rules page (`/rules/comprehensive`) stays public but is
 * kept out of search engines' index (I-34 slice 2): it reproduces Wizards'
 * text verbatim, so it is not this site's page to offer. Like the empty
 * commander page, a `noindex` page declares no canonical address.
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

import { generateMetadata } from "./page";

mockGetTranslations.mockImplementation(getTranslations);

function paramsFor(locale: string) {
  return { params: Promise.resolve({ locale }) };
}

describe("the Comprehensive Rules page's metadata", () => {
  it("asks search engines not to index it, and previews in a chat under its English title", async () => {
    expect(await generateMetadata(paramsFor("en"))).toEqual({
      title: "Comprehensive Rules",
      description:
        "Browse the official Magic: The Gathering Comprehensive Rules, chapter by chapter, including the full glossary.",
      robots: { index: false },
      openGraph: expect.objectContaining({
        title: "Comprehensive Rules",
        url: "/rules/comprehensive",
      }),
      twitter: expect.objectContaining({ title: "Comprehensive Rules" }),
    });
  });

  it("asks search engines not to index it under /fr, and previews in a chat under its French title", async () => {
    expect(await generateMetadata(paramsFor("fr"))).toEqual({
      title: "Règles complètes",
      description:
        "Parcourez les règles complètes officielles de Magic: The Gathering, chapitre par chapitre, glossaire compris.",
      robots: { index: false },
      openGraph: expect.objectContaining({
        title: "Règles complètes",
        url: "/fr/rules/comprehensive",
      }),
      twitter: expect.objectContaining({ title: "Règles complètes" }),
    });
  });
});
