import { describe, expect, it } from "vitest";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { mainFingerprint } from "./main-fingerprint";

const COMMANDER = newDeckCard("Atraxa, Praetors' Voice", {
  isCommander: true,
  category: "commander",
});
const FOREST = newDeckCard("Forest", { quantity: 4 });
const SOL_RING = newDeckCard("Sol Ring");
const MAIN = [COMMANDER, FOREST, SOL_RING];
const BEFORE = mainFingerprint(MAIN);

describe("mainFingerprint", () => {
  it.each([
    ["a card added", [...MAIN, newDeckCard("Opt")]],
    ["a card removed", [COMMANDER, FOREST]],
    ["another quantity", [COMMANDER, { ...FOREST, quantity: 5 }, SOL_RING]],
    [
      "another printing",
      [COMMANDER, FOREST, { ...SOL_RING, scryfallId: "sol-ring-c21" }],
    ],
    ["another zone", [COMMANDER, FOREST, { ...SOL_RING, zone: "sideboard" }]],
    [
      "the commander moved into the deck",
      [{ ...COMMANDER, isCommander: false }, FOREST, SOL_RING],
    ],
    [
      "the commander made a partner",
      [{ ...COMMANDER, isPartner: true }, FOREST, SOL_RING],
    ],
    [
      "a card made the companion",
      [COMMANDER, FOREST, { ...SOL_RING, category: "companion" }],
    ],
  ])("changes with %s", (_change, rows) => {
    expect(mainFingerprint(rows)).not.toBe(BEFORE);
  });

  it.each([
    ["the order of the rows", MAIN.toReversed()],
    ["a price", [COMMANDER, FOREST, { ...SOL_RING, price: 3.5 }]],
    ["a private note", [COMMANDER, FOREST, { ...SOL_RING, notes: "Cut?" }]],
    ["a category", [COMMANDER, FOREST, { ...SOL_RING, category: "ramp" }]],
    [
      "why a printing was chosen",
      [COMMANDER, FOREST, { ...SOL_RING, printingSource: "explicit" }],
    ],
    [
      "card data read again",
      [COMMANDER, FOREST, { ...SOL_RING, oracleText: "New", imageUri: "x" }],
    ],
    [
      "the same copies in two rows",
      [
        COMMANDER,
        { ...FOREST, quantity: 1 },
        { ...FOREST, quantity: 3 },
        SOL_RING,
      ],
    ],
  ])("ignores %s", (_change, rows) => {
    expect(mainFingerprint(rows)).toBe(BEFORE);
  });
});
