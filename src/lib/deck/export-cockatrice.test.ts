/**
 * The Cockatrice `.cod` export (I-50 requirement 3.1): a `cockatrice_deck`
 * version 1 file, with the commanders in `main` and the first one as the
 * banner card, the companion and the sideboard in `side`, and each card's
 * printing when the deck and its export context know it. Sociable: run
 * through `exportDeck`, the export entry point the dialog calls.
 */
import { describe, expect, it } from "vitest";
import {
  exportContextOf,
  exportDeck,
  NO_EXPORT_CONTEXT,
  type ExportNotice,
} from "@/lib/deck/export";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aCardPlatformInfo } from "@/test/builders/platform";

const SIDAR_ID = "00000000-0000-4000-8000-0000000000a1";
const SOL_RING_ID = "00000000-0000-4000-8000-0000000000a2";
const DELVER_ID = "00000000-0000-4000-8000-0000000000a3";
const BONECRUSHER_ID = "00000000-0000-4000-8000-0000000000a4";
const VIAL_SMASHER_ID = "00000000-0000-4000-8000-0000000000a5";

const SIDAR = aDeckCard({ id: "sidar", name: "Sidar Kondo of Jamuraa" });
const VIAL_SMASHER = aDeckCard({ id: "vial", name: "Vial Smasher the Fierce" });
const SOL_RING = aDeckCard({ id: "sol-ring", name: "Sol Ring" });
const LURRUS = aDeckCard({ id: "lurrus", name: "Lurrus of the Dream-Den" });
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

/** The notice of a card written by its name alone. */
function printingMissing(cardName: string, quantity: number): ExportNotice {
  return { kind: "printingMissing", cardName, quantity };
}

/** The file's lines, joined as the export writes them. */
function codFile(...lines: readonly string[]): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<cockatrice_deck version="1">',
    ...lines,
    "</cockatrice_deck>",
  ].join("\n");
}

