/**
 * The texts of the info buttons (I-64 slice 4), one file per language beside
 * this test. They are written from the glossary and the methods, never by hand:
 *
 *     npx vitest run src/content/help-tips -u
 *
 * A file that no longer says what its source says fails here. The builder loads
 * these files because it has no room for the glossary and the methods.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createTranslator, type Messages } from "next-intl";
import { describe, expect, it } from "vitest";
import { GLOSSARY_TERMS } from "@/content/glossary/terms";
import { METHODS_CONTENT } from "@/content/methods/methods";
import { SUPPORTED_LOCALES, type SupportedLocale } from "@/i18n/routing";
import { bracketFacts } from "@/lib/glossary/bracket-facts";
import { localizeTerms } from "@/lib/glossary/term";
import { statDefinitions } from "@/lib/help/stat-definitions";
import { STAT_REGISTRY, type StatTarget } from "@/lib/help/stat-registry";
import { localizeMethods } from "@/lib/methods/method";
import { methodFacts } from "@/lib/methods/method-facts";
import enCommon from "@/messages/en/common.json";
import enDeck from "@/messages/en/deck.json";
import enGlossary from "@/messages/en/glossary.json";
import enMethods from "@/messages/en/methods.json";
import enPlaytest from "@/messages/en/playtest.json";
import frCommon from "@/messages/fr/common.json";
import frDeck from "@/messages/fr/deck.json";
import frGlossary from "@/messages/fr/glossary.json";
import frMethods from "@/messages/fr/methods.json";
import frPlaytest from "@/messages/fr/playtest.json";

type TipMessages = Pick<
  Messages,
  "common" | "deck" | "glossary" | "methods" | "playtest"
>;

const MESSAGES: Readonly<Record<SupportedLocale, TipMessages>> = {
  en: {
    common: enCommon,
    deck: enDeck,
    glossary: enGlossary,
    methods: enMethods,
    playtest: enPlaytest,
  },
  fr: {
    common: frCommon,
    deck: frDeck,
    glossary: frGlossary,
    methods: frMethods,
    playtest: frPlaytest,
  },
};

function definitionsIn(locale: SupportedLocale) {
  const messages = MESSAGES[locale];
  const translate = createTranslator<TipMessages>({ locale, messages });
  return statDefinitions({
    terms: localizeTerms(
      GLOSSARY_TERMS,
      locale,
      bracketFacts(locale, {
        bracket: createTranslator<TipMessages, "deck.bracket">({
          locale,
          messages,
          namespace: "deck.bracket",
        }),
        glossary: createTranslator<TipMessages, "glossary.brackets">({
          locale,
          messages,
          namespace: "glossary.brackets",
        }),
      })
    ),
    methods: localizeMethods(
      METHODS_CONTENT,
      locale,
      methodFacts(locale, {
        deck: createTranslator<TipMessages, "deck">({
          locale,
          messages,
          namespace: "deck",
        }),
        playtest: createTranslator<TipMessages, "playtest">({
          locale,
          messages,
          namespace: "playtest",
        }),
      })
    ).methods,
    words: {
      basis: {
        official: translate("glossary.basis.official"),
        product: translate("glossary.basis.product"),
        community: translate("glossary.basis.community"),
        computed: translate("glossary.basis.computed"),
      },
      evidence: {
        computed: translate("methods.evidence.computed"),
        data: translate("methods.evidence.data"),
        community: translate("methods.evidence.community"),
      },
      readMore: translate("common.helpTip.readMore"),
      glossary: translate("common.helpTip.glossary"),
      method: translate("common.helpTip.method"),
    },
  });
}

function fileOf(locale: SupportedLocale): string {
  return join(import.meta.dirname, `${locale}.json`);
}

describe.each(SUPPORTED_LOCALES)(
  "the texts of the info buttons: %s",
  (locale) => {
    it("say what the glossary and the methods say", async () => {
      const written = `${JSON.stringify(definitionsIn(locale), null, 2)}\n`;

      await expect(written).toMatchFileSnapshot(fileOf(locale));
    });

    it("explain every statistic but those with a button of their own", () => {
      const targets: readonly (readonly [string, StatTarget])[] =
        Object.entries(STAT_REGISTRY);

      expect(Object.keys(definitionsIn(locale))).toEqual(
        targets.flatMap(([stat, { kind }]) => (kind === "button" ? [] : [stat]))
      );
    });

    it("keep no brace of a fact and break no line before French punctuation", () => {
      const text = readFileSync(fileOf(locale), "utf8");
      const values: readonly string[] = Object.values(
        definitionsIn(locale)
      ).flatMap(({ name, basis, definition, link }) => [
        name,
        basis,
        definition,
        link.words,
      ]);

      expect(text).not.toBe("");
      expect(values.filter((value) => /[{}]/.test(value))).toEqual([]);
      if (locale === "fr") {
        expect(
          values.filter((value) => /[^\u00a0][;:!?»]|«[^\u00a0]/.test(value))
        ).toEqual([]);
      }
    });
  }
);
