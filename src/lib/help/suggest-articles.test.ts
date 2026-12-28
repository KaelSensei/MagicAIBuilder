/**
 * Which articles speak of what a player describes (I-64 requirement 7.2). The
 * real articles are searched in `src/content/help/help-suggestions.test.ts`.
 */
import { describe, expect, it } from "vitest";
import type { HelpSlug } from "./help-paths";
import { searchWords, type HelpSearchIndex } from "./search";
import { suggestArticles } from "./suggest-articles";

interface Written {
  readonly slug: HelpSlug;
  readonly title: string;
  readonly headings?: string;
  readonly termIds?: readonly string[];
}

/** An index of these articles, in this order, and of the words they use. */
function anIndex(
  articles: readonly Written[],
  terms: Readonly<Record<string, readonly string[]>> = {}
): HelpSearchIndex {
  return {
    articles: articles.map(({ slug, title, headings = "", termIds = [] }) => ({
      card: {
        slug,
        area: "start",
        title,
        summary: "",
        language: "en",
      },
      title: searchWords(title),
      headings: searchWords(headings),
      termIds,
    })),
    terms: Object.entries(terms).map(([id, names]) => ({
      term: { id, name: names[0] ?? id, definition: "" },
      names: names.map(searchWords),
    })),
  };
}

const FOUR = anIndex(
  [
    { slug: "import-a-deck", title: "Import a deck", headings: "Moxfield" },
    {
      slug: "export-a-deck",
      title: "Export a deck",
      headings: "Moxfield, Forge",
    },
    { slug: "share-a-deck", title: "Share a deck", headings: "Stop a link" },
    { slug: "free-mulligan", title: "Mulligans", termIds: ["mulligan"] },
  ],
  { mulligan: ["London mulligan", "mull"] }
);

const slugs = (index: HelpSearchIndex, text: string) =>
  suggestArticles(index, text).map(({ slug }) => slug);

describe("the articles a description leads to", () => {
  it("are those that hold one of its words, among all the others", () => {
    expect(slugs(FOUR, "The link I sent yesterday opens nothing")).toEqual([
      "share-a-deck",
    ]);
  });

  it("are none while the player has typed nothing to search", () => {
    expect(slugs(FOUR, "")).toEqual([]);
    expect(slugs(FOUR, "it is on the")).toEqual([]);
  });

  it("are none when only a word most articles hold is there", () => {
    expect(slugs(FOUR, "My deck looks odd")).toEqual([]);
  });

  it("start with the one whose title says it", () => {
    expect(slugs(FOUR, "Moxfield refuses what I export")).toEqual([
      "export-a-deck",
      "import-a-deck",
    ]);
  });

  it("know another form of a word of five letters or more", () => {
    expect(slugs(FOUR, "I imported it")).toEqual(["import-a-deck"]);
    expect(slugs(FOUR, "impor")).toEqual(["import-a-deck"]);
    expect(slugs(FOUR, "impo")).toEqual([]);
    expect(slugs(FOUR, "linked")).toEqual([]);
  });

  it("know the other names of the glossary words they use, typed whole", () => {
    expect(slugs(FOUR, "The mull does not work")).toEqual(["free-mulligan"]);
    expect(slugs(FOUR, "my London mulligan hand")).toEqual(["free-mulligan"]);
    expect(slugs(FOUR, "I play in London")).toEqual([]);
  });

  it("count a word said twice once", () => {
    const index = anIndex([
      { slug: "import-a-deck", title: "One", headings: "Alpha" },
      { slug: "export-a-deck", title: "Two", headings: "Beta, Gamma" },
      { slug: "share-a-deck", title: "Three" },
      { slug: "troubleshooting", title: "Four" },
    ]);

    expect(slugs(index, "alpha alpha alpha beta gamma")).toEqual([
      "export-a-deck",
      "import-a-deck",
    ]);
  });

  it("let a rare word weigh more than one that two articles hold", () => {
    const index = anIndex([
      { slug: "import-a-deck", title: "One", headings: "Common" },
      { slug: "export-a-deck", title: "Two", headings: "Common" },
      { slug: "share-a-deck", title: "Three", headings: "Rare" },
      { slug: "troubleshooting", title: "Four" },
    ]);

    expect(slugs(index, "common rare")).toEqual([
      "share-a-deck",
      "import-a-deck",
      "export-a-deck",
    ]);
  });

  it("are three at most", () => {
    const index = anIndex([
      { slug: "import-a-deck", title: "Alpha" },
      { slug: "export-a-deck", title: "Beta" },
      { slug: "share-a-deck", title: "Gamma" },
      { slug: "troubleshooting", title: "Delta" },
    ]);

    expect(slugs(index, "alpha beta gamma delta")).toEqual([
      "import-a-deck",
      "export-a-deck",
      "share-a-deck",
    ]);
  });
});
