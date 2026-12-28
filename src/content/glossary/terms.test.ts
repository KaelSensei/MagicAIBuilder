/**
 * The glossary players read, checked whole (I-64 requirements 2.1 to 2.5 and
 * 8.2): a term without its French, too long, without a source, or whose rule
 * or file has gone fails here, before it can reach a player.
 */
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createTranslator, type Messages } from "next-intl";
import { describe, expect, it } from "vitest";
import { SUPPORTED_LOCALES, type SupportedLocale } from "@/i18n/routing";
import { BRACKET_DEFINITIONS, BRACKET_LEVELS } from "@/lib/constants/brackets";
import { bracketFacts } from "@/lib/glossary/bracket-facts";
import { localizeTerms, type TermSource } from "@/lib/glossary/term";
import enDeck from "@/messages/en/deck.json";
import enGlossary from "@/messages/en/glossary.json";
import frDeck from "@/messages/fr/deck.json";
import frGlossary from "@/messages/fr/glossary.json";
import { loadComprehensiveRules } from "@/modules/rules-reference/server";
import { GLOSSARY_TERMS } from "./terms";

const MAX_DEFINITION_LENGTH = 280;

type GlossaryMessages = Pick<Messages, "deck" | "glossary">;

const MESSAGES: Readonly<Record<SupportedLocale, GlossaryMessages>> = {
  en: { deck: enDeck, glossary: enGlossary },
  fr: { deck: frDeck, glossary: frGlossary },
};

function termsIn(locale: SupportedLocale) {
  const messages = MESSAGES[locale];
  return localizeTerms(
    GLOSSARY_TERMS,
    locale,
    bracketFacts(locale, {
      bracket: createTranslator<GlossaryMessages, "deck.bracket">({
        locale,
        messages,
        namespace: "deck.bracket",
      }),
      glossary: createTranslator<GlossaryMessages, "glossary.brackets">({
        locale,
        messages,
        namespace: "glossary.brackets",
      }),
    })
  );
}

const READ_TERMS = SUPPORTED_LOCALES.flatMap((locale) =>
  termsIn(locale).map((term) => ({ locale, ...term }))
);

function definitionOf(locale: SupportedLocale, id: string): string {
  return termsIn(locale).find((term) => term.id === id)?.definition ?? "";
}

function sourcesOf(kind: TermSource["kind"]) {
  return GLOSSARY_TERMS.flatMap(({ id, sources }) =>
    sources
      .filter((source) => source.kind === kind)
      .map((source) => ({ id, source }))
  );
}

/** What each cited rule must say for the definitions that cite it to be true. */
const CITED_WORDS: Readonly<Record<string, string>> = {
  "101.1":
    "Whenever a card’s text directly contradicts these rules, the card takes precedence.",
  "103.5":
    "a player shuffles the cards in their hand back into their library, draws a new hand of cards equal to their starting hand size, then puts a number of those cards equal to the number of times that player has taken a mulligan on the bottom of their library in any order.",
  "103.5c":
    "In a multiplayer game and in any Brawl game, the first mulligan a player takes doesn’t count toward the number of cards that player will put on the bottom of their library",
  "108.1": "Use the Oracle card reference when determining a card’s wording.",
  "500.7": "Some effects can give a player extra turns.",
  "702.139a":
    "Once during the game, any time you have priority and the stack is empty, but only during a main phase of your turn, you may pay {3} and put that card into your hand.",
  "800.1":
    "A multiplayer game is a game that begins with more than two players.",
  "903.3": "Each deck has a legendary card designated as its commander.",
  "903.4":
    "The color identity of a card is the color or colors of any mana symbols in that card’s mana cost or rules text, plus any colors defined by its characteristic-defining abilities (see rule 604.3) or color indicator (see rule 204).",
  "903.5b":
    "Other than basic lands, each card in a Commander deck must have a different English name.",
  "903.5c":
    "A card can be included in a Commander deck only if every color in its color identity is also found in the color identity of the deck’s commander.",
  "903.6":
    "At the start of the game, each player puts their commander from their deck face up into the command zone.",
  "903.8":
    "A commander cast from the command zone costs an additional {2} for each previous time the player casting it has cast it from the command zone that game.",
};

/** The text of one rule in the bundled Comprehensive Rules, "" when it is not there. */
function bundledRule(rule: string): string {
  return (
    loadComprehensiveRules()
      .sections.flatMap((section) => section.chapters)
      .flatMap((chapter) => chapter.paragraphs)
      .find((paragraph) => paragraph.ref === rule)?.text ?? ""
  );
}

describe("the glossary's terms", () => {
  it("are the words a new player meets on the site", () => {
    expect(GLOSSARY_TERMS.map(({ id }) => id).toSorted()).toEqual([
      "banned-list",
      "bracket",
      "cedh",
      "color-distribution",
      "color-identity",
      "combo",
      "commander",
      "companion",
      "considering",
      "deck-checks",
      "extra-turns",
      "free-mulligan",
      "game-changer",
      "inclusion",
      "london-mulligan",
      "mana-curve",
      "mass-land-denial",
      "missing",
      "owned",
      "package",
      "printing",
      "proxy",
      "singleton",
      "snapshot",
      "two-card-combo",
    ]);
  });

  it.each(READ_TERMS)(
    "say in $locale what $id is, in 280 characters at most",
    ({ name, aliases, definition }) => {
      expect([name, ...aliases].every((word) => word.trim() !== "")).toBe(true);
      expect(definition).toMatch(/^\S.*\.$/);
      expect(definition.length).toBeLessThanOrEqual(MAX_DEFINITION_LENGTH);
      // A brace left over is a fact `bracketFacts` does not know.
      expect(definition).not.toMatch(/[{}]/);
    }
  );

  it("name each term once in a language", () => {
    for (const locale of SUPPORTED_LOCALES) {
      const names = termsIn(locale).map(({ name }) => name);
      expect(new Set(names).size).toBe(names.length);
    }
  });
});

