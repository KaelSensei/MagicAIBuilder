/**
 * The deck-building rule of each Ikoria companion against its card: which rule the app reads for the
 * real card name, and what it says a deck breaks (I-04).
 *
 * Every rule is the companion's Oracle text, read on 2026-12-23 at
 * https://api.scryfall.com/cards/named?exact=<name>, with that card's rulings. "Starting deck" is
 * CR 702.139b: the deck without its sideboard, the commander still in it.
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import {
  detectCompanionConditionFromDeckCard,
  getCompanionDeckWarnings,
} from "./companion";
import type { CompanionWarning } from "./deck-warning";
import type { Deck, DeckCard } from "./types";

/** What the app says of a deck beside this companion, whose colours fit any commander. */
function warningsBeside(
  companion: string,
  deck: Partial<Deck>
): readonly CompanionWarning[] {
  return getCompanionDeckWarnings(
    aDeck({ companion: aDeckCard({ name: companion }), ...deck })
  );
}

/** The cards the app names beside this companion, none when the deck keeps the rule. */
function namedBeside(
  companion: string,
  ...cards: readonly Partial<DeckCard>[]
): readonly string[] {
  return warningsBeside(companion, {
    cards: cards.map((card, index) =>
      aDeckCard({ id: `card-${index}`, ...card })
    ),
  }).flatMap((warning) => ("names" in warning ? warning.names : []));
}

const COSTLY = {
  name: "Sun Titan",
  typeLine: "Creature — Giant",
  cmc: 6,
} as const;

describe("the companion's rule", () => {
  it.each([
    ["Gyruda, Doom of Depths", { type: "even_cmc" }],
    ["Jegantha, the Wellspring", { type: "distinct_mana_symbols" }],
    ["Kaheera, the Orphanguard", { type: "creature_types" }],
    ["Keruga, the Macrosage", { type: "min_cmc", value: 3 }],
    ["Lurrus of the Dream-Den", { type: "max_cmc", value: 2 }],
    ["Lutri, the Spellchaser", { type: "singleton" }],
    ["Obosh, the Preypiercer", { type: "odd_cmc" }],
    ["Umori, the Collector", { type: "shared_card_type" }],
    ["Yorion, Sky Nomad", { type: "larger_deck", extra: 20 }],
    ["Zirda, the Dawnwaker", { type: "custom", rule: "zirda" }],
  ])("is read for %s, by the name on the card", (name, condition) => {
    expect(
      detectCompanionConditionFromDeckCard({ name, oracleText: "" })
    ).toEqual(condition);
  });
});

describe("the starting deck a companion reads (CR 702.139b)", () => {
  it.each(["sideboard", "maybeboard"] as const)(
    "leaves out a card of the %s",
    (zone) => {
      expect(
        namedBeside("Lurrus of the Dream-Den", { ...COSTLY, zone })
      ).toEqual([]);
    }
  );

  it("holds the main deck, the commander and the partner", () => {
    expect(
      warningsBeside("Lurrus of the Dream-Den", {
        commander: aDeckCard({ ...COSTLY, name: "Commander" }),
        partner: aDeckCard({ ...COSTLY, name: "Partner" }),
        cards: [aDeckCard(COSTLY)],
      })
    ).toEqual([
      {
        kind: "companionManaValue",
        max: 2,
        names: ["Commander", "Partner", "Sun Titan"],
        hasMore: false,
      },
    ]);
  });
});

describe("Gyruda: only cards with even mana values", () => {
  it("names the cards with an odd one", () => {
    expect(
      warningsBeside("Gyruda, Doom of Depths", {
        cards: [
          aDeckCard({ name: "Opt", typeLine: "Instant", cmc: 1 }),
          aDeckCard({ name: "Mana Leak", typeLine: "Instant", cmc: 2 }),
        ],
      })
    ).toEqual([
      { kind: "companionOddManaValue", names: ["Opt"], hasMore: false },
    ]);
  });

  it("takes a mana value of 0 as even", () => {
    expect(
      namedBeside("Gyruda, Doom of Depths", {
        name: "Mox Amber",
        typeLine: "Legendary Artifact",
        cmc: 0,
      })
    ).toEqual([]);
  });

  // CR 712.6a: in the deck, a double-faced card has only its front face's characteristics.
  it("reads a spell with a land on its back as a spell", () => {
    expect(
      namedBeside("Gyruda, Doom of Depths", {
        name: "Bala Ged Recovery // Bala Ged Sanctuary",
        typeLine: "Sorcery // Land",
        cmc: 3,
      })
    ).toEqual(["Bala Ged Recovery // Bala Ged Sanctuary"]);
  });
});

