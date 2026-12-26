/**
 * What the link image of a precon and of a precon line says.
 * `next-intl/server` is replaced because outside a request it throws; the
 * stand-in reads the real catalogs.
 */
import { createFormatter } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import type { PreconVersion } from "@/lib/precon/catalogue";
import { getTranslations } from "@/test/server-intl";

const { mockGetTranslations, mockGetFormatter } = vi.hoisted(() => ({
  mockGetTranslations: vi.fn(),
  mockGetFormatter: vi.fn(),
}));

vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
  getFormatter: mockGetFormatter,
}));

import {
  preconLineSocialImage,
  preconSocialImage,
} from "./precon-social-image";

mockGetTranslations.mockImplementation(getTranslations);
mockGetFormatter.mockImplementation(
  async ({ locale }: { readonly locale: string }) => createFormatter({ locale })
);

function precon(overrides: Partial<PreconVersion> = {}): PreconVersion {
  return {
    id: "c20-partners",
    version: 1,
    setCode: "c20",
    setName: "Commander 2020",
    name: "Partners in Crime",
    commanderOracleId: "tymna",
    commanders: [
      { name: "Kraum, Ludevic's Opus", colorIdentity: ["R", "U"] },
      { name: "Tymna the Weaver", colorIdentity: ["W", "B"] },
    ],
    releaseDate: "2020-04-17",
    sourceUrl: "https://example.com/list",
    sourceReadAt: "2026-12-26",
    cards: [
      { scryfallId: "kraum", quantity: 1, zone: "commander" },
      { scryfallId: "tymna", quantity: 1, zone: "commander" },
      { scryfallId: "island", quantity: 98, zone: "main" },
    ],
    ...overrides,
  };
}

describe("preconSocialImage", () => {
  // CR 903.4: the colour identities of both commanders, together.
  it("names the deck, both commanders, their colours, its set, its card count and its release", async () => {
    expect(await preconSocialImage(precon())).toEqual({
      name: "Partners in Crime",
      colorIdentity: ["W", "U", "B", "R"],
      details: [
        { text: "Kraum, Ludevic's Opus + Tymna the Weaver", lines: 2 },
        { text: "Official deck of Commander 2020" },
        { text: "100 cards · Released April 17, 2020" },
      ],
    });
  });
});

describe("preconLineSocialImage", () => {
  it("names the line, its decks, their colours, their number and their release", async () => {
    const line = [
      precon({
        name: "Symbiotic Swarm",
        commanders: [{ name: "Kathril", colorIdentity: ["B", "G"] }],
      }),
      precon({
        name: "Arcane Maelstrom",
        commanders: [{ name: "Kalamax", colorIdentity: ["U"] }],
      }),
    ];

    expect(await preconLineSocialImage(line)).toEqual({
      name: "Commander 2020",
      colorIdentity: ["U", "B", "G"],
      details: [
        { text: "Symbiotic Swarm · Arcane Maelstrom", lines: 2 },
        { text: "2 Commander decks · Released April 17, 2020" },
      ],
    });
  });
});
