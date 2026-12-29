/**
 * Prepares what the help search looks through, when the page is built (I-64
 * requirement 6.1): the titles, the headings and the named entries of the
 * articles, and the names and aliases of the glossary.
 *
 * Site context, pure, server side. Not responsible for: finding
 * (`search.ts`), which is all the browser loads.
 *
 * @module help/search-index
 */
import type { SupportedLocale } from "@/i18n/routing";
import type { LocalizedTerm } from "@/lib/glossary/term";
import {
  articleCard,
  termIdsOf,
  type ArticleText,
  type HelpArticle,
} from "./article";
import { searchWords, type HelpSearchIndex } from "./search";

/** The titles of the sections, and the names of the entries under them. */
function headingsOf({ sections }: ArticleText): readonly string[] {
  return sections.flatMap(({ title, blocks }) => [
    title,
    ...blocks.flatMap((block) =>
      block.kind === "entries" ? block.entries.map(({ name }) => name) : []
    ),
  ]);
}

/**
 * The help centre in one language, ready to search. An article that language
 * does not have is searched in English, as the index of the page lists it.
 *
 * @param terms - the glossary, in the same language
 */
export function helpSearchIndex(
  articles: readonly HelpArticle[],
  terms: readonly LocalizedTerm[],
  locale: SupportedLocale
): HelpSearchIndex {
  return {
    articles: articles.map((article) => {
      const written = article.texts[locale] ?? article.texts.en;
      return {
        card: articleCard(article, locale),
        title: searchWords(written.title),
        headings: searchWords(headingsOf(written).join(" ")),
        termIds: termIdsOf(written),
      };
    }),
    terms: terms.map(({ id, name, aliases, definition }) => ({
      term: { id, name, definition },
      names: [name, ...aliases].map(searchWords),
    })),
  };
}
