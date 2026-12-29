/**
 * Moving the main build from one of its builds: promoting changes and "Make this the main build"
 * (I-55 5.1, 5.3), and what the deck's rows become.
 *
 * Solitary: pure functions on plain lists. The invariants run on decks drawn from a seed.
 */
import { describe, expect, it } from "vitest";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import type { BuildPlace } from "./build-edit";
import { buildCardOf, changesBetween } from "./build-rows";
import { MAX_BUILDS_PER_DECK, MAX_CHANGES_PER_BUILD } from "./build-limits";
import { rowsAfterWrite } from "./testing/rows-after-write";
import {
  everyList,
  listInWords,
  randomDeckLists,
  storedRows,
} from "./testing/random-deck-lists";
import {
  mainFromBuild,
  promotion,
  promotionUndone,
  type DeckLists,
  type MainMove,
} from "./main-move";
import { mainWrite, writeBackTo } from "./main-write";

const card = (name: string, over: Partial<NewDeckCard> = {}): NewDeckCard =>
  newDeckCard(name, { scryfallId: `id-${name}`, ...over });
const land = (name: string, quantity: number, over = {}) =>
  card(name, { quantity, typeLine: "Basic Land", ...over });
const leader = (name: string, over: Partial<NewDeckCard> = {}) =>
  card(name, { isCommander: true, category: "commander", ...over });

const ATRAXA = leader("Atraxa");
const STUDY = card("Rhystic Study", { isGameChanger: true });
const REMORA = card("Mystic Remora");
const MAIN = [ATRAXA, land("Forest", 6), STUDY, card("Opt")];

const deckOf = (
  main: readonly NewDeckCard[],
  wanted: Readonly<Record<string, readonly NewDeckCard[]>>
): DeckLists => ({
  format: "commander",
  main: main.map(buildCardOf),
  builds: Object.entries(wanted).map(([name, cards]) => ({
    id: name,
    name,
    changes: changesBetween(main.map(buildCardOf), cards.map(buildCardOf)),
  })),
});
const inMain = (name: string): BuildPlace => ({ name, zone: "main" });

/** The deck once the move is stored. */
const afterMove = (lists: DeckLists, { main, builds }: MainMove): DeckLists => {
  const changed = new Map(builds.map(({ id, changes }) => [id, changes]));
  return {
    ...lists,
    main,
    builds: lists.builds.map((build) => ({
      ...build,
      changes: changed.get(build.id) ?? build.changes,
    })),
  };
};
const moveOf = (result: ReturnType<typeof promotion>): MainMove => {
  if (result.kind !== "moved") throw new Error(JSON.stringify(result));
  return result.move;
};
const SEEDS = Array.from({ length: 150 }, (_, seed) => seed);

