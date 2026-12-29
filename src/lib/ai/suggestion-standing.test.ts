/**
 * Whether a card the AI suggests can be added to the deck as it now stands, and every rule that
 * refuses it (I-02 slice 4, requirement 2.2).
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import type { SuggestionEvidence } from "./suggestion-evidence";
import {
  cardStanding,
  evidenceForDeck,
  judgeSuggestions,
} from "./suggestion-standing";
import type { CardSuggestion } from "./suggestion-types";

const evidence = (
  overrides: Partial<SuggestionEvidence> = {}
): SuggestionEvidence => ({
  role: "draw",
  synergy: "",
  manaValue: 1,
  curve: null,
  colorIdentity: ["U"],
  colorCompatible: true,
  formatLegality: { format: "commander", legal: true },
  priceUsd: 1,
  verified: true,
  card: { id: "opt", name: "Opt" },
  ...overrides,
});

const opt = (overrides: Partial<SuggestionEvidence> = {}) => ({
  name: "Opt",
  evidence: evidence(overrides),
});

const talrand = aDeckCard({
  id: "talrand",
  name: "Talrand, Sky Summoner",
  colorIdentity: ["U"],
});
const deck = aDeck({ commander: talrand });

/** Card data Scryfall did not send. */
const unchecked = (unknownName?: true): SuggestionEvidence => {
  const { card: _none, ...rest } = evidence({
    verified: false,
    colorIdentity: [],
    colorCompatible: null,
    formatLegality: null,
  });
  return unknownName ? { ...rest, unknownName } : rest;
};

const VALID = { status: "valid", reasons: [] };
const blockedBy = (...reasons: readonly object[]) => ({
  status: "blocked",
  reasons,
});

describe("a suggested card", () => {
  it("can be added when no rule refuses it", () => {
    expect(cardStanding(opt(), deck)).toEqual(VALID);
  });

  it("is refused when no card has its name", () => {
    expect(
      cardStanding({ name: "Optt", evidence: unchecked(true) }, deck)
    ).toEqual(blockedBy({ kind: "unknownCard" }));
  });

  it("is unverified, not refused, when Scryfall did not answer", () => {
    expect(cardStanding({ name: "Optt", evidence: unchecked() }, deck)).toEqual(
      { status: "unverified", reasons: [] }
    );
    expect(cardStanding({ name: "Optt" }, deck)).toEqual({
      status: "unverified",
      reasons: [],
    });
  });

  it.each([
    [{ reason: "banned" }, { kind: "banned", format: "commander" }],
    [{ reason: "not_legal" }, { kind: "formatLegality", format: "commander" }],
    [undefined, { kind: "formatLegality", format: "commander" }],
    [
      { reason: "preview", releasesOn: "2027-02-05" },
      { kind: "preview", format: "commander", releasesOn: "2027-02-05" },
    ],
  ] as const)("is refused by the format: %j", (legalityProblem, reason) => {
    expect(
      cardStanding(
        opt({
          formatLegality: { format: "commander", legal: false },
          legalityProblem,
        }),
        deck
      )
    ).toEqual(blockedBy(reason));
  });

  it("is not refused for its price or its Game Changer status", () => {
    expect(
      cardStanding(
        opt({
          priceUsd: 900,
          pricing: {
            source: "rule",
            limit: { maxPerCard: 5, standing: "over" },
          },
        }),
        deck
      )
    ).toEqual(VALID);
  });

  it("names every rule it breaks", () => {
    const held = aDeckCard({ name: "Opt" });
    expect(
      cardStanding(
        opt({
          colorIdentity: ["R"],
          colorCompatible: false,
          formatLegality: { format: "commander", legal: false },
          legalityProblem: { reason: "banned" },
        }),
        { ...deck, cards: [held] }
      )
    ).toEqual(
      blockedBy(
        { kind: "colorIdentity" },
        { kind: "banned", format: "commander" },
        { kind: "copyLimit", limit: 1 }
      )
    );
  });
});

