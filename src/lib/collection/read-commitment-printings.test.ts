/**
 * I-16 slice 6: a commitment response that is not the index is not a line of
 * zeroes.
 */
import { describe, expect, it } from "vitest";
import { readCommitmentPrintings } from "./read-commitment-printings";

describe("readCommitmentPrintings", () => {
  it("reads one printing and the decks that commit it", () => {
    expect(
      readCommitmentPrintings({
        printings: [
          {
            scryfallId: "sol-ring",
            owned: 3,
            committed: 2,
            free: 1,
            decks: [{ deckId: "deck-a", deckName: "Artifacts", quantity: 2 }],
          },
        ],
      })
    ).toEqual([
      {
        scryfallId: "sol-ring",
        owned: 3,
        committed: 2,
        free: 1,
        decks: [{ deckId: "deck-a", deckName: "Artifacts", quantity: 2 }],
      },
    ]);
  });

  it("refuses a card list and a negative count", () => {
    expect(readCommitmentPrintings({ cards: ["Sol Ring"] })).toBeNull();
    expect(
      readCommitmentPrintings({
        printings: [
          {
            scryfallId: "sol-ring",
            owned: -1,
            committed: 0,
            free: 0,
            decks: [],
          },
        ],
      })
    ).toBeNull();
  });
});
