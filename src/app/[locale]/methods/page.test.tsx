/**
 * The methods page (`/methods`, I-34 slice 3): its metadata, and the texts and
 * address it hands its view, in the reader's language.
 *
 * `next-intl/server` is replaced because outside a request it throws; the
 * stand-in reads the real catalogs (`src/test/server-intl.ts`).
 */
import { describe, expect, it, vi } from "vitest";
import { MethodsView } from "@/components/methods/MethodsView";
import { siteUrl } from "@/lib/seo/alternates";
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

import MethodsPage, { generateMetadata } from "./page";

mockGetTranslations.mockImplementation(getTranslations);

function paramsFor(locale: string) {
  return { params: Promise.resolve({ locale }) };
}

async function propsIn(locale: string) {
  return propsHandedTo(await MethodsPage(paramsFor(locale)), MethodsView);
}

describe("the methods page's metadata", () => {
  it("offers the English page to search engines, in English alone", async () => {
    expect(await generateMetadata(paramsFor("en"))).toEqual({
      title: "How our figures are computed",
      description: expect.stringContaining("Commander"),
      alternates: {
        canonical: "/methods",
        languages: { en: "/methods", "x-default": "/methods" },
      },
      openGraph: expect.objectContaining({
        title: "How our figures are computed",
        url: "/methods",
      }),
      twitter: expect.objectContaining({
        title: "How our figures are computed",
      }),
    });
  });

  it("asks search engines to leave out the French page until its French is reviewed (I-34 5.3)", async () => {
    expect(await generateMetadata(paramsFor("fr"))).toEqual({
      title: "Comment nos chiffres sont calculés",
      description: expect.stringContaining("Commander"),
      robots: { index: false },
      openGraph: expect.objectContaining({
        title: "Comment nos chiffres sont calculés",
        url: "/fr/methods",
      }),
      twitter: expect.objectContaining({
        title: "Comment nos chiffres sont calculés",
      }),
    });
  });
});

describe("the methods page", () => {
  it.each([
    ["en", "Estimated bracket", "/methods"],
    ["fr", "Bracket estimé", "/fr/methods"],
  ])(
    "hands its view the texts and the address in the reader's language: %s",
    async (locale, firstMethod, path) => {
      const props = await propsIn(locale);

      expect(props?.content.methods[0]?.name).toBe(firstMethod);
      expect(props?.url).toBe(`${siteUrl()}${path}`);
      // Without it the page would render per request instead of at build time.
      expect(setRequestLocale).toHaveBeenLastCalledWith(locale);
    }
  );

  it("quotes the panels' names in the reader's language", async () => {
    const props = await propsIn("fr");

    expect(props?.content.methods[0]?.shownIn).toContain(
      "Audit de l'estimation du bracket"
    );
  });
});
