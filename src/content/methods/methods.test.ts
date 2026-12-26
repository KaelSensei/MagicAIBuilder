/**
 * The methods players read, checked whole (I-34 slice 3): a text without its
 * French, a fact the code no longer has, a rule that says something else or a
 * file that has gone fails here, before it can reach a player.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createTranslator, type Messages } from "next-intl";
import { describe, expect, it } from "vitest";
import { GLOSSARY_TERMS } from "@/content/glossary/terms";
import { SUPPORTED_LOCALES, type SupportedLocale } from "@/i18n/routing";
import { GLOSSARY_PATH } from "@/lib/glossary/term";
import { localizeMethods, METHODS_PATH } from "@/lib/methods/method";
import { KEEP_MODEL_HANDS, methodFacts } from "@/lib/methods/method-facts";
import enDeck from "@/messages/en/deck.json";
import enPlaytest from "@/messages/en/playtest.json";
import frDeck from "@/messages/fr/deck.json";
import frPlaytest from "@/messages/fr/playtest.json";
import { loadComprehensiveRules } from "@/modules/rules-reference/server";
import { METHODS_CONTENT } from "./methods";

type PanelMessages = Pick<Messages, "deck" | "playtest">;

const MESSAGES: Readonly<Record<SupportedLocale, PanelMessages>> = {
  en: { deck: enDeck, playtest: enPlaytest },
  fr: { deck: frDeck, playtest: frPlaytest },
};

function contentIn(locale: SupportedLocale) {
  const messages = MESSAGES[locale];
  return localizeMethods(
    METHODS_CONTENT,
    locale,
    methodFacts(locale, {
      deck: createTranslator<PanelMessages, "deck">({
        locale,
        messages,
        namespace: "deck",
      }),
      playtest: createTranslator<PanelMessages, "playtest">({
        locale,
        messages,
        namespace: "playtest",
      }),
    })
  );
}

function textsIn(locale: SupportedLocale): readonly string[] {
  const { methods, evidence, corpus, versions } = contentIn(locale);
  return [
    ...methods.flatMap((method) => [
      method.name,
      method.shownIn,
      method.definition,
      method.counted,
      ...(method.outOf === null ? [] : [method.outOf]),
      method.threshold,
      ...method.limits,
      ...method.links.flatMap((link) =>
        link.kind === "rule" ? [] : [link.label]
      ),
    ]),
    ...evidence.map(({ meaning }) => meaning),
    ...corpus.paragraphs,
    ...corpus.suppliers.map(({ supplies }) => supplies),
    ...versions.map(({ changes }) => changes),
  ];
}

function methodIn(locale: SupportedLocale, id: string) {
  const method = contentIn(locale).methods.find((one) => one.id === id);
  if (method === undefined) throw new Error(`No method ${id}`);
  return method;
}

const SOURCES = METHODS_CONTENT.methods.flatMap(({ sources }) => sources);

/** What each cited rule must say for the methods that cite it to be true. */
const CITED_WORDS: Readonly<Record<string, string>> = {
  "103.5":
    "Each player draws a number of cards equal to their starting hand size, which is normally seven.",
  "103.5c":
    "In a multiplayer game and in any Brawl game, the first mulligan a player takes doesn’t count",
  "103.8a":
    "In a two-player game, the player who plays first skips the draw step",
  "103.8c":
    "In all other multiplayer games, no player skips the draw step of their first turn.",
  "202.3":
    "The mana value of an object is a number equal to the total amount of mana in its mana cost",
  "903.6":
    "At the start of the game, each player puts their commander from their deck face up into the command zone.",
};

function bundledRule(rule: string): string {
  return (
    loadComprehensiveRules()
      .sections.flatMap((section) => section.chapters)
      .flatMap((chapter) => chapter.paragraphs)
      .find((paragraph) => paragraph.ref === rule)?.text ?? ""
  );
}

describe("the methods", () => {
  it("cover the figures a player meets, each at an anchor that does not change", () => {
    // `bracket-estimate` is reserved: I-77 publishes its accuracy there.
    expect(METHODS_CONTENT.methods.map(({ id }) => id)).toEqual([
      "bracket-estimate",
      "average-mana-value",
      "mana-base",
      "deck-price",
      "draw-odds",
      "opening-simulation",
      "keep-advice",
      "inclusion",
      "playtest-wins",
      "community-rating",
    ]);
  });

  it.each(SUPPORTED_LOCALES)(
    "are written in full, with every fact filled in: %s",
    (locale) => {
      const texts = textsIn(locale);

      expect(texts.filter((text) => text.trim() === "")).toEqual([]);
      // A brace left over is a fact `methodFacts` does not know.
      expect(texts.filter((text) => /[{}]/.test(text))).toEqual([]);
    }
  );

  it("carry the same number of known limits in every language", () => {
    for (const { limits } of METHODS_CONTENT.methods) {
      expect(limits.fr).toHaveLength(limits.en.length);
    }
  });

  it("never present an inclusion as a recommendation, nor a win rate as one (I-34 1.5)", () => {
    expect(methodIn("en", "inclusion").limits.join(" ")).toContain(
      "Inclusion is not a recommendation"
    );
    expect(methodIn("en", "playtest-wins").limits.join(" ")).toContain(
      "The site publishes no win rate"
    );
  });

  it("say that no deck, built by the copilot or not, counts in a statistic", () => {
    expect(contentIn("en").corpus.paragraphs.join(" ")).toContain(
      "So no deck counts in one, whether a player or the copilot built it."
    );
  });
});

