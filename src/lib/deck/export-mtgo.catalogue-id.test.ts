/**
 * The Magic Online `.dek` export names each card by its printing's Magic
 * Online catalogue id (I-50 slice 6, requirements 2.3 and 3.4): `CatID`
 * carries Scryfall's `mtgo_id` of the stored printing when Magic Online lists
 * that printing. Sociable: run through `exportDeck`, the export entry point
 * the dialog calls.
 *
 * Printings read on Scryfall's API on 2026-12-10
 * (https://api.scryfall.com/cards/<set>/<number>):
 * - Teferi, Hero of Dominaria, DOM 207: games paper, arena and mtgo;
 *   `mtgo_id` 67879;
 * - Sol Ring, C21 263: games paper and mtgo; `mtgo_id` 89631;
 * - Sol Ring, CC2 7: games paper only; no `mtgo_id`.
 */
import { describe, expect, it } from "vitest";
import { exportContextOf, exportDeck } from "@/lib/deck/export";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aCardPlatformInfo } from "@/test/builders/platform";

const TEFERI_DOM = {
  id: "5d10b752-d9cb-419d-a5c4-d4ee1acb655e",
  mtgoId: 67879,
} as const;
const SOL_RING_C21 = {
  id: "4cbc6901-6a4a-4d0a-83ea-7eefa3b35021",
  mtgoId: 89631,
} as const;
const SOL_RING_CC2 = { id: "acce65cc-9093-45a6-8c86-97edce545050" } as const;

const TEFERI = aDeckCard({
  id: "teferi",
  name: "Teferi, Hero of Dominaria",
  scryfallId: TEFERI_DOM.id,
});
const SOL_RING = aDeckCard({
  id: "sol-ring",
  name: "Sol Ring",
  scryfallId: SOL_RING_C21.id,
});

/** The `<Cards … />` lines of a `.dek` file, in file order. */
function cardLines(content: string): string[] {
  return content.split("\n").filter((line) => line.includes("<Cards "));
}

describe("Magic Online export: catalogue ids", () => {
  it("writes the Magic Online catalogue id of each card's stored printing as its CatID", () => {
    const deck = aDeck({ commander: TEFERI, cards: [SOL_RING] });
    const context = exportContextOf([
      aCardPlatformInfo({
        scryfallId: TEFERI_DOM.id,
        games: ["arena", "paper", "mtgo"],
        mtgoId: TEFERI_DOM.mtgoId,
      }),
      aCardPlatformInfo({
        scryfallId: SOL_RING_C21.id,
        games: ["paper", "mtgo"],
        mtgoId: SOL_RING_C21.mtgoId,
      }),
    ]);

    expect(cardLines(exportDeck(deck, "mtgo", context).content)).toEqual([
      '  <Cards CatID="67879" Quantity="1" Sideboard="false" Name="Teferi, Hero of Dominaria" />',
      '  <Cards CatID="89631" Quantity="1" Sideboard="false" Name="Sol Ring" />',
    ]);
  });

  it("keeps CatID 0 for a card whose stored printing Magic Online does not list, and names it in a notOnPlatform notice", () => {
    const paperSolRing = aDeckCard({
      id: "sol-ring",
      name: "Sol Ring",
      scryfallId: SOL_RING_CC2.id,
      quantity: 2,
    });
    const deck = aDeck({ cards: [paperSolRing] });
    const context = exportContextOf([
      aCardPlatformInfo({ scryfallId: SOL_RING_CC2.id, games: ["paper"] }),
    ]);

    const result = exportDeck(deck, "mtgo", context);

    expect(cardLines(result.content)).toEqual([
      '  <Cards CatID="0" Quantity="2" Sideboard="false" Name="Sol Ring" />',
    ]);
    expect(result.notices).toEqual([
      { kind: "notOnPlatform", cardName: "Sol Ring", quantity: 2 },
    ]);
  });

  it("writes no catalogue id for a printing Magic Online does not list in its games, even when Scryfall gives one", () => {
    const deck = aDeck({ cards: [SOL_RING] });
    const context = exportContextOf([
      aCardPlatformInfo({
        scryfallId: SOL_RING_C21.id,
        games: ["paper"],
        mtgoId: SOL_RING_C21.mtgoId,
      }),
    ]);

    const result = exportDeck(deck, "mtgo", context);

    expect(cardLines(result.content)).toEqual([
      '  <Cards CatID="0" Quantity="1" Sideboard="false" Name="Sol Ring" />',
    ]);
    expect(result.notices).toEqual([
      { kind: "notOnPlatform", cardName: "Sol Ring", quantity: 1 },
    ]);
  });
});