describe("promotion", () => {
  const B2 = [ATRAXA, land("Forest", 4), REMORA, card("Opt")];

  it("gives the main build the changes chosen, and leaves the build its others", () => {
    const lists = deckOf(MAIN, { B2 });

    const move = moveOf(
      promotion(lists, "B2", [inMain("Rhystic Study"), inMain("Mystic Remora")])
    );

    expect(listInWords(move.main)).toEqual(
      listInWords(
        [ATRAXA, land("Forest", 6), REMORA, card("Opt")].map(buildCardOf)
      )
    );
    expect(move.builds).toMatchObject([
      { id: "B2", changes: [{ change: { name: "Forest", position: 0 } }] },
    ]);
    expect(everyList(afterMove(lists, move))).toEqual(everyList(lists));
  });

  it("does not rewrite the other builds: they follow the main build (5.2)", () => {
    const lists = deckOf(MAIN, { B2, Budget: [...MAIN, land("Island", 1)] });

    const { builds } = moveOf(promotion(lists, "B2", [inMain("Forest")]));

    expect(builds.map(({ id }) => id)).toEqual(["B2"]);
  });

  it.each([
    ["no place", []],
    ["a place the build does not change", [inMain("Opt")]],
  ])("changes nothing for %s", (_case, places) => {
    expect(promotion(deckOf(MAIN, { B2 }), "B2", places)).toEqual({
      kind: "no-change",
    });
  });

  it("changes nothing for a build the deck does not have", () => {
    expect(promotion(deckOf(MAIN, { B2 }), "gone", [inMain("Forest")])).toEqual(
      { kind: "no-change" }
    );
  });

  it("waits for the review of the changes set aside (4.4)", () => {
    const lists = deckOf(MAIN, { B2 });
    const moved = {
      ...lists,
      main: [ATRAXA, land("Forest", 8), STUDY, card("Opt")].map(buildCardOf),
    };

    expect(promotion(moved, "B2", [inMain("Rhystic Study")])).toEqual({
      kind: "refused",
      reason: "held",
      subject: "Forest",
    });
  });

  it("refuses a card moved in without the half that takes it out (CR 903.5b)", () => {
    const sideboard = card("Opt", { zone: "sideboard" });
    const lists = deckOf(MAIN, {
      B2: [ATRAXA, land("Forest", 6), STUDY, sideboard],
    });

    expect(
      promotion(lists, "B2", [{ name: "Opt", zone: "sideboard" }])
    ).toEqual({ kind: "refused", reason: "copy-limit", subject: "Opt" });
    expect(
      promotion(lists, "B2", [
        { name: "Opt", zone: "sideboard" },
        inMain("Opt"),
      ]).kind
    ).toBe("moved");
  });

  it("refuses a commander that cannot lead with the main build's partner (CR 702.124)", () => {
    const pair = { oracleText: "Partner" };
    const partner = leader("Tymna", { ...pair, isPartner: true });
    const lists = deckOf([leader("Kraum", pair), partner], { B2: [ATRAXA] });

    expect(promotion(lists, "B2", [{ slot: "commander" }])).toEqual({
      kind: "refused",
      reason: "no-pair",
      subject: "Tymna",
    });
    expect(
      promotion(lists, "B2", [{ slot: "commander" }, { slot: "partner" }]).kind
    ).toBe("moved");
  });

  it("never changes the list of the build promoted from, nor writes other rows than it says", () => {
    const seen = { moved: 0 };
    for (const seed of SEEDS) {
      const { rows, lists } = randomDeckLists(seed);
      const [build] = lists.builds;
      const places = build.changes.flatMap(({ change }, index) =>
        (index + seed) % 2 === 0 ? [change] : []
      );
      const result = promotion(lists, build.id, places);
      if (result.kind !== "moved") continue;
      seen.moved += 1;
      const { move } = result;
      const after = afterMove(lists, move);
      expect(everyList(after).get("One"), `seed ${seed}`).toEqual(
        everyList(lists).get("One")
      );
      const written = rowsAfterWrite(rows, mainWrite(rows, move.changes));
      expect(listInWords(written.map(buildCardOf)), `seed ${seed}`).toEqual(
        listInWords(move.main)
      );
    }
    // Else the deck's rules refused so many that this showed little.
    expect(seen.moved).toBeGreaterThan(40);
  });
});