describe("a card the deck already holds", () => {
  const holding = (...cards: Parameters<typeof aDeckCard>[0][]) => ({
    ...deck,
    cards: cards.map((card) => aDeckCard(card)),
  });

  it("is refused beyond the one copy of a singleton deck (CR 903.5b)", () => {
    expect(cardStanding(opt(), holding({ name: "Opt" }))).toEqual(
      blockedBy({ kind: "copyLimit", limit: 1 })
    );
  });

  it("is refused though Scryfall did not answer, however the model spells it", () => {
    expect(
      cardStanding(
        { name: "urza’s  saga", evidence: unchecked() },
        holding({ name: "Urza's Saga" })
      )
    ).toEqual(blockedBy({ kind: "copyLimit", limit: 1 }));
  });

  it("is not taken for another card the deck holds", () => {
    expect(
      cardStanding(opt(), {
        ...deck,
        cards: [aDeckCard({ id: "ponder", name: "Ponder" })],
      })
    ).toEqual(VALID);
  });

  it("is recognised by its front face", () => {
    expect(
      cardStanding(
        { name: "Delver of Secrets" },
        holding({ name: "Delver of Secrets // Insectile Aberration" })
      )
    ).toEqual(blockedBy({ kind: "copyLimit", limit: 1 }));
  });

  it("is recognised by the name of the card found, not by the model's", () => {
    expect(
      cardStanding(
        { name: "Opt!", evidence: evidence() },
        holding({ name: "Opt" })
      )
    ).toEqual(blockedBy({ kind: "copyLimit", limit: 1 }));
  });

  it.each([
    ["a basic land", { typeLine: "Basic Land — Island" }],
    [
      "a card whose text allows any number",
      { oracleText: "A deck can have any number of cards named Opt." },
    ],
  ])("can be added again when it is %s", (_what, card) => {
    expect(
      cardStanding(opt(), holding({ name: "Opt", quantity: 9, ...card }))
    ).toEqual(VALID);
  });

  it("is refused at the number its own text allows, and not before", () => {
    const nazgul = {
      name: "Nazgûl",
      evidence: evidence({ card: { id: "nazgul", name: "Nazgûl" } }),
    };
    expect(
      cardStanding(nazgul, holding({ name: "Nazgûl", quantity: 8 }))
    ).toEqual(VALID);
    expect(
      cardStanding(nazgul, holding({ name: "Nazgûl", quantity: 9 }))
    ).toEqual(blockedBy({ kind: "copyLimit", limit: 9 }));
  });

  it("can be added when it is only being considered", () => {
    expect(
      cardStanding(opt(), holding({ name: "Opt", zone: "maybeboard" }))
    ).toEqual(VALID);
  });

  it("is refused as the commander or its partner", () => {
    const partner = aDeckCard({ id: "p", name: "Opt", colorIdentity: ["U"] });
    expect(cardStanding(opt(), { ...deck, partner })).toEqual(
      blockedBy({ kind: "commandZone" })
    );
    expect(cardStanding({ name: talrand.name }, deck)).toEqual(
      blockedBy({ kind: "commandZone" })
    );
  });

  it("is not looked for when no deck is given", () => {
    expect(cardStanding(opt(), null)).toEqual(VALID);
  });
});

