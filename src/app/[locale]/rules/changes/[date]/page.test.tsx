/**
 * The page of one Commander announcement (`/rules/changes/[date]`, I-48 requirement 5.1): a day
 * with no announcement is not found, and the page is kept out of search engines' index until its
 * French text has been reviewed (5.6).
 *
 * `next-intl/server` is replaced because outside a request it throws; the stand-in reads the real
 * catalogs (`src/test/server-intl.ts`). `next/navigation`'s `notFound` is replaced so the test
 * can see it was called.
 */
import { describe, expect, it, vi } from "vitest";
import { getTranslations } from "@/test/server-intl";

const { mockGetTranslations } = vi.hoisted(() => ({
  mockGetTranslations: vi.fn(),
}));

vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
}));
vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

import CommanderAnnouncementPage, { generateMetadata } from "./page";

mockGetTranslations.mockImplementation(getTranslations);

function paramsFor(locale: string, date: string) {
  return { params: Promise.resolve({ locale, date }) };
}

describe("the page of one Commander announcement", () => {
  it("renders the announcement of a known day", async () => {
    await expect(
      CommanderAnnouncementPage(paramsFor("en", "2026-02-09"))
    ).resolves.toBeTruthy();
  });

  it.each([
    ["a day with no announcement", "2026-02-10"],
    ["a malformed day", "february"],
  ])("is not found for %s", async (_case, date) => {
    await expect(
      CommanderAnnouncementPage(paramsFor("en", date))
    ).rejects.toThrow("NOT_FOUND");
    await expect(generateMetadata(paramsFor("en", date))).rejects.toThrow(
      "NOT_FOUND"
    );
  });

  it.each([
    ["en", "Commander changes of February 9, 2026 — MagicAIBuilder"],
    ["fr", "Changements Commander du 9 février 2026 — MagicAIBuilder"],
  ])(
    "asks search engines not to index it, titled with its day in %s",
    async (locale, title) => {
      expect(
        await generateMetadata(paramsFor(locale, "2026-02-09"))
      ).toMatchObject({
        title,
        description: expect.stringContaining(
          locale === "en" ? "February 9, 2026" : "9 février 2026"
        ),
        robots: { index: false },
      });
    }
  );
});
