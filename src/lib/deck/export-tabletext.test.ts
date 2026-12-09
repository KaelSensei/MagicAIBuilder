/**
 * The table text export (I-50 requirement 3.6): the paste box of a browser
 * table, TableCommander's first, reads `Commander`, `Companion` and `Deck`
 * headings over `N Name` lines, each with its printing as `(SET) NUM` when it
 * is known. Sociable: run through `exportDeck`, the export entry point the
 * dialog calls.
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

/** A synthetic Scryfall id for a Sol Ring printing; its set and number come from the context. */
const SOL_RING_C21 = "00000000-0000-4000-8000-000000000263";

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

describe("Table text export", () => {
  it("writes an empty deck as no text, in a .txt file named after the deck and the table text", () => {
    expect(
      exportDeck(aDeck({ name: "Empty Shell" }), "tabletext", NO_EXPORT_CONTEXT)
    ).toEqual({
      content: "",
      fileName: "empty_shell_tabletext.txt",
      mimeType: "text/plain",
      notices: [],
    });
  });

  it("writes the commander under a Commander heading, then the main deck under a Deck heading, as N Name lines", () => {
    const deck = aDeck({
      name: "Sidar Lands",
      commander: SIDAR,
      cards: [SOL_RING, PLAINS],
    });

    expect(exportDeck(deck, "tabletext", NO_EXPORT_CONTEXT).content).toBe(
      [
        "Commander",
        "1 Sidar Kondo of Jamuraa",
        "",
        "Deck",
        "1 Sol Ring",
        "10 Plains",
      ].join("\n")
    );
  });

  // TableCommander's import names no Partner heading, so the partner or
  // Background joins the commander under Commander (I-50 requirement 3.6).
  it("writes the partner under the Commander heading, after the commander", () => {
    const deck = aDeck({
      name: "Sidar Vial",
      commander: SIDAR,
      partner: VIAL_SMASHER,
      cards: [SOL_RING],
    });

    expect(exportDeck(deck, "tabletext", NO_EXPORT_CONTEXT).content).toBe(
      [
        "Commander",
        "1 Sidar Kondo of Jamuraa",
        "1 Vial Smasher the Fierce",
        "",
        "Deck",
        "1 Sol Ring",
      ].join("\n")
    );
  });

  it("writes the companion under its own Companion heading, between the commanders and the deck", () => {
    const deck = aDeck({
      name: "Lurrus Pod",
      commander: SIDAR,
      companion: LURRUS,
      cards: [SOL_RING],
    });

    expect(exportDeck(deck, "tabletext", NO_EXPORT_CONTEXT).content).toBe(
      [
        "Commander",
        "1 Sidar Kondo of Jamuraa",
        "",
        "Companion",
        "1 Lurrus of the Dream-Den",
        "",
        "Deck",
        "1 Sol Ring",
      ].join("\n")
    );
  });

  // TableCommander uses a set code and collector number when present, as in
  // its own example "4 Lightning Bolt (2XM) 123", and ignores them when they
  // match nothing.
  it("writes a card's known printing after its name as (SET) NUM, the set code in capitals", () => {
    const solRing = aDeckCard({
      id: "sol-ring",
      name: "Sol Ring",
      scryfallId: SOL_RING_C21,
    });
    const context = exportContextOf([
      aCardPlatformInfo({
        scryfallId: SOL_RING_C21,
        setCode: "c21",
        collectorNumber: "263",
      }),
    ]);

    expect(
      exportDeck(
        aDeck({ name: "Rings", cards: [solRing] }),
        "tabletext",
        context
      ).content
    ).toBe(["Deck", "1 Sol Ring (C21) 263"].join("\n"));
  });

  // Nothing silent (I-50 requirement 1.2): a card left without a printing is
  // named, since the table then picks a printing by the card's name.
  it("reports each card it writes without a printing, in the file's order, with its copies", () => {
    const deck = aDeck({
      name: "Unprinted",
      commander: SIDAR,
      companion: LURRUS,
      cards: [PLAINS],
    });

    expect(exportDeck(deck, "tabletext", NO_EXPORT_CONTEXT).notices).toEqual([
      {
        kind: "printingMissing",
        cardName: "Sidar Kondo of Jamuraa",
        quantity: 1,
      },
      {
        kind: "printingMissing",
        cardName: "Lurrus of the Dream-Den",
        quantity: 1,
      },
      { kind: "printingMissing", cardName: "Plains", quantity: 10 },
    ]);
  });

  // Considering cards never enter a playable zone (I-50 requirement 1.3).
  it("leaves the Considering cards out, each with a notice, before the cards written without a printing", () => {
    const deck = aDeck({ name: "Maybe", cards: [SOL_RING, COUNTERSPELL] });

    expect(exportDeck(deck, "tabletext", NO_EXPORT_CONTEXT)).toMatchObject({
      content: ["Deck", "1 Sol Ring"].join("\n"),
      notices: [
        {
          kind: "cardDropped",
          cardName: "Counterspell",
          quantity: 2,
          from: "maybeboard",
        },
        { kind: "printingMissing", cardName: "Sol Ring", quantity: 1 },
      ],
    });
  });

  // The table text carries the sideboard only when the player ticks it (I-50
  // requirement 3.6); `export-tabletext.options.test.ts` covers the tick.
  it("leaves the sideboard cards out, each with a notice, before the Considering cards", () => {
    const deck = aDeck({
      name: "Sided",
      cards: [SOL_RING, NEGATE, COUNTERSPELL],
    });

    expect(exportDeck(deck, "tabletext", NO_EXPORT_CONTEXT)).toMatchObject({
      content: ["Deck", "1 Sol Ring"].join("\n"),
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
        { kind: "printingMissing", cardName: "Sol Ring", quantity: 1 },
      ],
    });
  });

  it("does not report a sideboard row that holds the companion, which it writes under Companion", () => {
    const deck = aDeck({
      name: "Lurrus Sided",
      companion: LURRUS,
      cards: [
        SOL_RING,
        aDeckCard({ ...LURRUS, id: "lurrus-side", zone: "sideboard" }),
      ],
    });

    expect(exportDeck(deck, "tabletext", NO_EXPORT_CONTEXT)).toMatchObject({
      content: [
        "Companion",
        "1 Lurrus of the Dream-Den",
        "",
        "Deck",
        "1 Sol Ring",
      ].join("\n"),
      notices: [
        {
          kind: "printingMissing",
          cardName: "Lurrus of the Dream-Den",
          quantity: 1,
        },
        { kind: "printingMissing", cardName: "Sol Ring", quantity: 1 },
      ],
    });
  });

  // A table would put a Commander-headed card in the command zone, which a
  // format with no commander does not play; the playtest deals a kept
  // commander into the library, as Forge's and XMage's exports write it.
  it("writes a commander kept from another format first under Deck, with a notice, when the format has no commander", () => {
    const deck = aDeck({
      name: "Modern Leftover",
      format: "modern",
      commander: SIDAR,
      cards: [SOL_RING],
    });

    expect(exportDeck(deck, "tabletext", NO_EXPORT_CONTEXT)).toMatchObject({
      content: ["Deck", "1 Sidar Kondo of Jamuraa", "1 Sol Ring"].join("\n"),
      notices: [
        {
          kind: "cardMoved",
          cardName: "Sidar Kondo of Jamuraa",
          quantity: 1,
          from: "commandZone",
          to: "mainDeck",
        },
        {
          kind: "printingMissing",
          cardName: "Sidar Kondo of Jamuraa",
          quantity: 1,
        },
        { kind: "printingMissing", cardName: "Sol Ring", quantity: 1 },
      ],
    });
  });
});
