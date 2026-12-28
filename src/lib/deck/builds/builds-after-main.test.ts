/**
 * What a change of the main build does to each build, told before it is made (I-55 5.2, 5.4).
 *
 * Solitary: a pure function on plain lists.
 */
import { describe, expect, it } from "vitest";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { buildCardOf, changesBetween } from "./build-rows";
import { buildsAfterMain } from "./builds-after-main";

const forests = (quantity: number) => newDeckCard("Forest", { quantity });
const OPT = newDeckCard("Opt");
const SHOCK = newDeckCard("Shock");
const RING = newDeckCard("Sol Ring");
const atraxa = newDeckCard("Atraxa", {
  isCommander: true,
  category: "commander",
});
const read = (cards: readonly NewDeckCard[]) => cards.map(buildCardOf);

const BEFORE = read([atraxa, forests(6), OPT]);
const buildOf = (name: string, cards: readonly NewDeckCard[]) => ({
  id: name,
  name,
  targetBracket: 2,
  changes: changesBetween(BEFORE, read(cards)),
});
const told = (after: readonly NewDeckCard[], builds = BUILDS) =>
  buildsAfterMain({ before: BEFORE, after: read(after), builds });

const FEWER = buildOf("Fewer lands", [atraxa, forests(4), OPT]);
const PLUS = buildOf("With Shock", [atraxa, forests(6), OPT, SHOCK]);
const BUILDS = [FEWER, PLUS];

describe("buildsAfterMain", () => {
  it("names the lines a build gets from the main build, with its cards before and after", () => {
    const [fewer, plus] = told([atraxa, forests(6), OPT, RING]);

    expect(fewer).toMatchObject({
      id: "Fewer lands",
      name: "Fewer lands",
      targetBracket: 2,
      isChanged: true,
      held: [],
      absorbed: [],
    });
    expect(fewer.difference.rows).toMatchObject([
      { kind: "in", name: "Sol Ring", quantity: 1 },
    ]);
    expect(fewer.before.map(({ name }) => name)).not.toContain("Sol Ring");
    expect(fewer.after.map(({ name }) => name)).toContain("Sol Ring");
    expect(plus.difference.rows.map(({ name }) => name)).toEqual(["Sol Ring"]);
  });

  it("tells a change that would wait for a review, and what the build shows meanwhile", () => {
    const [fewer, plus] = told([atraxa, forests(8), OPT]);

    expect(fewer.held).toMatchObject([
      { name: "Forest", mainQuantity: 8, wantedQuantity: 4 },
    ]);
    expect(fewer.difference.rows).toMatchObject([
      { kind: "quantity", name: "Forest", quantity: 4 },
    ]);
    expect(plus.held).toEqual([]);
  });

  it("tells a change the main build would make too, though the build's cards stay", () => {
    const [fewer, plus] = told([atraxa, forests(4), OPT]);

    expect(fewer).toMatchObject({
      isChanged: true,
      absorbed: [{ name: "Forest", quantity: 4 }],
      difference: { slots: [], rows: [] },
    });
    expect(plus.absorbed).toEqual([]);
  });

  it("tells of a slot of the command zone as of a line", () => {
    const other = { ...atraxa, name: "Kraum" };
    const led = buildOf("Kraum", [other, forests(6), OPT]);
    const third = { ...atraxa, name: "Tymna" };

    expect(told([third, forests(6), OPT], [led])[0].held).toMatchObject([
      { slot: "commander", mainName: "Tymna", wantedName: "Kraum" },
    ]);
    expect(told([other, forests(6), OPT], [led])[0].absorbed).toMatchObject([
      { slot: "commander", name: "Kraum" },
    ]);
  });

  it("says nothing again of a change that waited or was absorbed before", () => {
    const old = {
      ...FEWER,
      changes: [
        ...changesBetween(read([forests(5)]), read([forests(3)])),
        ...changesBetween([], read([OPT])),
      ],
    };

    expect(told([atraxa, forests(6), OPT, RING], [old])[0]).toMatchObject({
      held: [],
      absorbed: [],
      isChanged: true,
    });
  });

  it("says that a build stays as it is", () => {
    expect(
      told([atraxa, forests(6), OPT]).map(({ isChanged }) => isChanged)
    ).toEqual([false, false]);
  });
});
