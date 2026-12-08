/**
 * What the player can add to the Cockatrice `.cod` export (I-50 requirement
 * 3.1 and the Destinations table): the deck description in `comments`, and
 * the Considering cards in Cockatrice's `maybeboard` zone, each only when the
 * player ticks it. Sociable: run through `exportDeckWithOptions`, the export
 * entry point the dialog calls.
 */
import { describe, expect, it } from "vitest";
import {
  exportContextOf,
  exportDeckWithOptions,
  NO_EXPORT_CONTEXT,
  NO_EXPORT_OPTIONS,
} from "@/lib/deck/export";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aCardPlatformInfo } from "@/test/builders/platform";

const COUNTERSPELL_ID = "00000000-0000-4000-8000-0000000000b1";

const SOL_RING = aDeckCard({ id: "sol-ring", name: "Sol Ring" });
const NEGATE = aDeckCard({ id: "negate", name: "Negate", zone: "sideboard" });

/** A description with a line break and the characters XML reserves. */
const DESCRIPTION = 'Artifacts & "spells"\nWin with <Approach>.';

/** The file's lines, joined as the export writes them. */
function codFile(...lines: readonly string[]): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<cockatrice_deck version="1">',
    ...lines,
    "</cockatrice_deck>",
  ].join("\n");
}

describe("Cockatrice export options", () => {
  it("writes the deck description in comments, escaped and with its line breaks, when the player includes it", () => {
    const deck = aDeck({ name: "Described", description: DESCRIPTION });

    const result = exportDeckWithOptions(deck, "cockatrice", {
      context: NO_EXPORT_CONTEXT,
      options: { ...NO_EXPORT_OPTIONS, includeDescription: true },
    });

    expect(result.content).toBe(
      codFile(
        "    <deckname>Described</deckname>",
        "    <comments>Artifacts &amp; &quot;spells&quot;\nWin with &lt;Approach&gt;.</comments>"
      )
    );
  });

  it("keeps comments empty when the player leaves the description out", () => {
    const deck = aDeck({ name: "Described", description: DESCRIPTION });

    const result = exportDeckWithOptions(deck, "cockatrice", {
      context: NO_EXPORT_CONTEXT,
      options: NO_EXPORT_OPTIONS,
    });

    expect(result.content).toBe(
      codFile("    <deckname>Described</deckname>", "    <comments></comments>")
    );
  });

  it("writes each Considering card in the maybeboard zone, after the side zone and with its printing, and reports none of them, when the player includes them", () => {
    const deck = aDeck({
      name: "Maybe",
      cards: [
        SOL_RING,
        NEGATE,
        aDeckCard({
          id: "counterspell",
          name: "Counterspell",
          quantity: 2,
          zone: "maybeboard",
          scryfallId: COUNTERSPELL_ID,
        }),
      ],
    });
    const context = exportContextOf([
      aCardPlatformInfo({
        scryfallId: COUNTERSPELL_ID,
        setCode: "tmp",
        collectorNumber: "57",
      }),
    ]);

    const result = exportDeckWithOptions(deck, "cockatrice", {
      context,
      options: { ...NO_EXPORT_OPTIONS, includeConsidering: true },
    });

    expect(result).toMatchObject({
      content: codFile(
        "    <deckname>Maybe</deckname>",
        "    <comments></comments>",
        '    <zone name="main">',
        '        <card number="1" name="Sol Ring"/>',
        "    </zone>",
        '    <zone name="side">',
        '        <card number="1" name="Negate"/>',
        "    </zone>",
        '    <zone name="maybeboard">',
        `        <card number="2" name="Counterspell" setShortName="TMP" collectorNumber="57" uuid="${COUNTERSPELL_ID}"/>`,
        "    </zone>"
      ),
      // Sol Ring and Negate have no stored printing; Counterspell's is written.
      notices: [
        { kind: "printingMissing", cardName: "Sol Ring", quantity: 1 },
        { kind: "printingMissing", cardName: "Negate", quantity: 1 },
      ],
    });
  });

  it("reports a Considering card it writes in the maybeboard zone with no printing, when the player includes them", () => {
    const deck = aDeck({
      name: "Maybe",
      cards: [
        aDeckCard({
          id: "counterspell",
          name: "Counterspell",
          quantity: 2,
          zone: "maybeboard",
        }),
      ],
    });

    const result = exportDeckWithOptions(deck, "cockatrice", {
      context: NO_EXPORT_CONTEXT,
      options: { ...NO_EXPORT_OPTIONS, includeConsidering: true },
    });

    expect(result.notices).toEqual([
      { kind: "printingMissing", cardName: "Counterspell", quantity: 2 },
    ]);
  });
});
