/**
 * What players write in a problem report, and the article that must come first
 * beside it (I-64 requirement 7.2), over the real articles and glossary. Add a
 * line when a report was answered by an article nobody was shown.
 */
import { describe, expect, it } from "vitest";
import { suggestArticles } from "@/lib/help/suggest-articles";
import { SEARCH_INDEX } from "./testing/search-index";

type Golden = readonly [description: string, first: string];

const ENGLISH: readonly Golden[] = [
  [
    "When I import my deck from Moxfield the sideboard is lost",
    "import-a-deck",
  ],
  ["I exported my list and Forge refuses the file", "export-a-deck"],
  ["The site says my password is wrong", "your-account"],
  ["I shared a link and my friend sees nothing", "share-a-deck"],
  ["The first mulligan was not free in my Brawl game", "free-mulligan"],
  ["The wrong printing of Sol Ring is added every time", "choose-a-printing"],
  ["My bracket should be 3, not 4", "brackets-and-game-changers"],
  ["Rhystic Study is not counted as a GC", "brackets-and-game-changers"],
  ["My deck was not saved yesterday", "troubleshooting"],
  ["My collection says I do not own this card", "cards-you-own"],
];

const FRENCH: readonly Golden[] = [
  ["J’ai importé un deck depuis Moxfield et il est vide", "import-a-deck"],
  ["Impossible d’exporter ma liste", "export-a-deck"],
  ["Mon mot de passe est refusé", "your-account"],
  ["Le lien que j’ai partagé ne marche pas", "share-a-deck"],
  ["Le mulligan gratuit n’est pas proposé", "free-mulligan"],
  ["L’edition choisie n’est pas la bonne", "choose-a-printing"],
  ["Le bracket de mon deck est faux", "brackets-and-game-changers"],
  ["Mes modifications ont disparu", "troubleshooting"],
];

describe("the articles beside a problem report", () => {
  it.each(ENGLISH)("in English, “%s” brings %s first", (words, first) => {
    expect(suggestArticles(SEARCH_INDEX.en, words)[0]?.slug).toBe(first);
  });

  it.each(FRENCH)("in French, “%s” brings %s first", (words, first) => {
    expect(suggestArticles(SEARCH_INDEX.fr, words)[0]?.slug).toBe(first);
  });

  it.each([
    ["en", "The page is slow"],
    ["en", "Something goes wrong, it is not right"],
    ["fr", "La page est lente"],
    ["fr", "Quelque chose ne va pas"],
  ] as const)(
    "are none for words that name no subject of the help: %s, “%s”",
    (locale, words) => {
      expect(suggestArticles(SEARCH_INDEX[locale], words)).toEqual([]);
    }
  );
});
