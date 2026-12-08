/**
 * The XMage `.dck` export of a deck whose format has no commander (Standard,
 * Pioneer, Modern, Legacy, Vintage, Pauper: `hasCommander: false` in
 * `lib/deck/formats.ts`). Its sideboard is a real 15-card sideboard, which
 * XMage's constructed validator accepts (`Constructed.validate`), so the
 * export keeps it on `SB:` lines (I-50 requirement 1.3: sideboard cards
 * enter where the target's sideboard does not double as the command zone).
 * Sociable: run through `exportDeck`, the export entry point the dialog
 * calls.
 */
import { describe, expect, it } from "vitest";
import {
  exportContextOf,
  exportDeck,
  NO_EXPORT_CONTEXT,
  type ExportNotice,
} from "@/lib/deck/export";
import type { DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aCardPlatformInfo } from "@/test/builders/platform";

const NEGATE_ID = "00000000-0000-4000-8000-0000000000b1";

const LIGHTNING_BOLT = aDeckCard({
  id: "bolt",
  name: "Lightning Bolt",
  quantity: 4,
});
const LURRUS = aDeckCard({ id: "lurrus", name: "Lurrus of the Dream-Den" });
const SIDAR = aDeckCard({ id: "sidar", name: "Sidar Kondo of Jamuraa" });

/** A sideboard row of `quantity` copies. */
function aSideboardCard(
  name: string,
  quantity: number,
  overrides: Partial<DeckCard> = {}
): DeckCard {
  return aDeckCard({
    id: name.toLowerCase(),
    name,
    quantity,
    zone: "sideboard",
    ...overrides,
  });
}

/** The notice of a card line written with a `[?:N]` bracket. */
function printingMissing(cardName: string, quantity: number): ExportNotice {
  return { kind: "printingMissing", cardName, quantity };
}

describe("XMage export of a deck with no commander", () => {
  it("writes a Modern deck's 15-card sideboard as SB: lines with their quantities, and leaves out only its Considering cards", () => {
    const deck = aDeck({
      name: "Modern Burn",
      format: "modern",
      cards: [
        LIGHTNING_BOLT,
        aSideboardCard("Negate", 4, { scryfallId: NEGATE_ID }),
        aSideboardCard("Blood Moon", 3),
        aSideboardCard("Relic of Progenitus", 4),
        aSideboardCard("Engineered Explosives", 4),
        aDeckCard({
          id: "counterspell",
          name: "Counterspell",
          quantity: 2,
          zone: "maybeboard",
        }),
      ],
    });
    const context = exportContextOf([
      aCardPlatformInfo({
        scryfallId: NEGATE_ID,
        setCode: "m20",
        collectorNumber: "69",
      }),
    ]);

    expect(exportDeck(deck, "xmage", context)).toMatchObject({
      content: [
        "NAME:Modern Burn",
        "4 [?:1] Lightning Bolt",
        "SB: 4 [M20:69] Negate",
        "SB: 3 [?:3] Blood Moon",
        "SB: 4 [?:4] Relic of Progenitus",
        "SB: 4 [?:5] Engineered Explosives",
      ].join("\n"),
      notices: [
        {
          kind: "cardDropped",
          cardName: "Counterspell",
          quantity: 2,
          from: "maybeboard",
        },
        printingMissing("Lightning Bolt", 4),
        printingMissing("Blood Moon", 3),
        printingMissing("Relic of Progenitus", 4),
        printingMissing("Engineered Explosives", 4),
      ],
    });
  });

  it("writes the companion first among the SB: lines, as it starts the game outside the deck", () => {
    const deck = aDeck({
      name: "Lurrus Burn",
      format: "modern",
      companion: LURRUS,
      cards: [LIGHTNING_BOLT, aSideboardCard("Negate", 2)],
    });

    expect(exportDeck(deck, "xmage", NO_EXPORT_CONTEXT)).toMatchObject({
      content: [
        "NAME:Lurrus Burn",
        "4 [?:1] Lightning Bolt",
        "SB: 1 [?:2] Lurrus of the Dream-Den",
        "SB: 2 [?:3] Negate",
      ].join("\n"),
      notices: [
        printingMissing("Lightning Bolt", 4),
        printingMissing("Lurrus of the Dream-Den", 1),
        printingMissing("Negate", 2),
      ],
    });
  });

  it("writes the companion once, in its sideboard place, when the sideboard already holds it", () => {
    const deck = aDeck({
      name: "Lurrus Twice",
      format: "pioneer",
      companion: LURRUS,
      cards: [
        aSideboardCard("Negate", 2),
        aSideboardCard(LURRUS.name, 1, { id: "lurrus-sb" }),
      ],
    });

    expect(exportDeck(deck, "xmage", NO_EXPORT_CONTEXT)).toMatchObject({
      content: [
        "NAME:Lurrus Twice",
        "SB: 2 [?:1] Negate",
        "SB: 1 [?:2] Lurrus of the Dream-Den",
      ].join("\n"),
      notices: [
        printingMissing("Negate", 2),
        printingMissing("Lurrus of the Dream-Den", 1),
      ],
    });
  });

  it("writes a commander the deck kept from another format first in the main deck, with a notice", () => {
    const deck = aDeck({
      name: "Was Commander",
      format: "legacy",
      commander: SIDAR,
      cards: [LIGHTNING_BOLT],
    });

    expect(exportDeck(deck, "xmage", NO_EXPORT_CONTEXT)).toMatchObject({
      content: [
        "NAME:Was Commander",
        "1 [?:1] Sidar Kondo of Jamuraa",
        "4 [?:2] Lightning Bolt",
      ].join("\n"),
      notices: [
        {
          kind: "cardMoved",
          cardName: "Sidar Kondo of Jamuraa",
          quantity: 1,
          from: "commandZone",
          to: "mainDeck",
        },
        printingMissing("Sidar Kondo of Jamuraa", 1),
        printingMissing("Lightning Bolt", 4),
      ],
    });
  });
});
