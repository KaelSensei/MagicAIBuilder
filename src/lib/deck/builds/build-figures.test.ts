// @vitest-environment node
/**
 * What a list of a deck is worth: its bracket estimate, its legality and its price, by the rules of
 * the main build, on the cards it plays (I-55 6.1 to 6.4).
 */
import { describe, expect, it } from "vitest";
import type { NewDeckCard } from "@/lib/deck/deck-repository-port";
import { newDeckCard } from "@/lib/deck/testing/deck-repository-contract";
import { aScryfallCard } from "@/test/builders/scryfall";
import {
  bracketEstimate,
  checkedLegality,
  legalityMarkOf,
  listedBuildsOf,
  playedDeckOf,
  priceChange,
  problemsOf,
} from "./build-figures";
import { buildCardOf, changesBetween } from "./build-rows";

const COMMANDER = newDeckCard("Atraxa, Praetors' Voice", {
  isCommander: true,
  category: "commander",
  colorIdentity: ["W", "U", "B", "G"],
});
const FOREST = newDeckCard("Forest", {
  quantity: 6,
  typeLine: "Basic Land — Forest",
  category: "land",
});
const studies = (count: number, over: Partial<NewDeckCard> = {}) =>
  ["Rhystic Study", "Cyclonic Rift", "Demonic Tutor", "Smothering Tithe"]
    .slice(0, count)
    .map((name) => newDeckCard(name, { isGameChanger: true, ...over }));
const read = (cards: readonly NewDeckCard[]) => cards.map(buildCardOf);
const estimate = (cards: readonly NewDeckCard[]) =>
  bracketEstimate(playedDeckOf(read(cards), "commander"));

describe("the bracket estimate of a list", () => {
  it("rises with the Game Changers the list plays", () => {
    expect(estimate([COMMANDER, FOREST])).toBe(1);
    expect(estimate([COMMANDER, FOREST, ...studies(1)])).toBe(3);
    expect(estimate([COMMANDER, FOREST, ...studies(4)])).toBe(4);
  });

  it.each(["sideboard", "maybeboard"])(
    "leaves the %s out, so a swap pool changes nothing (6.3)",
    (zone) => {
      expect(estimate([COMMANDER, FOREST, ...studies(4, { zone })])).toBe(1);
    }
  );

  it("reads today's Game Changers list, not the mark of the day the card was added", () => {
    const unmarked = studies(1, { isGameChanger: false });

    expect(estimate([COMMANDER, FOREST, ...unmarked])).toBe(3);
  });

  it("is none in a format without brackets", () => {
    const deck = playedDeckOf(read([FOREST]), "standard");

    expect(bracketEstimate(deck)).toBeNull();
  });
});

const READ_AT = new Date("2026-12-27T09:00:00.000Z");
const printingOf = (
  { scryfallId, name }: NewDeckCard,
  legality: "legal" | "banned"
) =>
  aScryfallCard({
    id: scryfallId,
    name,
    legalities: { commander: legality },
  });
const markOf = (
  cards: readonly NewDeckCard[],
  banned: readonly string[] = [],
  unknown: readonly string[] = []
) => {
  const deck = playedDeckOf(read(cards), "commander");
  const check = checkedLegality(
    deck,
    cards
      .filter(({ name }) => !unknown.includes(name))
      .map((card) =>
        printingOf(card, banned.includes(card.name) ? "banned" : "legal")
      ),
    READ_AT
  );
  return legalityMarkOf(check, problemsOf(deck, check));
};

describe("the legality of a list", () => {
  const CHANNEL = newDeckCard("Channel");

  it("is legal when Scryfall says so of every card", () => {
    expect(markOf([COMMANDER, FOREST])).toEqual({ kind: "legal" });
  });

  it("counts the cards the format bans", () => {
    expect(markOf([COMMANDER, FOREST, CHANNEL], ["Channel"])).toEqual({
      kind: "illegal",
      count: 1,
    });
  });

  it("counts the cards outside the colours of the list's own commander", () => {
    const red = newDeckCard("Lightning Bolt", { colorIdentity: ["R"] });

    expect(markOf([COMMANDER, red])).toEqual({ kind: "illegal", count: 1 });
  });

  it("does not read the sideboard (6.3)", () => {
    const aside = newDeckCard("Channel", { zone: "sideboard" });

    expect(markOf([COMMANDER, aside], ["Channel"])).toEqual({ kind: "legal" });
  });

  it("never calls legal a card nobody could check", () => {
    expect(markOf([COMMANDER, CHANNEL], [], ["Channel"])).toEqual({
      kind: "unverified",
      count: 1,
    });
  });

  it("says it is not known while the check runs or once it failed", () => {
    const none = { illegalCards: [], alert: emptyAlert };
    expect(
      legalityMarkOf({ status: "checking", previous: null }, none)
    ).toEqual({ kind: "checking" });
    expect(legalityMarkOf({ status: "failed" }, none)).toEqual({
      kind: "notRun",
    });
  });
});

const emptyAlert = {
  bannedCards: [],
  colorIdentityViolations: [],
  commanderRuleIssues: [],
};

describe("the price beside the main build's", () => {
  it("is the difference of the two totals, in cents", () => {
    expect(
      priceChange(
        { kind: "priced", subtotal: 100.1 },
        { kind: "partial", knownSubtotal: 80.3, unpricedCopies: 1 }
      )
    ).toBe(-19.8);
  });

  it("is unknown when one of them has no price, never counted from zero", () => {
    expect(
      priceChange(
        { kind: "priced", subtotal: 100 },
        { kind: "unpriced", unpricedCopies: 3 }
      )
    ).toBeNull();
  });
});

describe("a deck's builds in the deck list", () => {
  const MAIN = read([COMMANDER, FOREST, ...studies(1)]);
  const buildWith = (cards: readonly NewDeckCard[]) => ({
    changes: changesBetween(MAIN, read(cards)),
  });

  it("are counted with the main build, from the lowest estimate to the highest (6.5)", () => {
    expect(
      listedBuildsOf({
        main: { format: "commander", cards: MAIN },
        builds: [
          buildWith([COMMANDER, FOREST]),
          buildWith([COMMANDER, FOREST, ...studies(4)]),
        ],
      })
    ).toEqual({ count: 3, brackets: { lowest: 1, highest: 4 } });
  });

  it("have no brackets in a format without them", () => {
    expect(
      listedBuildsOf({
        main: { format: "standard", cards: MAIN },
        builds: [buildWith([FOREST])],
      })
    ).toEqual({ count: 2, brackets: null });
  });
});
