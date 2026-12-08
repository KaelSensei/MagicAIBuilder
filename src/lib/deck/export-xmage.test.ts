/**
 * The XMage `.dck` export (I-50 requirement 3.2): `NAME:`, main-deck lines
 * `N [SET:NUM] Name`, then `SB:` lines holding only the commanders and the
 * companion, so XMage's Commander validator sees 1 to 3 sideboard cards.
 * Sociable: run through `exportDeck`, the export entry point the dialog
 * calls.
 */
import { describe, expect, it } from "vitest";
import {
  exportContextOf,
  exportDeck,
  NO_EXPORT_CONTEXT,
} from "@/lib/deck/export";
import { XMAGE_EXPORT_V1 } from "@/lib/deck/exports/fixtures/xmage-v1";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aCardPlatformInfo } from "@/test/builders/platform";

const SOL_RING_ID = "00000000-0000-4000-8000-0000000000a1";
const SIDAR_ID = "00000000-0000-4000-8000-0000000000a2";
const DELVER_ID = "00000000-0000-4000-8000-0000000000a3";
const BONECRUSHER_ID = "00000000-0000-4000-8000-0000000000a4";
const FIRE_ICE_ID = "00000000-0000-4000-8000-0000000000a5";
const LURRUS_ID = "00000000-0000-4000-8000-0000000000a6";

/**
 * The printings of Sol Ring (C21 263) and Lurrus of the Dream-Den (IKO 226),
 * for a test about notices other than `printingMissing`.
 */
const KNOWN_PRINTINGS = exportContextOf([
  aCardPlatformInfo({
    scryfallId: SOL_RING_ID,
    setCode: "c21",
    collectorNumber: "263",
  }),
  aCardPlatformInfo({
    scryfallId: LURRUS_ID,
    setCode: "iko",
    collectorNumber: "226",
  }),
]);

const SIDAR = aDeckCard({ id: "sidar", name: "Sidar Kondo of Jamuraa" });
const VIAL_SMASHER = aDeckCard({ id: "vial", name: "Vial Smasher the Fierce" });
const LURRUS = aDeckCard({ id: "lurrus", name: "Lurrus of the Dream-Den" });
const SOL_RING = aDeckCard({ id: "sol-ring", name: "Sol Ring" });
const NEGATE = aDeckCard({
  id: "negate",
  name: "Negate",
  quantity: 2,
  zone: "sideboard",
});
const COUNTERSPELL = aDeckCard({
  id: "counterspell",
  name: "Counterspell",
  quantity: 2,
  zone: "maybeboard",
});

