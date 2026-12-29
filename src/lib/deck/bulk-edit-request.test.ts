/**
 * What an undo of a Bulk Edit asks the server for: the printings the edit
 * changed, and nothing the player changed since.
 */
import { describe, expect, it } from "vitest";
import type { PrintingSource } from "@/lib/printing/printing-source";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import type { CardPrintingChange } from "./bulk-edit";
import { printingsUndoRequest } from "./bulk-edit-request";

const columns = (scryfallId: string, printingSource: PrintingSource) => ({
  scryfallId,
  imageUri: `https://cards.example/${scryfallId}.jpg`,
  artCropUri: `https://cards.example/${scryfallId}-art.jpg`,
  price: 1,
  priceEur: 0.8,
  printingSource,
});

/** The edit took the row from its old printing to its new one. */
const reprinted = (cardId: string): CardPrintingChange => ({
  cardId,
  from: columns(`${cardId}-old`, "owned"),
  to: columns(`${cardId}-new`, "explicit"),
});

const row = (id: string, scryfallId: string) => aDeckCard({ id, scryfallId });

describe("the undo of the printings an edit changed", () => {
  it("gives back their printing to the rows still as the edit left them", () => {
    const deck = aDeck({
      commander: row("commander", "commander-new"),
      cards: [row("ring", "ring-new"), row("signet", "signet-chosen-since")],
    });

    expect(
      printingsUndoRequest(deck, [
        reprinted("commander"),
        reprinted("ring"),
        reprinted("signet"),
        reprinted("removed-since"),
      ])
    ).toEqual({
      removeCardIds: [],
      quantityChanges: [],
      printingChanges: [
        { cardId: "commander", ...columns("commander-old", "owned") },
        { cardId: "ring", ...columns("ring-old", "owned") },
      ],
      addCards: [],
    });
  });

  it("asks for nothing when every one of those rows changed since", () => {
    const deck = aDeck({ cards: [row("ring", "ring-chosen-since")] });

    expect(printingsUndoRequest(deck, [reprinted("ring")])).toBeNull();
  });
});
