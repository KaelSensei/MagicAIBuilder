/** Repairs and rejections of an AI-generated deck, checked against card data. */
import { describe, expect, it } from "vitest";
import type {
  AIDeckResponse,
  DeckCorrection,
  DeckRemovalReason,
} from "@/app/api/ai/build/types";
import type { BracketLevel } from "@/lib/constants/brackets";
import {
  BLUE_GAME_CHANGERS,
  GRAND_ARBITER_AUGUSTIN_IV,
  MYSTIC_REMORA,
} from "@/lib/scryfall/fixtures/game-changers-v1";
import { buildScryfallNameIndex } from "@/lib/scryfall/name-index";
import type { ScryfallCard } from "@/lib/scryfall/types";
import {
  RECORDED_RULEBREAKER_CARDS,
  type RecordedRulebreakerCard,
} from "@/modules/format-rules/domain/fixtures/rulebreaker-cards-v1";
import { aScryfallCard } from "@/test/builders/scryfall";
import {
  ALL_GENERATED_DECK_CARDS,
  GENERATED_DECK_CARDS,
} from "./fixtures/generated-deck-cards";
import {
  checkGeneratedDeckLegality,
  type GeneratedDeckCheck,
  type GeneratedDeckVerdict,
} from "./generated-deck-legality";

const CARD_DATA = buildScryfallNameIndex(ALL_GENERATED_DECK_CARDS);
/**
 * The check's "today": the preview fixtures release on 2027-02-05, later.
 * Bracket 4 sets no Game Changer limit, so the other rules are checked alone.
 */
const CHECK: GeneratedDeckCheck = {
  today: new Date("2026-11-16T12:00:00Z"),
  bracket: 4,
};

type Entry = readonly [name: string, quantity: number];

interface ListSpec {
  readonly commander: string;
  readonly partner?: string;
  readonly basic: string;
  readonly entries?: readonly Entry[];
  /** Copies in the list, the commander excluded. Defaults to a legal 99 (98 beside a partner). */
  readonly size?: number;
}

/** A model reply: the listed entries, then one basic-land stack that brings the list to `size`. */
function reply({
  commander,
  partner,
  basic,
  entries = [],
  size,
}: ListSpec): AIDeckResponse {
  const total = size ?? (partner ? 98 : 99);
  const listed = entries.reduce((sum, [, quantity]) => sum + quantity, 0);
  return {
    commander,
    partner: partner ?? null,
    cards: [
      ...entries.map(([name, quantity]) => ({
        name,
        quantity,
        category: "other",
      })),
      { name: basic, quantity: total - listed, category: "land" },
    ],
  };
}

const TALRAND = {
  commander: "Talrand, Sky Summoner",
  basic: "Island",
} as const;
const TYMNA_AND_THRASIOS = {
  commander: "Tymna the Weaver",
  partner: "Thrasios, Triton Hero",
  basic: "Island",
} as const;

function removed(
  name: string,
  quantity: number,
  reason: DeckRemovalReason
): DeckCorrection {
  return { action: "removed", name, quantity, reason };
}

/** A Game Changer removed because the bracket allows no more than `limit`. */
function overGameChangerLimit(
  name: string,
  bracket: BracketLevel,
  limit: number
): DeckCorrection {
  return {
    action: "removed",
    name,
    quantity: 1,
    reason: "game_changer",
    bracket,
    limit,
  };
}

function added(name: string, quantity: number): DeckCorrection {
  return { action: "added", name, quantity, reason: "fill_to_size" };
}

function acceptedDeck(verdict: GeneratedDeckVerdict): AIDeckResponse {
  if (verdict.status === "rejected") {
    throw new Error(
      `Expected an accepted deck, got: ${verdict.reasons.join(" ")}`
    );
  }
  return verdict.deck;
}

function copies(deck: AIDeckResponse): number {
  return deck.cards.reduce((sum, card) => sum + card.quantity, 0);
}

