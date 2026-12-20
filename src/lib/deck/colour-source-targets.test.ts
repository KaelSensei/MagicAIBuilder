/**
 * Each colour's source target and the spell that drives it, read from the command zone and the
 * 99 (I-58 requirements 3.1 to 3.4). The golden values are Karsten's 99-card column, Source [3]
 * of the I-58 spec, read through TCGplayer's content API on 2026-12-06.
 */
import { describe, expect, it } from "vitest";

import { aDeckCard } from "@/test/builders/card";

import { buildColourSourceTargets } from "./colour-source-targets";
import type { DeckCard } from "./types";

/** A main-deck row with a name and a mana cost, the fields the targets read. */
function aSpell(
  name: string,
  manaCost: string,
  overrides: Partial<DeckCard> = {}
): DeckCard {
  return aDeckCard({ id: `row-${name}`, name, manaCost, ...overrides });
}

/** The targets of a 99, with the command zone when a test names it. */
function targetsOf(
  library: readonly DeckCard[],
  commanders: readonly DeckCard[] = []
) {
  return buildColourSourceTargets({ commanders, library });
}

/** Karsten's 99-card column [3]: a green cost for each entry, the entry and its sources. */
const KARSTEN_99_CARD_COLUMN = [
  ["{G}", "C", 19],
  ["{1}{G}", "1C", 19],
  ["{2}{G}", "2C", 18],
  ["{3}{G}", "3C", 16],
  ["{4}{G}", "4C", 15],
  ["{5}{G}", "5C", 14],
  ["{G}{G}", "CC", 30],
  ["{1}{G}{G}", "1CC", 28],
  ["{2}{G}{G}", "2CC", 26],
  ["{3}{G}{G}", "3CC", 23],
  ["{4}{G}{G}", "4CC", 22],
  ["{5}{G}{G}", "5CC", 20],
  ["{G}{G}{G}", "CCC", 36],
  ["{1}{G}{G}{G}", "1CCC", 33],
  ["{2}{G}{G}{G}", "2CCC", 30],
  ["{3}{G}{G}{G}", "3CCC", 28],
  ["{4}{G}{G}{G}", "4CCC", 26],
  ["{G}{G}{G}{G}", "CCCC", 39],
  ["{1}{G}{G}{G}{G}", "1CCCC", 36],
] as const;

