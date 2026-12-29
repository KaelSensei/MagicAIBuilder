/** A project read back from its rows: what the player decided, and nothing else (I-113 slice 2). */
import { expect, it } from "vitest";
import { deckProjectsOf, slotDecisionsOf } from "./deck-project-row";

const NOTHING = {
  key: "WU",
  pinnedDeckId: null,
  plannedOracleId: null,
  plannedCardName: null,
  planNote: null,
  skipped: false,
};
const TALRAND = {
  plannedOracleId: "oracle-1",
  plannedCardName: "Talrand, Sky Summoner",
};
const PLAN = {
  commanderOracleId: "oracle-1",
  commanderName: "Talrand, Sky Summoner",
};

it.each([
  [
    "a deck",
    { pinnedDeckId: "deck-1" },
    { pinnedDeckId: "deck-1", skipped: false },
  ],
  ["a plan", TALRAND, { plan: PLAN, skipped: false }],
  [
    "a plan with a note",
    { ...TALRAND, planNote: "counterspells" },
    { plan: { ...PLAN, note: "counterspells" }, skipped: false },
  ],
  ["a skip", { skipped: true }, { skipped: true }],
])("reads %s alone", (_what, columns, decision) => {
  expect(slotDecisionsOf([{ ...NOTHING, ...columns }])).toStrictEqual([
    { key: "WU", ...decision },
  ]);
});

it("reads every decision of a slot together", () => {
  const row = { ...NOTHING, ...TALRAND, pinnedDeckId: "deck-1", skipped: true };

  expect(slotDecisionsOf([row])).toStrictEqual([
    { key: "WU", pinnedDeckId: "deck-1", plan: PLAN, skipped: true },
  ]);
});

it("reads no decision where the only deck was deleted, or a plan is half there", () => {
  expect(slotDecisionsOf([NOTHING])).toEqual([]);
  expect(
    slotDecisionsOf([{ ...NOTHING, plannedOracleId: "oracle-1" }])
  ).toEqual([]);
  expect(slotDecisionsOf([{ ...NOTHING, plannedCardName: "Talrand" }])).toEqual(
    []
  );
});

it("reads a project with its decided slots, and leaves out a template it does not know", () => {
  const row = { id: "project-1", name: "Pairs", template: "pairs10" };
  const slots = [NOTHING, { ...NOTHING, key: "UB", skipped: true }];

  expect(deckProjectsOf(row, slots)).toStrictEqual([
    { ...row, decisions: [{ key: "UB", skipped: true }] },
  ]);
  expect(deckProjectsOf({ ...row, template: "custom" }, slots)).toEqual([]);
});
