/**
 * How the help search reads a query and orders what it finds (I-64
 * requirements 6.2 and 6.3), on a small index. The real articles and words are
 * searched by `src/content/help/help-search.test.ts`.
 */
import { describe, expect, it } from "vitest";
import type { LocalizedTerm } from "@/lib/glossary/term";
import type { ArticleText, HelpArticle } from "./article";
import type { HelpSlug } from "./help-paths";
import { term, text } from "./rich-text";
import { findHelp } from "./search";
import { helpSearchIndex } from "./search-index";

function articleText(
  title: string,
  heading: string,
  body: ArticleText["sections"][0]["blocks"] = []
): ArticleText {
  return {
    title,
    summary: `About: ${title}`,
    checkedOn: "2026-12-27",
    sections: [{ id: "first", title: heading, blocks: body }],
  };
}

function article(slug: HelpSlug, texts: HelpArticle["texts"]): HelpArticle {
  return {
    slug,
    area: "start",
    initiative: "I-64",
    labels: {},
    related: [],
    sources: [{ kind: "rule", rule: "103.5" }],
    texts,
  };
}

const LANDS: LocalizedTerm = {
  id: "package",
  name: "Mana base",
  aliases: ["MB", "lands"],
  definition: "The lands of a deck.",
  basis: "community",
  links: [],
};

const IMPORT = article("import-a-deck", {
  en: articleText("Import a deck", "Copies of a list", [
    {
      kind: "entries",
      entries: [{ name: "Archidekt", text: text`Paste its address.` }],
    },
  ]),
  fr: articleText("Importer un deck", "L’adresse d’un site"),
});

const SHARE = article("share-a-deck", {
  en: articleText("Copy a link", "Send your deck", [
    { kind: "paragraph", text: text`With ${term("package", "lands")}.` },
  ]),
});

const ENGLISH = helpSearchIndex([IMPORT, SHARE], [LANDS], "en");

/** The titles and names found, in order. */
function names(
  query: string,
  index: typeof ENGLISH = ENGLISH
): readonly string[] {
  return (findHelp(index, query) ?? []).map((found) =>
    found.kind === "article" ? found.card.title : found.term.name
  );
}

describe("the help search", () => {
  it.each(["", "   ", "?!", "a", "how do I", "comment", "l’"])(
    "has not been asked anything by %j",
    (query) => {
      expect(findHelp(ENGLISH, query)).toBeNull();
    }
  );

  it("puts a title before a heading", () => {
    expect(names("copy")).toEqual(["Copy a link", "Import a deck"]);
  });

  it("puts a word's exact alias first, then the articles that use the word, which say so", () => {
    expect(findHelp(ENGLISH, "mb")).toEqual([
      {
        kind: "term",
        term: {
          id: "package",
          name: "Mana base",
          definition: "The lands of a deck.",
        },
      },
      {
        kind: "article",
        card: expect.objectContaining({ slug: "share-a-deck" }),
        through: "Mana base",
      },
    ]);
  });

  it("finds an article by the name of one of its entries", () => {
    expect(names("archidekt")).toEqual(["Import a deck"]);
  });

  it("wants every word that carries meaning, in any order", () => {
    expect(names("a deck to import")).toEqual(["Import a deck"]);
    expect(names("import lands")).toEqual([]);
  });

  it("reads the beginning of a word, not its middle", () => {
    expect(names("impo")).toEqual(["Import a deck"]);
    expect(names("port")).toEqual([]);
  });

  it.each(["copy", "copies", "COPIE"])("reads %s as one word", (query) => {
    expect(names(query)).toContain("Import a deck");
  });

  it.each(["l'adresse", "ADRESSES", "d’un sité"])(
    "reads French elisions, accents and plurals: %s",
    (query) => {
      const french = helpSearchIndex([IMPORT], [], "fr");
      expect(names(query, french)).toEqual(["Importer un deck"]);
    }
  );

  it("offers an article that is not in the reader's language under its own title and language", () => {
    const french = helpSearchIndex([IMPORT, SHARE], [], "fr");

    expect(findHelp(french, "copy")).toEqual([
      {
        kind: "article",
        card: {
          slug: "share-a-deck",
          area: "start",
          title: "Copy a link",
          summary: "About: Copy a link",
          language: "en",
        },
      },
    ]);
  });
});
