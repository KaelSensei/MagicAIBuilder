/**
 * `next-intl/server` is replaced because outside a request it throws; the
 * stand-in reads the real catalogs.
 */
import { describe, expect, it, vi } from "vitest";
import { getTranslations } from "@/test/server-intl";

const { mockGetTranslations } = vi.hoisted(() => ({
  mockGetTranslations: vi.fn(),
}));

vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
}));

import { preconLineMetadata } from "./line-metadata";

mockGetTranslations.mockImplementation(getTranslations);

const COMPARISON = {
  kind: "compared",
  line: "c16",
  decks: [
    { id: "c16-one", version: 1, name: "One", commanderOracleId: "one" },
    { id: "c16-two", version: 3, name: "Two", commanderOracleId: "two" },
  ],
  rows: [],
} as const;

describe("preconLineMetadata", () => {
  it.each([
    ["en", "Commander 2016: compare the precons", "color identity"],
    ["fr", "Commander 2016 : comparer les precons", "identité de couleur"],
  ])("titles and describes the line in %s", async (locale, title, words) => {
    expect(
      await preconLineMetadata(locale, {
        setName: "Commander 2016",
        comparison: COMPARISON,
      })
    ).toEqual({
      title,
      description: expect.stringContaining(words),
      openGraph: expect.any(Object),
      twitter: expect.any(Object),
    });
  });

  it.each([
    ["en", "/precons/lines/c16", "The Commander decks of Commander 2016"],
    ["fr", "/fr/precons/lines/c16", "Les decks Commander de Commander 2016"],
  ])(
    "previews with the line's own image, at the address of its lists' versions, in %s",
    async (locale, url, alt) => {
      const { openGraph, twitter, title } = await preconLineMetadata(locale, {
        setName: "Commander 2016",
        comparison: COMPARISON,
      });

      const images = [
        { url: "/og/precons/lines/c16?v=1.3", width: 1200, height: 630, alt },
      ];
      expect(openGraph).toMatchObject({ title, url, images });
      expect(twitter).toMatchObject({
        card: "summary_large_image",
        title,
        images,
      });
    }
  );

  it("names the line by its set code when the set's name was not read", async () => {
    expect(
      await preconLineMetadata("en", { setName: null, comparison: COMPARISON })
    ).toMatchObject({ title: "C16: compare the precons" });
  });
});
