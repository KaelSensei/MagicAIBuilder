/**
 * What the evidence of an AI suggestion says so that the panel can name the rule that refuses it
 * (I-02 slice 4, requirement 2.2): a name no card has, a ban, a preview, and a colour identity
 * that is judged only where the rule applies.
 */
import { describe, expect, it } from "vitest";
import { aScryfallCard } from "@/test/builders/scryfall";
import {
  attachSuggestionEvidence,
  isInsideIdentity,
  suggestionLookupNames,
  type SuggestionEvidenceContext,
} from "./suggestion-evidence";

const TALRAND: SuggestionEvidenceContext = {
  deckColors: ["U"],
  averageCmc: 2,
  format: "commander",
  commandZoneNames: ["Talrand, Sky Summoner"],
};

/** The evidence of one suggestion, when Scryfall answered with `cards` and `notFound`. */
function evidenceOf(
  name: string,
  context: Partial<SuggestionEvidenceContext> = {},
  cards: Parameters<typeof attachSuggestionEvidence>[1] = []
) {
  const [suggestion] = attachSuggestionEvidence(
    [{ name, reason: "Draws.", category: "draw" }],
    cards,
    { ...TALRAND, ...context }
  );
  return suggestion?.evidence;
}

describe("a name no card has", () => {
  it("is unknown when Scryfall answers that it has no such card", () => {
    const evidence = evidenceOf("Talrand's Insight", {
      notFoundNames: ["Talrand's Insight"],
    });

    expect(evidence?.unknownName).toBe(true);
    expect(evidence?.verified).toBe(false);
  });

  it("is not called unknown when Scryfall did not answer", () => {
    expect(evidenceOf("Talrand's Insight")).not.toHaveProperty("unknownName");
  });

  it("is not called unknown when Scryfall reports only another name", () => {
    expect(
      evidenceOf("Swan Song", { notFoundNames: ["Talrand's Insight"] })
    ).not.toHaveProperty("unknownName");
  });

  it("is told of an alternative apart from its suggestion", () => {
    const [suggestion] = attachSuggestionEvidence(
      [
        {
          name: "Opt",
          reason: "Draws.",
          category: "draw",
          alternatives: [{ name: "Optt", reason: "Cheaper." }],
        },
      ],
      [aScryfallCard({ name: "Opt" })],
      { ...TALRAND, notFoundNames: ["Optt"] }
    );

    expect(suggestion?.evidence).not.toHaveProperty("unknownName");
    expect(suggestion?.alternatives?.[0]?.evidence.unknownName).toBe(true);
  });
});

describe("a card in two parts", () => {
  const delver = aScryfallCard({
    id: "delver",
    name: "Delver of Secrets // Insectile Aberration",
    color_identity: ["U"],
  });

  it.each([
    "Delver of Secrets",
    "Delver of Secrets // Insectile Aberration",
    "delver of secrets",
  ])("is found under the name the model gave it: %s", (name) => {
    expect(evidenceOf(name, {}, [delver])?.card?.name).toBe(delver.name);
  });

  it("is asked for by its front face, the only name Scryfall's collection knows", () => {
    expect(
      suggestionLookupNames([
        { name: "Delver of Secrets // Insectile Aberration" },
        { name: "Delver of Secrets" },
        { name: "Fire/Ice" },
      ])
    ).toEqual(["Delver of Secrets", "Fire/Ice", "Fire"]);
  });

  it("is unknown only when none of the names asked for is one", () => {
    expect(
      evidenceOf("Fire/Ice", { notFoundNames: ["Fire/Ice"] })
    ).not.toHaveProperty("unknownName");
    expect(
      evidenceOf("Fire/Ice", { notFoundNames: ["Fire/Ice", "Fire"] })
        ?.unknownName
    ).toBe(true);
  });
});

describe("a card the format does not take", () => {
  const TODAY = new Date("2026-12-28T10:00:00Z");
  const problemOf = (
    card: Parameters<typeof aScryfallCard>[0],
    format = "commander"
  ) =>
    evidenceOf("Card", { format, today: TODAY }, [aScryfallCard(card)])
      ?.legalityProblem;

  it("is banned", () => {
    expect(problemOf({ legalities: { commander: "banned" } })).toEqual({
      reason: "banned",
    });
    expect(
      problemOf({ legalities: { commander: "legal", duel: "banned" } }, "duel")
    ).toEqual({ reason: "banned" });
  });

  it("is not legal", () => {
    expect(problemOf({ legalities: { commander: "not_legal" } })).toEqual({
      reason: "not_legal",
    });
  });

  it("is a preview, with its release day, while its set is not out (I-73 3.5)", () => {
    expect(
      problemOf({
        legalities: { commander: "not_legal" },
        released_at: "2027-02-05",
      })
    ).toEqual({ reason: "preview", releasesOn: "2027-02-05" });
  });

  it("is banned, not a preview, when its set is not out and it is banned", () => {
    expect(
      problemOf({
        legalities: { commander: "banned" },
        released_at: "2027-02-05",
      })
    ).toEqual({ reason: "banned" });
  });

  it.each([
    ["legal", "commander"],
    ["restricted", "duel"],
  ])("has no problem when %s in %s", (value, format) => {
    expect(problemOf({ legalities: { [format]: value } }, format)).toBe(
      undefined
    );
  });

  it("has no problem anybody knows of when Scryfall gives no legality", () => {
    expect(problemOf({})).toBe(undefined);
  });
});

describe("the colour identity", () => {
  const red = aScryfallCard({ color_identity: ["R"] });

  it("refuses a colour the commander does not have (CR 903.5c)", () => {
    expect(isInsideIdentity(red, TALRAND)).toBe(false);
  });

  it("is not judged in a format without that rule", () => {
    expect(isInsideIdentity(red, { ...TALRAND, format: "modern" })).toBeNull();
  });

  it("is not judged for a deck without a commander", () => {
    expect(
      isInsideIdentity(red, {
        ...TALRAND,
        deckColors: [],
        commandZoneNames: [],
      })
    ).toBeNull();
  });

  // CR 903.12e: a colourless Brawl commander admits the basic lands of one type; which one is
  // read off the deck's rows, which the server is not sent.
  it("is left to the deck's own check for a basic land under a colourless Brawl commander", () => {
    const mountain = aScryfallCard({
      type_line: "Basic Land — Mountain",
      color_identity: ["R"],
    });
    const karn = {
      ...TALRAND,
      deckColors: [],
      commandZoneNames: ["Karn, Living Legacy"],
      format: "brawl",
    };

    expect(isInsideIdentity(mountain, karn)).toBeNull();
    expect(isInsideIdentity(red, karn)).toBe(false);
    expect(isInsideIdentity(mountain, { ...karn, deckColors: ["U"] })).toBe(
      false
    );
    expect(isInsideIdentity(mountain, { ...karn, format: "commander" })).toBe(
      false
    );
  });
});
