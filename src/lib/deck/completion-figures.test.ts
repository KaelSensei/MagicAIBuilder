/**
 * The average mana value and the Game Changers of a deck before and after a proposal (I-76
 * requirement 7.4), read on the proposal itself: the real engine, roles and bracket rules.
 */
import { describe, expect, it } from "vitest";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import {
  proposeCompletion,
  type CompletionCandidate,
} from "./propose-completion";
import type { Deck } from "./types";

/** An owned colourless rock: ramp, which every bracket asks for. */
function ownedRock(overrides: Partial<ScryfallCard> = {}): CompletionCandidate {
  return {
    card: aScryfallCard({
      id: "rock",
      name: "Rock",
      type_line: "Artifact",
      oracle_text: "{T}: Add {C}.",
      cmc: 1,
      legalities: { commander: "legal" },
      ...overrides,
    }),
    availability: "ownedMayBeInAnotherDeck",
  };
}

/** A commander, the lands every bracket asks for and three spells of mana value 3. */
function aPartialDeck(overrides: Partial<Deck> = {}): Deck {
  return aDeck({
    commander: aDeckCard({ id: "commander", name: "Commander", cmc: 7 }),
    cards: [
      aDeckCard({
        id: "wastes",
        name: "Wastes",
        typeLine: "Basic Land",
        category: "land",
        quantity: 40,
      }),
      aDeckCard({ id: "bear", name: "Bear", cmc: 3, quantity: 3 }),
    ],
    ...overrides,
  });
}

describe("the average mana value of the summary (7.4)", () => {
  it("is the deck's own before, and counts the proposed cards after", () => {
    const { lines, figures } = proposeCompletion({
      deck: aPartialDeck(),
      bracket: 2,
      pool: [ownedRock()],
    });

    expect(lines).toHaveLength(1);
    expect(figures.before.averageManaValue).toBe(3);
    // Three spells at 3 and one at 1: 10 / 4.
    expect(figures.after.averageManaValue).toBe(2.5);
  });
});

describe("the Game Changers of the summary (7.4)", () => {
  it("count the proposed ones after, against the limit of the target bracket", () => {
    const { figures } = proposeCompletion({
      deck: aPartialDeck(),
      bracket: 3,
      pool: [ownedRock({ game_changer: true })],
    });

    expect(figures).toMatchObject({
      before: { gameChangers: 0 },
      after: { gameChangers: 1 },
      gameChangerLimit: 3,
    });
  });

  it("have no limit at Bracket 5, and the answer's JSON says so", () => {
    const { figures } = proposeCompletion({
      deck: aPartialDeck(),
      bracket: 5,
      pool: [],
    });

    expect(figures.gameChangerLimit).toBeNull();
    expect(JSON.parse(JSON.stringify(figures))).toEqual(figures);
  });
});

describe("the figures of the summary (7.4)", () => {
  it("count the commander's and the partner's Game Changers but not the companion's", () => {
    const changer = { cmc: 7, isGameChanger: true };
    const { figures } = proposeCompletion({
      deck: aPartialDeck({
        commander: aDeckCard({ id: "a", name: "A", ...changer }),
        partner: aDeckCard({ id: "b", name: "B", ...changer }),
        companion: aDeckCard({ id: "c", name: "C", ...changer }),
      }),
      bracket: 3,
      pool: [],
    });

    // CR 903.5a: the commanders are among the deck's cards. CR 702.139a: a companion is outside it.
    expect(figures.before.gameChangers).toBe(2);
    // CR 903.6: the command zone is never drawn, so the average leaves it out.
    expect(figures.before.averageManaValue).toBe(3);
  });

  it("are the same twice when no card is proposed", () => {
    const { lines, figures } = proposeCompletion({
      deck: aPartialDeck(),
      bracket: 2,
      pool: [],
    });

    expect(lines).toEqual([]);
    expect(figures.after).toEqual({ averageManaValue: 3, gameChangers: 0 });
    expect(figures.after).toEqual(figures.before);
  });

  it("leave out the cards under consideration until one is proposed", () => {
    const considered = aDeckCard({
      id: "shortlisted",
      name: "Shortlisted",
      cmc: 9,
      isGameChanger: true,
      zone: "maybeboard",
    });
    const deck = aPartialDeck();
    const { figures } = proposeCompletion({
      deck: { ...deck, cards: [...deck.cards, considered] },
      bracket: 3,
      pool: [],
    });

    expect(figures.before).toEqual({ averageManaValue: 3, gameChangers: 0 });
  });
});