const REPAIRED_CASES: readonly {
  readonly label: string;
  readonly reply: AIDeckResponse;
  readonly corrections: readonly DeckCorrection[];
}[] = [
  {
    label: "a legal list, unchanged",
    reply: reply({
      ...TALRAND,
      entries: [
        ["Sol Ring", 1],
        ["Counterspell", 1],
      ],
    }),
    corrections: [],
  },
  {
    label: "a card outside the commander's colour identity",
    reply: reply({ ...TALRAND, entries: [["Lightning Bolt", 1]] }),
    corrections: [
      removed("Lightning Bolt", 1, "outside_color_identity"),
      added("Island", 1),
    ],
  },
  {
    label: "a non-basic card listed twice",
    reply: reply({
      ...TALRAND,
      entries: [
        ["Counterspell", 1],
        ["counterspell", 1],
      ],
    }),
    corrections: [
      removed("Counterspell", 1, "extra_copies"),
      added("Island", 1),
    ],
  },
  {
    label: "two copies of a non-basic card in one entry",
    reply: reply({ ...TALRAND, entries: [["Counterspell", 2]] }),
    corrections: [
      removed("Counterspell", 1, "extra_copies"),
      added("Island", 1),
    ],
  },
  {
    label: "any number of a card whose oracle text allows it",
    reply: reply({ ...TALRAND, entries: [["Persistent Petitioners", 30]] }),
    corrections: [],
  },
  {
    label: "copies of a capped card beyond its cap, across entries",
    reply: reply({
      ...TYMNA_AND_THRASIOS,
      entries: [
        ["Nazgûl", 5],
        ["Nazgûl", 5],
      ],
    }),
    corrections: [removed("Nazgûl", 1, "extra_copies"), added("Plains", 1)],
  },
  {
    label: "a card banned in Commander",
    reply: reply({ ...TALRAND, entries: [["Mana Crypt", 1]] }),
    corrections: [removed("Mana Crypt", 1, "banned"), added("Island", 1)],
  },
  {
    label: "a card that is not legal in Commander",
    reply: reply({ ...TALRAND, entries: [["Mox Lotus", 1]] }),
    corrections: [removed("Mox Lotus", 1, "not_legal"), added("Island", 1)],
  },
  {
    label: "a preview card, with the day its set releases",
    reply: reply({ ...TALRAND, entries: [["Tidewater Oracle", 1]] }),
    corrections: [
      {
        action: "removed",
        name: "Tidewater Oracle",
        quantity: 1,
        reason: "preview",
        releasesOn: "2027-02-05",
      },
      added("Island", 1),
    ],
  },
  {
    label: "a name that matches no card",
    reply: reply({ ...TALRAND, entries: [["Totally Real Card", 1]] }),
    corrections: [
      removed("Totally Real Card", 1, "unknown_card"),
      added("Island", 1),
    ],
  },
  {
    label: "the commander repeated in the list",
    reply: reply({ ...TALRAND, entries: [["Talrand, Sky Summoner", 1]] }),
    corrections: [
      removed("Talrand, Sky Summoner", 1, "commander_in_list"),
      added("Island", 1),
    ],
  },
  {
    label: "a list one card short",
    reply: reply({ ...TALRAND, size: 98 }),
    corrections: [added("Island", 1)],
  },
  {
    label: "a list that counts the commander among its 100 cards",
    reply: reply({ ...TALRAND, entries: [["Sol Ring", 1]], size: 100 }),
    corrections: [removed("Island", 1, "over_size")],
  },
  {
    label: "a list too long, trimmed from its largest basic-land stack",
    reply: reply({
      ...TYMNA_AND_THRASIOS,
      entries: [["Plains", 10]],
      size: 100,
    }),
    corrections: [removed("Island", 2, "over_size")],
  },
  {
    label: "a card inside the partner's colour identity only",
    reply: reply({ ...TYMNA_AND_THRASIOS, entries: [["Counterspell", 1]] }),
    corrections: [],
  },
  {
    label: "a card outside both partners' colour identity",
    reply: reply({ ...TYMNA_AND_THRASIOS, entries: [["Lightning Bolt", 1]] }),
    corrections: [
      removed("Lightning Bolt", 1, "outside_color_identity"),
      added("Plains", 1),
    ],
  },
  {
    label: "a partner repeated in the list",
    reply: reply({
      ...TYMNA_AND_THRASIOS,
      entries: [["Thrasios, Triton Hero", 1]],
    }),
    corrections: [
      removed("Thrasios, Triton Hero", 1, "commander_in_list"),
      added("Plains", 1),
    ],
  },
  {
    label: "a Background beside a commander that chooses one",
    reply: reply({
      commander: "Wilson, Refined Grizzly",
      partner: "Raised by Giants",
      basic: "Forest",
    }),
    corrections: [],
  },
];

