/**
 * The verdict a generated deck shows after the card-data check (I-02 slice 3).
 *
 * Passed is a list the check did not change. Corrected is a list it changed.
 * Rejected names the rules and is never passed, including when it names none.
 */
import { describe, expect, it } from "vitest";
import type { DeckCorrection } from "@/app/api/ai/build/types";
import {
  verdictForAcceptedDeck,
  verdictForRejectedDeck,
} from "./build-verdict";

const REMOVED: DeckCorrection = {
  action: "removed",
  name: "Mana Crypt",
  quantity: 1,
  reason: "banned",
};

describe("verdictForAcceptedDeck", () => {
  it("reports a list the check did not change as passed, with no corrections", () => {
    expect(verdictForAcceptedDeck([])).toEqual({
      status: "passed",
      correctionCount: 0,
    });
  });

  it("reports a list the check changed as corrected, and counts every change", () => {
    const added: DeckCorrection = {
      action: "added",
      name: "Island",
      quantity: 2,
      reason: "fill_to_size",
    };
    expect(verdictForAcceptedDeck([REMOVED, added])).toEqual({
      status: "corrected",
      correctionCount: 2,
      corrections: [REMOVED, added],
    });
  });

  it("does not report a changed list as passed", () => {
    expect(verdictForAcceptedDeck([REMOVED]).status).not.toBe("passed");
  });
});

describe("verdictForRejectedDeck", () => {
  it("reports the rules that rejected the deck, and does not call it passed", () => {
    const invalidQuantity = {
      code: "invalid_quantity",
      params: { card: "Island" },
    } as const;
    const verdict = verdictForRejectedDeck([invalidQuantity]);
    expect(verdict).toEqual({
      status: "rejected",
      rules: [invalidQuantity],
    });
    expect(verdict.status).not.toBe("passed");
  });

  it("stays rejected when the check names no rule, rather than passing", () => {
    expect(verdictForRejectedDeck([])).toEqual({
      status: "rejected",
      rules: [],
    });
  });
});
