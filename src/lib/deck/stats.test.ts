import { describe, it, expect } from "vitest";
import { computeDeckStats } from "@/lib/deck/stats";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";

function makeDeckCard(overrides: Partial<DeckCard> = {}): DeckCard {
  return aDeckCard({
    id: "test-id",
    name: "Test Card",
    manaCost: "{2}{G}",
    cmc: 3,
    typeLine: "Creature — Elf",
    colorIdentity: ["G"],
    price: 1.0,
    category: "creature",
    ...overrides,
  });
}

function makeCommander(): DeckCard {
  return makeDeckCard({
    id: "commander-id",
    name: "Test Commander",
    category: "commander",
    cmc: 4,
    typeLine: "Legendary Creature — Human Wizard",
    colorIdentity: ["G", "U"],
    zone: "main",
  });
}

function emptyDeck(): Deck {
  return aDeck({ commander: makeCommander(), targetBracket: 2 });
}

describe("computeDeckStats", () => {
  it("counts commander in totalCards", () => {
    const deck = emptyDeck();
    const stats = computeDeckStats(deck);
    expect(stats.totalCards).toBe(1); // just commander
  });

  it("counts main deck cards", () => {
    const deck = emptyDeck();
    deck.cards = [
      makeDeckCard({ id: "c1", name: "Card A", category: "creature", zone: "main" }),
      makeDeckCard({ id: "c2", name: "Card B", category: "land", cmc: 0, quantity: 1, zone: "main" }),
    ];
    const stats = computeDeckStats(deck);
    expect(stats.totalCards).toBe(3); // commander + 2 cards
  });

  it("does NOT count maybeboard cards in totalCards", () => {
    const deck = emptyDeck();
    deck.cards = [
      makeDeckCard({ id: "c1", name: "Card A", category: "creature", zone: "main" }),
    ];
    deck.maybeboard = [
      makeDeckCard({ id: "m1", name: "Maybe Card", category: "creature", zone: "maybeboard" }),
      makeDeckCard({ id: "m2", name: "Maybe Land", category: "land", cmc: 0, zone: "maybeboard" }),
    ];
    const stats = computeDeckStats(deck);
    // Should be 2 (commander + Card A), NOT 4
    expect(stats.totalCards).toBe(2);
  });

  it("does NOT count maybeboard cards in creature count", () => {
    const deck = emptyDeck();
    deck.cards = [
      makeDeckCard({ id: "c1", name: "Deck Creature", category: "creature", zone: "main" }),
    ];
    deck.maybeboard = [
      makeDeckCard({ id: "m1", name: "Maybe Creature", category: "creature", zone: "maybeboard" }),
    ];
    const stats = computeDeckStats(deck);
    // Only the deck creature (maybeboard creature excluded)
    expect(stats.creatures).toBe(1);
  });

  it("does NOT count maybeboard cards in totalPrice", () => {
    const deck = emptyDeck();
    deck.cards = [
      makeDeckCard({ id: "c1", name: "Deck Card", price: 10, category: "creature", zone: "main" }),
    ];
    deck.maybeboard = [
      makeDeckCard({ id: "m1", name: "Maybe Card", price: 50, category: "creature", zone: "maybeboard" }),
    ];
    const stats = computeDeckStats(deck);
    // Commander (1.0) + Deck Card (10.0) = 11.0; Maybe Card (50.0) excluded
    expect(stats.totalPrice).toBe(11.0);
  });

  it("does NOT count maybeboard lands in lands count", () => {
    const deck = emptyDeck();
    deck.cards = [
      makeDeckCard({ id: "l1", name: "Forest", typeLine: "Basic Land — Forest", category: "land", cmc: 0, colorIdentity: ["G"], zone: "main" }),
    ];
    deck.maybeboard = [
      makeDeckCard({ id: "ml1", name: "Maybe Forest", typeLine: "Basic Land — Forest", category: "land", cmc: 0, colorIdentity: ["G"], zone: "maybeboard" }),
    ];
    const stats = computeDeckStats(deck);
    expect(stats.lands).toBe(1);
  });

  it("does NOT count maybeboard Game Changers", () => {
    const deck = emptyDeck();
    deck.cards = [];
    deck.maybeboard = [
      makeDeckCard({ id: "m1", name: "Maybe GC", category: "creature", isGameChanger: true, zone: "maybeboard" }),
    ];
    const stats = computeDeckStats(deck);
    expect(stats.gameChangersCount).toBe(0);
    expect(stats.gameChangersList).toHaveLength(0);
  });

  it("does NOT include maybeboard banned cards in violations", () => {
    const deck = emptyDeck();
    deck.maybeboard = [
      makeDeckCard({ id: "m1", name: "Banned Maybe", category: "creature", isBanned: true, zone: "maybeboard" }),
    ];
    const stats = computeDeckStats(deck);
    expect(stats.bannedCards).not.toContain("Banned Maybe");
  });

  it("computes avgCmc correctly for main cards only", () => {
    const deck = emptyDeck();
    deck.cards = [
      makeDeckCard({ id: "c1", name: "Cheap Card", cmc: 1, category: "creature", zone: "main" }),
      makeDeckCard({ id: "c2", name: "Expensive Card", cmc: 5, category: "creature", zone: "main" }),
    ];
    const stats = computeDeckStats(deck);
    expect(stats.avgCmc).toBe(3); // (1+5)/2
  });

  it("avgCmc is 0 when deck has only lands and commander", () => {
    const deck = emptyDeck();
    deck.cards = [
      makeDeckCard({ id: "l1", name: "Forest", category: "land", cmc: 0, zone: "main" }),
    ];
    const stats = computeDeckStats(deck);
    // No non-land main cards → avgCmc = 0
    expect(stats.avgCmc).toBe(0);
  });

  it("includes commander Game Changers in count", () => {
    const deck = emptyDeck();
    deck.commander = makeDeckCard({ id: "cmd", name: "GC Commander", category: "commander", isGameChanger: true, zone: "main" });
    deck.cards = [];
    const stats = computeDeckStats(deck);
    expect(stats.gameChangersCount).toBe(1);
    expect(stats.gameChangersList).toContain("GC Commander");
  });

  it("counts board wipes separately from removal", () => {
    const deck = emptyDeck();
    deck.cards = [
      makeDeckCard({ id: "r1", name: "Path to Exile", category: "removal", zone: "main" }),
      makeDeckCard({ id: "r2", name: "Swords to Plowshares", category: "removal", zone: "main" }),
      makeDeckCard({ id: "w1", name: "Wrath of God", category: "boardWipe", zone: "main" }),
    ];
    const stats = computeDeckStats(deck);
    expect(stats.removal).toBe(2);
    expect(stats.boardWipes).toBe(1);
  });

  it("tracks overBudgetCards when budget is set", () => {
    const deck = { ...emptyDeck(), budget: 5 };
    deck.cards = [
      makeDeckCard({ id: "c1", name: "Cheap Card", price: 1.0, zone: "main" }),
      makeDeckCard({ id: "c2", name: "Expensive Card", price: 50.0, zone: "main" }),
    ];
    const stats = computeDeckStats(deck);
    expect(stats.overBudgetCards).toContain("Expensive Card");
    expect(stats.overBudgetCards).not.toContain("Cheap Card");
  });

  it("overBudgetCards is empty when no budget set", () => {
    const deck = emptyDeck();
    deck.cards = [
      makeDeckCard({ id: "c1", name: "Expensive", price: 500, zone: "main" }),
    ];
    const stats = computeDeckStats(deck);
    expect(stats.overBudgetCards).toHaveLength(0);
  });

  it("detects color identity violations", () => {
    const deck = emptyDeck();
    // Commander is G+U; add a Red card
    deck.cards = [
      makeDeckCard({ id: "c1", name: "Lightning Bolt", colorIdentity: ["R"], zone: "main" }),
    ];
    const stats = computeDeckStats(deck);
    expect(stats.colorIdentityViolations).toContain("Lightning Bolt");
  });

  it("no color identity violations when all cards match", () => {
    const deck = emptyDeck();
    deck.cards = [
      makeDeckCard({ id: "c1", name: "Simic Card", colorIdentity: ["G", "U"], zone: "main" }),
      makeDeckCard({ id: "c2", name: "Colorless Artifact", colorIdentity: [], zone: "main" }),
    ];
    const stats = computeDeckStats(deck);
    expect(stats.colorIdentityViolations).toHaveLength(0);
  });

  it("reports Arcane Signet as unable to work under a colorless commander", () => {
    const deck = emptyDeck();
    deck.commander = makeDeckCard({
      id: "karn",
      name: "Karn, Silver Golem",
      manaCost: "{5}",
      category: "commander",
      typeLine: "Legendary Artifact Creature — Golem",
      oracleText:
        "Whenever Karn blocks or becomes blocked, it gets -4/+4 until end of turn.\n{1}: Target noncreature artifact becomes an artifact creature with power and toughness each equal to its mana value until end of turn.",
      colorIdentity: [],
    });
    deck.cards = [
      makeDeckCard({
        id: "signet",
        name: "Arcane Signet",
        manaCost: "{2}",
        category: "ramp",
        typeLine: "Artifact",
        oracleText: "{T}: Add one mana of any color in your commander's color identity.",
        colorIdentity: [],
      }),
    ];

    expect(computeDeckStats(deck).commanderRuleIssues).toEqual([
      {
        cardId: "signet",
        cardName: "Arcane Signet",
        rule: "colorless-identity-mana",
      },
    ]);
  });

  it("counts ramp and draw separately", () => {
    const deck = emptyDeck();
    deck.cards = [
      makeDeckCard({ id: "r1", name: "Sol Ring", category: "ramp", zone: "main" }),
      makeDeckCard({ id: "r2", name: "Cultivate", category: "ramp", zone: "main" }),
      makeDeckCard({ id: "d1", name: "Rhystic Study", category: "draw", zone: "main" }),
    ];
    const stats = computeDeckStats(deck);
    expect(stats.ramp).toBe(2);
    expect(stats.draw).toBe(1);
  });

  it("handles deck with partner commander", () => {
    const deck = emptyDeck();
    deck.partner = makeDeckCard({ id: "partner-id", name: "Partner Card", category: "commander", colorIdentity: ["R"], zone: "main" });
    deck.cards = [
      makeDeckCard({ id: "c1", name: "Red Card", colorIdentity: ["R"], zone: "main" }),
    ];
    const stats = computeDeckStats(deck);
    // Partner's R color identity included → no violation
    expect(stats.colorIdentityViolations).not.toContain("Red Card");
    // totalCards = commander + partner + 1 card
    expect(stats.totalCards).toBe(3);
  });

  it("builds mana curve capped at 7", () => {
    const deck = emptyDeck();
    deck.cards = [
      makeDeckCard({ id: "c1", name: "High CMC", cmc: 10, category: "creature", zone: "main" }),
      makeDeckCard({ id: "c2", name: "Normal CMC", cmc: 3, category: "creature", zone: "main" }),
    ];
    const stats = computeDeckStats(deck);
    // 10 cmc gets capped to 7
    expect(stats.manaCurve[7]).toBeGreaterThanOrEqual(1);
    expect(stats.manaCurve[3]).toBeDefined();
    // No entry for 10
    expect(stats.manaCurve[10]).toBeUndefined();
  });
});

