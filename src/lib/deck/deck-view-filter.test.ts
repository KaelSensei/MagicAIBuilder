/**
 * The in-deck filter's rules (I-37 requirements 10.1, 10.3 and 10.4): which
 * cards of the main deck a filter keeps.
 *
 * Solitary: a pure policy, read through real cards' text.
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { curveBucketCards, manaCurveOf } from "./curve-breakdown";
import { countDeckCardTypes } from "./deck-type-counts";
import { countPlayedCards } from "./played-deck-counts";
import { groupCards } from "./sort";
import type { DeckCard } from "./types";
import {
  copiesByName,
  deckFilterMatcher,
  filterCardGroups,
  filterReadIn,
  hiddenAdditions,
  isDeckFilterOn,
  NO_DECK_FILTER,
  type DeckViewFilter,
} from "./deck-view-filter";

const LLANOWAR = aDeckCard({
  id: "llanowar",
  name: "Llanowar Elves",
  manaCost: "{G}",
  cmc: 1,
  typeLine: "Creature — Elf Druid",
  oracleText: "{T}: Add {G}.",
  colorIdentity: ["G"],
  category: "creature",
});
const HARMONIZE = aDeckCard({
  id: "harmonize",
  name: "Harmonize",
  manaCost: "{2}{G}{G}",
  cmc: 4,
  typeLine: "Sorcery",
  oracleText: "Draw three cards.",
  colorIdentity: ["G"],
  category: "draw",
});
const SOL_RING = aDeckCard({
  id: "sol-ring",
  name: "Sol Ring",
  manaCost: "{1}",
  cmc: 1,
  typeLine: "Artifact",
  oracleText: "{T}: Add {C}{C}.",
  category: "ramp",
  isGameChanger: false,
});
const DECK = [LLANOWAR, HARMONIZE, SOL_RING];

/** The names of the cards `filter` keeps, out of `cards`. */
function kept(
  filter: Partial<DeckViewFilter>,
  cards = DECK
): readonly string[] {
  return cards
    .filter(deckFilterMatcher({ ...NO_DECK_FILTER, ...filter }))
    .map((card) => card.name);
}

describe("the filter a format reads", () => {
  const filter: DeckViewFilter = {
    ...NO_DECK_FILTER,
    text: "draw",
    gameChangersOnly: true,
  };

  // https://magic.wizards.com/en/formats/commander (read 2026-12-23)
  it("drops the Game Changers, and nothing else, in a format without brackets", () => {
    expect(filterReadIn("modern", filter)).toEqual({
      ...NO_DECK_FILTER,
      text: "draw",
    });
  });

  it("is the filter itself where there is nothing to drop", () => {
    const words = { ...NO_DECK_FILTER, text: "draw" };

    expect(filterReadIn("commander", filter)).toBe(filter);
    expect(filterReadIn("modern", words)).toBe(words);
  });
});

describe("the text of the deck filter", () => {
  it("finds a card by a part of its name", () => {
    expect(kept({ text: "sol" })).toEqual(["Sol Ring"]);
  });

  it("finds a card by its type line and by its rules text", () => {
    expect(kept({ text: "druid" })).toEqual(["Llanowar Elves"]);
    expect(kept({ text: "three cards" })).toEqual(["Harmonize"]);
  });

  it("keeps the cards that hold every word, wherever each one is", () => {
    expect(kept({ text: "  add   elves " })).toEqual(["Llanowar Elves"]);
  });

  it("ignores accents, ligatures and a phone's curly apostrophe", () => {
    const cards = [
      aDeckCard({ id: "1", name: "Lim-Dûl's Vault" }),
      aDeckCard({ id: "2", name: "Aether Vial" }),
    ];

    expect(kept({ text: "lim-dul’s" }, cards)).toEqual(["Lim-Dûl's Vault"]);
    expect(kept({ text: "Æther" }, cards)).toEqual(["Aether Vial"]);
  });

  it("reads a word of the rules text from its start, so that 'elf' is not 'itself'", () => {
    const cards = [
      aDeckCard({
        id: "1",
        name: "Triskelion",
        oracleText: "It pings itself.",
      }),
      aDeckCard({ id: "2", name: "Elf Tamer", oracleText: "Another (Elf)." }),
      aDeckCard({ id: "3", name: "Imperious", oracleText: "Other Elves win." }),
    ];

    expect(kept({ text: "elf" }, cards)).toEqual(["Elf Tamer"]);
    expect(kept({ text: "win" }, cards)).toEqual(["Imperious"]);
    expect(kept({ text: "skelion" }, cards)).toEqual(["Triskelion"]);
  });

  it("reads both faces of a double-faced card", () => {
    const [front, back] = [
      {
        name: "Bala Ged Recovery",
        typeLine: "Sorcery",
        oracleText: "Return target card.",
      },
      {
        name: "Bala Ged Sanctuary",
        typeLine: "Land",
        oracleText: "Enters tapped.",
      },
    ].map((face) => ({ manaCost: "", imageUri: "", artCropUri: "", ...face }));
    const cards = [
      aDeckCard({
        name: "Bala Ged Recovery",
        typeLine: "Sorcery",
        oracleText: "Return target card.",
        cardFaces: [front, back],
      }),
    ];

    expect(kept({ text: "return" }, cards)).toHaveLength(1);
    expect(kept({ text: "sanctuary" }, cards)).toHaveLength(1);
    expect(kept({ text: "land tapped" }, cards)).toHaveLength(1);
  });

  it("reads the name and the rules text the player sees in their language", () => {
    const french = {
      name: "Anneau solaire",
      typeLine: "Artefact",
      oracleText: "{T} : Ajoutez {C}{C}.",
    };
    const matches = deckFilterMatcher(
      { ...NO_DECK_FILTER, text: "solaire ajoutez" },
      (name) => (name === "Sol Ring" ? french : null)
    );

    expect(DECK.filter(matches)).toEqual([SOL_RING]);
  });

  it("looks past a word that only contains the text for one that starts with it", () => {
    const cards = [
      aDeckCard({
        name: "Champion",
        oracleText: "It pumps itself, or an elf.",
      }),
    ];

    expect(kept({ text: "elf" }, cards)).toHaveLength(1);
  });

  it("finds a Russian word by its start, and a Japanese one anywhere", () => {
    const translated = (oracleText: string, text: string) =>
      deckFilterMatcher({ ...NO_DECK_FILTER, text }, () => ({
        name: "",
        typeLine: "",
        oracleText,
      }))(aDeckCard());

    expect(translated("Возьмите карту.", "карт")).toBe(true);
    expect(translated("Возьмите карту.", "арту")).toBe(false);
    expect(translated("カードを引く。", "を引く")).toBe(true);
  });
});

