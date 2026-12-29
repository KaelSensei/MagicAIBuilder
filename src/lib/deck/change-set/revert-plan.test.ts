/**
 * Taking a change set back (I-58 requirement 7.5): exactly the deck before when nothing changed, and
 * never an edit made since. Solitary: a pure policy over rows.
 */
import { describe, expect, it } from "vitest";
import type {
  DeckCardReprint,
  StoredDeckCard,
} from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import {
  linesOfEdit,
  readChangeSet,
  type ChangeSetEdit,
  type ChangeSetLine,
} from "./change-set";
import { planRevert, type RevertPlan } from "./revert-plan";

const DECK = { id: "deck-1", format: "commander", version: 8 };

const aRow = (
  name: string,
  overrides: Partial<StoredDeckCard> = {}
): StoredDeckCard => ({
  ...newDeckCard(name),
  id: name,
  deckId: DECK.id,
  notes: null,
  ...overrides,
});
const BASIC = { typeLine: "Basic Land — Plains", category: "land" };

/** The row in the printing one of the changes gives it. */
function reprinted(
  row: StoredDeckCard,
  changes: readonly DeckCardReprint[]
): StoredDeckCard {
  const change = changes.find(({ cardId }) => cardId === row.id);
  if (change === undefined) return row;
  const { cardId: _, ...columns } = change;
  return { ...row, ...columns };
}

/** Applies an edit to rows, with the lines a store keeps, read back from JSON. */
function applied(
  before: readonly StoredDeckCard[],
  edit: Partial<ChangeSetEdit>
): {
  readonly rows: StoredDeckCard[];
  readonly lines: readonly ChangeSetLine[];
} {
  const {
    removeCardIds = [],
    quantityChanges = [],
    addCards = [],
    printingChanges = [],
  } = edit;
  const added = addCards.map((card) => ({
    ...aRow(card.name),
    ...card,
    notes: card.notes ?? null,
    id: `new ${card.name}`,
  }));
  const lines = linesOfEdit(
    { removeCardIds, quantityChanges, printingChanges },
    { before, added }
  );
  const copiesOf = new Map(
    quantityChanges.map(({ cardId, quantity }) => [cardId, quantity])
  );
  return {
    rows: [
      ...before
        .filter(({ id }) => !removeCardIds.includes(id))
        .map((row) => ({
          ...reprinted(row, printingChanges),
          quantity: copiesOf.get(row.id) ?? row.quantity,
        })),
      ...added,
    ],
    lines: readChangeSet(JSON.parse(JSON.stringify({ ruleVersion: 1, lines })))
      .lines,
  };
}

/** The rows a plan leaves, by id. */
function reverted(
  rows: readonly StoredDeckCard[],
  plan: RevertPlan
): readonly StoredDeckCard[] {
  const copiesOf = new Map(
    plan.quantityChanges.map(({ cardId, quantity }) => [cardId, quantity])
  );
  return [
    ...rows
      .filter(({ id }) => !plan.removeCardIds.includes(id))
      .map((row) => ({
        ...reprinted(row, plan.printingChanges),
        quantity: copiesOf.get(row.id) ?? row.quantity,
      })),
    ...plan.returningRows,
  ].toSorted((a, b) => (a.id < b.id ? -1 : 1));
}

/** The revert on the deck as another write left it. */
const plan = (
  lines: readonly ChangeSetLine[],
  cards: readonly StoredDeckCard[]
) => planRevert({ lines, appliedVersion: 7 }, { ...DECK, cards });

describe("an unchanged deck", () => {
  it("comes back exactly, every field of every row", () => {
    const before = [
      aRow("Boss", { isCommander: true, category: "commander" }),
      aRow("Cut Card", {
        notes: "Too slow?",
        zone: "sideboard",
        category: "ramp",
        scryfallId: "an-old-printing",
        price: 12.5,
        power: "2",
        colorIdentity: ["U"],
      }),
      aRow("Forest", { ...BASIC, quantity: 9 }),
      aRow("Plains", { ...BASIC, quantity: 4, notes: "Full art" }),
      aRow("Untouched", { zone: "maybeboard", notes: "Later" }),
    ];
    const { rows, lines } = applied(before, {
      removeCardIds: ["Cut Card"],
      quantityChanges: [
        { cardId: "Plains", quantity: 12 },
        { cardId: "Forest", quantity: 3 },
      ],
      addCards: [newDeckCard("Opt"), newDeckCard("Island", { quantity: 10 })],
    });

    const undo = planRevert(
      { lines, appliedVersion: 8 },
      { ...DECK, cards: rows }
    );

    expect(reverted(rows, undo)).toEqual(before);
    expect(undo.kept).toEqual([]);
    expect(undo.moves).toEqual([
      { name: "Plains", from: 12, to: 4 },
      { name: "Forest", from: 3, to: 9 },
      { name: "Opt", from: 1, to: 0 },
      { name: "Island", from: 10, to: 0 },
      { name: "Cut Card", from: 0, to: 1 },
    ]);
  });

  it("comes back even with more copies than the rules allow, which is the player's choice", () => {
    const before = [aRow("Sol Ring", { quantity: 3 })];
    const { rows, lines } = applied(before, { removeCardIds: ["Sol Ring"] });

    const undo = planRevert(
      { lines, appliedVersion: 8 },
      { ...DECK, cards: rows }
    );

    expect(reverted(rows, undo)).toEqual(before);
  });
});

