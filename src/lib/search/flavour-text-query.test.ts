/**
 * I-14 slice 4: a flavour-text description in English or French becomes one
 * Scryfall query that uses a flavour operator, and a reply that does not is
 * refused.
 */
import { describe, expect, it } from "vitest";
import { buildNaturalLanguageSearchContext } from "./natural-language-context";
import {
  buildTranslationPrompt,
  prepareDescribedQuery,
} from "./natural-language-query";
import { describesFlavourText } from "./flavour-text-query";

const SIMIC = buildNaturalLanguageSearchContext({
  format: "commander",
  commanderColorIdentity: ["G", "U"],
  partnerColorIdentity: [],
  hasCommander: true,
});

const ENGLISH_FLAVOUR = "cards whose flavour text mentions Ravnica";
const FRENCH_FLAVOUR = "cartes dont le texte d'ambiance mentionne Ravnica";
const FLAVOUR_REPLY = '{"query":"ft:ravnica"}';

describe("describesFlavourText", () => {
  it("recognises an English or French flavour-text description", () => {
    expect(describesFlavourText(ENGLISH_FLAVOUR)).toBe(true);
    expect(describesFlavourText("cards whose flavor text mentions Ravnica")).toBe(true);
    expect(describesFlavourText(FRENCH_FLAVOUR)).toBe(true);
    expect(describesFlavourText("cartes dont le texte d’ambiance mentionne Ravnica")).toBe(true);
  });

  it("recognises the plural, hyphenated and joined forms, and the modifier-letter apostrophe", () => {
    expect(
      describesFlavourText(
        "cartes dont les textes d'ambiance parlent de Ravnica"
      )
    ).toBe(true);
    expect(
      describesFlavourText("cards whose flavor-text mentions Ravnica")
    ).toBe(true);
    expect(
      describesFlavourText("cards whose flavortext mentions Ravnica")
    ).toBe(true);
    expect(
      describesFlavourText("cartes dont le texte dʼambiance mentionne Ravnica")
    ).toBe(true);
  });

  it("does not treat oracle text or a draw spell as flavour text", () => {
    expect(describesFlavourText("cards whose oracle text mentions draw")).toBe(false);
    expect(describesFlavourText("sorts qui font piocher")).toBe(false);
    expect(describesFlavourText("flavourful commanders")).toBe(false);
  });
});

describe("prepareDescribedQuery", () => {
  it("keeps one flavour query for the English and French descriptions", () => {
    const english = prepareDescribedQuery({
      description: ENGLISH_FLAVOUR,
      modelText: FLAVOUR_REPLY,
      context: SIMIC,
    });
    const french = prepareDescribedQuery({
      description: FRENCH_FLAVOUR,
      modelText: FLAVOUR_REPLY,
      context: SIMIC,
    });

    expect(english).toEqual(french);
    expect(english).toEqual({
      ok: true,
      query: "ft:ravnica id<=UG legal:commander",
    });
  });

  it("accepts flavor: as the flavour operator", () => {
    expect(
      prepareDescribedQuery({
        description: ENGLISH_FLAVOUR,
        modelText: '{"query":"flavor:ravnica"}',
        context: SIMIC,
      })
    ).toEqual({
      ok: true,
      query: "flavor:ravnica id<=UG legal:commander",
    });
  });

  it.each([
    ["a negated", "-ft:ravnica"],
    ["a grouped", "(ft:ravnica) t:creature"],
    ["an equals-sign", "ft=ravnica"],
    ["a negated long", "t:creature -flavor:ravnica"],
  ])(
    "accepts %s flavour operator, as the query check reads it",
    (_form, query) => {
      expect(
        prepareDescribedQuery({
          description: FRENCH_FLAVOUR,
          modelText: JSON.stringify({ query }),
          context: SIMIC,
        })
      ).toEqual({ ok: true, query: `${query} id<=UG legal:commander` });
    }
  );

  it("refuses a flavour description answered with oracle text", () => {
    expect(
      prepareDescribedQuery({
        description: ENGLISH_FLAVOUR,
        modelText: '{"query":"o:ravnica"}',
        context: SIMIC,
      })
    ).toEqual({ ok: false, reason: "invalid" });
    expect(
      prepareDescribedQuery({
        description: FRENCH_FLAVOUR,
        modelText: '{"query":"o:ravnica"}',
        context: SIMIC,
      })
    ).toEqual({ ok: false, reason: "invalid" });
  });

  it("refuses a card list and still accepts a non-flavour oracle query", () => {
    expect(
      prepareDescribedQuery({
        description: ENGLISH_FLAVOUR,
        modelText: "Sol Ring",
        context: SIMIC,
      })
    ).toEqual({ ok: false, reason: "unreadable" });
    expect(
      prepareDescribedQuery({
        description: "instants that draw a card",
        modelText: '{"query":"o:\\"draw a card\\" t:instant"}',
        context: SIMIC,
      }).ok
    ).toBe(true);
  });
});

describe("the flavour rule in the prompt", () => {
  it("sits in the rule list, before the description, for an English or French flavour request", () => {
    const english = buildTranslationPrompt(ENGLISH_FLAVOUR, "en");
    const french = buildTranslationPrompt(FRENCH_FLAVOUR, "fr");
    expect(english.ok && french.ok).toBe(true);
    if (!english.ok || !french.ok) return;
    expect(rulesOf(english.prompt)).toContain("ft: or flavor:");
    expect(rulesOf(french.prompt)).toContain("ft: or flavor:");
    expect(descriptionSlotOf(english.prompt)).toBe(
      `DESCRIPTION:\n${ENGLISH_FLAVOUR}`
    );
    expect(descriptionSlotOf(french.prompt)).toBe(
      `DESCRIPTION:\n${FRENCH_FLAVOUR}`
    );
  });

  it("is left out for a description that is not about flavour text", () => {
    const built = buildTranslationPrompt("instants that draw a card", "en");
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    expect(built.prompt).not.toContain("ft:");
  });
});

/** The rule list the model reads before the player's text. */
function rulesOf(prompt: string): string {
  return prompt.slice(0, prompt.indexOf("DESCRIPTION:"));
}

/** The player's slot: its label, then everything after it. */
function descriptionSlotOf(prompt: string): string {
  return prompt.slice(prompt.indexOf("DESCRIPTION:"));
}