describe("the values the deck filter picks", () => {
  it("keeps the cards filed under a category", () => {
    expect(kept({ category: "ramp" })).toEqual(["Sol Ring"]);
  });

  it("keeps the cards the summary bar counts under a type", () => {
    const cards = [
      LLANOWAR,
      SOL_RING,
      aDeckCard({
        id: "arbor",
        name: "Dryad Arbor",
        typeLine: "Land Creature — Forest Dryad",
      }),
      aDeckCard({
        id: "ornithopter",
        name: "Ornithopter",
        typeLine: "Artifact Creature — Thopter",
      }),
    ];

    expect(kept({ type: "creature" }, cards)).toEqual([
      "Llanowar Elves",
      "Ornithopter",
    ]);
  });

  it("keeps the cards a curve bar counts: no land, and seven stands for seven or more", () => {
    const cards = [
      ...DECK,
      aDeckCard({ id: "forest", name: "Forest", category: "land", cmc: 0 }),
      aDeckCard({ id: "crypt", name: "Mana Crypt", cmc: 0 }),
      aDeckCard({ id: "craterhoof", name: "Craterhoof Behemoth", cmc: 8 }),
    ];

    expect(kept({ manaValue: 1 }, cards)).toEqual([
      "Llanowar Elves",
      "Sol Ring",
    ]);
    expect(kept({ manaValue: 0 }, cards)).toEqual(["Mana Crypt"]);
    expect(kept({ manaValue: 7 }, cards)).toEqual(["Craterhoof Behemoth"]);
  });

  it("keeps the cards of a color by their mana cost, and a land by its identity", () => {
    const cards = [
      ...DECK,
      aDeckCard({ id: "forest", name: "Forest", colorIdentity: ["G"] }),
      aDeckCard({
        id: "teferi",
        name: "Teferi",
        manaCost: "{1}{W}{U}",
        colorIdentity: ["W", "U"],
      }),
      aDeckCard({
        id: "kenrith",
        name: "Kenrith",
        manaCost: "{4}{W}",
        colorIdentity: ["W", "U", "B", "R", "G"],
      }),
    ];

    expect(kept({ colour: "G" }, cards)).toEqual([
      "Llanowar Elves",
      "Harmonize",
      "Forest",
    ]);
    expect(kept({ colour: "W" }, cards)).toEqual(["Teferi", "Kenrith"]);
    expect(kept({ colour: "C" }, cards)).toEqual(["Sol Ring"]);
  });

  it("keeps the Game Changers alone when asked", () => {
    const cradle = aDeckCard({ name: "Gaea's Cradle", isGameChanger: true });

    expect(kept({ gameChangersOnly: true }, [...DECK, cradle])).toEqual([
      "Gaea's Cradle",
    ]);
  });
});