describe("Obosh: only cards with odd mana values, and lands", () => {
  it("names the nonland cards with an even one, 0 included", () => {
    expect(
      warningsBeside("Obosh, the Preypiercer", {
        cards: [
          aDeckCard({ name: "Mountain", typeLine: "Basic Land — Mountain" }),
          aDeckCard({ name: "Mox Amber", typeLine: "Artifact", cmc: 0 }),
          aDeckCard({ name: "Lightning Bolt", typeLine: "Instant", cmc: 1 }),
          aDeckCard({ name: "Terminate", typeLine: "Instant", cmc: 2 }),
        ],
      })
    ).toEqual([
      {
        kind: "companionEvenManaValue",
        names: ["Mox Amber", "Terminate"],
        hasMore: false,
      },
    ]);
  });

  it("does not judge a row saved without its type line, which may be a land", () => {
    expect(
      namedBeside("Obosh, the Preypiercer", { name: "Unknown", typeLine: "" })
    ).toEqual([]);
  });
});

describe("Keruga: only cards with mana value 3 or greater, and lands", () => {
  it("names the cheaper nonland cards", () => {
    expect(
      warningsBeside("Keruga, the Macrosage", {
        cards: [
          aDeckCard({ name: "Forest", typeLine: "Basic Land — Forest" }),
          aDeckCard({ name: "Mana Leak", typeLine: "Instant", cmc: 2 }),
          aDeckCard({ name: "Cultivate", typeLine: "Sorcery", cmc: 3 }),
        ],
      })
    ).toEqual([
      {
        kind: "companionLowManaValue",
        min: 3,
        names: ["Mana Leak"],
        hasMore: false,
      },
    ]);
  });
});

describe("Kaheera: each creature card is a Cat, Elemental, Nightmare, Dinosaur or Beast", () => {
  it("names the other creatures, and no card of another type", () => {
    expect(
      warningsBeside("Kaheera, the Orphanguard", {
        cards: [
          aDeckCard({
            name: "Llanowar Elves",
            typeLine: "Creature — Elf Druid",
          }),
          aDeckCard({ name: "Sol Ring", typeLine: "Artifact" }),
        ],
      })
    ).toEqual([
      {
        kind: "companionCreatureType",
        names: ["Llanowar Elves"],
        hasMore: false,
      },
    ]);
  });

  it.each(["Cat", "Elemental", "Nightmare", "Dinosaur", "Beast"])(
    "accepts a creature that is a %s among other types",
    (type) => {
      expect(
        namedBeside("Kaheera, the Orphanguard", {
          typeLine: `Legendary Creature — ${type} Warrior`,
        })
      ).toEqual([]);
    }
  );

  // CR 702.73a: changeling is every creature type, outside the game too.
  it("accepts a changeling", () => {
    expect(
      namedBeside("Kaheera, the Orphanguard", {
        name: "Mothdust Changeling",
        typeLine: "Creature — Shapeshifter",
        oracleText:
          "Changeling (This card is every creature type.)\nTap an untapped creature you control: This creature gains flying until end of turn.",
      })
    ).toEqual([]);
  });

  // CR 712.6a: the back face does not count in the deck, neither its type nor its text.
  it("reads a double-faced card by its front", () => {
    expect(
      namedBeside(
        "Kaheera, the Orphanguard",
        {
          name: "Front Human",
          typeLine: "Creature — Human // Creature — Beast",
          oracleText: "Vigilance // Changeling",
        },
        {
          name: "Front Enchantment",
          typeLine: "Enchantment — Saga // Creature — Human",
        }
      )
    ).toEqual(["Front Human"]);
  });
});

