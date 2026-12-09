/**
 * What the player can add to the table text export (I-50 requirement 3.6 and
 * the Destinations table, "Sideboard only if ticked; Considering never"): the
 * sideboard, under TableCommander's `Sideboard` heading. Sociable: run
 * through `exportDeckWithOptions`, the export entry point the dialog calls.
 */
import { describe, expect, it } from "vitest";
import {
  exportDeckWithOptions,
  NO_EXPORT_CONTEXT,
  NO_EXPORT_OPTIONS,
} from "@/lib/deck/export";
import type { Deck } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";

const SIDAR = aDeckCard({ id: "sidar", name: "Sidar Kondo of Jamuraa" });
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

/** The table text of `deck` with the sideboard included. */
function withSideboard(deck: Deck) {
  return exportDeckWithOptions(deck, "tabletext", {
    context: NO_EXPORT_CONTEXT,
    options: { ...NO_EXPORT_OPTIONS, includeSideboard: true },
  });
}

describe("Table text export options", () => {
  // TableCommander's import reads a `Sideboard` section header (I-50 source
  // 17, https://tablecommander.com/docs/decks/importing, read 2026-12-09).
  it("writes the sideboard under a Sideboard heading, after the deck, when the player includes it", () => {
    const deck = aDeck({
      name: "Sided",
      commander: SIDAR,
      cards: [SOL_RING, NEGATE],
    });

    expect(withSideboard(deck).content).toBe(
      [
        "Commander",
        "1 Sidar Kondo of Jamuraa",
        "",
        "Deck",
        "1 Sol Ring",
        "",
        "Sideboard",
        "2 Negate",
      ].join("\n")
    );
  });

  // Considering cards never enter a playable zone (I-50 requirement 1.3), so
  // the table text leaves them out even with the sideboard included; a
  // sideboard card it writes with no printing is named as any other (1.2).
  it("no longer reports the sideboard it writes as left out, still leaves the Considering cards out, and names the sideboard cards written without a printing", () => {
    const deck = aDeck({
      name: "Sided",
      cards: [SOL_RING, NEGATE, COUNTERSPELL],
    });

    expect(withSideboard(deck).notices).toEqual([
      {
        kind: "cardDropped",
        cardName: "Counterspell",
        quantity: 2,
        from: "maybeboard",
      },
      { kind: "printingMissing", cardName: "Sol Ring", quantity: 1 },
      { kind: "printingMissing", cardName: "Negate", quantity: 2 },
    ]);
  });

  // The companion starts the game outside the deck (CR 702.139a) and has its
  // own heading; a deck may also store it as a sideboard row.
  it("writes a sideboard row that holds the companion once, under Companion, when the player includes the sideboard", () => {
    const deck = aDeck({
      name: "Lurrus Sided",
      companion: LURRUS,
      cards: [
        SOL_RING,
        aDeckCard({ ...LURRUS, id: "lurrus-side", zone: "sideboard" }),
        NEGATE,
      ],
    });

    expect(withSideboard(deck).content).toBe(
      [
        "Companion",
        "1 Lurrus of the Dream-Den",
        "",
        "Deck",
        "1 Sol Ring",
        "",
        "Sideboard",
        "2 Negate",
      ].join("\n")
    );
  });

  // A constructed sideboard is the one a player swaps between games, so the
  // format with no commander writes it the same way.
  it("writes the sideboard under a Sideboard heading in a format with no commander too", () => {
    const deck = aDeck({
      name: "Modern Sided",
      format: "modern",
      cards: [SOL_RING, NEGATE],
    });

    expect(withSideboard(deck).content).toBe(
      ["Deck", "1 Sol Ring", "", "Sideboard", "2 Negate"].join("\n")
    );
  });
});