describe("whether the deck filter is on", () => {
  it("is off until a word or a value is given", () => {
    expect(isDeckFilterOn(NO_DECK_FILTER)).toBe(false);
    expect(isDeckFilterOn({ ...NO_DECK_FILTER, text: "  " })).toBe(false);
    expect(isDeckFilterOn({ ...NO_DECK_FILTER, text: "elf" })).toBe(true);
    expect(isDeckFilterOn({ ...NO_DECK_FILTER, manaValue: 0 })).toBe(true);
    expect(isDeckFilterOn({ ...NO_DECK_FILTER, gameChangersOnly: true })).toBe(
      true
    );
  });
});

describe("the groups of a filtered deck", () => {
  it("keeps the groups that hold a match, each with its own full list of cards", () => {
    const groups = groupCards([LLANOWAR, HARMONIZE, SOL_RING], "color");

    const filtered = filterCardGroups(
      groups,
      deckFilterMatcher({ ...NO_DECK_FILTER, text: "elves" })
    );

    expect(filtered).toEqual([
      { key: "Green", cards: [LLANOWAR], allCards: [LLANOWAR, HARMONIZE] },
    ]);
  });
});

describe("the cards added while the filter hides them", () => {
  const noRing = deckFilterMatcher({ ...NO_DECK_FILTER, text: "elves" });

  it("names a new card, and a new copy of a card, that the filter hides", () => {
    const forests = aDeckCard({ id: "forest", name: "Forest", quantity: 8 });
    const known = copiesByName([LLANOWAR, HARMONIZE, forests]);
    const now = [
      { ...LLANOWAR, quantity: 2 },
      HARMONIZE,
      { ...forests, quantity: 9 },
      SOL_RING,
    ];

    expect(hiddenAdditions(known, now, noRing)).toEqual(["Forest", "Sol Ring"]);
  });

  it("names a card once, whatever its number of rows", () => {
    const secondPrinting = { ...SOL_RING, id: "sol-ring-2" };

    expect(
      hiddenAdditions(copiesByName(DECK), [...DECK, secondPrinting], noRing)
    ).toEqual(["Sol Ring"]);
  });
});

/** Copies of the rows `filter` keeps. */
function copiesKept(
  filter: Partial<DeckViewFilter>,
  cards: readonly DeckCard[]
): number {
  return cards
    .filter(deckFilterMatcher({ ...NO_DECK_FILTER, ...filter }))
    .reduce((sum, card) => sum + card.quantity, 0);
}

describe("a filter keeps as many copies as the figure it stands for (I-37 10.3)", () => {
  const cards = [
    ...DECK,
    aDeckCard({
      id: "forest",
      typeLine: "Basic Land — Forest",
      category: "land",
      quantity: 30,
    }),
    aDeckCard({
      id: "rats",
      typeLine: "Creature — Rat",
      manaCost: "{2}{B}",
      cmc: 3,
      quantity: 12,
    }),
    aDeckCard({
      id: "recovery",
      typeLine: "Sorcery // Land",
      manaCost: "{2}{G}",
      cmc: 3,
    }),
  ];

  it("for every bar of the mana curve", () => {
    const curve = Object.entries(manaCurveOf(cards));

    expect(
      curve.map(([bar]) => [bar, copiesKept({ manaValue: Number(bar) }, cards)])
    ).toEqual(curve);
    expect(curve).toContainEqual(["3", 13]);
  });

  it("for every type of the summary bar", () => {
    const counts = countDeckCardTypes({
      cards,
      commander: null,
      partner: null,
    });

    expect(
      counts.map(({ type }) => ({ type, count: copiesKept({ type }, cards) }))
    ).toEqual(counts);
    expect(counts).toContainEqual({ type: "sorcery", count: 2 });
  });

  it("for the lands, the roles and the Game Changers of the statistics", () => {
    const played = [
      ...cards,
      // A row saved without its type line counts by the category it is filed under.
      aDeckCard({ id: "saved", typeLine: "", category: "land", quantity: 2 }),
      aDeckCard({ id: "ramp", category: "ramp", quantity: 3 }),
      aDeckCard({ id: "draw", category: "draw", isGameChanger: true }),
      aDeckCard({ id: "removal", category: "removal", quantity: 2 }),
    ];
    const counted = countPlayedCards(played);

    expect(copiesKept({ type: "land" }, played)).toBe(counted.lands);
    expect(copiesKept({ category: "ramp" }, played)).toBe(counted.ramp);
    expect(copiesKept({ category: "draw" }, played)).toBe(counted.draw);
    expect(copiesKept({ category: "removal" }, played)).toBe(counted.removal);
    expect(copiesKept({ gameChangersOnly: true }, played)).toBe(
      counted.gameChangersCount
    );
    expect(counted.lands).toBeGreaterThanOrEqual(32);
  });

  it("for every color of a mana curve bar", () => {
    const { colours } = curveBucketCards(cards, 3);

    expect(
      colours.map(({ colour }) => ({
        colour,
        copies: copiesKept({ manaValue: 3, colour }, cards),
      }))
    ).toEqual(colours);
    expect(colours).toContainEqual({ colour: "B", copies: 12 });
  });
});
