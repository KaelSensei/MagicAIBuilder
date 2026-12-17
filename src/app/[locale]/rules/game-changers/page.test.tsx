/**
 * The Game Changers page (`/rules/game-changers`) is offered to search
 * engines (I-34 slice 2): its title and description in the reader's locale,
 * its canonical address, and its English, French and default versions
 * (I-34 5.2), the same set the deck, profile and commander pages declare.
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

/** The page's address in each served locale, plus `x-default` (I-34 5.2). */
const LANGUAGES = {
  en: "/rules/game-changers",
  fr: "/fr/rules/game-changers",
  "x-default": "/rules/game-changers",
};

describe("the Game Changers page's metadata", () => {
  it("names its English address as canonical, and its English, French and default versions", async () => {
    expect(await generateMetadata(paramsFor("en"))).toEqual({
      title: "Game Changers & Banlist — MagicAIBuilder",
      description:
        "Browse the full list of Commander Game Changers and banned cards, with pagination.",
      alternates: { canonical: "/rules/game-changers", languages: LANGUAGES },
    });
  });

  it("names its French address as canonical under /fr, with the same versions", async () => {
    expect(await generateMetadata(paramsFor("fr"))).toEqual({
      title: "Cartes à impact & Liste de ban — MagicAIBuilder",
      description:
        "Parcourez la liste complète des cartes à impact et des cartes bannies en Commander, page par page.",
      alternates: {
        canonical: "/fr/rules/game-changers",
        languages: LANGUAGES,
      },
    });
  });
});
