/**
 * The index the help search runs on, built from the real articles and glossary
 * in each served language, for tests of what players find.
 *
 * @module content/help/testing/search-index
 */
import { createTranslator, type Messages } from "next-intl";
import { GLOSSARY_TERMS } from "@/content/glossary/terms";
import type { SupportedLocale } from "@/i18n/routing";
import { bracketFacts } from "@/lib/glossary/bracket-facts";
import { localizeTerms } from "@/lib/glossary/term";
import { helpSearchIndex } from "@/lib/help/search-index";
import enDeck from "@/messages/en/deck.json";
import enGlossary from "@/messages/en/glossary.json";
import frDeck from "@/messages/fr/deck.json";
import frGlossary from "@/messages/fr/glossary.json";
import { HELP_ARTICLES } from "@/content/help/articles";

type FactMessages = Pick<Messages, "deck" | "glossary">;

const MESSAGES: Readonly<Record<SupportedLocale, FactMessages>> = {
  en: { deck: enDeck, glossary: enGlossary },
  fr: { deck: frDeck, glossary: frGlossary },
};

function indexIn(locale: SupportedLocale) {
  const messages = MESSAGES[locale];
  const facts = bracketFacts(locale, {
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
  return helpSearchIndex(
    HELP_ARTICLES,
    localizeTerms(GLOSSARY_TERMS, locale, facts),
    locale
  );
}

/** What `/help` searches, by language. */
export const SEARCH_INDEX: Readonly<
  Record<SupportedLocale, ReturnType<typeof helpSearchIndex>>
> = { en: indexIn("en"), fr: indexIn("fr") };