const REJECTED_CASES: readonly {
  readonly label: string;
  readonly reply: AIDeckResponse;
  readonly reason: RegExp;
}[] = [
  {
    label: "a commander that matches no card",
    reply: reply({ commander: "Totally Real Commander", basic: "Island" }),
    reason: /Totally Real Commander is not a known card/,
  },
  {
    label: "a commander that cannot lead a deck",
    reply: reply({ commander: "Grizzly Bears", basic: "Forest" }),
    reason: /Grizzly Bears cannot be a commander/,
  },
  {
    label: "a commander banned in Commander",
    reply: reply({ commander: "Leovold, Emissary of Trest", basic: "Island" }),
    reason: /Leovold, Emissary of Trest is banned in Commander/,
  },
  {
    label: "a preview commander, with the day its set releases",
    reply: reply({ commander: "Tidewater Admiral", basic: "Island" }),
    reason:
      /^Tidewater Admiral is a preview card, legal in Commander from 2027-02-05\.$/,
  },
  {
    label: "a partner that cannot pair with the commander",
    reply: reply({ ...TALRAND, partner: "Thrasios, Triton Hero" }),
    reason:
      /Thrasios, Triton Hero cannot share the command zone with Talrand, Sky Summoner/,
  },
  {
    label: "a Background beside a commander that does not choose one",
    reply: reply({ ...TALRAND, partner: "Raised by Giants" }),
    reason:
      /Raised by Giants cannot share the command zone with Talrand, Sky Summoner/,
  },
  {
    label:
      "a commander that chooses a Background, beside a commander that is not one",
    reply: reply({ ...TALRAND, partner: "Wilson, Refined Grizzly" }),
    reason:
      /Wilson, Refined Grizzly cannot share the command zone with Talrand, Sky Summoner/,
  },
  {
    label: "a list too long with no basic land to trim",
    reply: {
      ...reply({ ...TALRAND }),
      cards: [
        { name: "Sol Ring", quantity: 1, category: "ramp" },
        { name: "Persistent Petitioners", quantity: 99, category: "creature" },
      ],
    },
    reason: /1 card too many/,
  },
];