describe("the figures the methods quote", () => {
  it("are written the way each language writes numbers", () => {
    expect(methodIn("en", "mana-base").definition).toContain(
      "31.42 + 3.13 × average mana value − 0.28 × cheap ramp"
    );
    expect(methodIn("fr", "mana-base").definition).toContain(
      "31,42 + 3,13 × valeur de mana moyenne − 0,28 × cartes d’accélération"
    );
    expect(methodIn("en", "opening-simulation").definition).toContain(
      "the start of 10,000 games"
    );
    expect(methodIn("fr", "keep-advice").threshold).toMatch(
      /moins de 2\s% d’écart/
    );
  });

  it("name the panels as the rest of the site does", () => {
    expect(methodIn("en", "draw-odds").shownIn).toContain(
      `“${enDeck.drawOdds.title}”`
    );
    expect(methodIn("fr", "keep-advice").shownIn).toContain(
      frPlaytest.keepDrill.open
    );
  });

  it("are the hands the keep guide says it simulated", () => {
    const { format } = new Intl.NumberFormat("en");
    const guide = readFileSync(
      "docs/product/guides/commander-mulligans-curves-and-play-style.md",
      "utf8"
    );

    expect(guide).toContain(
      `${format(KEEP_MODEL_HANDS.fewest)}–${format(KEEP_MODEL_HANDS.most)} simulated hands per hand size`
    );
  });
});

describe("the French of the methods", () => {
  const texts = textsIn("fr");

  it("puts a no-break space before ; : ! ? % and inside « »", () => {
    expect(
      texts.filter((text) => /[^\u00a0\u202f][;:!?»%]|«[^\u00a0]/.test(text))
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

describe("the sources of the methods", () => {
  it("quote rules that say what the methods say", () => {
    const cited = new Set(
      SOURCES.flatMap((source) => (source.kind === "rule" ? [source.rule] : []))
    );

    expect([...cited].toSorted()).toEqual(Object.keys(CITED_WORDS).toSorted());
    for (const rule of cited) {
      expect(bundledRule(rule)).toContain(CITED_WORDS[rule]);
    }
  });

  it("give every method the code it describes, which exists", () => {
    for (const { id, sources } of METHODS_CONTENT.methods) {
      const files = sources.flatMap((source) =>
        source.kind === "code" ? [source.file] : []
      );
      expect(files, id).not.toEqual([]);
      expect(
        files.filter((file) => !existsSync(join(process.cwd(), file))),
        id
      ).toEqual([]);
    }
  });

  it("name initiatives that have a spec", () => {
    const specs = readdirSync(join(process.cwd(), "docs/product/specs"));
    const withoutSpec = SOURCES.flatMap((source) =>
      source.kind === "code" && source.initiative !== undefined
        ? [`${source.initiative.toLowerCase().replace("-", "")}-`]
        : []
    ).filter((prefix) => !specs.some((file) => file.startsWith(prefix)));

    expect(withoutSpec).toEqual([]);
  });

  it("lead to words the glossary has, and the glossary leads back to methods that exist", () => {
    const anchorsOn = (
      page: string,
      sources: typeof SOURCES
    ): readonly string[] =>
      sources.flatMap((source) =>
        source.kind === "page" && source.path.startsWith(`${page}#`)
          ? [source.path.slice(page.length + 1)]
          : []
      );
    const words = new Set(GLOSSARY_TERMS.map(({ id }) => id));
    const methods = new Set(METHODS_CONTENT.methods.map(({ id }) => id));
    const cited = anchorsOn(GLOSSARY_PATH, SOURCES);
    const back = anchorsOn(
      METHODS_PATH,
      GLOSSARY_TERMS.flatMap(({ sources }) => sources)
    );

    expect(cited).not.toEqual([]);
    expect(cited.filter((id) => !words.has(id))).toEqual([]);
    expect(back.toSorted()).toEqual(["bracket-estimate", "inclusion"]);
    expect(back.filter((id) => !methods.has(id))).toEqual([]);
  });
});

describe("the versions of the methods", () => {
  it("run down to 1 without a gap, each on a day no later than the next", () => {
    const { versions } = METHODS_CONTENT;

    expect(versions.map(({ version }) => version)).toEqual(
      versions.map((_, index) => versions.length - index)
    );
    const dates = versions.map(({ date }) => date);
    expect(dates.every((date) => /^\d{4}-\d{2}-\d{2}$/.test(date))).toBe(true);
    expect(dates).toEqual(dates.toSorted().toReversed());
  });
});