describe("a card swapped for another, and moved to Considering (I-76 requirement 9.3)", () => {
  const before = [aRow("Study", { notes: "Best draw", category: "draw" })];
  const swap = applied(before, {
    removeCardIds: ["Study"],
    addCards: [
      newDeckCard("Study", {
        zone: "maybeboard",
        category: "draw",
        notes: "Best draw",
      }),
      newDeckCard("Insight"),
    ],
  });

  it("comes back to its place, and its copy leaves Considering with the note it carried", () => {
    const undo = planRevert(
      { lines: swap.lines, appliedVersion: 8 },
      { ...DECK, cards: swap.rows }
    );

    expect(reverted(swap.rows, undo)).toEqual(before);
    expect(undo.kept).toEqual([]);
    expect(undo.moves).toEqual([
      { name: "Study", from: 1, to: 0, inConsidering: true },
      { name: "Insight", from: 1, to: 0 },
      { name: "Study", from: 0, to: 1 },
    ]);
  });

  it.each([["Another idea"], [null]])(
    "leaves that copy in Considering once its note is %j",
    (notes) => {
      const now = swap.rows.map((row) =>
        row.zone === "maybeboard" ? { ...row, notes } : row
      );

      const undo = plan(swap.lines, now);

      expect(undo.kept).toEqual([{ name: "Study", why: "edited" }]);
      expect(undo.returningRows).toHaveLength(1);
    }
  );
});

describe("a deck changed since", () => {
  const OPT = newDeckCard("Opt");
  const withOpt = applied([aRow("Plains", { ...BASIC, quantity: 4 })], {
    addCards: [OPT],
  });
  const edited = (change: Partial<StoredDeckCard>) =>
    withOpt.rows.map((row) =>
      row.name === "Opt" ? { ...row, ...change } : row
    );

  it("keeps the cards the player added and the edits of other rows", () => {
    const now = [
      ...withOpt.rows.map((row) =>
        row.name === "Plains" ? { ...row, notes: "Mine", quantity: 6 } : row
      ),
      aRow("Added Later"),
    ];

    const undo = plan(withOpt.lines, now);

    expect(reverted(now, undo).map(({ name }) => name)).toEqual([
      "Added Later",
      "Plains",
    ]);
    expect(undo.quantityChanges).toEqual([]);
  });

  it.each<[string, Partial<StoredDeckCard>]>([
    ["another printing", { scryfallId: "another-printing" }],
    ["another zone", { zone: "sideboard" }],
    ["another category", { category: "draw" }],
    ["a note", { notes: "Keep this one" }],
    ["the commander's seat", { isCommander: true }],
    ["the partner's seat", { isPartner: true }],
  ])("keeps and names an added card given %s", (_case, change) => {
    const undo = plan(withOpt.lines, edited(change));

    expect(undo).toMatchObject({
      removeCardIds: [],
      moves: [],
      kept: [{ name: "Opt", why: "edited" }],
    });
  });

  it("takes an added card back when its note was written and emptied again", () => {
    expect(plan(withOpt.lines, edited({ notes: "" })).kept).toEqual([]);
  });

  it("has nothing to do for a card already taken out", () => {
    const undo = plan(withOpt.lines, [aRow("Plains")]);

    expect(undo).toMatchObject({ removeCardIds: [], moves: [], kept: [] });
  });

  it("keeps a card taken out and put back in a row of its own", () => {
    const undo = plan(withOpt.lines, [aRow("Opt", { id: "by hand" })]);

    expect(undo.removeCardIds).toEqual([]);
    expect(undo.kept).toEqual([{ name: "Opt", why: "edited" }]);
  });

  it.each([
    // [held before, given to, held now, held after the revert]
    [4, 12, 12, 4],
    [4, 12, 14, 6],
    [4, 12, 10, 4],
    [4, 12, 3, 3],
    [9, 3, 3, 9],
    [9, 3, 5, 9],
    [9, 3, 1, 7],
    [9, 3, 11, 11],
  ])(
    "of %i copies made %i and now %i, leaves %i",
    (quantity, to, now, after) => {
      const { lines } = applied([aRow("Plains", { ...BASIC, quantity })], {
        quantityChanges: [{ cardId: "Plains", quantity: to }],
      });
      const cards = [aRow("Plains", { ...BASIC, quantity: now })];

      expect(reverted(cards, plan(lines, cards))[0]?.quantity).toBe(after);
    }
  );

  it("takes back only its own copies of an added basic land", () => {
    const { rows, lines } = applied([], {
      addCards: [newDeckCard("Island", { ...BASIC, quantity: 10 })],
    });
    const now = rows.map((row) => ({ ...row, quantity: 12 }));

    expect(plan(lines, now).moves).toEqual([
      { name: "Island", from: 12, to: 2 },
    ]);
  });

  it("does not bring back a card the player added again by hand (CR 903.5b)", () => {
    const { rows, lines } = applied([aRow("Sol Ring")], {
      removeCardIds: ["Sol Ring"],
    });

    const undo = plan(lines, [...rows, aRow("Sol Ring", { id: "by hand" })]);

    expect(undo.returningRows).toEqual([]);
    expect(undo.kept).toEqual([{ name: "Sol Ring", why: "noRoom" }]);
  });

  it("does not raise a row past the copies the rules leave it (CR 100.2a)", () => {
    const pauper = { ...DECK, format: "pauper" };
    const { lines } = applied([aRow("Opt", { quantity: 4 })], {
      quantityChanges: [{ cardId: "Opt", quantity: 1 }],
    });

    const undo = planRevert(
      { lines, appliedVersion: 7 },
      {
        ...pauper,
        cards: [
          aRow("Opt", { quantity: 1 }),
          aRow("Opt", { id: "by hand", quantity: 2, zone: "sideboard" }),
        ],
      }
    );

    expect(undo.quantityChanges).toEqual([]);
    expect(undo.kept).toEqual([{ name: "Opt", why: "noRoom" }]);
  });

  it("brings nothing back twice", () => {
    // A basic land, so that the copy limit is not what stops a second row (CR 903.5b).
    const before = [aRow("Plains", BASIC)];
    const { lines } = applied(before, { removeCardIds: ["Plains"] });

    expect(plan(lines, before)).toMatchObject({ moves: [], kept: [] });
  });

  it("puts a replaced card back in the room its replacement leaves (CR 903.5b)", () => {
    const { rows, lines } = applied([aRow("Sol Ring")], {
      removeCardIds: ["Sol Ring"],
      addCards: [newDeckCard("Sol Ring", { scryfallId: "a-new-printing" })],
    });

    const undo = plan(lines, [...rows, aRow("Added Later")]);

    expect(undo.returningRows.map(({ id }) => id)).toEqual(["Sol Ring"]);
    expect(undo.kept).toEqual([]);
  });
});