describe("checkGeneratedDeckLegality", () => {
  it.each(REPAIRED_CASES)(
    "repairs $label and reports each change",
    ({ reply: modelReply, corrections }) => {
      const verdict = checkGeneratedDeckLegality(modelReply, CARD_DATA, CHECK);

      expect(verdict).toEqual(
        expect.objectContaining({ status: "accepted", corrections })
      );
      const deck = acceptedDeck(verdict);
      expect(copies(deck)).toBe(modelReply.partner ? 98 : 99);
      // The repaired list passes the same check without a further change.
      expect(checkGeneratedDeckLegality(deck, CARD_DATA, CHECK)).toEqual({
        status: "accepted",
        deck,
        corrections: [],
      });
    }
  );

  it.each(REJECTED_CASES)("rejects $label", ({ reply: modelReply, reason }) => {
    const verdict = checkGeneratedDeckLegality(modelReply, CARD_DATA, CHECK);

    expect(verdict).toEqual({
      status: "rejected",
      reasons: [expect.stringMatching(reason)],
    });
  });

  it("keeps Scryfall's not-legal verdict once the preview card's set is out", () => {
    const releaseDay = new Date("2027-02-05T00:00:00Z");

    const verdict = checkGeneratedDeckLegality(
      reply({ ...TALRAND, entries: [["Tidewater Oracle", 1]] }),
      CARD_DATA,
      { ...CHECK, today: releaseDay }
    );

    expect(verdict).toEqual(
      expect.objectContaining({
        corrections: [
          removed("Tidewater Oracle", 1, "not_legal"),
          added("Island", 1),
        ],
      })
    );
  });

  it("drops the removed card from the list and adds the basic to the existing stack", () => {
    const deck = acceptedDeck(
      checkGeneratedDeckLegality(
        reply({
          ...TALRAND,
          entries: [
            ["Lightning Bolt", 1],
            ["Sol Ring", 1],
          ],
        }),
        CARD_DATA,
        CHECK
      )
    );

    expect(deck.cards).toEqual([
      { name: "Sol Ring", quantity: 1, category: "other" },
      { name: "Island", quantity: 98, category: "land" },
    ]);
  });

  it("gives added basics to the colours with the fewest sources when no spell sets a target", () => {
    const verdict = checkGeneratedDeckLegality(
      reply({ ...TYMNA_AND_THRASIOS, size: 93 }),
      CARD_DATA,
      CHECK
    );

    expect(verdict).toEqual(
      expect.objectContaining({
        corrections: [
          added("Plains", 2),
          added("Swamp", 2),
          added("Forest", 1),
        ],
      })
    );
  });

  it("splits added basics by the source targets the commanders and the spells set", () => {
    const { tymna, thrasios } = GENERATED_DECK_CARDS;
    const wrathOfGod = {
      id: "wrath-of-god",
      cmc: 4,
      name: "Wrath of God",
      mana_cost: "{2}{W}{W}",
      type_line: "Sorcery",
      color_identity: ["W"],
      legalities: { commander: "legal" },
    };
    const cardData = buildScryfallNameIndex([
      ...ALL_GENERATED_DECK_CARDS,
      { ...tymna, mana_cost: "{1}{W}{B}" },
      { ...thrasios, mana_cost: "{G}{U}" },
      wrathOfGod,
    ]);

    const verdict = checkGeneratedDeckLegality(
      reply({
        ...TYMNA_AND_THRASIOS,
        entries: [["Wrath of God", 1]],
        size: 21,
      }),
      cardData,
      CHECK
    );

    // Targets: white 26 ({2}{W}{W}), blue and green 20 and black 19 (gold
    // commanders, one extra source each). Twenty Islands already serve blue;
    // the 77 basics leave every colour three sources over its target.
    expect(verdict).toEqual(
      expect.objectContaining({
        corrections: [
          added("Plains", 29),
          added("Island", 3),
          added("Swamp", 22),
          added("Forest", 23),
        ],
      })
    );
  });

  it("fills a colourless commander's list with Wastes", () => {
    const kozilek = {
      id: "kozilek",
      cmc: 10,
      name: "Kozilek, the Great Distortion",
      type_line: "Legendary Creature — Eldrazi",
      color_identity: [],
      legalities: { commander: "legal" },
    };
    const verdict = checkGeneratedDeckLegality(
      {
        commander: kozilek.name,
        partner: null,
        cards: [{ name: "Sol Ring", quantity: 1, category: "ramp" }],
      },
      buildScryfallNameIndex([...ALL_GENERATED_DECK_CARDS, kozilek]),
      CHECK
    );

    expect(verdict).toEqual(
      expect.objectContaining({ corrections: [added("Wastes", 98)] })
    );
  });

  describe("with Snow-Covered basics", () => {
    const snowIsland = {
      id: "snow-covered-island",
      cmc: 0,
      name: "Snow-Covered Island",
      type_line: "Basic Snow Land — Island",
      color_identity: ["U"],
      legalities: { commander: "legal" },
    };
    const cardData = buildScryfallNameIndex([
      ...ALL_GENERATED_DECK_CARDS,
      snowIsland,
    ]);

    it("keeps a stack of them as basic lands", () => {
      const modelReply = reply({ ...TALRAND, basic: snowIsland.name });

      expect(checkGeneratedDeckLegality(modelReply, cardData, CHECK)).toEqual({
        status: "accepted",
        deck: modelReply,
        corrections: [],
      });
    });

    it("trims them when the list is too long", () => {
      const modelReply = reply({
        ...TALRAND,
        basic: snowIsland.name,
        entries: [["Sol Ring", 1]],
        size: 100,
      });

      expect(checkGeneratedDeckLegality(modelReply, cardData, CHECK)).toEqual(
        expect.objectContaining({
          status: "accepted",
          corrections: [removed(snowIsland.name, 1, "over_size")],
        })
      );
    });
  });

  // CR 903.5e: a rulebreaker commander changes how its deck is built;
  // CR 113.6n: never a card's legality. Commanders recorded from Scryfall.
  describe("under a rulebreaker commander", () => {
    const { seluma, whtz } = RECORDED_RULEBREAKER_CARDS;
    /** Fallen Angel, a mono-black Angel ({3}{B}{B}). */
    const fallenAngel = aScryfallCard({
      id: "00000000-0000-4000-8000-0000000000a1",
      oracle_id: "00000000-0000-4000-8000-0000000000a2",
      name: "Fallen Angel",
      cmc: 5,
      type_line: "Creature — Angel",
      color_identity: ["B"],
      legalities: { commander: "legal" },
    });
    /** Taurean Mauler, a mono-red Shapeshifter with changeling ({2}{R}{R}). */
    const taureanMauler = aScryfallCard({
      id: "00000000-0000-4000-8000-0000000000a3",
      oracle_id: "00000000-0000-4000-8000-0000000000a4",
      name: "Taurean Mauler",
      cmc: 4,
      type_line: "Creature — Shapeshifter",
      oracle_text:
        "Changeling (This card is every creature type.)\nWhenever an opponent casts a spell, you may put a +1/+1 counter on Taurean Mauler.",
      color_identity: ["R"],
      legalities: { commander: "legal" },
    });
    const cardData = buildScryfallNameIndex([
      ...ALL_GENERATED_DECK_CARDS,
      asScryfallCard(seluma),
      asScryfallCard(whtz),
      fallenAngel,
      taureanMauler,
    ]);

    it("keeps an off-colour changeling in a Seluma deck: it is every creature type, an Angel included (CR 702.73a)", () => {
      const modelReply = reply({
        commander: seluma.name,
        basic: "Plains",
        entries: [[taureanMauler.name, 1]],
      });

      expect(checkGeneratedDeckLegality(modelReply, cardData, CHECK)).toEqual({
        status: "accepted",
        deck: modelReply,
        corrections: [],
      });
    });

    it("keeps an off-colour Angel and an off-colour basic in a Seluma deck", () => {
      const modelReply = reply({
        commander: seluma.name,
        basic: "Island",
        entries: [[fallenAngel.name, 1]],
      });

      expect(checkGeneratedDeckLegality(modelReply, cardData, CHECK)).toEqual({
        status: "accepted",
        deck: modelReply,
        corrections: [],
      });
    });

    it("still removes a banned Angel from a Seluma deck (CR 113.6n)", () => {
      const bannedAngel = {
        ...fallenAngel,
        legalities: { commander: "banned" },
      };
      const modelReply = reply({
        commander: seluma.name,
        basic: "Plains",
        entries: [[bannedAngel.name, 1]],
      });

      expect(
        checkGeneratedDeckLegality(
          modelReply,
          buildScryfallNameIndex([
            asScryfallCard(seluma),
            bannedAngel,
            ...ALL_GENERATED_DECK_CARDS,
          ]),
          CHECK
        )
      ).toEqual(
        expect.objectContaining({
          corrections: [
            removed("Fallen Angel", 1, "banned"),
            added("Plains", 1),
          ],
        })
      );
    });

    it("keeps a Whtz list of 150 cards whole: the deck has no maximum size", () => {
      const modelReply = reply({
        commander: whtz.name,
        basic: "Island",
        entries: [
          ["Sol Ring", 1],
          ["Plains", 74],
        ],
        size: 149,
      });

      expect(checkGeneratedDeckLegality(modelReply, cardData, CHECK)).toEqual({
        status: "accepted",
        deck: modelReply,
        corrections: [],
      });
    });

    // CR 903.5b caps no basic land; the 99 was the room of a 100-card deck,
    // which Whtz's "no maximum deck size" lifts (CR 903.5e).
    it("keeps 120 Islands in a Whtz list: a basic land has no copy cap there", () => {
      const modelReply = reply({
        commander: whtz.name,
        basic: "Island",
        entries: [["Plains", 79]],
        size: 199,
      });

      expect(checkGeneratedDeckLegality(modelReply, cardData, CHECK)).toEqual({
        status: "accepted",
        deck: modelReply,
        corrections: [],
      });
    });

    it("still fills a short Whtz list to 100 cards", () => {
      const verdict = checkGeneratedDeckLegality(
        reply({ commander: whtz.name, basic: "Island", size: 90 }),
        cardData,
        CHECK
      );

      expect(copies(acceptedDeck(verdict))).toBe(99);
    });
  });

  describe("under the requested bracket's Game Changer limit", () => {
    const cardData = buildScryfallNameIndex([
      ...ALL_GENERATED_DECK_CARDS,
      ...BLUE_GAME_CHANGERS,
      MYSTIC_REMORA,
      GRAND_ARBITER_AUGUSTIN_IV,
    ]);

    it("removes the Game Changers a Bracket 2 deck cannot hold and refills with basics", () => {
      const verdict = checkGeneratedDeckLegality(
        reply({
          ...TALRAND,
          entries: [
            ["Rhystic Study", 1],
            ["Mystic Remora", 1],
            ["Cyclonic Rift", 1],
          ],
        }),
        cardData,
        { ...CHECK, bracket: 2 }
      );

      expect(verdict).toEqual({
        status: "accepted",
        deck: {
          commander: "Talrand, Sky Summoner",
          partner: null,
          cards: [
            { name: "Mystic Remora", quantity: 1, category: "other" },
            { name: "Island", quantity: 98, category: "land" },
          ],
        },
        corrections: [
          overGameChangerLimit("Rhystic Study", 2, 0),
          overGameChangerLimit("Cyclonic Rift", 2, 0),
          added("Island", 2),
        ],
      });
    });

    it("keeps the first three Game Changers of a Bracket 3 list", () => {
      const modelReply = reply({
        ...TALRAND,
        entries: BLUE_GAME_CHANGERS.map(({ name }) => [name, 1]),
      });

      const verdict = checkGeneratedDeckLegality(modelReply, cardData, {
        ...CHECK,
        bracket: 3,
      });

      expect(verdict).toEqual(
        expect.objectContaining({
          corrections: [
            overGameChangerLimit("Fierce Guardianship", 3, 3),
            overGameChangerLimit("Thassa's Oracle", 3, 3),
            added("Island", 2),
          ],
        })
      );
      expect(acceptedDeck(verdict).cards.map(({ name }) => name)).toEqual([
        "Rhystic Study",
        "Cyclonic Rift",
        "Force of Will",
        "Island",
      ]);
      // The same list always gives the same result.
      expect(
        checkGeneratedDeckLegality(modelReply, cardData, {
          ...CHECK,
          bracket: 3,
        })
      ).toEqual(verdict);
    });

    it("a Game Changer commander counts toward the limit and is never removed", () => {
      const verdict = checkGeneratedDeckLegality(
        reply({
          commander: GRAND_ARBITER_AUGUSTIN_IV.name,
          basic: "Island",
          entries: [
            ["Rhystic Study", 1],
            ["Cyclonic Rift", 1],
            ["Force of Will", 1],
          ],
        }),
        cardData,
        { ...CHECK, bracket: 3 }
      );

      expect(verdict).toEqual(
        expect.objectContaining({
          deck: expect.objectContaining({
            commander: "Grand Arbiter Augustin IV",
          }),
          corrections: [
            overGameChangerLimit("Force of Will", 3, 3),
            // The basic goes to white, the colour with the fewest sources.
            added("Plains", 1),
          ],
        })
      );
    });

    it("removes every Game Changer from a Bracket 1 list: a thematic exception is the player's to claim", () => {
      const verdict = checkGeneratedDeckLegality(
        reply({ ...TALRAND, entries: [["Force of Will", 1]] }),
        cardData,
        { ...CHECK, bracket: 1 }
      );

      expect(verdict).toEqual(
        expect.objectContaining({
          corrections: [
            overGameChangerLimit("Force of Will", 1, 0),
            added("Island", 1),
          ],
        })
      );
    });

    it.each([4, 5] as const)(
      "removes no Game Changer from a Bracket %i list",
      (bracket) => {
        const modelReply = reply({
          ...TALRAND,
          entries: BLUE_GAME_CHANGERS.map(({ name }) => [name, 1]),
        });

        expect(
          checkGeneratedDeckLegality(modelReply, cardData, {
            ...CHECK,
            bracket,
          })
        ).toEqual({ status: "accepted", deck: modelReply, corrections: [] });
      }
    );

    it("removes permanent fast mana from a Bracket 3 list", () => {
      const vault = aScryfallCard({
        name: "Mana Vault",
        game_changer: true,
        legalities: { commander: "legal" },
      });

      const verdict = checkGeneratedDeckLegality(
        reply({ ...TALRAND, entries: [["Mana Vault", 1]] }),
        buildScryfallNameIndex([...ALL_GENERATED_DECK_CARDS, vault]),
        { ...CHECK, bracket: 3 }
      );

      expect(verdict).toEqual(
        expect.objectContaining({
          corrections: [
            {
              action: "removed",
              name: "Mana Vault",
              quantity: 1,
              reason: "permanent_fast_mana",
              bracket: 3,
              limit: 0,
            },
            added("Island", 1),
          ],
        })
      );
    });

    it("counts a Game Changer listed twice once, after removing its extra copy", () => {
      const verdict = checkGeneratedDeckLegality(
        reply({
          ...TALRAND,
          entries: [
            ["Rhystic Study", 2],
            ["Cyclonic Rift", 1],
            ["Force of Will", 1],
            ["Fierce Guardianship", 1],
          ],
        }),
        cardData,
        { ...CHECK, bracket: 3 }
      );

      expect(verdict).toEqual(
        expect.objectContaining({
          corrections: [
            removed("Rhystic Study", 1, "extra_copies"),
            overGameChangerLimit("Fierce Guardianship", 3, 3),
            added("Island", 2),
          ],
        })
      );
    });
  });
});

/** A recorded rulebreaker as Scryfall's collection endpoint returns it. */
function asScryfallCard(card: RecordedRulebreakerCard): ScryfallCard {
  return aScryfallCard({
    ...card,
    color_identity: [...card.color_identity],
    legalities: { ...card.legalities },
  });
}
