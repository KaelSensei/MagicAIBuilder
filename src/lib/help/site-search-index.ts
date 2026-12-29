/**
 * The index of the help search over everything the site has written, in one
 * language. `/help` is built with it, and `/help/search-index.json` hands it to
 * the pages that search the help without being a help page.
 *
 * Site context, server side, when the site is built.
 *
 * @module help/site-search-index
 */
import { GLOSSARY_TERMS } from "@/content/glossary/terms";
import { HELP_ARTICLES } from "@/content/help/articles";
import type { SupportedLocale } from "@/i18n/routing";
import { localizeTerms } from "@/lib/glossary/term";
import type { HelpSearchIndex } from "./search";
import { helpSearchIndex } from "./search-index";
import { siteWords } from "./site-words";

/** The real articles and glossary, ready to search. */
export async function siteSearchIndex(
  locale: SupportedLocale
): Promise<HelpSearchIndex> {
  const { facts } = await siteWords(locale);
  return helpSearchIndex(
    HELP_ARTICLES,
    localizeTerms(GLOSSARY_TERMS, locale, facts),
    locale
  );
}
