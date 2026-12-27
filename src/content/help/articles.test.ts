/**
 * The help articles players read, each compared with the site it describes
 * (I-64 requirements 1.2 and 1.4): a button renamed, a page moved, a glossary
 * word dropped or a file deleted fails here, naming the article to read again.
 *
 * When a label's words changed, open the site beside the article, correct the
 * text, then update the label and `checkedOn`. Do not update the label alone.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createTranslator, type Messages } from "next-intl";
import { describe, expect, it } from "vitest";
import { GLOSSARY_TERMS } from "@/content/glossary/terms";
import { METHODS_CONTENT } from "@/content/methods/methods";
import { SUPPORTED_LOCALES, type SupportedLocale } from "@/i18n/routing";
import { withFrenchSpaces } from "@/i18n/french-spaces";
import { isPageTemplate } from "@/lib/bug-report/page-template";
import { EXPORT_TARGETS } from "@/lib/deck/exports/contract";
import { ALL_FORMATS, getFormatConfig } from "@/lib/deck/formats";
import { parseTextDecklist } from "@/lib/deck/import";
import {
  localizeArticle,
  type HelpArticle,
  type LocalizedBlock,
} from "@/lib/help/article";
import { articleProblems, type CheckedSite } from "@/lib/help/article-check";
import { helpFacts } from "@/lib/help/help-facts";
import { HELP_SLUGS } from "@/lib/help/help-paths";
import { METHODS_PATH } from "@/lib/methods/method";
import { offersMultiplayerChoice } from "@/lib/playtest/free-mulligan";
import enDeck from "@/messages/en/deck.json";
import enGlossary from "@/messages/en/glossary.json";
import frDeck from "@/messages/fr/deck.json";
import frGlossary from "@/messages/fr/glossary.json";
import { loadComprehensiveRules } from "@/modules/rules-reference/server";
import { testMessages } from "@/test/intl-catalogs";
import { helpArticle, HELP_ARTICLES } from "./articles";
import { DECKLIST_SAMPLE } from "./import-a-deck/decklist-sample";

/** What the facts are worded with. */
type FactMessages = Pick<Messages, "deck" | "glossary">;

const FACT_MESSAGES: Readonly<Record<SupportedLocale, FactMessages>> = {
  en: { deck: enDeck, glossary: enGlossary },
  fr: { deck: frDeck, glossary: frGlossary },
};

const SPECS = readdirSync(join(process.cwd(), "docs/product/specs"));
const TERM_IDS = new Set(GLOSSARY_TERMS.map(({ id }) => id));
const METHOD_IDS = new Set(METHODS_CONTENT.methods.map(({ id }) => id));

/** The words a dotted message key leads to in a catalogue. */
function messageAt(messages: object, key: string): string | undefined {
  const found = key
    .split(".")
    .reduce<unknown>(
      (branch, part) =>
        typeof branch === "object" && branch !== null
          ? new Map(Object.entries(branch)).get(part)
          : undefined,
      messages
    );
  return typeof found === "string" ? found : undefined;
}

const SITE: CheckedSite = {
  label: (locale, key) => messageAt(testMessages(locale), key),
  source: (file) => {
    const path = join(process.cwd(), file);
    return existsSync(path) ? readFileSync(path, "utf8") : undefined;
  },
  hasPage: (address) => {
    const [path = "", anchor] = address.split("#");
    if (anchor === undefined) return isPageTemplate(path);
    return path === METHODS_PATH && METHOD_IDS.has(anchor);
  },
  hasTerm: (id) => TERM_IDS.has(id),
  hasSpec: (initiative) =>
    SPECS.some((file) =>
      file.startsWith(`${initiative.toLowerCase().replace("-", "")}-`)
    ),
};

function factsIn(locale: SupportedLocale) {
  const messages = FACT_MESSAGES[locale];
  return helpFacts(locale, {
    bracket: createTranslator<FactMessages, "deck.bracket">({
      locale,
      messages,
      namespace: "deck.bracket",
    }),
    glossary: createTranslator<FactMessages, "glossary.brackets">({
      locale,
      messages,
      namespace: "glossary.brackets",
    }),
  });
}

/** The Comprehensive Rules the site shows, by rule number. */
const RULES = new Map(
  loadComprehensiveRules()
    .sections.flatMap(({ chapters }) => chapters)
    .flatMap(({ paragraphs }) => paragraphs)
    .map(({ ref, text }) => [ref, text])
);

function textsOfBlock(block: LocalizedBlock): readonly string[] {
  switch (block.kind) {
    case "paragraph":
      return [block.text.map((segment) => segment.text).join("")];
    case "steps":
    case "list":
      return block.items.map((item) =>
        item.map((segment) => segment.text).join("")
      );
    case "entries":
      return block.entries.flatMap(({ name, text }) => [
        name,
        text.map((segment) => segment.text).join(""),
      ]);
    case "sample":
      return [];
    default: {
      const exhaustive: never = block;
      return exhaustive;
    }
  }
}

/** The words of a control as the page shows them, no-break spaces included. */
function shownLabel(locale: SupportedLocale, key: string): string {
  const messages =
    locale === "fr"
      ? withFrenchSpaces(testMessages(locale))
      : testMessages(locale);
  return messageAt(messages, key) ?? key;
}

/** Every sentence of an article as the page shows it. */
function sentencesOf(
  article: HelpArticle,
  locale: SupportedLocale
): readonly string[] {
  const localized = localizeArticle(article, locale, {
    label: (key) => shownLabel(locale, key),
    termName: (id) => id,
    facts: factsIn(locale),
  });
  if (localized === null) return [];
  return [
    localized.title,
    localized.summary,
    ...localized.sections.flatMap(({ title, blocks }) => [
      title,
      ...blocks.flatMap(textsOfBlock),
    ]),
  ];
}