describe("promotionUndone", () => {
  it("puts every row and every build back as they were", () => {
    for (const seed of SEEDS) {
      const { rows, lists } = randomDeckLists(seed);
      const [build] = lists.builds;
      const result = promotion(
        lists,
        build.id,
        build.changes.map(({ change }) => change)
      );
      if (result.kind !== "moved") continue;
      const promoted = afterMove(lists, result.move);
      const promotedRows = rowsAfterWrite(
        rows,
        mainWrite(rows, result.move.changes)
      );

      const undone = moveOf(promotionUndone(promoted, build.id, lists.main));

      expect(everyList(afterMove(promoted, undone)), `seed ${seed}`).toEqual(
        everyList(lists)
      );
      const restored = rowsAfterWrite(
        promotedRows,
        writeBackTo(promotedRows, rows)
      );
      const inWords = (all: typeof rows) =>
        all
          .map(({ id: _id, ...row }) =>
            JSON.stringify(row, Object.keys(row).toSorted())
          )
          .toSorted();
      expect(inWords(restored), `seed ${seed}`).toEqual(inWords(rows));
    }
  });

  it("waits for a review, as a promotion does", () => {
    const lists = deckOf(MAIN, { B2: [ATRAXA, land("Forest", 4)] });
    const moved = { ...lists, main: [land("Forest", 5)].map(buildCardOf) };

    expect(promotionUndone(moved, "B2", lists.main)).toMatchObject({
      kind: "refused",
      reason: "held",
    });
  });

  it("changes nothing for a build the deck does not have", () => {
    const lists = deckOf(MAIN, {});
    expect(promotionUndone(lists, "gone", lists.main)).toEqual({
      kind: "no-change",
    });
  });

  it("gives the changes back to the build they came from alone", () => {
    const lists = deckOf(MAIN, { First: MAIN, B2: [ATRAXA, STUDY] });
    const move = moveOf(promotion(lists, "B2", [inMain("Opt")]));

    const undone = moveOf(
      promotionUndone(afterMove(lists, move), "B2", lists.main)
    );

    expect(undone.builds.map(({ id }) => id)).toEqual(["B2"]);
    expect(everyList(afterMove(afterMove(lists, move), undone))).toEqual(
      everyList(lists)
    );
  });
});

