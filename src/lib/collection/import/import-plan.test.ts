import { describe, expect, it } from "vitest";
import { importCards, planImport, type OwnedRow } from "./import-plan";
import type { ImportRow } from "./import-rows";
import type { ResolvedRow } from "./resolve-printings";
import { aPrinting } from "./testing/in-memory-printing-catalog";

const SOL_RING = aPrinting();
const OPT = aPrinting({ scryfallId: "00000000-0000-4000-8000-000000000002", name: "Opt" });

function resolved(overrides: Partial<ImportRow> = {}, printing = SOL_RING): ResolvedRow {
  return {
    row: { line: 2, scryfallId: null, setCode: null, collectorNumber: null, name: printing.name, quantity: 1, finish: "nonfoil", condition: null, ...overrides },
    printing,
  };
}

function owned(overrides: Partial<OwnedRow> = {}): OwnedRow {
  return { scryfallId: SOL_RING.scryfallId, foil: false, quantity: 1, condition: null, ...overrides };
}

describe("importCards", () => {
  it("adds up the rows of one printing and finish, and keeps the condition they agree on", () => {
    const cards = importCards([resolved({ quantity: 2, condition: "LP" }), resolved({ line: 3, condition: "LP" }), resolved({ line: 4, finish: "foil", condition: "NM" })]);

    expect(cards).toEqual([
      expect.objectContaining({ foil: false, quantity: 3, condition: "LP", rows: 2, conditionsDiffer: false }),
      expect.objectContaining({ foil: true, quantity: 1, condition: "NM", rows: 1 }),
    ]);
  });

  it.each([
    ["two conditions", "NM", "LP"],
    ["one row without a condition", "NM", null],
  ] as const)("keeps no condition for %s, and says so", (_name, first, second) => {
    const [card] = importCards([resolved({ condition: first }), resolved({ condition: second }), resolved({ condition: first })]);

    expect(card).toMatchObject({ quantity: 3, condition: null, conditionsDiffer: true });
  });

  it("stores etched copies as foil, with the foil ones, and counts them", () => {
    expect(importCards([resolved({ finish: "etched", quantity: 2 }), resolved({ finish: "foil" }), resolved({ finish: "etched" })])).toEqual([
      expect.objectContaining({ foil: true, quantity: 4, etchedCopies: 3 }),
    ]);
  });
});

describe("planImport", () => {
  const solRing = importCards([resolved({ quantity: 4 })]);

  it("creates a card the player does not own, in either mode", () => {
    for (const mode of ["replace", "add"] as const) {
      const plan = planImport({ owned: [owned({ foil: true })], cards: solRing, mode });
      expect(plan.created).toEqual([{ card: solRing[0], from: null, to: 4 }]);
      expect(plan.changed).toEqual([]);
    }
  });

  it("takes the file's count, or adds it, as the player chose", () => {
    const input = { owned: [owned({ quantity: 3 })], cards: solRing };

    expect(planImport({ ...input, mode: "replace" }).changed).toEqual([{ card: solRing[0], from: 3, to: 4 }]);
    expect(planImport({ ...input, mode: "add" }).changed).toEqual([{ card: solRing[0], from: 3, to: 7 }]);
  });

  it("changes nothing for a card already at the file's count, and names no card the file does not", () => {
    const plan = planImport({ owned: [owned({ quantity: 4 }), owned({ scryfallId: OPT.scryfallId })], cards: solRing, mode: "replace" });

    expect(plan).toMatchObject({ created: [], changed: [], unchanged: 1, tooMany: [] });
  });

  it("leaves out a card whose copies would not fit in one row", () => {
    const plan = planImport({ owned: [owned({ quantity: 2_147_483_645 })], cards: solRing, mode: "add" });

    expect(plan).toMatchObject({ changed: [], tooMany: [solRing[0]] });
  });

  it("counts the held cards whose own condition stays although the file writes another", () => {
    const cards = importCards([resolved({ condition: "LP" }), resolved({ condition: "NM" }, OPT)]);
    const rows = [owned({ condition: "NM" }), owned({ scryfallId: OPT.scryfallId, condition: "NM" })];

    expect(planImport({ owned: rows, cards, mode: "replace" }).conditionsKept).toBe(1);
  });
});