describe("the French of the glossary", () => {
  const texts = READ_TERMS.filter(({ locale }) => locale === "fr").flatMap(
    ({ name, aliases, definition, links }) => [
      name,
      ...aliases,
      definition,
      ...links.flatMap((link) => (link.kind === "rule" ? [] : [link.label])),
    ]
  );

  it("puts a no-break space before ; : ! ? and inside « »", () => {
    expect(
      texts.filter((text) => /[^\u00a0][;:!?»]|«[^\u00a0]/.test(text))
    ).toEqual([]);
  });

  it("says vous, never tu", () => {
    expect(
      texts.filter((text) =>
        /(?<!\p{L})(?:tu|te|ton|ta|tes|toi)(?!\p{L})/iu.test(text)
      )
    ).toEqual([]);
  });
});

describe("the sources of the glossary", () => {
  it("quote rules that say what the definitions say", () => {
    const cited = new Set(
      GLOSSARY_TERMS.flatMap(({ sources }) =>
        sources.flatMap((source) =>
          source.kind === "rule" ? [source.rule] : []
        )
      )
    );

    expect([...cited].toSorted()).toEqual(Object.keys(CITED_WORDS).toSorted());
    for (const rule of cited) {
      expect(bundledRule(rule)).toContain(CITED_WORDS[rule]);
    }
  });

  it("name files and pages that exist", () => {
    const missing = GLOSSARY_TERMS.flatMap(({ sources }) =>
      sources.flatMap((source) => {
        if (source.kind === "code") return [source.file];
        if (source.kind === "page") {
          // `methods.test.ts` checks the anchors, where a path has one.
          const [path] = source.path.split("#");
          return [`src/app/[locale]${path}/page.tsx`];
        }
        return [];
      })
    ).filter((file) => !existsSync(join(process.cwd(), file)));

    expect(missing).toEqual([]);
  });

  it("name initiatives that have a spec", () => {
    const specs = readdirSync(join(process.cwd(), "docs/product/specs"));
    const named = GLOSSARY_TERMS.flatMap(({ sources }) =>
      sources.flatMap((source) =>
        source.kind === "code" && source.initiative !== undefined
          ? [source.initiative]
          : []
      )
    );
    const withoutSpec = named.filter((initiative) => {
      const prefix = `${initiative.toLowerCase().replace("-", "")}-`;
      return !specs.some((file) => file.startsWith(prefix));
    });

    expect(named).not.toEqual([]);
    expect(withoutSpec).toEqual([]);
  });

  it("give every definition of ours the code it describes", () => {
    const ours = GLOSSARY_TERMS.filter(({ basis }) => basis === "product");
    const described = new Set(sourcesOf("code").map(({ id }) => id));

    expect(ours.filter(({ id }) => !described.has(id))).toEqual([]);
  });

  it("give every other definition a link the reader can open", () => {
    const unlinked = READ_TERMS.filter(
      ({ basis, links }) => basis !== "product" && links.length === 0
    );

    expect(unlinked).toEqual([]);
  });
});

describe("what the glossary says of the brackets", () => {
  it("holds no number of its own (I-64 requirement 2.4)", () => {
    const quoting = GLOSSARY_TERMS.filter(({ short }) =>
      /\{\w+\}/.test(short.en)
    );

    expect(quoting.map(({ id }) => id)).toEqual([
      "bracket",
      "game-changer",
      "two-card-combo",
      "mass-land-denial",
      "extra-turns",
      "cedh",
    ]);
    for (const { short } of quoting) {
      expect(`${short.en} ${short.fr}`).not.toMatch(/\d/);
    }
  });

  it("names every bracket as the rest of the site does", () => {
    for (const level of BRACKET_LEVELS) {
      expect(definitionOf("en", "bracket")).toContain(
        `${level} ${enDeck.bracket.name[level]}`
      );
      expect(definitionOf("fr", "bracket")).toContain(
        `${level} ${frDeck.bracket.name[level]}`
      );
    }
  });

  it("gives the limits of the official table", () => {
    // Read from the table, so that this test moves with it too.
    const { 3: third, 4: fourth } = BRACKET_DEFINITIONS;

    expect(definitionOf("en", "game-changer")).toContain(
      `A deck may hold none in Brackets 1 and 2, up to ${third.maxGameChangers} in Bracket 3, up to ${fourth.maxGameChangers} in Bracket 4, any number in Bracket 5.`
    );
    expect(definitionOf("fr", "game-changer")).toContain(
      `aucune en brackets 1 et 2, ${third.maxGameChangers} au plus en bracket 3, ${fourth.maxGameChangers} au plus en bracket 4, sans limite en bracket 5.`
    );
    expect(definitionOf("en", "two-card-combo")).toContain(
      "In Brackets 1, 2, and 3, a deck"
    );
    expect(definitionOf("fr", "mass-land-denial")).toContain(
      "Aucune en brackets 1, 2, 3 et 4."
    );
    expect(definitionOf("en", "extra-turns")).toContain(
      "In Brackets 1, 2, and 3, a deck"
    );
    expect(definitionOf("fr", "cedh")).toContain("Il se joue en bracket 5,");
  });
});
