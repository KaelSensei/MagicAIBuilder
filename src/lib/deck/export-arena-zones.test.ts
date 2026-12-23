/**
 * The zones of the MTG Arena export. Until I-50 slice 3 these tests pinned a
 * `Sideboard` section that also repeated the companion; the export of
 * these Commander decks is now a Brawl list, and Brawl decks have no sideboard
 * (https://magic.wizards.com/en/formats/brawl, read 2026-12-04), so the
 * companion is written once, under `Companion`, and sideboard cards are left
 * out (`export-arena-brawl.test.ts` checks their notices). A constructed deck's
 * sideboard is written: `export-arena-sideboard.test.ts`.
 */
import { describe, expect, it } from "vitest";
import { createEmptyDeck } from "./store-factories";
import { exportArena, NO_EXPORT_CONTEXT } from "./export";
import { parseTextDecklist } from "./import";
import type { DeckCard, DeckZone } from "./types";

/**
 * Build a minimal card with a distinct zone for export contract tests.
 * @param name Card name.
 * @param quantity Number of copies.
 * @param zone Deck zone.
 * @returns A card suitable for the export contract.
 */
function card(name: string, quantity: number, zone: DeckZone): DeckCard {
  return {
    id: name,
    name,
    manaCost: "{1}",
    cmc: 1,
    typeLine: "Instant",
    oracleText: "",
    colorIdentity: [],
    isGameChanger: false,
    isBanned: false,
    price: null,
    imageUri: "",
    artCropUri: "",
    category: "instant",
    quantity,
    zone,
  };
}

describe("Arena deck export zones", () => {
  it("writes the companion under Companion only and leaves the sideboard out", () => {
    const deck = createEmptyDeck("arena-companion", "Arena Companion");
    deck.companion = card("Lurrus of the Dream-Den", 1, "main");
    deck.cards = [
      card("Plains", 20, "main"),
      card("Negate", 3, "sideboard"),
      card("Counterspell", 2, "maybeboard"),
    ];

    const text = exportArena(deck, NO_EXPORT_CONTEXT);
    expect(text).toBe(
      "Companion\n1 Lurrus of the Dream-Den\n\nDeck\n20 Plains"
    );
    expect(parseTextDecklist(text)).toMatchObject({
      companion: "Lurrus of the Dream-Den",
      cards: [{ name: "Plains", quantity: 20 }],
    });
  });

  it("writes the companion once when the sideboard also holds it", () => {
    const deck = createEmptyDeck("arena-existing-companion", "Existing Companion");
    deck.companion = card("Lurrus of the Dream-Den", 1, "main");
    deck.cards = [card("Lurrus of the Dream-Den", 1, "sideboard")];

    expect(exportArena(deck, NO_EXPORT_CONTEXT)).toBe(
      "Companion\n1 Lurrus of the Dream-Den\n\nDeck"
    );
    expect(deck.cards).toHaveLength(1);
  });

  it("leaves out Sideboard and Considering cards", () => {
    const deck = createEmptyDeck("arena-zones", "Arena Zones");
    deck.cards = [
      card("Sol Ring", 1, "main"),
      card("Negate", 3, "sideboard"),
      card("Counterspell", 2, "maybeboard"),
    ];

    expect(exportArena(deck, NO_EXPORT_CONTEXT)).toBe("Deck\n1 Sol Ring");
  });
});