describe("mainFromBuild", () => {
  const B2 = [ATRAXA, land("Forest", 4), REMORA, card("Opt")];
  const Budget = [ATRAXA, land("Forest", 6), STUDY];

  it("gives the main build the build's cards, and keeps the old ones as a build", () => {
    const lists = deckOf(MAIN, { B2, Budget });

    const result = mainFromBuild(lists, "B2");

    if (result.kind !== "moved") throw new Error(result.kind);
    const { move, previous } = result;
    expect(listInWords(move.main)).toEqual(listInWords(B2.map(buildCardOf)));
    expect(move.builds.find(({ id }) => id === "B2")?.changes).toEqual([]);
    const after = afterMove(lists, move);
    expect(everyList(after)).toEqual(everyList(lists));
    const back = {
      ...after,
      builds: [{ id: "p", name: "p", changes: previous }],
    };
    expect(everyList(back).get("p")).toEqual(listInWords(lists.main));
  });

  it("changes nothing for a build with the main build's cards", () => {
    expect(mainFromBuild(deckOf(MAIN, { B2: MAIN }), "B2")).toEqual({
      kind: "no-change",
    });
    expect(mainFromBuild(deckOf(MAIN, { B2 }), "gone")).toEqual({
      kind: "no-change",
    });
  });

  it("keeps a change another build holds aside when the main build stays the same there", () => {
    const before = deckOf(MAIN, {
      B2,
      Budget: [
        ATRAXA,
        land("Forest", 6),
        STUDY,
        card("Opt", { zone: "sideboard" }),
      ],
    });
    // The main build has since dropped Opt for two copies of it.
    const lists = {
      ...before,
      main: [
        ATRAXA,
        land("Forest", 6),
        STUDY,
        card("Opt", { quantity: 2 }),
      ].map(buildCardOf),
    };
    const own = {
      id: "B2",
      name: "B2",
      changes: changesBetween(
        lists.main,
        [ATRAXA, land("Forest", 4), STUDY, card("Opt", { quantity: 2 })].map(
          buildCardOf
        )
      ),
    };
    const deck = { ...lists, builds: [own, before.builds[1]] };

    const result = mainFromBuild(deck, "B2");

    if (result.kind !== "moved") throw new Error(result.kind);
    const budget = result.move.builds.find(({ id }) => id === "Budget");
    expect(budget?.changes.map(({ change }) => change)).toContainEqual(
      expect.objectContaining({
        name: "Opt",
        zone: "main",
        value: null,
        expected: expect.objectContaining({ quantity: 1 }),
      })
    );
    expect(everyList(afterMove(deck, result.move))).toEqual(everyList(deck));
  });

  it("names the builds to review first, when their change set aside would be lost", () => {
    const before = deckOf(MAIN, { Budget: [ATRAXA, land("Forest", 2), STUDY] });
    const main = [ATRAXA, land("Forest", 7), STUDY, card("Opt")];
    const lists = {
      ...before,
      main: main.map(buildCardOf),
      builds: [
        ...before.builds,
        ...deckOf(main, { B2: [ATRAXA, land("Forest", 4)] }).builds,
      ],
    };

    expect(mainFromBuild(lists, "B2")).toEqual({
      kind: "review-first",
      builds: ["Budget"],
    });
    expect(mainFromBuild(lists, "Budget")).toEqual({
      kind: "review-first",
      builds: ["Budget"],
    });
  });

  it("keeps a held slot of the command zone aside, unless the main build moves there", () => {
    const edgar = leader("Edgar");
    const held = deckOf([ATRAXA, STUDY], { Vampires: [edgar, STUDY] }).builds;
    const main = [leader("Kaalia"), STUDY];
    const deckWith = (own: readonly NewDeckCard[]): DeckLists => ({
      ...deckOf(main, { B2: own }),
      builds: [...deckOf(main, { B2: own }).builds, ...held],
    });

    const same = deckWith([leader("Kaalia"), REMORA]);
    const result = mainFromBuild(same, "B2");
    if (result.kind !== "moved") throw new Error(result.kind);
    expect(
      result.move.builds
        .find(({ id }) => id === "Vampires")
        ?.changes.map(({ change }) => change)
    ).toContainEqual(
      expect.objectContaining({ slot: "commander", expected: "Atraxa" })
    );

    expect(mainFromBuild(deckWith([leader("Tymna"), STUDY]), "B2")).toEqual({
      kind: "review-first",
      builds: ["Vampires"],
    });
  });

  it("lets a build have as many changes as a build may", () => {
    const many = (prefix: string, count: number) =>
      Array.from({ length: count }, (_, index) => card(`${prefix} ${index}`));
    const half = MAX_CHANGES_PER_BUILD / 2;
    const deckWith = (extra: number) =>
      deckOf([ATRAXA], {
        B2: [ATRAXA, ...many("Left", half)],
        Budget: [ATRAXA, ...many("Right", half + extra)],
      });

    expect(mainFromBuild(deckWith(0), "B2").kind).toBe("moved");
    expect(mainFromBuild(deckWith(1), "B2").kind).toBe("too-many-changes");
  });

  it("names the builds that would have more changes than a build may", () => {
    const many = (prefix: string) =>
      Array.from({ length: 80 }, (_, index) => card(`${prefix} ${index}`));
    const lists = deckOf([ATRAXA], {
      B2: [ATRAXA, ...many("Left")],
      Budget: [ATRAXA, ...many("Right")],
      Small: [ATRAXA, card("Opt")],
    });

    expect(mainFromBuild(lists, "B2")).toEqual({
      kind: "too-many-changes",
      builds: ["Budget"],
    });
  });

  it("needs room for the build that keeps the old main build", () => {
    const upTo = (count: number) =>
      Object.fromEntries(
        Array.from({ length: count }, (_, index) => [`Build ${index}`, B2])
      );

    expect(
      mainFromBuild(deckOf(MAIN, upTo(MAX_BUILDS_PER_DECK)), "Build 0")
    ).toEqual({ kind: "too-many-builds" });
    expect(
      mainFromBuild(deckOf(MAIN, upTo(MAX_BUILDS_PER_DECK - 1)), "Build 0").kind
    ).toBe("moved");
  });

  it("never changes the list of any build", () => {
    for (const seed of SEEDS) {
      const { rows, lists } = randomDeckLists(seed);
      const result = mainFromBuild(lists, "build-1");
      if (result.kind !== "moved") throw new Error(`${seed}: ${result.kind}`);
      const { move, previous } = result;
      const after = afterMove(lists, move);
      expect(everyList(after), `seed ${seed}`).toEqual(everyList(lists));
      expect(listInWords(move.main), `seed ${seed}`).toEqual(
        everyList(lists).get("One")
      );
      const written = rowsAfterWrite(rows, mainWrite(rows, move.changes));
      expect(listInWords(written.map(buildCardOf)), `seed ${seed}`).toEqual(
        listInWords(move.main)
      );
      const kept = {
        ...after,
        builds: [{ id: "p", name: "p", changes: previous }],
      };
      expect(everyList(kept).get("p"), `seed ${seed}`).toEqual(
        listInWords(lists.main)
      );
    }
  });
});

