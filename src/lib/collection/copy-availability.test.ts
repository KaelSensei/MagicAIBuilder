/**
 * I-16 slice 6: owned copies read as free or committed, for example
 * "1 of 3 free, 2 in other decks".
 */
import { describe, expect, it } from "vitest";
import { commitmentIndex, type PrintingCommitment } from "./commitment-index";
import { copyAvailability } from "./copy-availability";

const SOL: PrintingCommitment = {
  scryfallId: "sol-ring",
  owned: 3,
  committed: 2,
  free: 1,
  decks: [
    { deckId: "deck-a", deckName: "Artifacts", quantity: 2 },
  ],
};

describe("copyAvailability", () => {
  it("counts copies committed outside the open deck as in other decks", () => {
    const heldHere: PrintingCommitment = {
      scryfallId: "sol-ring",
      owned: 3,
      committed: 3,
      free: 0,
      decks: [
        { deckId: "deck-a", deckName: "Artifacts", quantity: 1 },
        { deckId: "deck-b", deckName: "Spells", quantity: 2 },
      ],
    };

    expect(copyAvailability(heldHere, "deck-a")).toEqual({
      kind: "counted",
      owned: 3,
      free: 0,
      inOtherDecks: 2,
    });
    expect(copyAvailability(SOL, "deck-b")).toEqual({
      kind: "counted",
      owned: 3,
      free: 1,
      inOtherDecks: 2,
    });
  });

  it("treats every committing deck as another deck when no deck is open", () => {
    expect(copyAvailability(SOL, null)).toEqual({
      kind: "counted",
      owned: 3,
      free: 1,
      inOtherDecks: 2,
    });
  });

  it("does not invent a zero line for a printing the index does not hold", () => {
    expect(copyAvailability(undefined, "deck-a")).toEqual({ kind: "absent" });
  });

  it("does not count a sideboard or Considering row as committed to another deck", () => {
    const index = commitmentIndex(
      [
        {
          deckId: "deck-a",
          deckName: "Artifacts",
          scryfallId: "sol-ring",
          quantity: 2,
          zone: "main",
          isCommander: false,
          isPartner: false,
          category: "ramp",
        },
        {
          deckId: "deck-b",
          deckName: "Spells",
          scryfallId: "sol-ring",
          quantity: 1,
          zone: "sideboard",
          isCommander: false,
          isPartner: false,
          category: "ramp",
        },
        {
          deckId: "deck-b",
          deckName: "Spells",
          scryfallId: "sol-ring",
          quantity: 4,
          zone: "maybeboard",
          isCommander: false,
          isPartner: false,
          category: "ramp",
        },
      ],
      [{ scryfallId: "sol-ring", quantity: 3 }]
    );
    expect(index.kind).toBe("indexed");
    if (index.kind !== "indexed") return;
    const printing = index.printings.find((row) => row.scryfallId === "sol-ring");

    expect(copyAvailability(printing, "deck-a")).toEqual({
      kind: "counted",
      owned: 3,
      free: 1,
      inOtherDecks: 0,
    });
  });
});
