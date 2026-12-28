import { describe, expect, it } from "vitest";
import type { CardSuggestion, CardRemoval } from "@/hooks/useAISuggestions";
import {
  buildSuggestionDiff,
  filterSuggestionsByPriority,
  getSuggestionLegality,
  toggleSuggestionSelection,
  type SuggestionPriorityFilter,
} from "./suggestion-review";

const suggestion = (
  name: string,
  priority: CardSuggestion["priority"]
): CardSuggestion => ({
  name,
  priority,
  reason: `${name} reason`,
  category: "ramp",
});

const removal = (name: string): CardRemoval => ({
  name,
  reason: `${name} reason`,
});

describe("filterSuggestionsByPriority", () => {
  it("keeps only suggestions matching the selected priority", () => {
    const suggestions = [
      suggestion("A", "high"),
      suggestion("B", "low"),
      suggestion("C", "high"),
    ];
    const filter: SuggestionPriorityFilter = "high";

    expect(
      filterSuggestionsByPriority(suggestions, filter).map((item) => item.name)
    ).toEqual(["A", "C"]);
  });

  it("returns all suggestions for the all filter", () => {
    const suggestions = [suggestion("A", "high"), suggestion("B", "low")];

    expect(filterSuggestionsByPriority(suggestions, "all")).toEqual(
      suggestions
    );
  });
});

describe("buildSuggestionDiff", () => {
  it("reports only net changes against the current deck", () => {
    const diff = buildSuggestionDiff(
      ["Sol Ring", "Island"],
      ["Sol Ring", "Rhystic Study"],
      [removal("Island"), removal("Missing Card")]
    );

    expect(diff).toEqual({
      additions: ["Rhystic Study"],
      removals: ["Island"],
    });
  });

  it("deduplicates repeated selections", () => {
    expect(
      buildSuggestionDiff(
        ["Island"],
        ["Rhystic Study", "Rhystic Study"],
        [removal("Island"), removal("Island")]
      )
    ).toEqual({ additions: ["Rhystic Study"], removals: ["Island"] });
  });

  it("keeps a removal whose name carries an apostrophe", () => {
    expect(
      buildSuggestionDiff(["Urza's Saga"], [], [removal("Urza's Saga")])
    ).toEqual({ additions: [], removals: ["Urza's Saga"] });
  });

  // The model may echo a name with a typographic apostrophe, another case or
  // doubled spaces. The diff must still find the deck card, and must name it
  // as the deck spells it: the builder removes the card by exact name.
  it("matches a removal spelt differently by the model and reports the deck's spelling", () => {
    expect(
      buildSuggestionDiff(
        ["Atraxa, Praetors' Voice", "Thassa's Oracle"],
        [],
        [removal("atraxa,  praetors’ voice"), removal("Thassa’s Oracle")]
      )
    ).toEqual({
      additions: [],
      removals: ["Atraxa, Praetors' Voice", "Thassa's Oracle"],
    });
  });

  it("does not add a card the deck already holds under another spelling", () => {
    expect(buildSuggestionDiff(["Urza's Saga"], ["Urza’s Saga"], [])).toEqual({
      additions: [],
      removals: [],
    });
  });
});

describe("toggleSuggestionSelection", () => {
  it("selects an absent card without mutating the original set", () => {
    const current = new Set(["Sol Ring"]);
    const next = toggleSuggestionSelection(current, "Arcane Signet");

    expect([...next]).toEqual(["Sol Ring", "Arcane Signet"]);
    expect([...current]).toEqual(["Sol Ring"]);
  });

  it("deselects an already selected card", () => {
    expect([
      ...toggleSuggestionSelection(new Set(["Sol Ring"]), "Sol Ring"),
    ]).toEqual([]);
  });
});

describe("getSuggestionLegality", () => {
  it("blocks verified cards outside the deck color identity", () => {
    expect(
      getSuggestionLegality({
        role: "draw",
        synergy: "Draw cards",
        manaValue: 2,
        curve: { position: "below", deckAverage: 3 },
        colorIdentity: ["R"],
        colorCompatible: false,
        formatLegality: { format: "commander", legal: true },
        priceUsd: 1,
        verified: true,
      })
    ).toEqual({ status: "blocked", reasons: [{ kind: "colorIdentity" }] });
  });

  it("collects every hard legality failure", () => {
    expect(
      getSuggestionLegality({
        role: "other",
        synergy: "",
        manaValue: 1,
        curve: { position: "below", deckAverage: 3 },
        colorIdentity: ["B"],
        colorCompatible: false,
        formatLegality: { format: "commander", legal: false },
        priceUsd: null,
        verified: true,
      })
    ).toEqual({
      status: "blocked",
      reasons: [
        { kind: "colorIdentity" },
        { kind: "formatLegality", format: "commander" },
      ],
    });
  });

  it("keeps unverified and verified-valid advice actionable", () => {
    expect(getSuggestionLegality(undefined)).toEqual({
      status: "unverified",
      reasons: [],
    });
    expect(
      getSuggestionLegality({
        role: "ramp",
        synergy: "Ramp",
        manaValue: 2,
        curve: { position: "near", deckAverage: 2 },
        colorIdentity: [],
        colorCompatible: true,
        formatLegality: { format: "commander", legal: true },
        priceUsd: 1,
        verified: true,
      })
    ).toEqual({ status: "valid", reasons: [] });
    expect(
      getSuggestionLegality({
        role: "ramp",
        synergy: "Ramp",
        manaValue: 2,
        curve: { position: "near", deckAverage: 2 },
        colorIdentity: [],
        colorCompatible: true,
        formatLegality: null,
        priceUsd: 1,
        verified: true,
      })
    ).toEqual({ status: "valid", reasons: [] });
  });
});

describe("getSuggestionLegality", () => {
  it("blocks a suggestion whose name no card has", () => {
    expect(
      getSuggestionLegality({
        role: "ramp",
        synergy: "",
        manaValue: null,
        curve: null,
        colorIdentity: [],
        colorCompatible: null,
        formatLegality: null,
        priceUsd: null,
        verified: false,
        unknownName: true,
      })
    ).toEqual({ status: "blocked", reasons: [{ kind: "unknownCard" }] });
  });
});
