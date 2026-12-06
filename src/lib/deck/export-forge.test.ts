/**
 * The Forge `.dck` export (I-50 requirement 3.3): a `[metadata]` section with
 * `Name=`, then `[Commander]`, `[Main]` and `[Sideboard]` sections of
 * `N Name` lines, names only. Sociable: run through `exportDeck`, the export
 * entry point the dialog calls.
 */
import { describe, expect, it } from "vitest";
import {
  exportContextOf,
  exportDeck,
  NO_EXPORT_CONTEXT,
} from "@/lib/deck/export";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aCardPlatformInfo } from "@/test/builders/platform";

const SIDAR = aDeckCard({ id: "sidar", name: "Sidar Kondo of Jamuraa" });
const VIAL_SMASHER = aDeckCard({ id: "vial", name: "Vial Smasher the Fierce" });
const SOL_RING = aDeckCard({ id: "sol-ring", name: "Sol Ring" });
const PLAINS = aDeckCard({ id: "plains", name: "Plains", quantity: 10 });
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

describe("Forge export", () => {
  it("writes an empty deck as its metadata section alone, in a .dck file named for Forge", () => {
    expect(
      exportDeck(aDeck({ name: "Empty Shell" }), "forge", NO_EXPORT_CONTEXT)
    ).toEqual({
      content: ["[metadata]", "Name=Empty Shell"].join("\n"),
      fileName: "empty_shell_forge.dck",
      mimeType: "text/plain",
      notices: [],
    });
  });

  it("writes the commander and the partner under [Commander], then the main deck under [Main], as N Name lines", () => {
    const deck = aDeck({
      name: "Sidar Vial",
      commander: SIDAR,
      partner: VIAL_SMASHER,
      cards: [SOL_RING, PLAINS],
    });

    expect(exportDeck(deck, "forge", NO_EXPORT_CONTEXT)).toMatchObject({
      content: [
        "[metadata]",
        "Name=Sidar Vial",
        "[Commander]",
        "1 Sidar Kondo of Jamuraa",
        "1 Vial Smasher the Fierce",
        "[Main]",
        "1 Sol Ring",
        "10 Plains",
      ].join("\n"),
      notices: [],
    });
  });

  // Forge looks for a companion among the sideboard's cards when a game starts
  // (Player.assignCompanion), so the companion keeps its place, with no notice.
  it("writes the companion, then the sideboard cards, under [Sideboard], with no notice", () => {
    const deck = aDeck({
      name: "Lurrus Sideboard",
      commander: SIDAR,
      companion: LURRUS,
      cards: [SOL_RING, NEGATE],
    });

    expect(exportDeck(deck, "forge", NO_EXPORT_CONTEXT)).toMatchObject({
      content: [
        "[metadata]",
        "Name=Lurrus Sideboard",
        "[Commander]",
        "1 Sidar Kondo of Jamuraa",
        "[Main]",
        "1 Sol Ring",
        "[Sideboard]",
        "1 Lurrus of the Dream-Den",
        "2 Negate",
      ].join("\n"),
      notices: [],
    });
  });

  it("writes the companion once, in its sideboard place, when the sideboard already holds it", () => {
    const deck = aDeck({
      name: "Lurrus Twice",
      companion: LURRUS,
      cards: [NEGATE, aDeckCard({ ...LURRUS, zone: "sideboard" })],
    });

    expect(exportDeck(deck, "forge", NO_EXPORT_CONTEXT).content).toBe(
      [
        "[metadata]",
        "Name=Lurrus Twice",
        "[Sideboard]",
        "2 Negate",
        "1 Lurrus of the Dream-Den",
      ].join("\n")
    );
  });

  it("leaves out each Considering card, with a notice", () => {
    const deck = aDeck({
      name: "Maybe Later",
      cards: [SOL_RING, COUNTERSPELL],
    });

    expect(exportDeck(deck, "forge", NO_EXPORT_CONTEXT)).toMatchObject({
      content: ["[metadata]", "Name=Maybe Later", "[Main]", "1 Sol Ring"].join(
        "\n"
      ),
      notices: [
        {
          kind: "cardDropped",
          cardName: "Counterspell",
          quantity: 2,
          from: "maybeboard",
        },
      ],
    });
  });

  // Forge's card database names a split card "A // B" and every other
  // multi-face card by its first face (CardRules.getName), and finds a card
  // by that name or by one of its faces' names (CardDb.addCard).
  it("writes a split card under its full name and every other multi-face card by its front face, as Forge's card database names them", () => {
    const printings = [
      {
        id: "esika",
        name: "Esika, God of the Tree // The Prismatic Bridge",
        layout: "modal_dfc",
      },
      { id: "fire-ice", name: "Fire // Ice", layout: "split" },
      {
        id: "bonecrusher",
        name: "Bonecrusher Giant // Stomp",
        layout: "adventure",
      },
      {
        id: "akki",
        name: "Akki Lavarunner // Tok-Tok, Volcano Born",
        layout: "flip",
      },
      {
        id: "delver",
        name: "Delver of Secrets // Insectile Aberration",
        layout: "transform",
      },
      { id: "bruna", name: "Bruna, the Fading Light", layout: "meld" },
    ].map((printing, index) => ({
      ...printing,
      scryfallId: `00000000-0000-4000-8000-0000000000b${index}`,
    }));
    const [esika, ...mainDeck] = printings.map((printing) =>
      aDeckCard({
        id: printing.id,
        name: printing.name,
        scryfallId: printing.scryfallId,
      })
    );
    const deck = aDeck({ name: "Faces", commander: esika, cards: mainDeck });
    const context = exportContextOf(
      printings.map(({ scryfallId, layout }) =>
        aCardPlatformInfo({ scryfallId, layout })
      )
    );

    expect(exportDeck(deck, "forge", context).content).toBe(
      [
        "[metadata]",
        "Name=Faces",
        "[Commander]",
        "1 Esika, God of the Tree",
        "[Main]",
        "1 Fire // Ice",
        "1 Bonecrusher Giant",
        "1 Akki Lavarunner",
        "1 Delver of Secrets",
        "1 Bruna, the Fading Light",
      ].join("\n")
    );
  });

  it("writes a name with an apostrophe, a comma and quotes as it is", () => {
    const deck = aDeck({
      name: "Lim-Dûl's Vault",
      cards: [
        aDeckCard({ id: "liliana", name: "Liliana's Triumph" }),
        aDeckCard({ id: "kongming", name: 'Kongming, "Sleeping Dragon"' }),
      ],
    });

    expect(exportDeck(deck, "forge", NO_EXPORT_CONTEXT).content).toBe(
      [
        "[metadata]",
        "Name=Lim-Dûl's Vault",
        "[Main]",
        "1 Liliana's Triumph",
        '1 Kongming, "Sleeping Dragon"',
      ].join("\n")
    );
  });

  // Forge reads the file line by line, so a line break in the name would end
  // the Name= line and start a section of its own (FileSection.parseSections).
  it("writes a deck name holding line breaks on one Name= line, without them, as Forge's own writer does", () => {
    const deck = aDeck({ name: "Two\nLines\r\n[Main]" });

    expect(exportDeck(deck, "forge", NO_EXPORT_CONTEXT).content).toBe(
      ["[metadata]", "Name=TwoLines[Main]"].join("\n")
    );
  });

  // I-50 requirement 3.3: `|SET` waits for a fixture that shows Forge takes
  // Scryfall's set codes, so Forge picks the printing its art preference names.
  it("writes a card of a known printing by its name alone, with no set code", () => {
    const solRingId = "00000000-0000-4000-8000-0000000000c1";
    const deck = aDeck({
      name: "Printed",
      cards: [aDeckCard({ ...SOL_RING, scryfallId: solRingId })],
    });
    const context = exportContextOf([
      aCardPlatformInfo({
        scryfallId: solRingId,
        setCode: "c21",
        collectorNumber: "263",
      }),
    ]);

    expect(exportDeck(deck, "forge", context).content).toBe(
      ["[metadata]", "Name=Printed", "[Main]", "1 Sol Ring"].join("\n")
    );
  });
});

// Forge plays the [Commander] section only in its Commander variants
// (RegisteredPlayer), and lists it only for a format with a commander
// (DeckFormat.getSupportedSections).
describe("Forge export of a deck with no commander", () => {
  it("writes a commander the deck kept from another format first under [Main], with a notice, and keeps the sideboard", () => {
    const deck = aDeck({
      name: "Modern Leftover",
      format: "modern",
      commander: SIDAR,
      cards: [SOL_RING, NEGATE],
    });

    expect(exportDeck(deck, "forge", NO_EXPORT_CONTEXT)).toMatchObject({
      content: [
        "[metadata]",
        "Name=Modern Leftover",
        "[Main]",
        "1 Sidar Kondo of Jamuraa",
        "1 Sol Ring",
        "[Sideboard]",
        "2 Negate",
      ].join("\n"),
      notices: [
        {
          kind: "cardMoved",
          cardName: "Sidar Kondo of Jamuraa",
          quantity: 1,
          from: "commandZone",
          to: "mainDeck",
        },
      ],
    });
  });
});