describe("Jegantha: no card has the same mana symbol twice in its mana cost", () => {
  const JEGANTHA = "Jegantha, the Wellspring";

  it("names the cards that repeat one", () => {
    expect(
      warningsBeside(JEGANTHA, {
        cards: [
          aDeckCard({
            name: "Counterspell",
            typeLine: "Instant",
            manaCost: "{U}{U}",
          }),
          aDeckCard({
            name: "Lightning Helix",
            typeLine: "Instant",
            manaCost: "{R}{W}",
          }),
        ],
      })
    ).toEqual([
      {
        kind: "companionRepeatedSymbol",
        names: ["Counterspell"],
        hasMore: false,
      },
    ]);
  });

  // Ruling of 2020-04-17: "such as {X}{X}{R} or {(r/g)}{(r/g)}". Exact symbols: {R/G} is not {R}.
  it.each([
    ["{X}{X}{R}", 1],
    ["{R/G}{R/G}", 1],
    ["{R/G}{R}{G}", 0],
    ["{1}{X}{W}", 0],
    ["", 0],
  ])("reads the exact symbols of %s", (manaCost, offenders) => {
    expect(
      namedBeside(JEGANTHA, { typeLine: "Sorcery", manaCost })
    ).toHaveLength(offenders);
  });

  // CR 709.4b, whose example is this card: "Jegantha, the Wellspring sees that it contains the mana
  // symbol {1} twice".
  it.each([
    ["Fire // Ice", "{1}{R} // {1}{U}", "Instant // Instant"],
    ["A Room", "{3}{U} // {2}{U}", "Enchantment — Room // Enchantment — Room"],
  ])("reads both halves of the split card %s", (name, manaCost, typeLine) => {
    expect(namedBeside(JEGANTHA, { name, manaCost, typeLine })).toEqual([name]);
  });

  // CR 716.4, 721.4 and 723.4: in the deck, such a card has only its normal characteristics.
  it.each([
    [
      "Bonecrusher Giant // Stomp",
      "{2}{R} // {1}{R}",
      "Creature — Giant // Instant — Adventure",
    ],
    [
      "Twice Upon a Time // Unlikely Meeting",
      "{4}{U} // {2}{U}",
      "Sorcery // Sorcery — Adventure",
    ],
    [
      "Blazing Firesinger // Seething Song",
      "{2}{R} // {2}{R}",
      "Creature — Dwarf Bard // Instant",
    ],
  ])("leaves out the spell printed inside %s", (name, manaCost, typeLine) => {
    expect(namedBeside(JEGANTHA, { name, manaCost, typeLine })).toEqual([]);
  });

  // CR 202.1b: a land has no mana cost. Scryfall gives this one the cost of its adventure.
  it("reads no mana cost on a land", () => {
    expect(
      namedBeside(JEGANTHA, {
        name: "Ishgard, the Holy See // Faith & Grief",
        typeLine: "Land — Town // Sorcery — Adventure",
        manaCost: "{3}{W}{W}",
      })
    ).toEqual([]);
  });
});

describe("Umori: the nonland cards all share a card type", () => {
  /** What the app says of a deck of cards with these type lines. */
  function besideUmori(
    ...typeLines: readonly string[]
  ): readonly CompanionWarning[] {
    return warningsBeside("Umori, the Collector", {
      cards: typeLines.map((typeLine, index) =>
        aDeckCard({ id: `card-${index}`, typeLine })
      ),
    });
  }

  // Ruling of 2020-04-17, both examples.
  it("accepts artifact creatures, enchantment creatures and creatures beside any land", () => {
    expect(
      besideUmori(
        "Artifact Creature — Golem",
        "Enchantment Creature — God",
        "Creature — Elf",
        "Basic Land — Forest"
      )
    ).toEqual([]);
  });

  it("says that an artifact creature, an artifact and a creature share none", () => {
    expect(
      besideUmori("Artifact Creature — Golem", "Artifact", "Creature — Elf")
    ).toEqual([{ kind: "companionNoSharedType" }]);
  });

  // CR 205.4a: "legendary" is a supertype, not a card type.
  it("does not take a supertype for a card type", () => {
    expect(
      besideUmori("Legendary Creature — Elf", "Legendary Artifact")
    ).toEqual([{ kind: "companionNoSharedType" }]);
  });

  // CR 709.4c: a split card has the card types of both halves.
  it("reads both types of a split card", () => {
    expect(
      warningsBeside("Umori, the Collector", {
        cards: [
          aDeckCard({
            typeLine: "Instant // Sorcery",
            manaCost: "{3}{U} // {4}{U}{U}",
          }),
          aDeckCard({ typeLine: "Sorcery" }),
        ],
      })
    ).toEqual([]);
  });

  it("has nothing to say of a deck with no nonland card, or of a row without a type line", () => {
    expect(besideUmori()).toEqual([]);
    expect(besideUmori("Basic Land — Forest")).toEqual([]);
    expect(besideUmori("Creature — Elf", "")).toEqual([]);
  });
});