describe("buildColourSourceTargets (I-58 slice 3)", () => {
  it.each(KARSTEN_99_CARD_COLUMN)(
    "maps %s to Karsten's %s entry, %i sources",
    (cost, entry, sources) => {
      const { colours } = targetsOf([aSpell("Green Spell", cost)]);

      expect(colours.map(({ colour, target }) => [colour, target])).toEqual([
        [
          "G",
          {
            sources,
            entry: { kind: "exact", entry, sources },
            manaValue: expect.any(Number),
            driver: {
              name: "Green Spell",
              cost,
              copies: 1,
              commander: false,
              gold: false,
            },
          },
        ],
      ]);
    }
  );

  it.each([
    ["{7}{G}", "7C", "5C", 14],
    ["{6}{G}{G}", "6CC", "5CC", 20],
    ["{5}{G}{G}{G}", "5CCC", "4CCC", 26],
    ["{2}{G}{G}{G}{G}", "2CCCC", "1CCCC", 36],
  ] as const)(
    "uses the published entry with the same pips and the nearest lower mana value for %s, and says so",
    (cost, asked, entry, sources) => {
      const [green] = targetsOf([aSpell("Big Green Spell", cost)]).colours;

      expect(green?.target?.sources).toBe(sources);
      expect(green?.target?.entry).toEqual({
        kind: "nearest-lower",
        asked,
        entry,
        sources,
      });
    }
  );

  it("gives no colour a target in a deck with no coloured spell: lands, costless cards and generic costs ask for none", () => {
    const targets = targetsOf([
      aSpell("Forest", "", { typeLine: "Basic Land — Forest", quantity: 30 }),
      aSpell("Ancestral Vision", ""),
      aSpell("Ornithopter", "{0}"),
      aSpell("Sol Ring", "{1}"),
      aSpell("Hangarback Walker", "{X}{X}"),
    ]);

    expect(targets).toEqual({ colours: [], notPlaced: [] });
  });

  it("names the driver's mana value, which decides whether tapped lands count for it (3.6)", () => {
    const { colours } = targetsOf([
      aSpell("Llanowar Elves", "{G}"),
      aSpell("Wrath of God", "{2}{W}{W}"),
    ]);

    expect(
      colours.map(({ colour, target }) => [colour, target?.manaValue])
    ).toEqual([
      ["W", 4],
      ["G", 1],
    ]);
  });

  it("takes each colour's most demanding spell as its driver, colours in WUBRG order", () => {
    const { colours } = targetsOf([
      aSpell("Llanowar Elves", "{G}"),
      aSpell("Garruk Wildspeaker", "{2}{G}{G}"),
      aSpell("Primal Command", "{3}{G}{G}"),
      aSpell("Swords to Plowshares", "{W}"),
      aSpell("Wrath of God", "{2}{W}{W}"),
    ]);

    expect(
      colours.map(({ colour, target }) => [
        colour,
        target?.sources,
        target?.driver.name,
      ])
    ).toEqual([
      ["W", 26, "Wrath of God"],
      ["G", 26, "Garruk Wildspeaker"],
    ]);
  });

  it("adds one source to each colour of a gold spell, and marks its driver gold", () => {
    const { colours } = targetsOf([
      aSpell("Teferi, Hero of Dominaria", "{3}{W}{U}"),
    ]);

    const teferi = {
      name: "Teferi, Hero of Dominaria",
      cost: "{3}{W}{U}",
      copies: 1,
      commander: false,
      gold: true,
    };
    expect(colours.map(({ colour, target }) => [colour, target])).toEqual([
      [
        "W",
        {
          sources: 16,
          entry: { kind: "exact", entry: "4C", sources: 15 },
          manaValue: 5,
          driver: teferi,
        },
      ],
      [
        "U",
        {
          sources: 16,
          entry: { kind: "exact", entry: "4C", sources: 15 },
          manaValue: 5,
          driver: teferi,
        },
      ],
    ]);
  });

  it("lets the gold spell's extra source decide the driver", () => {
    const [white] = targetsOf([
      aSpell("Swords to Plowshares", "{W}"),
      aSpell("Azorius Charm", "{W}{U}"),
    ]).colours;

    expect([white?.target?.sources, white?.target?.driver.name]).toEqual([
      20,
      "Azorius Charm",
    ]);
  });

  it("counts the commander's cost as a candidate driver, though the commander is not in the 99", () => {
    const [white] = targetsOf(
      [aSpell("Wrath of God", "{2}{W}{W}")],
      [aSpell("Adeline, Resplendent Cathar", "{1}{W}{W}")]
    ).colours;

    expect(white?.target).toEqual({
      sources: 28,
      entry: { kind: "exact", entry: "1CC", sources: 28 },
      manaValue: 3,
      driver: {
        name: "Adeline, Resplendent Cathar",
        cost: "{1}{W}{W}",
        copies: 1,
        commander: true,
        gold: false,
      },
    });
  });

  it("counts both commanders of a partner pair", () => {
    const { colours } = targetsOf(
      [],
      [
        aSpell("Tymna the Weaver", "{1}{W}{B}"),
        aSpell("Thrasios, Triton Hero", "{G}{U}"),
      ]
    );

    expect(
      colours.map(({ colour, target }) => [
        colour,
        target?.sources,
        target?.driver.name,
        target?.driver.commander,
      ])
    ).toEqual([
      ["W", 19, "Tymna the Weaver", true],
      ["U", 20, "Thrasios, Triton Hero", true],
      ["B", 19, "Tymna the Weaver", true],
      ["G", 20, "Thrasios, Triton Hero", true],
    ]);
  });

  it("gives a tie to the commander, then to the first name in order, whatever the row order", () => {
    const rows = [
      aSpell("Llanowar Elves", "{G}"),
      aSpell("Elvish Mystic", "{G}"),
    ];

    const withCommander = targetsOf(rows, [
      aSpell("Fynn, the Fangbearer", "{1}{G}"),
    ]).colours[0];
    const withoutCommander = targetsOf(rows).colours[0];

    expect(withCommander?.target?.driver.name).toBe("Fynn, the Fangbearer");
    expect(withoutCommander?.target?.driver.name).toBe("Elvish Mystic");
  });

  it("breaks a tie between the two commanders by name order", () => {
    // Tymna: {1}{W}{B} is 2C, 18, plus one for a gold spell. Keleth: {1}{W} is 1C, 19.
    const [white] = targetsOf(
      [],
      [
        aSpell("Tymna the Weaver", "{1}{W}{B}"),
        aSpell("Keleth, Sunmane Familiar", "{1}{W}"),
      ]
    ).colours;

    expect([white?.target?.sources, white?.target?.driver.name]).toEqual([
      19,
      "Keleth, Sunmane Familiar",
    ]);
  });

  it("reads a generic part of two digits, and places it at the nearest lower entry", () => {
    const { colours } = targetsOf([
      aSpell("Autochthon Wurm", "{10}{G}{G}{G}{W}{W}"),
    ]);

    // Mana value 15: twelve generic for green's three pips, thirteen for white's two; gold, +1.
    expect(
      colours.map(({ colour, target }) => [
        colour,
        target?.sources,
        target?.entry,
      ])
    ).toEqual([
      [
        "W",
        21,
        { kind: "nearest-lower", asked: "13CC", entry: "5CC", sources: 20 },
      ],
      [
        "G",
        27,
        { kind: "nearest-lower", asked: "12CCC", entry: "4CCC", sources: 26 },
      ],
    ]);
  });

  it("reads each half of a split card as its own cost", () => {
    const { colours } = targetsOf([aSpell("Fire // Ice", "{1}{R} // {1}{U}")]);

    expect(
      colours.map(({ colour, target }) => [
        colour,
        target?.sources,
        target?.driver.cost,
        target?.driver.gold,
      ])
    ).toEqual([
      ["U", 19, "{1}{U}", false],
      ["R", 19, "{1}{R}", false],
    ]);
  });

  it("counts an adventurer once in a colour both its halves ask for, at its more demanding half, the Adventure included", () => {
    const { colours } = targetsOf([
      aSpell("Bonecrusher Giant // Stomp", "{2}{R} // {1}{R}"),
      aSpell("Murderous Rider // Swift End", "{1}{B}{B} // {1}{B}{B}"),
    ]);

    // Stomp {1}{R} is 1C, 19 sources; the Giant's own {2}{R} is 2C, 18. Both halves of the
    // Rider are {1}{B}{B}, 1CC, 28: one card, one copy.
    const card = (name: string, cost: string) => ({
      name,
      cost,
      copies: 1,
      commander: false,
      gold: false,
    });
    expect(
      colours.map(({ colour, target, spells, demand }) => [
        colour,
        target?.sources,
        target?.driver,
        spells,
        demand,
      ])
    ).toEqual([
      [
        "B",
        28,
        card("Murderous Rider // Swift End", "{1}{B}{B}"),
        1,
        [
          {
            manaValue: 3,
            pips: 2,
            entry: { kind: "exact", entry: "1CC", sources: 28 },
            cards: [card("Murderous Rider // Swift End", "{1}{B}{B}")],
          },
        ],
      ],
      [
        "R",
        19,
        card("Bonecrusher Giant // Stomp", "{1}{R}"),
        1,
        [
          {
            manaValue: 2,
            pips: 1,
            entry: { kind: "exact", entry: "1C", sources: 19 },
            cards: [card("Bonecrusher Giant // Stomp", "{1}{R}")],
          },
        ],
      ],
    ]);
  });

  it("counts a modal double-faced card once when both its faces ask for a colour, at its more demanding face", () => {
    // CR 712.8b: the player chooses the face to cast. {2}{W}{W} is 2CC, 26; {1}{W} is 1C, 19.
    const [white] = targetsOf([
      aSpell(
        "Halvar, God of Battle // Sword of the Realms",
        "{2}{W}{W} // {1}{W}"
      ),
    ]).colours;

    expect([
      white?.target?.sources,
      white?.spells,
      white?.demand.map(({ manaValue, pips, cards }) => [
        manaValue,
        pips,
        cards.map(({ name, cost }) => [name, cost]),
      ]),
    ]).toEqual([
      26,
      1,
      [[4, 2, [["Halvar, God of Battle // Sword of the Realms", "{2}{W}{W}"]]]],
    ]);
  });

  it("keeps the half printed first when both halves of a card ask a colour for the same sources", () => {
    // Rimrock Knight {1}{R} is 1C and Boulder Rush {R} is C: 19 sources each.
    const [red] = targetsOf([
      aSpell("Rimrock Knight // Boulder Rush", "{1}{R} // {R}"),
    ]).colours;

    expect([
      red?.target?.driver.cost,
      red?.spells,
      red?.demand.map(({ manaValue }) => manaValue),
    ]).toEqual(["{1}{R}", 1, [2]]);
  });

  it("names an X cost as not in the table, and sets no target from it", () => {
    const targets = targetsOf([
      aSpell(
        "Shatterskull Smashing // Shatterskull, the Hammer Pass",
        "{X}{R}{R}"
      ),
      aSpell("Crackle with Power", "{X}{X}{X}{R}"),
    ]);

    expect(targets).toEqual({
      colours: [],
      notPlaced: [
        {
          reason: "x-cost",
          name: "Crackle with Power",
          cost: "{X}{X}{X}{R}",
        },
        {
          reason: "x-cost",
          name: "Shatterskull Smashing // Shatterskull, the Hammer Pass",
          cost: "{X}{R}{R}",
        },
      ],
    });
  });

  it("names a cost with more pips of a colour than the table holds, and keeps the next driver", () => {
    const targets = targetsOf([
      aSpell("Khalni Hydra", "{G}{G}{G}{G}{G}{G}{G}{G}"),
      aSpell("Llanowar Elves", "{G}"),
    ]);

    expect(targets.colours.map(({ target }) => target?.driver.name)).toEqual([
      "Llanowar Elves",
    ]);
    expect(targets.notPlaced).toEqual([
      {
        reason: "more-pips-than-the-table",
        name: "Khalni Hydra",
        cost: "{G}{G}{G}{G}{G}{G}{G}{G}",
        colour: "G",
        pips: 8,
      },
    ]);
  });

  it("sets no colour's target from a hybrid or Phyrexian pip, and names the card", () => {
    const targets = targetsOf([
      aSpell("Kitchen Finks", "{1}{G/W}{G/W}"),
      aSpell("Spectral Procession", "{2/W}{2/W}{2/W}"),
      aSpell("Dismember", "{1}{B/P}{B/P}"),
    ]);

    expect(targets).toEqual({
      colours: [],
      notPlaced: [
        {
          reason: "other-mana",
          name: "Dismember",
          cost: "{1}{B/P}{B/P}",
          symbols: ["phyrexian"],
        },
        {
          reason: "other-mana",
          name: "Kitchen Finks",
          cost: "{1}{G/W}{G/W}",
          symbols: ["hybrid"],
        },
        {
          reason: "other-mana",
          name: "Spectral Procession",
          cost: "{2/W}{2/W}{2/W}",
          symbols: ["hybrid"],
        },
      ],
    });
  });

  // Oakhame Ranger // Bring Back prints {G/W}{G/W}{G/W}{G/W} on both halves (Scryfall, 2026-12-06).
  it("names a card once when both its halves print the same cost the table cannot place", () => {
    const targets = targetsOf([
      aSpell(
        "Twin Hybrid Halves",
        "{G/W}{G/W}{G/W}{G/W} // {G/W}{G/W}{G/W}{G/W}"
      ),
    ]);

    expect(targets.notPlaced).toEqual([
      {
        reason: "other-mana",
        name: "Twin Hybrid Halves",
        cost: "{G/W}{G/W}{G/W}{G/W}",
        symbols: ["hybrid"],
      },
    ]);
  });

  it("places the plain pips of a cost that also holds a hybrid pip, counting the hybrid pip in the mana value only", () => {
    const targets = targetsOf([
      aSpell("Hybrid and Plain Pips", "{1}{G}{G/W}{W}"),
    ]);

    // Mana value 4 with one pip of each colour: 3C, 16 sources, plus one for a gold spell.
    expect(
      targets.colours.map(({ colour, target }) => [
        colour,
        target?.sources,
        target?.entry.entry,
      ])
    ).toEqual([
      ["W", 17, "3C"],
      ["G", 17, "3C"],
    ]);
    expect(targets.notPlaced).toEqual([
      {
        reason: "other-mana",
        name: "Hybrid and Plain Pips",
        cost: "{1}{G}{G/W}{W}",
        symbols: ["hybrid"],
      },
    ]);
  });

  it("names colourless and snow pips, which Karsten counts as kinds of mana of their own", () => {
    const targets = targetsOf([
      aSpell("Kozilek, the Great Distortion", "{8}{C}{C}"),
      aSpell("Icebind Pillar", "{2}{S}{U}"),
    ]);

    expect(
      targets.colours.map(({ colour, target }) => [colour, target?.entry.entry])
    ).toEqual([["U", "3C"]]);
    expect(targets.notPlaced).toEqual([
      {
        reason: "other-mana",
        name: "Icebind Pillar",
        cost: "{2}{S}{U}",
        symbols: ["snow"],
      },
      {
        reason: "other-mana",
        name: "Kozilek, the Great Distortion",
        cost: "{8}{C}{C}",
        symbols: ["colourless"],
      },
    ]);
  });

  it.each([
    {
      decidedBy: "the gold +1",
      library: [
        aSpell("Swords to Plowshares", "{W}"),
        aSpell("Lightning Helix", "{R}{W}"),
      ],
      commanders: [],
      // Helix {R}{W} is 1C, 19, plus one for a gold spell; Swords {W} is C, 19.
      driver: "Lightning Helix",
      rows: [["Lightning Helix"], ["Swords to Plowshares"]],
    },
    {
      decidedBy: "the commander",
      library: [aSpell("Swords to Plowshares", "{W}")],
      commanders: [aSpell("Tymna the Weaver", "{1}{W}{B}")],
      // Tymna {1}{W}{B} is 2C, 18, plus one for a gold spell: a tie at 19 the commander wins.
      driver: "Tymna the Weaver",
      rows: [["Tymna the Weaver"], ["Swords to Plowshares"]],
    },
  ])(
    "puts the driver's row first in the demand table when $decidedBy decides it",
    ({ library, commanders, driver, rows }) => {
      const [white] = targetsOf(library, commanders).colours;

      expect([
        white?.target?.driver.name,
        white?.demand.map(({ cards }) => cards.map(({ name }) => name)),
      ]).toEqual([driver, rows]);
    }
  );

  it("names a cost holding a mana symbol the check cannot read, and places none of its pips", () => {
    // {HW} is no symbol the cost reader knows, so the cost's mana value, and its entry, is unknown.
    const targets = targetsOf([
      aSpell("Unreadable Symbol", "{HW}"),
      aSpell("Unreadable Symbol and a Pip", "{1}{HW}{W}"),
    ]);

    expect(targets).toEqual({
      colours: [],
      notPlaced: [
        { reason: "unknown-symbol", name: "Unreadable Symbol", cost: "{HW}" },
        {
          reason: "unknown-symbol",
          name: "Unreadable Symbol and a Pip",
          cost: "{1}{HW}{W}",
        },
      ],
    });
  });

  it("lists each colour's cards by mana value and pips, the most demanding first, copies in two rows added", () => {
    // Rows in the reverse of the expected order, so the order comes from the demand alone.
    const [green] = targetsOf(
      [
        aSpell("Cultivate", "{2}{G}", { id: "row-cultivate-1" }),
        aSpell("Rampant Growth", "{1}{G}"),
        aSpell("Llanowar Elves", "{G}"),
        aSpell("Primal Command", "{3}{G}{G}"),
        aSpell("Garruk Wildspeaker", "{2}{G}{G}"),
        aSpell("Cultivate", "{2}{G}", { id: "row-cultivate-2" }),
      ],
      [aSpell("Omnath, Locus of Mana", "{2}{G}")]
    ).colours;

    const card = (
      name: string,
      cost: string,
      copies = 1,
      commander = false
    ) => ({
      name,
      cost,
      copies,
      commander,
      gold: false,
    });
    expect(green?.spells).toBe(6);
    expect(green?.demand).toEqual([
      {
        manaValue: 4,
        pips: 2,
        entry: { kind: "exact", entry: "2CC", sources: 26 },
        cards: [card("Garruk Wildspeaker", "{2}{G}{G}")],
      },
      {
        manaValue: 5,
        pips: 2,
        entry: { kind: "exact", entry: "3CC", sources: 23 },
        cards: [card("Primal Command", "{3}{G}{G}")],
      },
      {
        manaValue: 1,
        pips: 1,
        entry: { kind: "exact", entry: "C", sources: 19 },
        cards: [card("Llanowar Elves", "{G}")],
      },
      {
        manaValue: 2,
        pips: 1,
        entry: { kind: "exact", entry: "1C", sources: 19 },
        cards: [card("Rampant Growth", "{1}{G}")],
      },
      {
        manaValue: 3,
        pips: 1,
        entry: { kind: "exact", entry: "2C", sources: 18 },
        cards: [
          card("Omnath, Locus of Mana", "{2}{G}", 1, true),
          card("Cultivate", "{2}{G}", 2),
        ],
      },
    ]);
  });
});
