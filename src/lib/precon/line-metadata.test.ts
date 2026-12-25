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
  decks: [],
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
    ).toEqual({ title, description: expect.stringContaining(words) });
  });

  it("names the line by its set code when the set's name was not read", async () => {
    expect(
      await preconLineMetadata("en", { setName: null, comparison: COMPARISON })
    ).toMatchObject({ title: "C16: compare the precons" });
  });
});
