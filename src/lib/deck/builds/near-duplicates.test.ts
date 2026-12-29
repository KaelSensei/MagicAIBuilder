// @vitest-environment node
/** Which decks of a player are nearly the same (I-55 2.4), and how close they are. */
import { describe, expect, it } from "vitest";
import {
  decksLedAlike,
  mainDeckCopies,
  nearDuplicatePairs,
  sharePercent,
  type LedDeck,
  type MainDeckRow,
} from "./near-duplicates";

const ATRAXA = "Atraxa, Praetors' Voice";
const THRASIOS = "Thrasios, Triton Hero";
const TYMNA = "Tymna the Weaver";

const led = (
  id: string,
  commanders: readonly string[] = [ATRAXA],
  format = "commander"
): LedDeck => ({ id, name: `Deck ${id}`, format, commanders });

const row = (
  name: string,
  quantity = 1,
  other: Partial<MainDeckRow> = {}
): MainDeckRow => ({
  name,
  quantity,
  zone: "main",
  isCommander: false,
  isPartner: false,
  category: "other",
  ...other,
});

/** `count` cards of their own names, "A 0" and on. */
const cards = (prefix: string, count: number): readonly MainDeckRow[] =>
  Array.from({ length: count }, (_, index) => row(`${prefix} ${index}`));

describe("decks led alike", () => {
  const idsOf = (decks: readonly LedDeck[]) =>
    decksLedAlike(decks).map((group) => group.map(({ id }) => id));

  it("share their commander and their format", () => {
    expect(
      idsOf([led("a"), led("b", [TYMNA]), led("c"), led("d", [ATRAXA], "duel")])
    ).toEqual([["a", "c"]]);
  });

  it("have the same two partners, in either order", () => {
    expect(
      idsOf([
        led("a", [THRASIOS, TYMNA]),
        led("b", [THRASIOS]),
        led("c", [TYMNA, THRASIOS]),
        led("d", [TYMNA]),
      ])
    ).toEqual([["a", "c"]]);
  });

  it("are found whatever the case of a name", () => {
    expect(idsOf([led("a"), led("b", [ATRAXA.toUpperCase()])])).toEqual([
      ["a", "b"],
    ]);
  });

  it("are none among decks without a commander", () => {
    expect(idsOf([led("a", []), led("b", [])])).toEqual([]);
  });

  it.each([[[]], [[led("a")]]])("are none among 0 or 1 deck", (decks) => {
    expect(idsOf(decks)).toEqual([]);
  });

  it("make one group for each command zone", () => {
    expect(
      idsOf([led("a"), led("b", [TYMNA]), led("c", [TYMNA]), led("d")])
    ).toEqual([
      ["a", "d"],
      ["b", "c"],
    ]);
  });
});

describe("the main deck", () => {
  it("counts copies by name, over printings, basic lands included", () => {
    const { size, byName } = mainDeckCopies([
      row("Forest", 6),
      row("Forest", 2),
      row("Sol Ring"),
    ]);

    expect(size).toBe(9);
    expect([...byName.values()]).toEqual([8, 1]);
  });

  it("leaves out the command zone, the companion and the other zones", () => {
    const { size } = mainDeckCopies([
      row(ATRAXA, 1, { isCommander: true }),
      row(TYMNA, 1, { isPartner: true }),
      row("Lurrus of the Dream-Den", 1, { category: "companion" }),
      row("Opt", 1, { zone: "sideboard" }),
      row("Ponder", 1, { zone: "maybeboard" }),
      row("Sol Ring"),
    ]);

    expect(size).toBe(1);
  });
});

describe("near duplicates", () => {
  const pairsOf = (decks: Readonly<Record<string, readonly MainDeckRow[]>>) =>
    nearDuplicatePairs(
      [Object.keys(decks).map((id) => led(id))],
      new Map(
        Object.entries(decks).map(([id, rows]) => [id, mainDeckCopies(rows)])
      )
    ).map((pair) => [
      ...pair.decks.map(({ id }) => id),
      pair.sharedCopies,
      pair.largerSize,
    ]);

  it("share exactly 80% of the copies, and no less", () => {
    const main = [...cards("Shared", 80), ...cards("Mine", 20)];

    expect(
      pairsOf({
        a: main,
        exactly: [...cards("Shared", 80), ...cards("Theirs", 20)],
      })
    ).toEqual([["a", "exactly", 80, 100]]);
    expect(
      pairsOf({
        a: main,
        under: [...cards("Shared", 79), ...cards("Theirs", 21)],
      })
    ).toEqual([]);
  });

  it("are measured against the larger deck, whichever comes first", () => {
    const whole = cards("Shared", 100);

    expect(pairsOf({ whole, part: whole.slice(0, 80) })).toEqual([
      ["whole", "part", 80, 100],
    ]);
    expect(pairsOf({ part: whole.slice(0, 80), whole })).toEqual([
      ["part", "whole", 80, 100],
    ]);
    expect(pairsOf({ whole, draft: whole.slice(0, 79) })).toEqual([]);
  });

  it("share the copies both hold of a card, not its name alone", () => {
    expect(
      pairsOf({
        a: [row("Forest", 9), row("Sol Ring")],
        b: [row("FOREST", 7), row("Island", 2), row("Sol Ring")],
      })
    ).toEqual([["a", "b", 8, 10]]);
  });

  it("come closest first, one deck in as many pairs as it has", () => {
    const base = cards("Shared", 100);
    const swapped = (count: number) => [
      ...base.slice(count),
      ...cards(`Swap ${count}`, count),
    ];

    expect(
      pairsOf({ base, far: swapped(15), near: swapped(5), same: base })
    ).toEqual([
      ["base", "same", 100, 100],
      ["base", "near", 95, 100],
      ["near", "same", 95, 100],
      ["base", "far", 85, 100],
      ["far", "near", 85, 100],
      ["far", "same", 85, 100],
    ]);
  });

  it("are ranked by their share, not by their number of cards", () => {
    const [ten, hundred] = [cards("Shared", 10), cards("Shared", 100)];
    const pairs = nearDuplicatePairs(
      [
        [led("a"), led("b")],
        [led("c", [TYMNA]), led("d", [TYMNA])],
      ],
      new Map([
        ["a", mainDeckCopies(hundred)],
        ["b", mainDeckCopies(hundred.slice(0, 85))],
        ["c", mainDeckCopies(ten)],
        ["d", mainDeckCopies(ten.slice(0, 9))],
      ])
    );

    expect(pairs.map(({ sharedCopies }) => sharedCopies)).toEqual([9, 85]);
  });

  it("are not two decks without a card, nor a deck deleted since", () => {
    expect(pairsOf({ a: [], b: [] })).toEqual([]);
    expect(
      nearDuplicatePairs(
        [[led("a"), led("gone")]],
        new Map([["a", mainDeckCopies(cards("Shared", 10))]])
      )
    ).toEqual([]);
  });

  it("are given a share never rounded up", () => {
    const share = (sharedCopies: number, largerSize: number) =>
      sharePercent({ decks: [led("a"), led("b")], sharedCopies, largerSize });

    expect(share(98, 99)).toBe(98);
    expect(share(199, 200)).toBe(99);
    expect(share(99, 99)).toBe(100);
  });
});