describe("computeDeckStats warning lists (I-03 slice 5)", () => {
  const banned = [
    aDeckCard({ id: "b-mana-crypt", name: "Mana Crypt", isBanned: true }),
    aDeckCard({
      id: "b-dockside",
      name: "Dockside Extortionist",
      isBanned: true,
    }),
  ];

  it("lists the banned cards in the same order whatever the order of the deck's rows", () => {
    const deckOrder = aDeck({ cards: [...banned] });
    const reordered = aDeck({ cards: banned.toReversed() });

    expect(computeDeckStats(reordered).bannedCards).toEqual(
      computeDeckStats(deckOrder).bannedCards
    );
    expect(computeDeckStats(deckOrder).bannedCards).toEqual([
      "Dockside Extortionist",
      "Mana Crypt",
    ]);
  });

  it("lists the Game Changers in the same order whatever the order of the deck's rows", () => {
    const gameChangers = [
      aDeckCard({
        id: "g-rhystic",
        name: "Rhystic Study",
        isGameChanger: true,
      }),
      aDeckCard({
        id: "g-cyclonic",
        name: "Cyclonic Rift",
        isGameChanger: true,
      }),
    ];
    const deckOrder = aDeck({ cards: [...gameChangers] });
    const reordered = aDeck({ cards: gameChangers.toReversed() });

    expect(computeDeckStats(reordered).gameChangersList).toEqual(
      computeDeckStats(deckOrder).gameChangersList
    );
    expect(computeDeckStats(deckOrder).gameChangersList).toEqual([
      "Cyclonic Rift",
      "Rhystic Study",
    ]);
  });

  it("lists the over-budget cards in the same order whatever the order of the deck's rows", () => {
    const expensive = [
      aDeckCard({ id: "p-gaea", name: "Gaea's Cradle", price: 900 }),
      aDeckCard({ id: "p-ancient", name: "Ancient Tomb", price: 60 }),
    ];
    const deckOrder = aDeck({ budget: 50, cards: [...expensive] });
    const reordered = aDeck({ budget: 50, cards: expensive.toReversed() });

    expect(computeDeckStats(reordered).overBudgetCards).toEqual(
      computeDeckStats(deckOrder).overBudgetCards
    );
    expect(computeDeckStats(deckOrder).overBudgetCards).toEqual([
      "Ancient Tomb",
      "Gaea's Cradle",
    ]);
  });

  describe("the inputs of the builder's dismissed banned alert", () => {
    // The builder keys the dismissal on these three lists (`banlistAlertKey`).
    function alertInputs(deck: Deck) {
      const stats = computeDeckStats(deck);
      return {
        banned: stats.bannedCards,
        offIdentity: stats.colorIdentityViolations,
        ruleIssues: stats.commanderRuleIssues.map((issue) => issue.cardId),
      };
    }

    const commander = aDeckCard({
      id: "cmd",
      name: "Atraxa, Praetors' Voice",
      category: "commander",
      colorIdentity: ["W", "U", "B", "G"],
    });
    const filler = aDeckCard({
      id: "f-sol",
      name: "Sol Ring",
      category: "ramp",
    });
    const offIdentity = aDeckCard({
      id: "o-bolt",
      name: "Lightning Bolt",
      colorIdentity: ["R"],
    });

    it("stay the same when the player reorders the cards and moves a banned one to another category", () => {
      const before = aDeck({
        commander,
        cards: [banned[0], filler, offIdentity, banned[1]],
      });
      const after = aDeck({
        commander,
        cards: [
          offIdentity,
          { ...banned[1], category: "ramp" },
          filler,
          banned[0],
        ],
      });

      expect(alertInputs(after)).toEqual(alertInputs(before));
    });

    it("change when a card becomes banned, so the alert opens again", () => {
      const before = aDeck({ commander, cards: [...banned, filler] });
      const after = aDeck({
        commander,
        cards: [...banned, { ...filler, isBanned: true }],
      });

      expect(alertInputs(after).banned).not.toEqual(alertInputs(before).banned);
    });
  });
});
