/** How the printings of a list that just joined a deck were chosen (I-57 requirement 3.5). */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { addedPrintings } from "./added-printings";

const HELD = aDeckCard({ id: "held", name: "Island", quantity: 4 });
const RING = aDeckCard({
  id: "ring",
  name: "Sol Ring",
  printingSource: "rule",
});

describe("addedPrintings", () => {
  it("counts the copies of the new rows by the source of their printing, wherever they are", () => {
    const after = aDeck({
      commander: aDeckCard({
        id: "boss",
        name: "Boss",
        printingSource: "rule",
      }),
      partner: aDeckCard({
        id: "ally",
        name: "Ally",
        printingSource: "source",
      }),
      companion: aDeckCard({
        id: "cat",
        name: "Cat",
        printingSource: "legacy",
      }),
      cards: [HELD, { ...RING, quantity: 2 }],
      maybeboard: [
        aDeckCard({ id: "ring-2", name: "Sol Ring", printingSource: "rule" }),
      ],
    });

    expect(addedPrintings(aDeck({ cards: [HELD] }), after)).toEqual(
      new Map([
        ["rule", { copies: 4, names: ["Boss", "Sol Ring"] }],
        ["source", { copies: 1, names: ["Ally"] }],
        ["legacy", { copies: 1, names: ["Cat"] }],
      ])
    );
  });

  it("leaves out copies added to a row the deck held, whose printing stays", () => {
    const deck = aDeck({ cards: [HELD] });
    const after = aDeck({ cards: [{ ...HELD, quantity: 9 }] });

    expect(addedPrintings(deck, after)).toEqual(new Map());
  });

  it("counts a row that says nothing of its printing among the undecided", () => {
    const { printingSource: _, ...unsaid } = RING;

    expect(addedPrintings(aDeck(), aDeck({ cards: [unsaid] }))).toEqual(
      new Map([["legacy", { copies: 1, names: ["Sol Ring"] }]])
    );
  });
});