describe("XMage export", () => {
  it("writes an empty deck as its NAME line alone, in a .dck file", () => {
    expect(
      exportDeck(aDeck({ name: "Empty Shell" }), "xmage", NO_EXPORT_CONTEXT)
    ).toEqual({
      content: "NAME:Empty Shell",
      fileName: "empty_shell.dck",
      mimeType: "text/plain",
      notices: [],
    });
  });

  it("writes a main-deck card of a known printing as N [SET:NUM] Name, the set upper-cased", () => {
    const deck = aDeck({
      name: "Printed",
      cards: [aDeckCard({ ...SOL_RING, quantity: 2, scryfallId: SOL_RING_ID })],
    });
    const context = exportContextOf([
      aCardPlatformInfo({
        scryfallId: SOL_RING_ID,
        setCode: "c21",
        collectorNumber: "263",
      }),
    ]);

    expect(exportDeck(deck, "xmage", context).content).toBe(
      ["NAME:Printed", "2 [C21:263] Sol Ring"].join("\n")
    );
  });

  it("writes a card of unknown printing with a [?:N] bracket, so XMage looks it up by name instead of skipping the line", () => {
    const deck = aDeck({
      name: "Unprinted",
      cards: [aDeckCard({ ...SOL_RING, scryfallId: SOL_RING_ID })],
    });

    expect(exportDeck(deck, "xmage", NO_EXPORT_CONTEXT).content).toBe(
      ["NAME:Unprinted", "1 [?:1] Sol Ring"].join("\n")
    );
  });

  it("reports a card it writes without a printing, with its copies, as XMage then picks a printing by the card's name", () => {
    const deck = aDeck({
      name: "Unprinted",
      cards: [aDeckCard({ ...SOL_RING, quantity: 2, scryfallId: SOL_RING_ID })],
    });

    expect(exportDeck(deck, "xmage", NO_EXPORT_CONTEXT).notices).toEqual([
      { kind: "printingMissing", cardName: "Sol Ring", quantity: 2 },
    ]);
  });

  it("gives each card of unknown printing its own placeholder, so XMage's fix of one line never rewrites the next", () => {
    // `DckDeckImporter` replaces a placeholder it has fixed once in every
    // later line holding it (L45–51, L111–116), so a shared `[?:?]` would
    // read the second card as the first card's printing.
    const deck = aDeck({
      name: "Unprinted Pair",
      cards: [SOL_RING, aDeckCard({ id: "signet", name: "Arcane Signet" })],
    });

    expect(exportDeck(deck, "xmage", NO_EXPORT_CONTEXT).content).toBe(
      ["NAME:Unprinted Pair", "1 [?:1] Sol Ring", "1 [?:2] Arcane Signet"].join(
        "\n"
      )
    );
  });

  it("numbers the SB: lines' placeholders after the main deck's, so no two lines of the file share one", () => {
    const deck = aDeck({
      name: "Sidar Ring",
      commander: SIDAR,
      cards: [SOL_RING],
    });

    expect(exportDeck(deck, "xmage", NO_EXPORT_CONTEXT).content).toBe(
      [
        "NAME:Sidar Ring",
        "1 [?:1] Sol Ring",
        "SB: 1 [?:2] Sidar Kondo of Jamuraa",
      ].join("\n")
    );
  });

  it("writes the commander, the partner and the companion as the only SB: lines", () => {
    const deck = aDeck({
      name: "Sidar Vial",
      commander: SIDAR,
      partner: VIAL_SMASHER,
      companion: LURRUS,
      cards: [SOL_RING],
    });

    expect(exportDeck(deck, "xmage", NO_EXPORT_CONTEXT).content).toBe(
      [
        "NAME:Sidar Vial",
        "1 [?:1] Sol Ring",
        "SB: 1 [?:2] Sidar Kondo of Jamuraa",
        "SB: 1 [?:3] Vial Smasher the Fierce",
        "SB: 1 [?:4] Lurrus of the Dream-Den",
      ].join("\n")
    );
  });

  it("leaves out each sideboard card and each Considering card, with a notice", () => {
    const deck = aDeck({
      name: "Extras",
      cards: [
        aDeckCard({ ...SOL_RING, scryfallId: SOL_RING_ID }),
        NEGATE,
        COUNTERSPELL,
      ],
    });

    expect(exportDeck(deck, "xmage", KNOWN_PRINTINGS)).toMatchObject({
      content: ["NAME:Extras", "1 [C21:263] Sol Ring"].join("\n"),
      notices: [
        {
          kind: "cardDropped",
          cardName: "Negate",
          quantity: 2,
          from: "sideboard",
        },
        {
          kind: "cardDropped",
          cardName: "Counterspell",
          quantity: 2,
          from: "maybeboard",
        },
      ],
    });
  });

  it("writes a double-faced card and an adventurer card by their front face, and a split card under its full name, as XMage names them", () => {
    const deck = aDeck({
      name: "Faces",
      cards: [
        aDeckCard({
          id: "delver",
          name: "Delver of Secrets // Insectile Aberration",
          scryfallId: DELVER_ID,
        }),
        aDeckCard({
          id: "bonecrusher",
          name: "Bonecrusher Giant // Stomp",
          scryfallId: BONECRUSHER_ID,
        }),
        aDeckCard({
          id: "fire-ice",
          name: "Fire // Ice",
          scryfallId: FIRE_ICE_ID,
        }),
      ],
    });
    const context = exportContextOf([
      aCardPlatformInfo({ scryfallId: DELVER_ID, layout: "transform" }),
      aCardPlatformInfo({ scryfallId: BONECRUSHER_ID, layout: "adventure" }),
      aCardPlatformInfo({ scryfallId: FIRE_ICE_ID, layout: "split" }),
    ]);

    expect(exportDeck(deck, "xmage", context).content).toBe(
      [
        "NAME:Faces",
        "1 [?:1] Delver of Secrets",
        "1 [?:2] Bonecrusher Giant",
        "1 [?:3] Fire // Ice",
      ].join("\n")
    );
  });

  it("writes the commanders' and the companion's printings on their SB: lines", () => {
    const deck = aDeck({
      name: "Printed Command Zone",
      commander: aDeckCard({ ...SIDAR, scryfallId: SIDAR_ID }),
    });
    const context = exportContextOf([
      aCardPlatformInfo({
        scryfallId: SIDAR_ID,
        setCode: "c16",
        collectorNumber: "47",
      }),
    ]);

    expect(exportDeck(deck, "xmage", context).content).toBe(
      [
        "NAME:Printed Command Zone",
        "SB: 1 [C16:47] Sidar Kondo of Jamuraa",
      ].join("\n")
    );
  });

  it("writes the companion once, and reports nothing, when the sideboard already holds it", () => {
    const printedLurrus = aDeckCard({ ...LURRUS, scryfallId: LURRUS_ID });
    const deck = aDeck({
      name: "Lurrus Twice",
      companion: printedLurrus,
      cards: [
        aDeckCard({ ...printedLurrus, id: "lurrus-sb", zone: "sideboard" }),
      ],
    });

    expect(exportDeck(deck, "xmage", KNOWN_PRINTINGS)).toMatchObject({
      content: [
        "NAME:Lurrus Twice",
        "SB: 1 [IKO:226] Lurrus of the Dream-Den",
      ].join("\n"),
      notices: [],
    });
  });
});