describe("the help articles", () => {
  it.each(HELP_SLUGS)("%s says what the site shows today", (slug) => {
    expect(articleProblems(helpArticle(slug), SITE)).toEqual([]);
  });

  it("each have an address of their own, and lead to other articles", () => {
    expect(HELP_ARTICLES.map(({ slug }) => slug).toSorted()).toEqual(
      [...HELP_SLUGS].toSorted()
    );
    for (const slug of HELP_SLUGS) {
      const { slug: own, related } = helpArticle(slug);
      expect(own).toBe(slug);
      expect(related).not.toEqual([]);
      expect(related).not.toContain(slug);
    }
  });

  it.each(SUPPORTED_LOCALES)("never use an em dash: %s", (locale) => {
    const sentences = HELP_ARTICLES.flatMap((article) =>
      sentencesOf(article, locale)
    );

    expect(sentences).not.toEqual([]);
    expect(sentences.filter((sentence) => sentence.includes("—"))).toEqual([]);
  });
});

describe("what the articles quote from the code", () => {
  it("is the brackets' limits, in the words of the glossary", () => {
    const { gameChangerLimits, bracketsDate } = factsIn("en");
    const sentences = sentencesOf(
      helpArticle("brackets-and-game-changers"),
      "en"
    ).join("\n");

    expect(sentences).toContain(`A deck may hold ${gameChangerLimits}.`);
    expect(sentences).toContain(`in its text of ${bracketsDate}:`);
  });

  it("is the limits of a file import, as each language writes numbers", () => {
    expect(factsIn("en")).toMatchObject({
      maxFiles: "10",
      maxFileMegabytes: "1",
      maxLines: "500",
    });
    expect(
      sentencesOf(helpArticle("import-a-deck"), "en").join("\n")
    ).toContain("up to 10 files of 1\u00a0MB each, for 500 lines in all.");
  });

  it("is a decklist the import reads as the article says", () => {
    expect(parseTextDecklist(DECKLIST_SAMPLE)).toMatchObject({
      commander: "Atraxa, Praetors' Voice",
      cards: [
        {
          name: "Sol Ring",
          quantity: 1,
          printing: { setCode: "c21", collectorNumber: "263" },
        },
        { name: "Arcane Signet", quantity: 1 },
        { name: "Forest", quantity: 4 },
      ],
      errors: [],
    });
  });

  it("is the limits of an account, as each language writes numbers", () => {
    for (const locale of SUPPORTED_LOCALES) {
      expect(factsIn(locale)).toMatchObject({
        minPassword: "12",
        maxPassword: "128",
        idleSessionDays: "7",
        longestSessionDays: "30",
        securityLogDays: "90",
        minUsername: "3",
        maxUsername: "30",
      });
    }
    const account = sentencesOf(helpArticle("your-account"), "en").join("\n");
    expect(account).toContain("12 to 128 characters");
    expect(account).toContain("7 days without using the site");
    expect(account).toContain("30 days after you signed in");
  });

  it("is one entry per export the dialog offers", () => {
    const { sections } = helpArticle("export-a-deck").texts.en;
    const entries = sections.flatMap(({ blocks }) =>
      blocks.flatMap((block) => (block.kind === "entries" ? block.entries : []))
    );

    expect(entries).toHaveLength(EXPORT_TARGETS.length);
  });

  it("is the formats whose playtest asks how many players there are", () => {
    // The free mulligan's article names these three: read it again when the list changes.
    expect(
      ALL_FORMATS.filter(offersMultiplayerChoice).map(
        (format) => getFormatConfig(format).label
      )
    ).toEqual(["Commander", "Brawl", "Oathbreaker"]);
    expect(
      sentencesOf(helpArticle("free-mulligan"), "en").join("\n")
    ).toContain("In Commander, Brawl and Oathbreaker");
  });

  it("is rules the Comprehensive Rules have", () => {
    const cited = HELP_ARTICLES.flatMap(({ sources }) =>
      sources.flatMap((source) => (source.kind === "rule" ? [source.rule] : []))
    );

    expect(cited).not.toEqual([]);
    expect(cited.filter((rule) => !RULES.has(rule))).toEqual([]);
    expect(RULES.get("103.5c")).toContain(
      "In a multiplayer game and in any Brawl game, the first mulligan a player takes doesn’t count"
    );
  });

  it("is headings the import knows in French", () => {
    const { commander, companion, cards } = parseTextDecklist(
      [
        "Commandant",
        "1 A",
        "Compagnon",
        "1 B",
        "Réserve",
        "1 C",
        "À considérer",
        "1 D",
      ].join("\n")
    );

    expect({ commander, companion }).toEqual({
      commander: "A",
      companion: "B",
    });
    expect(cards.map(({ name, zone }) => [name, zone])).toEqual([
      ["C", "sideboard"],
      ["D", "maybeboard"],
    ]);
  });
});

describe("the French of the articles", () => {
  const sentences = HELP_ARTICLES.flatMap((article) =>
    sentencesOf(article, "fr")
  );

  it("puts a no-break space before ; : ! ? % and inside « »", () => {
    expect(
      sentences.filter((sentence) =>
        /[^\u00a0\u202f][;:!?»%]|«[^\u00a0]/.test(sentence)
      )
    ).toEqual([]);
  });

  it("says vous, never tu", () => {
    expect(
      sentences.filter((sentence) =>
        /(?<!\p{L})(?:tu|te|ton|ta|tes|toi)(?!\p{L})/iu.test(sentence)
      )
    ).toEqual([]);
  });

  it("uses the typographic apostrophe", () => {
    expect(
      sentences.filter((sentence) => /\p{L}'\p{L}/u.test(sentence))
    ).toEqual([]);
  });
});
