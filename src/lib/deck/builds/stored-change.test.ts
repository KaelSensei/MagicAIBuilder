import { describe, expect, it } from "vitest";
import { resolveBuild } from "@/lib/deck/deck-build";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { buildCardOf, buildListOf, changesBetween } from "./build-rows";
import { changeColumns, storedChangeOf } from "./stored-change";

const row = (...args: Parameters<typeof newDeckCard>) =>
  buildCardOf(newDeckCard(...args));

const MAIN = [
  row("Atraxa, Praetors' Voice", { isCommander: true, category: "commander" }),
  row("Forest", { quantity: 6 }),
  row("Rhystic Study"),
  row("Sol Ring", { scryfallId: "sol-ring-c21" }),
  row("Opt", { zone: "sideboard" }),
];

/** Through the database and back: a Json column gives plain JSON. */
const stored = (wanted: typeof MAIN) =>
  changesBetween(MAIN, wanted)
    .map((change, position) => changeColumns(change, position))
    .map((columns) =>
      storedChangeOf({
        ...columns,
        expected: JSON.parse(JSON.stringify(columns.expected)),
        value: JSON.parse(JSON.stringify(columns.value)),
      })
    );

describe("a stored build change", () => {
  const WANTED = [
    row("Kenrith, the Returned King", {
      isCommander: true,
      category: "commander",
      colorIdentity: ["W", "U", "B", "R", "G"],
    }),
    row("Forest", { quantity: 4 }),
    row("Mystic Remora", { price: 4.2, isGameChanger: false }),
    row("Sol Ring", { scryfallId: "sol-ring-cmm" }),
    row("Opt"),
  ];

  it("resolves to the wanted list once read back", () => {
    const changes = stored(WANTED).map(({ change }) => change);

    const { list, statuses } = resolveBuild(buildListOf(MAIN), changes);

    const byKey = (lines: typeof list.lines) =>
      lines.map((line) => JSON.stringify(line)).toSorted();
    const wanted = buildListOf(WANTED);
    expect(list.commandZone).toEqual(wanted.commandZone);
    expect(byKey(list.lines)).toEqual(byKey(wanted.lines));
    expect(new Set(statuses.map(({ status }) => status))).toEqual(
      new Set(["applied"])
    );
  });

  it("keeps the whole card of each line main cannot show, and of no other", () => {
    const cards = new Map(
      stored(WANTED).map(({ change, card }) => [
        change.target === "line"
          ? `${change.zone} ${change.name}`
          : change.slot,
        card,
      ])
    );

    expect(cards).toEqual(
      new Map([
        ["commander", WANTED[0]],
        ["main Forest", null],
        ["main Mystic Remora", WANTED[2]],
        ["main Rhystic Study", null],
        ["main Sol Ring", WANTED[3]],
        ["main Opt", WANTED[4]],
        ["sideboard Opt", null],
      ])
    );
  });

  it("keeps a command slot that the build empties, and one that it fills", () => {
    const [atraxa, ...rest] = MAIN;
    const emptied = stored(rest);
    const companion = row("Lurrus of the Dream-Den", { category: "companion" });
    const filled = stored([...MAIN, companion]);

    expect(emptied.map(({ change }) => change)).toEqual([
      {
        target: "commandSlot",
        slot: "commander",
        expected: atraxa.name,
        value: null,
      },
    ]);
    expect(filled).toEqual([
      {
        change: {
          target: "commandSlot",
          slot: "companion",
          expected: null,
          value: companion.name,
        },
        card: companion,
      },
    ]);
  });

  it("names each line and slot once in its key, which PostgreSQL text can hold", () => {
    const keys = changesBetween(MAIN, WANTED)
      .map(changeColumns)
      .map(({ lineKey }) => lineKey);

    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("commandZone/commander");
    expect(keys).toContain("sideboard/opt");
  });

  it("stores nothing for the same cards in other rows", () => {
    const [atraxa, forest, ...rest] = MAIN;
    const split = [
      ...rest.toReversed(),
      { ...forest, quantity: 5 },
      { ...forest, quantity: 1 },
      atraxa,
    ];

    expect(changesBetween(MAIN, split)).toEqual([]);
  });

  it("holds no private note", () => {
    const wanted = [...MAIN, buildCardOf({ ...row("Duress"), notes: "Shh" })];

    expect(JSON.stringify(changesBetween(MAIN, wanted))).not.toContain("Shh");
  });

  it("refuses a row it cannot read", () => {
    const [columns] = changesBetween(MAIN, WANTED).map(changeColumns);

    expect(() => storedChangeOf({ ...columns, value: { name: 3 } })).toThrow();
    expect(() => storedChangeOf({ ...columns, slot: "sidekick" })).toThrow();
  });
});