describe("Cockatrice export", () => {
  it("writes an empty deck as a version 1 deck file with its name, empty comments and no zone", () => {
    const result = exportDeck(
      aDeck({ name: "Empty Shell" }),
      "cockatrice",
      NO_EXPORT_CONTEXT
    );

    expect(result).toEqual({
      content: codFile(
        "    <deckname>Empty Shell</deckname>",
        "    <comments></comments>"
      ),
      fileName: "empty_shell.cod",
      mimeType: "application/xml",
      notices: [],
    });
  });

  it("writes the commander and the partner first in the main zone, and the first commander as the banner card", () => {
    const deck = aDeck({
      name: "Sidar Vial",
      commander: SIDAR,
      partner: VIAL_SMASHER,
      cards: [
        SOL_RING,
        aDeckCard({ id: "plains", name: "Plains", quantity: 10 }),
      ],
    });

    expect(exportDeck(deck, "cockatrice", NO_EXPORT_CONTEXT).content).toBe(
      codFile(
        "    <deckname>Sidar Vial</deckname>",
        '    <bannerCard providerId="">Sidar Kondo of Jamuraa</bannerCard>',
        "    <comments></comments>",
        '    <zone name="main">',
        '        <card number="1" name="Sidar Kondo of Jamuraa"/>',
        '        <card number="1" name="Vial Smasher the Fierce"/>',
        '        <card number="1" name="Sol Ring"/>',
        '        <card number="10" name="Plains"/>',
        "    </zone>"
      )
    );
  });

  it("reports a card the deck stores no printing for, with its copies, as Cockatrice then takes the printing it prefers for the card's name", () => {
    const deck = aDeck({
      name: "Unprinted",
      cards: [aDeckCard({ ...SOL_RING, quantity: 2 })],
    });

    expect(exportDeck(deck, "cockatrice", NO_EXPORT_CONTEXT).notices).toEqual([
      { kind: "printingMissing", cardName: "Sol Ring", quantity: 2 },
    ]);
  });

  it("reports each commander it writes into the main deck, as the file has no command zone", () => {
    const deck = aDeck({
      commander: aDeckCard({ ...SIDAR, scryfallId: SIDAR_ID }),
      partner: aDeckCard({ ...VIAL_SMASHER, scryfallId: VIAL_SMASHER_ID }),
    });

    expect(exportDeck(deck, "cockatrice", NO_EXPORT_CONTEXT).notices).toEqual([
      {
        kind: "cardMoved",
        cardName: "Sidar Kondo of Jamuraa",
        quantity: 1,
        from: "commandZone",
        to: "mainDeck",
      },
      {
        kind: "cardMoved",
        cardName: "Vial Smasher the Fierce",
        quantity: 1,
        from: "commandZone",
        to: "mainDeck",
      },
    ]);
  });

  it("writes the companion, then the sideboard cards, in the side zone, with no notice of a card left out or moved", () => {
    const deck = aDeck({
      name: "Lurrus Side",
      companion: LURRUS,
      cards: [SOL_RING, NEGATE],
    });

    expect(exportDeck(deck, "cockatrice", NO_EXPORT_CONTEXT)).toMatchObject({
      content: codFile(
        "    <deckname>Lurrus Side</deckname>",
        "    <comments></comments>",
        '    <zone name="main">',
        '        <card number="1" name="Sol Ring"/>',
        "    </zone>",
        '    <zone name="side">',
        '        <card number="1" name="Lurrus of the Dream-Den"/>',
        '        <card number="2" name="Negate"/>',
        "    </zone>"
      ),
      notices: [
        printingMissing("Sol Ring", 1),
        printingMissing("Lurrus of the Dream-Den", 1),
        printingMissing("Negate", 2),
      ],
    });
  });

  it("writes the companion once, in its sideboard place, when the sideboard already holds it", () => {
    const deck = aDeck({
      name: "Lurrus Twice",
      companion: LURRUS,
      cards: [
        NEGATE,
        aDeckCard({ ...LURRUS, id: "lurrus-sb", zone: "sideboard" }),
      ],
    });

    expect(exportDeck(deck, "cockatrice", NO_EXPORT_CONTEXT).content).toBe(
      codFile(
        "    <deckname>Lurrus Twice</deckname>",
        "    <comments></comments>",
        '    <zone name="side">',
        '        <card number="2" name="Negate"/>',
        '        <card number="1" name="Lurrus of the Dream-Den"/>',
        "    </zone>"
      )
    );
  });

  it("writes a companion with no sideboard alone in the side zone", () => {
    const deck = aDeck({ name: "Lurrus Alone", companion: LURRUS });

    expect(exportDeck(deck, "cockatrice", NO_EXPORT_CONTEXT).content).toBe(
      codFile(
        "    <deckname>Lurrus Alone</deckname>",
        "    <comments></comments>",
        '    <zone name="side">',
        '        <card number="1" name="Lurrus of the Dream-Den"/>',
        "    </zone>"
      )
    );
  });

  it("writes a known printing's set code upper-cased, its collector number and its Scryfall id, and the banner card's Scryfall id", () => {
    const deck = aDeck({
      name: "Printed",
      commander: aDeckCard({ ...SIDAR, scryfallId: SIDAR_ID }),
      cards: [aDeckCard({ ...SOL_RING, scryfallId: SOL_RING_ID })],
    });
    const context = exportContextOf([
      aCardPlatformInfo({
        scryfallId: SIDAR_ID,
        setCode: "c16",
        collectorNumber: "47",
      }),
      aCardPlatformInfo({
        scryfallId: SOL_RING_ID,
        setCode: "c21",
        collectorNumber: "263",
      }),
    ]);

    expect(exportDeck(deck, "cockatrice", context).content).toBe(
      codFile(
        "    <deckname>Printed</deckname>",
        `    <bannerCard providerId="${SIDAR_ID}">Sidar Kondo of Jamuraa</bannerCard>`,
        "    <comments></comments>",
        '    <zone name="main">',
        `        <card number="1" name="Sidar Kondo of Jamuraa" setShortName="C16" collectorNumber="47" uuid="${SIDAR_ID}"/>`,
        `        <card number="1" name="Sol Ring" setShortName="C21" collectorNumber="263" uuid="${SOL_RING_ID}"/>`,
        "    </zone>"
      )
    );
  });

  it("writes the Scryfall id alone for a printing the export context has no facts for", () => {
    const deck = aDeck({
      name: "Unread",
      cards: [aDeckCard({ ...SOL_RING, scryfallId: SOL_RING_ID })],
    });

    expect(exportDeck(deck, "cockatrice", NO_EXPORT_CONTEXT).content).toBe(
      codFile(
        "    <deckname>Unread</deckname>",
        "    <comments></comments>",
        '    <zone name="main">',
        `        <card number="1" name="Sol Ring" uuid="${SOL_RING_ID}"/>`,
        "    </zone>"
      )
    );
  });

  it("writes a double-faced card by its front face and an adventurer card under its full name, as Cockatrice's card database names them", () => {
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
      ],
    });
    const context = exportContextOf([
      aCardPlatformInfo({ scryfallId: DELVER_ID, layout: "transform" }),
      aCardPlatformInfo({ scryfallId: BONECRUSHER_ID, layout: "adventure" }),
    ]);

    expect(exportDeck(deck, "cockatrice", context).content).toBe(
      codFile(
        "    <deckname>Faces</deckname>",
        "    <comments></comments>",
        '    <zone name="main">',
        `        <card number="1" name="Delver of Secrets" uuid="${DELVER_ID}"/>`,
        `        <card number="1" name="Bonecrusher Giant // Stomp" uuid="${BONECRUSHER_ID}"/>`,
        "    </zone>"
      )
    );
  });

  it("escapes an ampersand and a quote in the deck name, the banner card and the card names", () => {
    const deck = aDeck({
      name: 'Minsc & Boo "Go"',
      commander: aDeckCard({
        id: "minsc",
        name: "Minsc & Boo, Timeless Heroes",
      }),
      cards: [
        aDeckCard({ id: "kongming", name: 'Kongming, "Sleeping Dragon"' }),
      ],
    });

    expect(exportDeck(deck, "cockatrice", NO_EXPORT_CONTEXT).content).toBe(
      codFile(
        "    <deckname>Minsc &amp; Boo &quot;Go&quot;</deckname>",
        '    <bannerCard providerId="">Minsc &amp; Boo, Timeless Heroes</bannerCard>',
        "    <comments></comments>",
        '    <zone name="main">',
        '        <card number="1" name="Minsc &amp; Boo, Timeless Heroes"/>',
        '        <card number="1" name="Kongming, &quot;Sleeping Dragon&quot;"/>',
        "    </zone>"
      )
    );
  });

  it("leaves out each Considering card, with a notice", () => {
    const deck = aDeck({ name: "Maybe", cards: [SOL_RING, COUNTERSPELL] });

    expect(exportDeck(deck, "cockatrice", NO_EXPORT_CONTEXT)).toMatchObject({
      content: codFile(
        "    <deckname>Maybe</deckname>",
        "    <comments></comments>",
        '    <zone name="main">',
        '        <card number="1" name="Sol Ring"/>',
        "    </zone>"
      ),
      notices: [
        {
          kind: "cardDropped",
          cardName: "Counterspell",
          quantity: 2,
          from: "maybeboard",
        },
        printingMissing("Sol Ring", 1),
      ],
    });
  });
});
