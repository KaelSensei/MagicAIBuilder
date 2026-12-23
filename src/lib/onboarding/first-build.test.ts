/**
 * The first deck checklist's items, read from facts (I-39 functional requirements 5.1 to 5.3).
 * Solitary: a pure policy, over the real format, size and problem rules.
 */
import { describe, expect, it } from "vitest";
import type { DeckFormat } from "@/lib/deck/formats";
import type {
  DeckLegalityCheck,
  DeckProblemReport,
} from "@/lib/deck/legality-report";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import {
  deckLegalityState,
  firstBuildItems,
  nextToDo,
  type FirstBuildFacts,
} from "./first-build";

/** A deck of `copies` Forests in the main deck, with or without a commander. */
function deckOf(format: DeckFormat, copies: number, hasCommander = false) {
  return aDeck({
    format,
    commander: hasCommander ? aDeckCard({ name: "Talrand" }) : null,
    cards: [aDeckCard({ name: "Forest", quantity: copies, zone: "main" })],
  });
}

function itemsOf(facts: Partial<FirstBuildFacts>) {
  return firstBuildItems({
    deck: deckOf("commander", 1),
    legality: "clean",
    handDrawn: false,
    save: "browser",
    ...facts,
  });
}

/** The ids of the items done, in order. */
function doneIds(facts: Partial<FirstBuildFacts>) {
  return itemsOf(facts)
    .filter((item) => item.done)
    .map((item) => item.id);
}

function cardsItem(facts: Partial<FirstBuildFacts>) {
  return itemsOf(facts).find((item) => item.id === "cards");
}

describe("firstBuildItems", () => {
  it.each(["commander", "brawl", "oathbreaker"] as const)(
    "asks a %s deck for its commander first",
    (format) => {
      expect(
        itemsOf({ deck: deckOf(format, 1) }).map((item) => item.id)
      ).toEqual(["commander", "cards", "legality", "hand", "saved"]);
    }
  );

  // CR 903.3 gives a commander to the Commander variants only.
  it.each(["modern", "pauper", "standard"] as const)(
    "asks a %s deck for no commander",
    (format) => {
      expect(
        itemsOf({ deck: deckOf(format, 1) }).map((item) => item.id)
      ).toEqual(["cards", "legality", "hand", "saved"]);
    }
  );

  it("ticks the commander once the deck has one", () => {
    expect(
      doneIds({ deck: deckOf("commander", 1), legality: "problems" })
    ).toEqual([]);
    expect(
      doneIds({ deck: deckOf("commander", 1, true), legality: "problems" })
    ).toEqual(["commander"]);
  });

  // CR 903.5a: exactly 100, the commander included. CR 100.2a: 60 or more.
  it.each([
    { format: "commander", copies: 98, commander: true, size: "short" },
    { format: "commander", copies: 99, commander: true, size: "legal" },
    { format: "commander", copies: 100, commander: true, size: "over" },
    { format: "modern", copies: 59, commander: false, size: "short" },
    { format: "modern", copies: 60, commander: false, size: "legal" },
    { format: "modern", copies: 75, commander: false, size: "legal" },
  ] as const)(
    "reads $copies cards in the main deck of a $format deck as $size",
    ({ format, copies, commander, size }) => {
      expect(
        cardsItem({ deck: deckOf(format, copies, commander) })
      ).toMatchObject({
        size,
        done: size === "legal",
        count: copies + (commander ? 1 : 0),
      });
    }
  );

  it.each([
    { legality: "clean", done: true },
    { legality: "problems", done: false },
    { legality: "checking", done: false },
    { legality: "unchecked", done: false },
  ] as const)("reads a $legality legality as done: $done", (row) => {
    expect(doneIds({ legality: row.legality }).includes("legality")).toBe(
      row.done
    );
  });

  it("ticks the hand once one was dealt", () => {
    expect(doneIds({ handDrawn: false })).not.toContain("hand");
    expect(doneIds({ handDrawn: true })).toContain("hand");
  });

  it.each([
    { save: "account", done: true },
    { save: "saving", done: false },
    { save: "browser", done: false },
  ] as const)("reads a deck kept in $save as saved: $done", (row) => {
    expect(doneIds({ save: row.save }).includes("saved")).toBe(row.done);
  });
});

