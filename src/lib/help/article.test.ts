/**
 * An article as one reader sees it (I-64 requirements 1.3 and 8.3): the names
 * of the controls, the limits and the links are read from the site, and a
 * language without the article never shows the English text as its own.
 */
import { createTranslator, type Messages } from "next-intl";
import { describe, expect, it } from "vitest";
import enDeck from "@/messages/en/deck.json";
import enGlossary from "@/messages/en/glossary.json";
import {
  articleCard,
  localizeArticle,
  type HelpArticle,
  type SiteWords,
} from "./article";
import { helpFacts } from "./help-facts";
import { fact, link, term, text, ui } from "./rich-text";

type BracketMessages = Pick<Messages, "deck" | "glossary">;

const BRACKET_MESSAGES: BracketMessages = {
  deck: enDeck,
  glossary: enGlossary,
};

const WORDS: SiteWords = {
  label: (key) => `[${key}]`,
  termName: (id) => `name of ${id}`,
  facts: {
    ...helpFacts("en", {
      bracket: createTranslator<BracketMessages, "deck.bracket">({
        locale: "en",
        messages: BRACKET_MESSAGES,
        namespace: "deck.bracket",
      }),
      glossary: createTranslator<BracketMessages, "glossary.brackets">({
        locale: "en",
        messages: BRACKET_MESSAGES,
        namespace: "glossary.brackets",
      }),
    }),
    maxFiles: "10",
  },
};

const ARTICLE: HelpArticle = {
  slug: "import-a-deck",
  area: "import",
  initiative: "I-10",
  labels: {},
  related: [],
  sources: [
    { kind: "rule", rule: "903.4" },
    { kind: "code", file: "src/lib/deck/import.ts" },
  ],
  texts: {
    en: {
      title: "Import a deck",
      summary: "Bring a list.",
      checkedOn: "2026-12-27",
      sections: [
        {
          id: "steps",
          title: "Steps",
          blocks: [
            {
              kind: "steps",
              items: [
                text`Press ${ui("nav.import")}.`,
                text`Up to ${fact("maxFiles")}.`,
              ],
            },
            {
              kind: "entries",
              entries: [
                { name: "A", text: text`${term("bracket", "Brackets")}` },
              ],
            },
            { kind: "sample", lines: "1 Sol Ring" },
            {
              kind: "paragraph",
              text: text`${link("/methods", "How")}, ${term("bracket", "a bracket")}.`,
            },
          ],
        },
      ],
    },
  },
};

describe("an article in the reader's language", () => {
  it("reads its named parts from the site", () => {
    const [section] = localizeArticle(ARTICLE, "en", WORDS)?.sections ?? [];

    expect(section?.blocks).toEqual([
      {
        kind: "steps",
        items: [
          [
            { kind: "text", text: "Press " },
            { kind: "label", text: "[nav.import]" },
            { kind: "text", text: "." },
          ],
          [
            { kind: "text", text: "Up to " },
            { kind: "text", text: "10" },
            { kind: "text", text: "." },
          ],
        ],
      },
      {
        kind: "entries",
        entries: [
          {
            name: "A",
            text: [
              {
                kind: "link",
                text: "Brackets",
                path: "/help/glossary#bracket",
              },
            ],
          },
        ],
      },
      { kind: "sample", lines: "1 Sol Ring" },
      {
        kind: "paragraph",
        text: [
          { kind: "link", text: "How", path: "/methods" },
          { kind: "text", text: ", " },
          { kind: "link", text: "a bracket", path: "/help/glossary#bracket" },
          { kind: "text", text: "." },
        ],
      },
    ]);
  });

  it("names each glossary word once, and shows its sources but not its code", () => {
    const localized = localizeArticle(ARTICLE, "en", WORDS);

    expect(localized?.terms).toEqual([
      { id: "bracket", name: "name of bracket" },
    ]);
    expect(localized?.links).toEqual([{ kind: "rule", rule: "903.4" }]);
  });
});

describe("an article the reader's language does not have", () => {
  it("is not shown in English under that language", () => {
    expect(localizeArticle(ARTICLE, "fr", WORDS)).toBeNull();
  });

  it("is listed under its English title, marked as English", () => {
    expect(articleCard(ARTICLE, "fr")).toEqual({
      slug: "import-a-deck",
      area: "import",
      title: "Import a deck",
      summary: "Bring a list.",
      language: "en",
    });
  });
});
