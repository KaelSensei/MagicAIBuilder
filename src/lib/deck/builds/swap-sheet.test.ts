/**
 * What to take out and put in, with the cards in hand, to go from one list of a deck to another
 * (I-55 7.4, 7.5).
 */
import { describe, expect, it } from "vitest";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { rowsInBuild } from "./build-copies";
import { buildCardOf, type BuildCard } from "./build-rows";
import { swapSheet } from "./swap-sheet";
import { randomDeckLists } from "./testing/random-deck-lists";

const card = (name: string, quantity = 1, over: Partial<NewDeckCard> = {}) =>
  buildCardOf(
    newDeckCard(name, { quantity, scryfallId: `id-${name}`, ...over })
  );

/** `MOVE 1 Opt (id-Opt) main > sideboard` */
const inWords = (from: readonly BuildCard[], to: readonly BuildCard[]) =>
  swapSheet(from, to).lines.map(
    ({ verb, quantity, name, card: held, place, to: goal }) =>
      `${verb} ${quantity} ${name} (${held?.scryfallId}) ${place}${goal ? ` > ${goal}` : ""}`
  );

describe("swapSheet", () => {
  it("says what goes out, what comes in and what only changes place", () => {
    expect(
      inWords(
        [card("Forest", 6), card("Opt"), card("Shock"), card("Swamp", 2)],
        [
          card("Forest", 4),
          card("Opt", 1, { zone: "sideboard" }),
          card("Island"),
          card("Swamp", 5),
        ]
      )
    ).toEqual([
      "OUT 2 Forest (id-Forest) main",
      "IN 1 Island (id-Island) main",
      "MOVE 1 Opt (id-Opt) main > sideboard",
      "OUT 1 Shock (id-Shock) main",
      "IN 3 Swamp (id-Swamp) main",
    ]);
  });

  it("takes one printing out and puts the other in, where the same card changes printing", () => {
    const ring = (printing: string, quantity = 1, zone = "main") =>
      card("Sol Ring", quantity, { scryfallId: printing, zone });

    expect(inWords([ring("old")], [ring("new")])).toEqual([
      "OUT 1 Sol Ring (old) main",
      "IN 1 Sol Ring (new) main",
    ]);
    // With fewer copies, and some of them in another place.
    expect(
      inWords(
        [ring("old", 6), ring("old", 2, "sideboard")],
        [ring("old", 4), ring("new", 4, "sideboard")]
      )
    ).toEqual([
      "OUT 2 Sol Ring (old) main",
      "OUT 2 Sol Ring (old) sideboard",
      "IN 4 Sol Ring (new) sideboard",
    ]);
  });

  it("says which lines are about the same card in two printings", () => {
    const lines = swapSheet(
      [card("Sol Ring", 1, { scryfallId: "old" }), card("Opt")],
      [card("sol ring", 1, { scryfallId: "new" }), card("Shock")]
    ).lines.map(({ name, isOtherPrinting }) => [name, isOtherPrinting]);

    expect(new Map(lines.map(([name, flag]) => [name, flag]))).toEqual(
      new Map([
        ["Opt", false],
        ["Shock", false],
        ["Sol Ring", true],
        ["sol ring", true],
      ])
    );
  });

  it("names the command zone first, a card that leaves or takes a seat there included", () => {
    const seat = (name: string, slot: "commander" | "partner" | "companion") =>
      card(name, 1, {
        category: slot === "companion" ? "companion" : "commander",
        isCommander: slot !== "companion",
        isPartner: slot === "partner",
      });

    expect(
      inWords(
        [seat("Tymna", "commander"), seat("Kraum", "partner"), card("Lurrus")],
        [
          seat("Thrasios", "commander"),
          seat("Lurrus", "companion"),
          card("Arcane Signet"),
          card("Kraum"),
        ]
      )
    ).toEqual([
      "IN 1 Thrasios (id-Thrasios) commander",
      "OUT 1 Tymna (id-Tymna) commander",
      "MOVE 1 Kraum (id-Kraum) partner > main",
      "MOVE 1 Lurrus (id-Lurrus) main > companion",
      "IN 1 Arcane Signet (id-Arcane Signet) main",
    ]);
  });

  it("reads a card a list only considers as one that stays at home", () => {
    const considered = (name: string) => card(name, 1, { zone: "maybeboard" });

    expect(
      inWords(
        [considered("Opt"), card("Shock"), considered("Duress")],
        [card("Opt"), considered("Shock"), considered("Mana Leak")]
      )
    ).toEqual(["IN 1 Opt (id-Opt) main", "OUT 1 Shock (id-Shock) main"]);
  });

  it("has nothing to say of two lists with the same cards", () => {
    const list = [card("Forest", 6), card("Fire // Ice")];

    expect(swapSheet(list, list.toReversed())).toEqual({
      difference: { slots: [], rows: [] },
      lines: [],
    });
  });

  it("goes back the way it came, whatever the two lists hold", () => {
    const WAY_BACK = { OUT: "IN", IN: "OUT", MOVE: "MOVE" } as const;
    for (let seed = 1; seed <= 200; seed += 1) {
      const [first, second] = listsOfBuilds(seed);
      const back = swapSheet(second, first).lines.map((line) => ({
        verb: WAY_BACK[line.verb],
        what: [line.quantity, line.name, line.isOtherPrinting],
        place: line.to ?? line.place,
        to: line.to && line.place,
      }));
      const there = swapSheet(first, second).lines.map((line) => ({
        verb: line.verb,
        what: [line.quantity, line.name, line.isOtherPrinting],
        place: line.place,
        to: line.to,
      }));

      expect(new Set(back.map((line) => JSON.stringify(line)))).toEqual(
        new Set(there.map((line) => JSON.stringify(line)))
      );
    }
  });
});

/** Every row of each build of a random deck. */
function listsOfBuilds(seed: number): readonly (readonly BuildCard[])[] {
  const { main, builds } = randomDeckLists(seed).lists;
  return builds.map(({ changes }) => rowsInBuild(main, changes));
}