describe("writeBackTo", () => {
  // I-96 slice 4: a row that lost its euros since is not the row the deck had.
  it("gives a row back when its euros alone changed", () => {
    const earlier = card("Opt", { price: 1.25, priceEur: 0.9 });
    const [row] = storedRows([earlier]);
    const now = { ...row, notes: null, priceEur: null };

    expect(writeBackTo([now], [earlier])).toMatchObject({
      removeCardIds: [now.id],
      addCards: [{ name: "Opt", price: 1.25, priceEur: 0.9 }],
    });
  });
});

describe("mainWrite", () => {
  const rows = storedRows([
    ATRAXA,
    land("Forest", 3, { scryfallId: "forest-a" }),
    land("Forest", 2, { scryfallId: "forest-b", price: 1.25, priceEur: 0.9 }),
    card("Opt"),
  ]);
  const writeTo = (wanted: readonly NewDeckCard[]) =>
    mainWrite(
      rows,
      changesBetween(rows.map(buildCardOf), wanted.map(buildCardOf))
    );
  const forests = (quantity: number, printing = "forest-a") =>
    land("Forest", quantity, {
      scryfallId: printing,
      price: 1.25,
      priceEur: 0.9,
    });
  const NOTHING = {
    removeCardIds: [],
    clearSlots: [],
    addCards: [],
    fields: {},
    quantityChanges: [],
    printingChanges: [],
  };

  it("writes nothing for the main build's own cards", () => {
    expect(writeTo([ATRAXA, forests(5), card("Opt")])).toEqual(NOTHING);
  });

  it("takes copies from the last printing first, and adds them to the first", () => {
    expect(writeTo([ATRAXA, forests(4), card("Opt")])).toEqual({
      ...NOTHING,
      quantityChanges: [{ cardId: "row-2", quantity: 1 }],
    });
    expect(writeTo([ATRAXA, forests(2), card("Opt")])).toEqual({
      ...NOTHING,
      removeCardIds: ["row-2"],
      quantityChanges: [{ cardId: "row-1", quantity: 2 }],
    });
    expect(writeTo([ATRAXA, forests(9), card("Opt")])).toEqual({
      ...NOTHING,
      quantityChanges: [{ cardId: "row-1", quantity: 7 }],
    });
  });

  it("gives the first row the new printing, so that it keeps its note", () => {
    expect(writeTo([ATRAXA, forests(5, "forest-c"), card("Opt")])).toEqual({
      ...NOTHING,
      removeCardIds: ["row-2"],
      quantityChanges: [{ cardId: "row-1", quantity: 5 }],
      printingChanges: [
        {
          cardId: "row-1",
          scryfallId: "forest-c",
          imageUri: rows[1].imageUri,
          artCropUri: rows[1].artCropUri,
          price: 1.25,
          priceEur: 0.9,
          printingSource: rows[1].printingSource,
        },
      ],
    });
  });

  it("carries a card's note to the zone it moves to", () => {
    const noted = storedRows([card("Opt"), card("Shock")]);
    const write = mainWrite(
      noted,
      changesBetween(
        noted.map(buildCardOf),
        [card("Opt", { zone: "sideboard" }), card("Shock")].map(buildCardOf)
      )
    );

    expect(write.removeCardIds).toEqual(["row-0"]);
    expect(write.addCards).toMatchObject([
      { name: "Opt", zone: "sideboard", notes: "Note 0" },
    ]);
  });

  it("reads the line's own printing whatever the order of the rows", () => {
    const mixed = storedRows([
      card("Opt"),
      land("Forest", 2, { scryfallId: "forest-b" }),
      land("Forest", 3, { scryfallId: "forest-a" }),
    ]);

    expect(
      mainWrite(
        mixed,
        changesBetween(
          mixed.map(buildCardOf),
          [card("Opt"), forests(4)].map(buildCardOf)
        )
      )
    ).toEqual({
      ...NOTHING,
      quantityChanges: [{ cardId: "row-1", quantity: 1 }],
    });
  });

  it("changes the printing alone when the copies stay", () => {
    expect(
      writeTo([ATRAXA, forests(5), card("Opt", { scryfallId: "opt-b" })])
    ).toMatchObject({
      quantityChanges: [],
      printingChanges: [{ cardId: "row-3", scryfallId: "opt-b" }],
    });
  });

  it("leaves the note where the card stays, and carries the first of two", () => {
    const noted = storedRows([
      card("Opt", { quantity: 2 }),
      card("Opt", { zone: "sideboard", notes: "Second" }),
    ]);
    const writeOf = (wanted: readonly NewDeckCard[]) =>
      mainWrite(
        noted,
        changesBetween(noted.map(buildCardOf), wanted.map(buildCardOf))
      ).addCards.map(({ notes }) => notes);

    expect(
      writeOf([
        card("Opt", { quantity: 2 }),
        card("Opt", { zone: "maybeboard" }),
      ])
    ).toEqual([undefined]);
    expect(writeOf([card("Opt", { zone: "maybeboard" })])).toEqual(["Note 0"]);
  });

  it("records how a lone commander could pair, and the companion (CR 702.124, 702.139)", () => {
    const led = storedRows([leader("Atraxa")]);
    const wanted = [
      leader("Kraum", { oracleText: "Partner" }),
      card("Lurrus", { category: "companion" }),
    ];

    expect(
      mainWrite(
        led,
        changesBetween(led.map(buildCardOf), wanted.map(buildCardOf))
      ).fields
    ).toEqual({
      commanderId: "id-Kraum",
      commanderName: "Kraum",
      partnerId: null,
      companionId: "id-Lurrus",
      pairingType: "partner",
    });
  });

  it("records the whole command zone on the deck when a slot changes (5.6)", () => {
    const partner = { oracleText: "Partner" };
    const led = storedRows([
      leader("Kraum", partner),
      card("Lurrus", { category: "companion" }),
    ]);
    const wanted = [
      leader("Kraum", partner),
      leader("Tymna", { ...partner, isPartner: true }),
    ];

    expect(
      mainWrite(
        led,
        changesBetween(led.map(buildCardOf), wanted.map(buildCardOf))
      )
    ).toMatchObject({
      clearSlots: ["partner", "companion"],
      addCards: [{ name: "Tymna", isPartner: true }],
      fields: {
        commanderId: "id-Kraum",
        commanderName: "Kraum",
        partnerId: "id-Tymna",
        companionId: null,
        pairingType: "partner",
      },
    });
  });

  it("empties the deck's record with its command zone", () => {
    expect(writeTo([forests(5), card("Opt")])).toMatchObject({
      clearSlots: ["commander"],
      addCards: [],
      fields: {
        commanderId: null,
        commanderName: null,
        partnerId: null,
        companionId: null,
        pairingType: "none",
      },
    });
  });

  it("stores nothing of a change whose card is missing", () => {
    const [added] = changesBetween([], [buildCardOf(REMORA)]);
    expect(() => mainWrite(rows, [{ ...added, card: null }])).toThrow(
      "Mystic Remora"
    );
  });
});
