/**
 * How the deck's combo lookup state reads as combo data (issue #1840).
 * Solitary: `comboDataOf` is a pure mapping.
 */
import { describe, expect, it } from "vitest";
import type { Combo } from "@/modules/combos";
import { comboDataOf } from "./combo-data-of";

const SCEPTER_REVERSAL: Combo = {
  id: "1234-5678",
  cards: ["Dramatic Reversal", "Isochron Scepter"],
  effects: ["Infinite mana"],
  description: "Imprint Dramatic Reversal on Isochron Scepter.",
  isInfinite: true,
  prerequisites: { otherPieces: [], conditions: [], manaNeeded: "{2}" },
  startZones: {},
  standaloneResults: [],
  manaValueNeeded: 2,
  bracketTag: null,
};

describe("comboDataOf", () => {
  it("reads a lookup that has not answered as pending, not as no combo", () => {
    expect(
      comboDataOf({
        data: undefined,
        isLoading: true,
        isError: false,
        isEnabled: true,
      })
    ).toEqual({ kind: "pending" });
  });

  it("reads an enabled lookup with no answer yet as pending, not as no combo: offline, the fetch is paused and not loading", () => {
    expect(
      comboDataOf({
        data: undefined,
        isLoading: false,
        isError: false,
        isEnabled: true,
      })
    ).toEqual({ kind: "pending" });
  });

  it("reads a failed lookup as unavailable", () => {
    expect(
      comboDataOf({
        data: undefined,
        isLoading: false,
        isError: true,
        isEnabled: true,
      })
    ).toEqual({ kind: "unavailable" });
  });

  it("reads an answer as the combos it found", () => {
    expect(
      comboDataOf({
        data: [SCEPTER_REVERSAL],
        isLoading: false,
        isError: false,
        isEnabled: true,
      })
    ).toEqual({ kind: "found", combos: [SCEPTER_REVERSAL], fetchedAt: null });
  });

  it("dates the combos found with the moment the lookup answered, for the audit's Spellbook date", () => {
    expect(
      comboDataOf({
        data: [SCEPTER_REVERSAL],
        isLoading: false,
        isError: false,
        isEnabled: true,
        updatedAt: Date.UTC(2026, 11, 4, 9, 30),
      })
    ).toEqual({
      kind: "found",
      combos: [SCEPTER_REVERSAL],
      fetchedAt: "2026-12-04T09:30:00.000Z",
    });
  });

  it("leaves the date unknown when the answer carries no answer time", () => {
    expect(
      comboDataOf({
        data: [],
        isLoading: false,
        isError: false,
        isEnabled: true,
        updatedAt: 0,
      })
    ).toEqual({ kind: "found", combos: [], fetchedAt: null });
  });

  it("reads a lookup that never runs (under ten names) as not looked up, never as no combo found (I-77 4.3)", () => {
    expect(
      comboDataOf({
        data: undefined,
        isLoading: false,
        isError: false,
        isEnabled: false,
      })
    ).toEqual({ kind: "notLookedUp" });
  });
});
