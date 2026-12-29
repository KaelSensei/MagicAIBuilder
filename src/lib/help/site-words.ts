/**
 * What the help articles read from the site when their pages are built: the
 * words of its controls, its glossary and the limits of its code.
 *
 * Site context, server side: it reads the message catalogue of the page's
 * language, so the articles add nothing to what a browser loads.
 *
 * @module help/site-words
 */
import { getTranslations } from "next-intl/server";
import { GLOSSARY_TERMS } from "@/content/glossary/terms";
import type { SupportedLocale } from "@/i18n/routing";
import type { SiteWords } from "./article";
import { helpFacts } from "./help-facts";

/** The words of the site, in one language. */
export async function siteWords(locale: SupportedLocale): Promise<SiteWords> {
  const [label, bracket, glossary] = await Promise.all([
    getTranslations({ locale }),
    getTranslations({ locale, namespace: "deck.bracket" }),
    getTranslations({ locale, namespace: "glossary.brackets" }),
  ]);
  const names = new Map(
    GLOSSARY_TERMS.map(({ id, name }) => [id, name[locale]])
  );

  return {
    label: (key) => label(key),
    termName: (id) => names.get(id) ?? id,
    facts: helpFacts(locale, { bracket, glossary }),
  };
}
