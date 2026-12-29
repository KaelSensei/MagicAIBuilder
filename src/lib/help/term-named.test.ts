/**
 * The glossary word a card search names (I-64 requirement 6.4), over the real
 * glossary: the word itself or one of its other names, and never a card search
 * that only holds one.
 */
import { describe, expect, it } from "vitest";
import { SEARCH_INDEX } from "@/content/help/testing/search-index";
import { termNamed } from "./term-named";

const named = (locale: "en" | "fr", typed: string) =>
  termNamed(SEARCH_INDEX[locale], typed)?.id ?? null;

describe("the glossary word a card search names", () => {
  it.each([
    ["Proxy", "proxy"],
    ["proxies", "proxy"],
    ["  GAME   changer ", "game-changer"],
    ["GC", "game-changer"],
    ["maybeboard", "considering"],
    ["two-card combo", "two-card-combo"],
    ["what is a proxy?", "proxy"],
  ])("is found when “%s” is all that is typed", (typed, id) => {
    expect(named("en", typed)).toBe(id);
  });

  it.each([
    ["catégorie", "bracket"],
    ["categorie", "bracket"],
    ["bracket", "bracket"],
    ["Catégorie (bracket)", "bracket"],
    ["édition", "printing"],
    ["commander", "commander"],
  ])(
    "answers to each part of a name in brackets, in French: “%s”",
    (typed, id) => {
      expect(named("fr", typed)).toBe(id);
    }
  );

  it("is one word when several share a name", () => {
    expect(named("en", "mull")).toBe("free-mulligan");
  });

  it.each([
    "",
    "the",
    "prox",
    "proxy war",
    "Commander's Sphere",
    "Arcane Signet",
  ])("is none for “%s”, which is not a whole name", (typed) => {
    expect(named("en", typed)).toBeNull();
  });

  // What stands after "(bracket)" is empty, and is no name.
  it("is none in French before anything is typed", () => {
    expect(named("fr", "")).toBeNull();
  });

  it.each([
    "is:commander",
    "o:proxy",
    "o=proxy",
    "-proxy",
    '"proxy"',
    "!proxy",
    "a>proxy",
    "a<proxy",
    "game -changer",
  ])("is none for “%s”, a search in Scryfall's syntax", (typed) => {
    expect(named("en", typed)).toBeNull();
  });
});
