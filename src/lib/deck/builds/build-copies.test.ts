/**
 * How many copies a deck needs when it has builds (I-55 8.1 and 8.2): the most any one list needs,
 * and on top of it those of a build assembled separately. The expected counts are worked out by hand.
 */
import { describe, expect, it } from "vitest";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { rowsInBuild } from "./build-copies";
import { buildCardOf, changesBetween } from "./build-rows";
import { copiesNeeded, type CountedList } from "./copies-needed";

const card = (name: string, over: Partial<NewDeckCard> = {}): NewDeckCard =>
  newDeckCard(name, { scryfallId: `${name}-1`, ...over });

const ATRAXA = card("Atraxa", { isCommander: true, category: "commander" });
const KRENKO = card("Krenko", { isCommander: true, category: "commander" });
const LURRUS = card("Lurrus", { category: "companion" });
const STUDY = card("Rhystic Study");
const REMORA = card("Mystic Remora");

/** The rows of a build made when the main build was `then`, read when it is `now`. */
function rows(
  wanted: readonly NewDeckCard[],
  then: readonly NewDeckCard[],
  now: readonly NewDeckCard[] = then
): readonly string[] {
  const changes = changesBetween(
    then.map(buildCardOf),
    wanted.map(buildCardOf)
  );
  return rowsInBuild(now, changes)
    .map(
      ({ scryfallId, quantity, zone }) => `${quantity} ${scryfallId} ${zone}`
    )
    .toSorted();
}

describe("rowsInBuild", () => {
  it("gives the main build's own rows to a build without changes", () => {
    const main = [ATRAXA, STUDY];
    expect(rowsInBuild(main, [])).toEqual(main);
  });

  it("puts a card in, leaves one out and changes the copies of another", () => {
    const main = [ATRAXA, STUDY, card("Forest", { quantity: 6 })];
    const wanted = [ATRAXA, REMORA, card("Forest", { quantity: 4 })];
    expect(rows(wanted, main)).toEqual([
      "1 Atraxa-1 main",
      "1 Mystic Remora-1 main",
      "4 Forest-1 main",
    ]);
  });

  it("takes the printing the build chose", () => {
    const other = card("Rhystic Study", { scryfallId: "study-foil" });
    expect(rows([other], [STUDY])).toEqual(["1 study-foil main"]);
  });

  it("seats the build's own commander and companion in place of the main build's", () => {
    expect(rows([KRENKO, STUDY], [ATRAXA, LURRUS, STUDY])).toEqual([
      "1 Krenko-1 main",
      "1 Rhystic Study-1 main",
    ]);
  });

  it("shows the main build's copies where a change is held", () => {
    const now = [card("Forest", { quantity: 9 })];
    expect(
      rows(
        [card("Forest", { quantity: 4 })],
        [card("Forest", { quantity: 6 })],
        now
      )
    ).toEqual(["9 Forest-1 main"]);
  });

  it("counts a change the main build has made too once", () => {
    expect(rows([STUDY, REMORA], [STUDY], [STUDY, REMORA])).toEqual([
      "1 Mystic Remora-1 main",
      "1 Rhystic Study-1 main",
    ]);
  });

  describe("on a card the main build holds in two printings", () => {
    const first = card("Forest", { scryfallId: "forest-a", quantity: 3 });
    const second = card("Forest", { scryfallId: "forest-b", quantity: 2 });
    const wanting = (quantity: number) =>
      rows([{ ...first, quantity }], [second, first]);

    it("keeps both printings when the build leaves the card alone", () => {
      expect(rows([first, second, REMORA], [first, second])).toEqual([
        "1 Mystic Remora-1 main",
        "2 forest-b main",
        "3 forest-a main",
      ]);
    });

    it("takes fewer copies from the printings at hand, the first one first", () => {
      expect(wanting(4)).toEqual(["1 forest-b main", "3 forest-a main"]);
      expect(wanting(3)).toEqual(["3 forest-a main"]);
    });

    it("asks for the copies in excess in the first printing only", () => {
      expect(wanting(7)).toEqual(["2 forest-b main", "5 forest-a main"]);
    });
  });

  it("reads a zone it does not know as the main deck, as a saved version does", () => {
    const odd = { ...STUDY, zone: "attic" };
    const [change] = changesBetween([buildCardOf(STUDY)], []);
    expect(rowsInBuild([odd], [change])).toEqual([]);
  });
});

describe("copiesNeeded", () => {
  const list = (
    name: string,
    copies: Readonly<Record<string, number>>,
    assembledSeparately = false
  ): CountedList => ({
    id: `id-${name}`,
    name,
    assembledSeparately,
    copies: new Map(Object.entries(copies)),
  });
  const needed = (
    main: Readonly<Record<string, number>>,
    ...builds: readonly CountedList[]
  ) => Object.fromEntries(copiesNeeded(new Map(Object.entries(main)), builds));
  const because = (name: string, quantity: number, isSeparate = false) => ({
    id: `id-${name}`,
    name,
    quantity,
    assembledSeparately: isSeparate,
  });

  it("needs what the main build needs when there is no build", () => {
    expect(needed({ ring: 1 })).toEqual({ ring: { quantity: 1, builds: [] } });
  });

  it("counts a card every build plays once", () => {
    expect(
      needed({ ring: 1 }, list("B2", { ring: 1 }), list("B3", { ring: 1 }))
    ).toEqual({ ring: { quantity: 1, builds: [] } });
  });

  it("needs the most copies any one list needs, and names the builds that need them", () => {
    expect(
      needed(
        { forest: 6 },
        list("Ramp", { forest: 9 }),
        list("Lands", { forest: 9 }),
        list("Budget", { forest: 7 })
      )
    ).toEqual({
      forest: {
        quantity: 9,
        builds: [because("Ramp", 9), because("Lands", 9)],
      },
    });
  });

  it("needs a card only one build plays because of that build", () => {
    expect(needed({}, list("B2", { remora: 1 }))).toEqual({
      remora: { quantity: 1, builds: [because("B2", 1)] },
    });
  });

  it("adds each build assembled separately to the most the others need", () => {
    expect(
      needed(
        { ring: 1 },
        list("Paper", { ring: 1 }, true),
        list("Ramp", { ring: 2 }),
        list("Shop", { ring: 3 }, true)
      )
    ).toEqual({
      ring: {
        quantity: 6,
        builds: [
          because("Paper", 1, true),
          because("Ramp", 2),
          because("Shop", 3, true),
        ],
      },
    });
  });

  it("leaves out what no list plays, and a build that does not play the card", () => {
    expect(
      needed({ ring: 0, study: 1 }, list("Paper", { ring: 0 }, true))
    ).toEqual({ study: { quantity: 1, builds: [] } });
  });
});
