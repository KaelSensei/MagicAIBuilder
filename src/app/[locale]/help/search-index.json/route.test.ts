/**
 * The help search's index as a file (`/{locale}/help/search-index.json`, I-64
 * slices 9 and 10): what each language holds, and that the browser's reader
 * takes it as the build wrote it.
 *
 * `next-intl/server` is replaced because outside a request it throws; the
 * stand-in reads the real catalogs (`src/test/server-intl.ts`).
 */
import { describe, expect, it, vi } from "vitest";
import { SEARCH_INDEX } from "@/content/help/testing/search-index";
import { SUPPORTED_LOCALES } from "@/i18n/routing";
import { helpIndexPath, readHelpIndex } from "@/lib/help/help-index-request";
import { getTranslations } from "@/test/server-intl";

const { mockGetTranslations } = vi.hoisted(() => ({
  mockGetTranslations: vi.fn(),
}));

vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
}));

import { dynamicParams, generateStaticParams, GET } from "./route";

mockGetTranslations.mockImplementation(getTranslations);

const get = (locale: string) =>
  GET(new Request(`http://localhost/${locale}/help/search-index.json`), {
    params: Promise.resolve({ locale }),
  });

describe("the help search's index", () => {
  it("is written at build time in each served language, and in no other", () => {
    expect(generateStaticParams()).toEqual([
      { locale: "en" },
      { locale: "fr" },
    ]);
    expect(dynamicParams).toBe(false);
  });

  it.each(SUPPORTED_LOCALES)(
    "holds what the help page searches, as the browser reads it: %s",
    async (locale) => {
      const response = await get(locale);

      expect(readHelpIndex(await response.json())).toEqual(
        SEARCH_INDEX[locale]
      );
    }
  );

  it("is not a page for search engines", async () => {
    expect((await get("fr")).headers.get("X-Robots-Tag")).toBe("noindex");
  });

  it("refuses a language the site does not serve", async () => {
    expect((await get("de")).status).toBe(404);
  });

  it("stands where the browser asks for it", () => {
    expect(SUPPORTED_LOCALES.map(helpIndexPath)).toEqual([
      "/en/help/search-index.json",
      "/fr/help/search-index.json",
    ]);
  });
});
