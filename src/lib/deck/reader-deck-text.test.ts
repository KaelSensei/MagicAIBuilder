/**
 * The text of a deck someone else built (I-37 requirement 2.8): which rows of
 * the page it holds, under which headings, and what its copy says.
 */
import { describe, expect, it } from "vitest";
import {
  readerDeckText,
  type ReaderTextRow,
  type ReaderTextSource,
} from "./reader-deck-text";

/** A stored row whose id is its name, as a deck's page receives it. */
function row(
  name: string,
  overrides: Partial<ReaderTextRow> = {}
): ReaderTextRow {
  return {
    id: name,
    name,
    quantity: 1,
    category: "artifact",
    zone: "main",
    manaCost: "",
    isCommander: false,
    isPartner: false,
    ...overrides,
  };
}

const THRASIOS = row("Thrasios, Triton Hero", {
  category: "commander",
  manaCost: "{G}{U}",
  isCommander: true,
});
const TYMNA = row("Tymna the Weaver", {
  category: "commander",
  isPartner: true,
});
const LURRUS = row("Lurrus of the Dream-Den", { category: "companion" });
const SOL_RING = row("Sol Ring", { manaCost: "{1}" });
const FORESTS = row("Forest", { category: "land", quantity: 8 });
const NEGATE = row("Negate", {
  category: "removal",
  zone: "sideboard",
  quantity: 2,
});
const OPT = row("Opt", { category: "removal", zone: "maybeboard" });

const GROUPS = [
  { id: "removal", cards: [NEGATE, OPT] },
  { id: "artifact", cards: [SOL_RING] },
  { id: "land", cards: [FORESTS] },
];

function textOf(overrides: Partial<ReaderTextSource> = {}) {
  return readerDeckText({
    format: "commander",
    commandZone: [THRASIOS, TYMNA, LURRUS],
    groups: GROUPS,
    ...overrides,
  });
}

/** The headings, each with its cards. */
function headings(source: Partial<ReaderTextSource> = {}) {
  return textOf(source).parts.map(({ kind, group }) => [
    kind,
    group.key,
    ...group.cards.map(({ name }) => name),
  ]);
}

describe("the headings of a reader's text", () => {
  it("are the command zone, the companion, then the page's own groups, in the page's order", () => {
    expect(headings()).toEqual([
      ["commander", "commander", "Thrasios, Triton Hero", "Tymna the Weaver"],
      ["companion", "companion", "Lurrus of the Dream-Den"],
      ["group", "removal", "Negate", "Opt"],
      ["group", "artifact", "Sol Ring"],
      ["group", "land", "Forest"],
    ]);
  });

  it("keep a category its author typed under the name it was typed with", () => {
    const krenko = row("Krenko, Mob Boss", { category: "Goblins & amis" });

    expect(
      headings({
        commandZone: [],
        groups: [{ id: "Goblins & amis", cards: [krenko] }],
      })
    ).toEqual([["group", "Goblins & amis", "Krenko, Mob Boss"]]);
  });

  it("carry the mana costs, the commander's too, and no price", () => {
    const cards = textOf().parts.flatMap(({ group }) => group.cards);

    expect(cards.map(({ manaCost }) => manaCost)).toEqual([
      "{G}{U}",
      "",
      "",
      "",
      "",
      "{1}",
      "",
    ]);
    expect(new Set(cards.map(({ price }) => price))).toEqual(new Set([null]));
  });
});

describe("the format of a reader's text", () => {
  it("is the deck's", () => {
    expect(textOf({ format: "oathbreaker" }).format).toBe("oathbreaker");
    expect(headings({ format: "oathbreaker" })[0]?.[0]).toBe("oathbreaker");
  });

  it("is Commander when the app does not know the stored one", () => {
    expect(textOf({ format: "constructor" }).format).toBe("commander");
  });
});

describe("the copy of a reader's text", () => {
  it("names each zone, so that an import puts every card back in its place", () => {
    expect(textOf().copy).toBe(
      [
        "Commander",
        "1 Thrasios, Triton Hero",
        "",
        "Partner",
        "1 Tymna the Weaver",
        "",
        "Companion",
        "1 Lurrus of the Dream-Den",
        "",
        "Deck",
        "1 Sol Ring",
        "8 Forest",
        "",
        "Sideboard",
        "2 Negate",
        "",
        "Considering",
        "1 Opt",
      ].join("\n")
    );
  });

  it("holds the shown category alone, without a command zone", () => {
    expect(
      textOf({
        commandZone: [],
        groups: [{ id: "land", cards: [FORESTS] }],
      }).copy
    ).toBe("Deck\n8 Forest");
  });

  it("puts a commander the format does not have in the main deck (CR 903.3)", () => {
    expect(
      textOf({
        format: "modern",
        commandZone: [THRASIOS],
        groups: [{ id: "land", cards: [FORESTS] }],
      }).copy
    ).toBe("Deck\n1 Thrasios, Triton Hero\n8 Forest");
  });
});