describe("a changed printing (I-57 slice 9)", () => {
  const OLD_PRINTING = {
    scryfallId: "old",
    imageUri: "https://img.test/old.jpg",
    artCropUri: "https://img.test/old-art.jpg",
    price: 12.5,
    priceEur: 10.4,
    printingSource: "legacy",
  };
  const NEW_PRINTING = {
    scryfallId: "new",
    imageUri: "https://img.test/new.jpg",
    artCropUri: "https://img.test/new-art.jpg",
    price: null,
    priceEur: null,
    printingSource: "rule",
  };
  const before = [
    aRow("Opt", { ...OLD_PRINTING, quantity: 2, notes: "Mine" }),
    aRow("Untouched"),
  ];
  const { rows, lines } = applied(before, {
    printingChanges: [{ cardId: "Opt", ...NEW_PRINTING }],
  });
  const withOpt = (change: Partial<StoredDeckCard>) =>
    rows.map((row) => (row.name === "Opt" ? { ...row, ...change } : row));

  it("comes back with its images, its prices and its reason on an unchanged deck", () => {
    const undo = planRevert(
      { lines, appliedVersion: 8 },
      { ...DECK, cards: rows }
    );

    expect(rows[0]).toMatchObject(NEW_PRINTING);
    expect(reverted(rows, undo)).toEqual(before);
    expect(undo.moves).toEqual([{ name: "Opt", from: 2, to: 2 }]);
    expect(undo.kept).toEqual([]);
  });

  it("comes back around the copies and the note the player changed since", () => {
    const now = withOpt({ quantity: 3, notes: "Later" });

    expect(reverted(now, plan(lines, now))[0]).toEqual({
      ...before[0],
      quantity: 3,
      notes: "Later",
    });
  });

  it.each<[string, Partial<StoredDeckCard>]>([
    ["picked another printing", { scryfallId: "picked" }],
    ["chose the same printing themselves", { printingSource: "explicit" }],
  ])("stays, and is named, once the player %s", (_case, change) => {
    const undo = plan(lines, withOpt(change));

    expect(undo).toMatchObject({
      printingChanges: [],
      moves: [],
      kept: [{ name: "Opt", why: "edited" }],
    });
  });

  it("leaves nothing to undo once the card is out of the deck", () => {
    const undo = plan(lines, [aRow("Untouched")]);

    expect(undo).toMatchObject({ printingChanges: [], moves: [], kept: [] });
  });
});
