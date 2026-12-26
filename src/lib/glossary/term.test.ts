/**
 * The glossary's terms as one reader sees them: one language, in order, with
 * the facts filled in, and found by what the reader types (I-64 2.1, 2.7).
 */
import { describe, expect, it } from "vitest";
import {
  localizeTerms,
  termsMatching,
  type GlossaryTerm,
  type LocalizedTerm,
} from "./term";

const OWNED: GlossaryTerm = {
  id: "owned",
  name: { en: "Owned", fr: "Possédée" },
  aliases: { en: [], fr: ["exemplaire possédé"] },
  short: { en: "Yours.", fr: "À vous." },
  basis: "product",
  sources: [{ kind: "code", file: "src/a.ts", initiative: "I-16" }],
};

const EDITION: GlossaryTerm = {
  id: "printing",
  name: { en: "Printing", fr: "Édition" },
  aliases: { en: ["edition"], fr: ["printing"] },
  short: { en: "One of {n}, {n}.", fr: "Une parmi {n}. {inconnu}" },
  basis: "official",
  sources: [
    { kind: "rule", rule: "108.1" },
    { kind: "page", path: "/rules", label: { en: "Rules", fr: "Règles" } },
    { kind: "web", url: "https://a.example", label: { en: "A", fr: "Un" } },
  ],
};

const BAN: GlossaryTerm = {
  ...OWNED,
  id: "ban",
  name: { en: "Zapped", fr: "Carte bannie" },
  aliases: { en: [], fr: [] },
};

const FRENCH = localizeTerms([OWNED, EDITION, BAN], "fr", { n: "3" });

function names(terms: readonly LocalizedTerm[]): readonly string[] {
  return terms.map((term) => term.name);
}

describe("the terms in one language", () => {
  it("follow that language's alphabet, an accent changing nothing", () => {
    expect(names(FRENCH)).toEqual(["Carte bannie", "Édition", "Possédée"]);
    expect(
      names(localizeTerms([BAN, EDITION, OWNED], "en", { n: "3" }))
    ).toEqual(["Owned", "Printing", "Zapped"]);
  });

  it("hold that language alone, each fact in its place", () => {
    expect(FRENCH[1]).toEqual({
      id: "printing",
      name: "Édition",
      aliases: ["printing"],
      definition: "Une parmi 3. {inconnu}",
      basis: "official",
      links: [
        { kind: "rule", rule: "108.1" },
        { kind: "page", path: "/rules", label: "Règles" },
        { kind: "web", url: "https://a.example", label: "Un" },
      ],
    });
  });

  it("fill a fact quoted twice both times", () => {
    const [printing] = localizeTerms([EDITION], "en", { n: "3" });

    expect(printing?.definition).toBe("One of 3, 3.");
  });

  it("name no file of the code to the reader", () => {
    expect(FRENCH[2]?.links).toEqual([]);
  });
});

describe("the terms that match what the reader types", () => {
  it.each([
    ["possedee", ["Possédée"]],
    ["ÉDIT", ["Édition"]],
    ["printing", ["Édition"]],
    ["  exemplaire   possede ", ["Possédée"]],
    ["", ["Carte bannie", "Édition", "Possédée"]],
    ["mana", []],
  ])("%j finds %j", (query, expected) => {
    expect(names(termsMatching(FRENCH, query))).toEqual(expected);
  });

  it("are found by name and alias, not by their definition", () => {
    expect(termsMatching(FRENCH, "à vous")).toEqual([]);
  });
});
