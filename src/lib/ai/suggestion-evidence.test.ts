import { describe, expect, it } from "vitest";
import {
  attachSuggestionEvidence,
  buildSuggestionEvidence,
  suggestionLookupNames,
} from "./suggestion-evidence";
import type { ScryfallCard } from "@/lib/scryfall/types";

function card(overrides: Partial<ScryfallCard> = {}): ScryfallCard {
  return {
    id: "card-1",
    name: "Arcane Signet",
    cmc: 2,
    type_line: "Artifact",
    color_identity: [],
    legalities: { commander: "legal" },
    prices: { usd: "1.25" },
    ...overrides,
  };
}

describe("buildSuggestionEvidence", () => {
  it("combines the recommendation with verified Scryfall facts", () => {
    const evidence = buildSuggestionEvidence(
      {
        name: "Arcane Signet",
        reason: "Fixes colors while accelerating the commander.",
        category: "ramp",
      },
      card(),
      { deckColors: ["W", "U"], averageCmc: 3.4, format: "commander" }
    );

    expect(evidence).toEqual({
      role: "ramp",
      synergy: "Fixes colors while accelerating the commander.",
      manaValue: 2,
      curve: { position: "below", deckAverage: 3.4 },
      colorIdentity: [],
      colorCompatible: true,
      formatLegality: { format: "commander", legal: true },
      priceUsd: 1.25,
      verified: true,
      card: { id: "card-1", name: "Arcane Signet" },
    });
  });

  // A Duel Commander deck may play a card banned as commander only (rule 304.2), and a Vintage
  // deck one copy of a restricted card.
  it.each([
    ["brawl", "legal", true],
    ["brawl", "not_legal", false],
    ["duel", "restricted", true],
    ["duel", "banned", false],
    ["vintage", "restricted", true],
  ] as const)(
    "reads the legality of the deck's own format: %s %s",
    (format, value, legal) => {
      const evidence = buildSuggestionEvidence(
        { name: "Arcane Signet", reason: "Ramp.", category: "ramp" },
        card({ legalities: { commander: "legal", [format]: value } }),
        { deckColors: [], averageCmc: 2, format }
      );

      expect(evidence.formatLegality).toEqual({ format, legal });
    }
  );

  it("knows no legality in a format this build does not support", () => {
    const evidence = buildSuggestionEvidence(
      { name: "Arcane Signet", reason: "Ramp.", category: "ramp" },
      card(),
      { deckColors: [], averageCmc: 2, format: "canlander" }
    );

    expect(evidence.formatLegality).toBeNull();
  });

  it("flags a card outside the commander's color identity", () => {
    const evidence = buildSuggestionEvidence(
      { name: "Red Card", reason: "A finisher.", category: "winCondition" },
      card({ color_identity: ["R"] }),
      { deckColors: ["W", "U"], averageCmc: 2, format: "commander" }
    );

    expect(evidence.colorCompatible).toBe(false);
    expect(evidence.colorIdentity).toEqual(["R"]);
  });

  it("preserves unknown price and legality instead of claiming verification", () => {
    const evidence = buildSuggestionEvidence(
      { name: "Unknown Card", reason: "Useful effect.", category: "other" },
      card({ legalities: undefined, prices: undefined }),
      { deckColors: [], averageCmc: 2, format: "commander" }
    );

    expect(evidence.formatLegality).toBeNull();
    expect(evidence.priceUsd).toBeNull();
    expect(evidence.verified).toBe(true);
  });

  it("returns an explicit unverified explanation when lookup fails", () => {
    const evidence = buildSuggestionEvidence(
      { name: "Missing Card", reason: "Provider rationale.", category: "draw" },
      undefined,
      { deckColors: ["U"], averageCmc: 3, format: "commander" }
    );

    expect(evidence).toEqual(
      expect.objectContaining({
        role: "draw",
        synergy: "Provider rationale.",
        manaValue: null,
        curve: null,
        formatLegality: null,
        colorCompatible: null,
        priceUsd: null,
        verified: false,
      })
    );
  });

  it.each([
    { manaValue: 2, deckAverage: 3, position: "below" },
    { manaValue: 3, deckAverage: 3.26, position: "below" },
    { manaValue: 3, deckAverage: 3.25, position: "near" },
    { manaValue: 3, deckAverage: 3, position: "near" },
    { manaValue: 3, deckAverage: 2.75, position: "near" },
    { manaValue: 3, deckAverage: 2.74, position: "above" },
    { manaValue: 4, deckAverage: 3, position: "above" },
  ])(
    "places mana value $manaValue against a deck average of $deckAverage as $position",
    ({ manaValue, deckAverage, position }) => {
      const evidence = buildSuggestionEvidence(
        { name: "Arcane Signet", reason: "Ramp.", category: "ramp" },
        card({ cmc: manaValue }),
        { deckColors: [], averageCmc: deckAverage, format: "commander" }
      );

      expect(evidence.curve).toEqual({ position, deckAverage });
    }
  );
});