describe("nextToDo", () => {
  /** A deck with nothing left to do, but for `facts`. */
  function nextOf(facts: Partial<FirstBuildFacts>) {
    return nextToDo(
      itemsOf({
        deck: deckOf("commander", 99, true),
        handDrawn: true,
        save: "account",
        ...facts,
      })
    );
  }

  it("is the first line not done", () => {
    expect(nextOf({ deck: deckOf("commander", 1), handDrawn: false })?.id).toBe(
      "commander"
    );
    expect(nextOf({ legality: "problems", handDrawn: false })?.id).toBe(
      "legality"
    );
  });

  it("passes over what the app is doing by itself", () => {
    expect(nextOf({ legality: "checking", handDrawn: false })?.id).toBe("hand");
    expect(nextOf({ legality: "unchecked", save: "saving" })?.id).toBe(
      "legality"
    );
  });

  it("names it when nothing is left to the player", () => {
    expect(nextOf({ legality: "checking" })?.id).toBe("legality");
    expect(nextOf({ save: "saving" })?.id).toBe("saved");
  });

  it("is nothing once everything is done", () => {
    expect(nextOf({})).toBeNull();
  });
});

const NO_PROBLEM: DeckProblemReport = {
  illegalCards: [],
  alert: {
    bannedCards: [],
    colorIdentityViolations: [],
    commanderRuleIssues: [],
  },
};

const CHECKED: DeckLegalityCheck = {
  status: "checked",
  verdict: { kind: "unsupported_format", format: "homebrew" },
};

describe("deckLegalityState", () => {
  it.each([
    { check: { status: "off" }, state: "clean" },
    { check: CHECKED, state: "clean" },
    { check: { status: "checking", previous: null }, state: "checking" },
    { check: { status: "failed" }, state: "unchecked" },
  ] as const)("reads a check that is $check.status as $state", (row) => {
    expect(
      deckLegalityState({
        check: row.check,
        report: NO_PROBLEM,
        companion: [],
      })
    ).toBe(row.state);
  });

  it.each([
    {
      name: "a card the server calls illegal",
      report: {
        ...NO_PROBLEM,
        illegalCards: [
          {
            violation: { name: "Black Lotus", reason: "banned" },
            outsideIdentity: false,
            brokenRules: [],
          },
        ],
      },
    },
    {
      name: "a banned card",
      report: {
        ...NO_PROBLEM,
        alert: { ...NO_PROBLEM.alert, bannedCards: ["Black Lotus"] },
      },
    },
    {
      name: "a card outside the commander's colours",
      report: {
        ...NO_PROBLEM,
        alert: { ...NO_PROBLEM.alert, colorIdentityViolations: ["Shock"] },
      },
    },
    {
      name: "a card that breaks a commander rule",
      report: {
        ...NO_PROBLEM,
        alert: {
          ...NO_PROBLEM.alert,
          commanderRuleIssues: [
            {
              cardId: "1",
              cardName: "Forest",
              rule: "colorless-identity-mana",
            },
          ],
        },
      },
    },
  ] satisfies readonly {
    readonly name: string;
    readonly report: DeckProblemReport;
  }[])("reads $name as a problem, while a check runs too", ({ report }) => {
    expect(
      deckLegalityState({
        check: { status: "checking", previous: null },
        report,
        companion: [],
      })
    ).toBe("problems");
  });

  // CR 702.139a: a companion needs a starting deck that meets its condition.
  it("reads a companion whose rule the deck breaks as a problem", () => {
    expect(
      deckLegalityState({
        check: { status: "off" },
        report: NO_PROBLEM,
        companion: [{ kind: "companionNoSharedType" }],
      })
    ).toBe("problems");
  });
});
