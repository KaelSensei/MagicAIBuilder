/**
 * `next-intl/server` is replaced because outside a request it throws; the
 * stand-in reads the real catalogs.
 */
import { createFormatter } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import { getTranslations } from "@/test/server-intl";

const { mockGetTranslations, mockGetFormatter } = vi.hoisted(() => ({
  mockGetTranslations: vi.fn(),
  mockGetFormatter: vi.fn(),
}));

vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
  getFormatter: mockGetFormatter,
}));

import { preconDeckMetadata } from "./precon-deck-metadata";

mockGetTranslations.mockImplementation(getTranslations);
mockGetFormatter.mockImplementation(
  async ({ locale }: { readonly locale: string }) => createFormatter({ locale })
);

const DECK = {
  summary: {
    id: "fdc-keen-engineering",
    version: 1,
    setCode: "fdc",
    name: "Keen Engineering",
    releaseDate: "2026-10-02",
    sourceUrl: "https://example.com/list",
    sourceReadAt: "2026-12-25",
    cardCount: 100,
    commanderPrintingId: "sai",
  },
  commander: { name: "Sai, Master Thopterist", imageUri: "" },
};

describe("preconDeckMetadata", () => {
  it("names the deck, its commander and its canonical address in French", async () => {
    const metadata = await preconDeckMetadata("fr", DECK);

    expect(metadata.title).toBe(
      "Keen Engineering : la liste complète des cartes"
    );
    expect(metadata.description).toBe(
      "Les 100 cartes de Keen Engineering, un deck Commander officiel mené par Sai, Master Thopterist et sorti le 2 octobre 2026. Ouvrez-le comme votre deck, puis voyez ce que vous avez changé."
    );
    expect(metadata.alternates).toMatchObject({
      canonical: "/fr/precons/fdc-keen-engineering",
      languages: { en: "/precons/fdc-keen-engineering" },
    });
    expect(metadata.openGraph).toMatchObject({
      url: "/fr/precons/fdc-keen-engineering",
      description: metadata.description,
    });
  });

  it("leaves the commander out when its card could not be read", async () => {
    const { description } = await preconDeckMetadata("en", {
      ...DECK,
      commander: { name: null, imageUri: "" },
    });

    expect(description).toBe(
      "The 100 cards of Keen Engineering, an official Commander deck released on October 2, 2026. Open it as your own deck, then see what you changed."
    );
  });
});