describe("suggestionLookupNames", () => {
  it("lists each suggestion before its alternatives, once per name, in the order the model gave them", () => {
    expect(
      suggestionLookupNames([
        {
          name: "Arcane Signet",
          alternatives: [{ name: "Fellwar Stone" }, { name: "Mind Stone" }],
        },
        { name: "Fellwar Stone" },
        { name: "Cultivate", alternatives: [] },
      ])
    ).toEqual(["Arcane Signet", "Fellwar Stone", "Mind Stone", "Cultivate"]);
  });

  it("asks for nothing when the model suggested nothing", () => {
    expect(suggestionLookupNames([])).toEqual([]);
  });
});

describe("attachSuggestionEvidence", () => {
  const deck = { deckColors: ["W", "U"], averageCmc: 3.4, format: "commander" };

  it("attaches evidence to a suggestion and to each alternative, which takes its parent's role", () => {
    const [suggestion] = attachSuggestionEvidence(
      [
        {
          name: "Arcane Signet",
          reason: "Accelerates the commander.",
          category: "ramp",
          priority: "high",
          alternatives: [
            {
              name: "Fellwar Stone",
              reason: "A cheaper rock.",
              dimension: "budget",
            },
          ],
        },
      ],
      [
        card(),
        card({ id: "card-2", name: "Fellwar Stone", prices: { usd: "0.75" } }),
      ],
      deck
    );

    expect(suggestion).toEqual({
      name: "Arcane Signet",
      reason: "Accelerates the commander.",
      category: "ramp",
      priority: "high",
      evidence: expect.objectContaining({
        role: "ramp",
        priceUsd: 1.25,
        verified: true,
      }),
      alternatives: [
        {
          name: "Fellwar Stone",
          reason: "A cheaper rock.",
          dimension: "budget",
          evidence: expect.objectContaining({
            role: "ramp",
            synergy: "A cheaper rock.",
            priceUsd: 0.75,
            verified: true,
          }),
        },
      ],
    });
  });

  it("finds the card whatever the letter case the model wrote its name in", () => {
    const [suggestion] = attachSuggestionEvidence(
      [{ name: "arcane SIGNET", reason: "Ramp.", category: "ramp" }],
      [card()],
      deck
    );

    expect(suggestion?.evidence.verified).toBe(true);
    expect(suggestion?.evidence.manaValue).toBe(2);
  });

  it("marks a suggestion unverified when its card was not looked up", () => {
    const [suggestion] = attachSuggestionEvidence(
      [
        {
          name: "Missing Card",
          reason: "Provider rationale.",
          category: "draw",
          alternatives: [
            { name: "Also Missing", reason: "Another rationale." },
          ],
        },
      ],
      [],
      deck
    );

    expect(suggestion?.evidence.verified).toBe(false);
    expect(suggestion?.alternatives?.[0]?.evidence.verified).toBe(false);
  });

  it("leaves a suggestion without alternatives without them", () => {
    const [suggestion] = attachSuggestionEvidence(
      [{ name: "Arcane Signet", reason: "Ramp.", category: "ramp" }],
      [card()],
      deck
    );

    expect(suggestion?.alternatives).toBeUndefined();
  });

  it("lets a rulebreaker in the command zone widen the colour fit (CR 903.5e)", () => {
    const blueLand = {
      name: "Mystic Sanctuary",
      reason: "Rebuys a spell.",
      category: "land",
    };
    const sanctuary = card({
      name: "Mystic Sanctuary",
      type_line: "Land — Island",
      cmc: 0,
      color_identity: ["U"],
    });
    const redGreen = {
      deckColors: ["R", "G"],
      averageCmc: 3,
      format: "commander",
    };

    const [plain] = attachSuggestionEvidence([blueLand], [sanctuary], {
      ...redGreen,
      commandZoneNames: ["Klothys, God of Destiny"],
    });
    const [rulebroken] = attachSuggestionEvidence([blueLand], [sanctuary], {
      ...redGreen,
      commandZoneNames: ["Grizzlegom, Hurloon Hero"],
    });

    expect(plain?.evidence.colorCompatible).toBe(false);
    expect(rulebroken?.evidence.colorCompatible).toBe(true);
  });

  it("fits an off-colour changeling to Seluma's deck: it is every creature type, an Angel included (CR 702.73a)", () => {
    const mauler = card({
      name: "Taurean Mauler",
      type_line: "Creature — Shapeshifter",
      oracle_text:
        "Changeling (This card is every creature type.)\nWhenever an opponent casts a spell, you may put a +1/+1 counter on Taurean Mauler.",
      cmc: 4,
      color_identity: ["R"],
    });

    const [suggestion] = attachSuggestionEvidence(
      [{ name: "Taurean Mauler", reason: "Grows.", category: "creature" }],
      [mauler],
      {
        deckColors: ["W", "B"],
        averageCmc: 3,
        format: "commander",
        commandZoneNames: ["Seluma, Light of Aysen"],
      }
    );

    expect(suggestion?.evidence.colorCompatible).toBe(true);
  });
});
