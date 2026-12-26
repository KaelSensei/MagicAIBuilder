/**
 * What a player changed in their copy of a precon (I-17 requirements 2.1 to
 * 2.3): I-07's comparison, read on the deck they play.
 */
import { describe, expect, it } from "vitest";
import type { ComparableDeckProfileCard } from "@/lib/deck/comparison";
import { changesFromSealed, isSealedList } from "./sealed-diff";

function row(
  name: string,
  overrides: Partial<ComparableDeckProfileCard> = {}
): ComparableDeckProfileCard {
  return {
    name,
    quantity: 1,
    colorIdentity: [],
    cmc: 0,
    price: null,
    category: "other",
    zone: "main",
    ...overrides,
  };
}

const COMMANDER = row("Giada, Font of Hope", {
  category: "commander",
  isCommander: true,
});
const SEALED = [COMMANDER, row("Plains", { quantity: 32 }), row("Sol Ring")];

describe("changesFromSealed", () => {
  it("finds no change in a copy left as it was opened, whatever its printings", () => {
    const copy = SEALED.map((card) => ({ ...card, scryfallId: "other" }));

    const changes = changesFromSealed(SEALED, copy);

    expect(isSealedList(changes)).toBe(true);
    expect(changes.shared).toHaveLength(3);
  });

  it("shows one swap as a card taken out and a card added", () => {
    const changes = changesFromSealed(SEALED, [
      COMMANDER,
      row("Plains", { quantity: 32 }),
      row("Arcane Signet"),
    ]);

    expect(changes.onlyLeft.map(({ name }) => name)).toEqual(["Sol Ring"]);
    expect(changes.onlyRight.map(({ name }) => name)).toEqual([
      "Arcane Signet",
    ]);
    expect(isSealedList(changes)).toBe(false);
  });

  it("shows a number of copies that changed", () => {
    const changes = changesFromSealed(SEALED, [
      COMMANDER,
      row("Plains", { quantity: 31 }),
      row("Sol Ring"),
    ]);

    expect(changes.quantityChanges).toMatchObject([
      { name: "Plains", leftQuantity: 32, rightQuantity: 31 },
    ]);
    expect(isSealedList(changes)).toBe(false);
  });

  // CR 100.4: a sideboard is outside the deck; Considering is a shortlist.
  it("counts a card moved to Considering or the sideboard as taken out", () => {
    const changes = changesFromSealed(SEALED, [
      COMMANDER,
      row("Plains", { quantity: 32, zone: "sideboard" }),
      row("Sol Ring", { zone: "maybeboard" }),
    ]);

    expect(changes.onlyLeft.map(({ name }) => name)).toEqual([
      "Plains",
      "Sol Ring",
    ]);
  });

  // I-17 2.2: the commander stays until the player changes it, and then it shows.
  it("shows another commander as a change", () => {
    const changes = changesFromSealed(SEALED, [
      row("Sai, Master Thopterist", {
        category: "commander",
        isCommander: true,
      }),
      ...SEALED.slice(1),
    ]);

    expect(changes.onlyLeft.map(({ name }) => name)).toEqual([
      "Giada, Font of Hope",
    ]);
  });
});
