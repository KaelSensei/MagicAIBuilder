/**
 * What a stored change set may hold, and that a removed row loses no column on its way back.
 */
import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { restoredDeckCards } from "@/lib/deck/snapshot-restore";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { linesOfEdit, readChangeSet } from "./change-set";

describe("a stored change set", () => {
  it.each([
    ["no object", null],
    ["no lines", { ruleVersion: 1 }],
    [
      "an unknown action",
      { ruleVersion: 1, lines: [{ action: "swap", cardId: "a", name: "A" }] },
    ],
  ])("is refused when it is %s", (_case, stored) => {
    expect(() => readChangeSet(stored)).toThrow();
  });

  it("is still read when it was stored before a line could change a printing", () => {
    const stored = {
      ruleVersion: 5,
      lines: [
        {
          action: "add",
          cardId: "a",
          name: "Opt",
          quantity: 1,
          scryfallId: "opt",
          category: "draw",
          zone: "main",
        },
        { action: "resize", cardId: "b", name: "Plains", from: 4, to: 12 },
        { action: "remove", cardId: "c", name: "Cut", quantity: 1, row: {} },
      ],
    };

    expect(readChangeSet(stored)).toEqual(stored);
  });

  // I-96 slice 4: the printing's euros are unknown, so a revert gives the row none.
  it("reads a changed printing stored before the euro price as one without euros", () => {
    const from = {
      scryfallId: "old",
      imageUri: "",
      artCropUri: "",
      price: 1.25,
      printingSource: "legacy",
    };
    const { lines } = readChangeSet({
      ruleVersion: 5,
      lines: [
        {
          action: "reprint",
          cardId: "a",
          name: "Opt",
          quantity: 1,
          from,
          to: { scryfallId: "new", printingSource: "rule" },
        },
      ],
    });

    expect(lines).toMatchObject([{ from: { ...from, priceEur: null } }]);
  });

  it("names only rows the deck held", () => {
    expect(() =>
      linesOfEdit(
        { removeCardIds: ["gone"], quantityChanges: [] },
        { before: [], added: [] }
      )
    ).toThrow("not in the deck");
  });
});

/**
 * A snapshot restore and the revert of a removed row both rebuild rows through `restoredDeckCards`.
 * A column added to `DeckCard` and forgotten there would be lost without a word.
 */
it("rebuilds every column of a deck card but its id", () => {
  const [row] = restoredDeckCards("deck-1", [newDeckCard("Opt")]);

  expect(Object.keys(row ?? {}).toSorted()).toEqual(
    Object.keys(Prisma.DeckCardScalarFieldEnum)
      .filter((column) => column !== "id")
      .toSorted()
  );
});
