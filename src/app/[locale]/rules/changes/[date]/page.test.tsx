/**
 * The page of one Commander announcement (`/rules/changes/[date]`, I-48 requirement 5.1): a day
 * with no announcement is not found, and the page is kept out of search engines' index until its
 * French text has been reviewed (5.6).
 *
 * `next-intl/server` is replaced because outside a request it throws; the stand-in reads the real
 * catalogs (`src/test/server-intl.ts`). `next/navigation`'s `notFound` is replaced so the test
 * can see it was called.
 */
import { Children, isValidElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { CommanderAnnouncementView } from "@/modules/rules-reference/ui/CommanderAnnouncementView";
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
  it.each(["2026-02-09", "2025-02-11", "2026-12-14"])(
    "renders the announcement of the day it names (%s)",
    async (date) => {
      const page = await CommanderAnnouncementPage(paramsFor("en", date));
      const view = Children.toArray(page.props.children).find(
        (child) =>
          isValidElement(child) && child.type === CommanderAnnouncementView
      );

      expect(view).toMatchObject({ props: { announcement: { date } } });
    }
  );

  it.each([
    ["a day with no announcement", "2026-02-10"],
    ["the day after an announcement", "2025-02-12"],
    ["a day that does not exist", "2025-13-40"],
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
    [
      "en",
      "/rules/changes/2026-02-09",
      "Commander changes of February 9, 2026",
    ],
    [
      "fr",
      "/fr/rules/changes/2026-02-09",
      "Changements Commander du 9 février 2026",
    ],
  ])(
    "asks search engines not to index it, and previews in a chat titled with its day, in %s",
    async (locale, url, title) => {
      const description = expect.stringContaining(
        locale === "en" ? "February 9, 2026" : "9 février 2026"
      );

      expect(
        await generateMetadata(paramsFor(locale, "2026-02-09"))
      ).toMatchObject({
        title,
        description,
        robots: { index: false },
        openGraph: { title, description, url },
        twitter: { title, description },
      });
    }
  );
});