describe("the evidence once the deck has changed", () => {
  const red = evidence({ colorIdentity: ["R"], colorCompatible: false });
  const krenko = aDeckCard({ name: "Krenko", colorIdentity: ["R"] });

  it("follows the commander the deck has now", () => {
    expect(
      evidenceForDeck(red, { ...deck, commander: krenko }).colorCompatible
    ).toBe(true);
    expect(
      evidenceForDeck(evidence(), { ...deck, commander: krenko })
        .colorCompatible
    ).toBe(false);
    expect(
      evidenceForDeck(red, { ...deck, partner: krenko }).colorCompatible
    ).toBe(true);
  });

  it("judges no colours once the deck has no commander, or a format without that rule", () => {
    expect(
      evidenceForDeck(red, { ...deck, commander: null }).colorCompatible
    ).toBeNull();
    expect(
      evidenceForDeck(red, { ...deck, format: "modern" }).colorCompatible
    ).toBeNull();
  });

  it("keeps the server's word on the colours under a rulebreaker, whose exceptions read the whole card (CR 903.5e)", () => {
    const seluma = aDeckCard({
      name: "Seluma, Light of Aysen",
      colorIdentity: ["W", "B"],
    });
    const admitted = evidence({ colorIdentity: ["R"], colorCompatible: true });
    expect(
      evidenceForDeck(admitted, { ...deck, commander: seluma }).colorCompatible
    ).toBe(true);
  });

  it("leaves unjudged what the server left unjudged", () => {
    expect(
      evidenceForDeck(
        evidence({ colorIdentity: ["R"], colorCompatible: null }),
        deck
      ).colorCompatible
    ).toBeNull();
  });

  it("drops a legality read in the format the deck has left", () => {
    const illegal = evidence({
      formatLegality: { format: "commander", legal: false },
      legalityProblem: { reason: "banned" },
    });
    const now = evidenceForDeck(illegal, { ...deck, format: "duel" });

    expect(now.formatLegality).toBeNull();
    expect(now.legalityProblem).toBeUndefined();
    expect(evidenceForDeck(illegal, deck)).toEqual(illegal);
  });
});

describe("the suggestions of an answer", () => {
  const suggest = (
    name: string,
    facts: Partial<SuggestionEvidence> = {},
    more: Partial<CardSuggestion> = {}
  ): CardSuggestion => ({
    name,
    reason: "",
    category: "draw",
    priority: "high",
    evidence: evidence({ card: { id: name, name }, ...facts }),
    ...more,
  });
  const offColour = { colorIdentity: ["R"], colorCompatible: false };
  const alternative = (name: string, facts = {}) => ({
    name,
    reason: "",
    dimension: "budget" as const,
    evidence: evidence({ card: { id: name, name }, ...facts }),
  });
  const namesOf = (cards: readonly { readonly name: string }[]) =>
    cards.map(({ name }) => name);

  it("are told apart in the model's order, alternatives judged on their own", () => {
    const judged = judgeSuggestions(
      [
        suggest("Shock", offColour, {
          alternatives: [alternative("Opt"), alternative("Bolt", offColour)],
        }),
        suggest(
          "Ponder",
          {},
          { alternatives: [alternative("Zap", offColour)] }
        ),
        suggest("Burn", offColour),
        suggest("Preordain"),
      ],
      deck
    );

    expect(namesOf(judged.refused)).toEqual(["Shock", "Burn"]);
    expect(namesOf(judged.offered)).toEqual(["Ponder", "Preordain"]);
    expect([...judged.addable.keys()]).toEqual(["Opt", "Ponder", "Preordain"]);
    expect(judged.addable.get("Opt")).toMatchObject({
      name: "Opt",
      evidence: { card: { name: "Opt" } },
    });
  });

  it("carry the evidence the deck has now, alternatives included", () => {
    const krenko = aDeckCard({ name: "Krenko", colorIdentity: ["R"] });
    const [offered] = judgeSuggestions(
      [
        suggest("Shock", offColour, {
          alternatives: [alternative("Bolt", offColour)],
        }),
      ],
      { ...deck, commander: krenko }
    ).offered;

    expect(offered?.evidence?.colorCompatible).toBe(true);
    expect(offered?.alternatives?.[0]?.evidence?.colorCompatible).toBe(true);
  });

  it("are read as the server sent them when no deck is known", () => {
    const answer = [
      suggest("Shock", offColour),
      suggest("Opt"),
      { ...suggest("Ponder"), evidence: undefined },
    ];

    expect(judgeSuggestions(answer, null)).toMatchObject({
      refused: [answer[0]],
      offered: [answer[1], answer[2]],
    });
  });
});