/**
 * A card line of the export: `DckDeckImporter`'s pattern
 * `(SB:)?\s*(\d*)\s*\[([^]:]+):([^]:]+)\]\s*(.*)\s*$` (I-50 source 12), with
 * the single spaces this export writes; a line it matches, XMage reads.
 */
const CARD_LINE = /^(SB: )?(\d+) \[([^\]:]+):([^\]:]+)\] (.+)$/;

describe("XMage validator mirror (I-50 testing strategy)", () => {
  const { input, expected } = XMAGE_EXPORT_V1;
  const lines = expected.content.split("\n").slice(1);

  it("writes every line after NAME: as a card line XMage's importer reads", () => {
    expect(lines.filter((line) => !CARD_LINE.test(line))).toEqual([]);
  });

  it("gives no two xmage/v1 lines the same unknown-printing bracket, as XMage's auto-fix carries one line's replacement to every later line holding it", () => {
    const unknownBrackets = lines.flatMap((line) => {
      const match = CARD_LINE.exec(line);
      return match?.[3] === "?" ? [`[?:${match[4]}]`] : [];
    });

    expect(unknownBrackets).toHaveLength(lines.length);
    expect(new Set(unknownBrackets).size).toBe(unknownBrackets.length);
  });

  it("gives the xmage/v1 sideboard 1 to 3 copies, one of each commander and of the companion", () => {
    // `DckDeckImporter` adds a line's quantity of copies to the sideboard, and
    // `AbstractCommander.validate` counts those copies, not the lines.
    const sideboard = lines.flatMap((line) => {
      const match = CARD_LINE.exec(line);
      return match?.[1] === undefined
        ? []
        : [{ quantity: Number(match[2]), name: match[5] }];
    });
    const copies = sideboard.reduce((sum, { quantity }) => sum + quantity, 0);

    expect(copies).toBeGreaterThanOrEqual(1);
    expect(copies).toBeLessThanOrEqual(3);
    expect(sideboard).toEqual([
      { quantity: 1, name: input.commander?.name },
      { quantity: 1, name: input.partner?.name },
      { quantity: 1, name: input.companion?.name },
    ]);
  });
});
