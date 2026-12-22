/**
 * Which export targets a deck's page offers a visitor (I-50 requirement 5.2):
 * every target when the page holds each card's printing, and only those that
 * write the owner's file without one when it does not.
 */
import { describe, expect, it } from "vitest";
import {
  EXPORT_TARGETS,
  NO_EXPORT_CONTEXT,
  exportContextOf,
  exportDeck,
} from "@/lib/deck/export";
import {
  EXPORT_LAYOUT_CONTEXT_V1,
  EXPORT_LAYOUT_DECK_V1,
} from "@/lib/deck/exports/fixtures/export-fixture";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { OWNER_EXPORT_OFFER, viewerExportOffer } from "./export-offer";

/** One card of each layout, every fact of its printing known. */
const EVERY_FACT_KNOWN = exportContextOf(
  [...EXPORT_LAYOUT_CONTEXT_V1.platforms.values()].map((facts, index) => ({
    ...facts,
    setCode: "cmm",
    collectorNumber: `${index + 1}`,
    games: ["paper", "arena", "mtgo"],
    platformSetCodes: "read",
    arenaSetCode: "CMM",
    mtgoSetCode: "CMM",
    mtgoId: 1000 + index,
    pictures: [
      {
        imageUrl: `https://cards.scryfall.io/large/front/${index}.jpg`,
        artist: "Volkan Baǵa",
      },
    ],
  }))
);

const WITHOUT_PRINTINGS = aDeck({
  commander: aDeckCard({ name: "Atraxa, Praetors' Voice" }),
  cards: [aDeckCard({ id: "sol-ring", name: "Sol Ring" })],
});

describe("viewerExportOffer", () => {
  it("offers every target, in the dialog's order, when each card's printing is known", () => {
    const offer = viewerExportOffer(EXPORT_LAYOUT_DECK_V1);

    expect(offer.targets).toEqual([...EXPORT_TARGETS]);
    expect(offer.withheld).toEqual([]);
  });

  // The proof behind the split: a target is offered without printings only
  // when its file does not change with them.
  it.each(EXPORT_TARGETS)(
    "offers %s without printings only when they change nothing in its file",
    (target) => {
      const withFacts = exportDeck(
        EXPORT_LAYOUT_DECK_V1,
        target,
        EVERY_FACT_KNOWN
      );
      const withoutFacts = exportDeck(
        EXPORT_LAYOUT_DECK_V1,
        target,
        NO_EXPORT_CONTEXT
      );
      const { targets, withheld } = viewerExportOffer(WITHOUT_PRINTINGS);

      const sameFile = withFacts.content === withoutFacts.content;
      expect(targets.includes(target)).toBe(sameFile);
      expect(withheld.includes(target)).toBe(!sameFile);
    }
  );

  it.each(["commander", "partner", "companion"] as const)(
    "withholds them when only the %s has no printing",
    (slot) => {
      const deck = aDeck({
        [slot]: aDeckCard({ name: "Atraxa, Praetors' Voice" }),
        cards: [aDeckCard({ name: "Sol Ring", scryfallId: "sol-ring" })],
      });

      expect(viewerExportOffer(deck).withheld).toContain("mtgo");
    }
  );

  it("never offers the proxy sheets, which need the rules text no visitor's page holds", () => {
    expect(viewerExportOffer(EXPORT_LAYOUT_DECK_V1).proxySheets).toBe(false);
    expect(viewerExportOffer(WITHOUT_PRINTINGS).proxySheets).toBe(false);
  });
});

it("offers the owner everything", () => {
  expect(OWNER_EXPORT_OFFER).toEqual({
    targets: [...EXPORT_TARGETS],
    withheld: [],
    proxySheets: true,
  });
});