describe("Yorion: at least twenty cards more than the minimum deck size", () => {
  const YORION = "Yorion, Sky Nomad";
  const commander = aDeckCard({ name: "Commander", category: "commander" });

  /** A deck of this many cards, its commander included. */
  function aDeckOf(count: number): Partial<Deck> {
    return { commander, cards: [aDeckCard({ quantity: count - 1 })] };
  }

  // CR 903.5a and the ruling of 2020-04-17: "Yorion can never be your chosen companion in a
  // Commander game".
  it.each([40, 100, 120])(
    "can never accompany a Commander deck, at %i cards",
    (count) => {
      expect(warningsBeside(YORION, aDeckOf(count))).toEqual([
        { kind: "companionFixedDeckSize", extra: 20, deckSize: 100 },
      ]);
    }
  );

  it("can never accompany a deck of exactly 60 cards (CR 903.12d)", () => {
    expect(warningsBeside(YORION, { ...aDeckOf(60), format: "brawl" })).toEqual(
      [{ kind: "companionFixedDeckSize", extra: 20, deckSize: 60 }]
    );
  });

  // CR 903.5e: Whtz lifts the maximum, and the minimum stays 100.
  it.each([
    [119, [{ kind: "companionTooFewCards", needed: 120, count: 119 }]],
    [120, []],
  ])(
    "beside Whtz, whose deck has no maximum size, asks for 120 cards: %i",
    (count, expected) => {
      expect(
        warningsBeside(YORION, {
          ...aDeckOf(count),
          commander: aDeckCard({ name: "Whtz, the Bibliophile" }),
        })
      ).toEqual(expected);
    }
  );
});

describe("a rule the player checks", () => {
  // Zirda asks for activated abilities, which the saved text does not tell for certain.
  it("Zirda never says a deck breaks its rule", () => {
    expect(namedBeside("Zirda, the Dawnwaker", COSTLY)).toEqual([]);
  });
});

describe("Lutri, refused as a companion by the format", () => {
  // Its own rule never decides there: the format refuses it whatever the deck holds.
  it.each(["commander", "brawl"] as const)(
    "only says so in a %s deck, with the format",
    (format) => {
      expect(
        warningsBeside("Lutri, the Spellchaser", {
          format,
          cards: [aDeckCard({ typeLine: "Creature — Rat", quantity: 2 })],
        })
      ).toEqual([{ kind: "companionBanned", format }]);
    }
  );

  it("is not said of a deck switched to a format that allows it", () => {
    expect(
      warningsBeside("Lutri, the Spellchaser", { format: "modern" })
    ).toEqual([]);
  });
});

// Rule 906.13: "Abilities that refer to cards owned 'outside the game' do not function in
// Oathbreaker" (https://oathbreakermtg.org/rules/). The FAQ adds that the companion's own
// restrictions do not apply there (https://oathbreakermtg.org/faq/, both read 2026-12-23).
describe("a companion left on an Oathbreaker deck", () => {
  it.each([
    "Lurrus of the Dream-Den",
    "Yorion, Sky Nomad",
    "Lutri, the Spellchaser",
  ])(
    "%s is only told that no companion works there, whatever the deck holds",
    (name) => {
      expect(
        warningsBeside(name, {
          format: "oathbreaker",
          commander: aDeckCard({ name: "Karn Liberated", cmc: 7 }),
          cards: [aDeckCard(COSTLY)],
        })
      ).toEqual([{ kind: "companionNotInFormat", format: "oathbreaker" }]);
    }
  );
});
