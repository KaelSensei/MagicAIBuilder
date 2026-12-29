/**
 * Finds help articles and glossary words by what a player types (I-64
 * requirement 6).
 *
 * Site context, pure. It runs in the reader's browser, so it never imports an
 * article or the glossary: `search-index.ts` prepares what it searches when
 * the page is built, and nothing typed leaves the browser.
 *
 * @module help/search
 */
import { foldForLookup } from "@/lib/text/fold-for-lookup";
import type { ArticleCard } from "./article";

/** A glossary word as a result shows it. */
export interface FoundTerm {
  /** Its anchor on the glossary page. */
  readonly id: string;
  readonly name: string;
  readonly definition: string;
}

/** An article to search. Its texts went through {@link searchWords}. */
interface IndexedArticle {
  readonly card: ArticleCard;
  readonly title: string;
  readonly headings: string;
  /** The glossary words the article uses, by id. */
  readonly termIds: readonly string[];
}

/** A glossary word to search. Its texts went through {@link searchWords}. */
interface IndexedTerm {
  readonly term: FoundTerm;
  /** Its name, then each of its aliases. */
  readonly names: readonly string[];
}

/** What the help centre holds, in one language. */
export interface HelpSearchIndex {
  readonly articles: readonly IndexedArticle[];
  readonly terms: readonly IndexedTerm[];
}

/** One result. */
export type HelpFind =
  | {
      readonly kind: "article";
      readonly card: ArticleCard;
      /** The glossary word that led to the article, when its own headings did not. */
      readonly through?: string;
    }
  | { readonly kind: "term"; readonly term: FoundTerm };

/**
 * How well a result answers, best first: the query is its whole name, is in
 * its name, is in its headings, or only names a glossary word it uses.
 */
const RANK = { wholeName: 0, name: 1, headings: 2, throughTerm: 3 } as const;

type Rank = (typeof RANK)[keyof typeof RANK];

/**
 * Words that say nothing of the subject, in English and in French, without
 * their accents. One letter alone is always one of them, which also takes off
 * the French l', d' or n'.
 */
const LITTLE_WORDS: ReadonlySet<string> = new Set(
  [
    "an and are at can do does for from how in is it me my of on or the to what when where why with you your",
    "au aux ce ces comment dans de des du elle en est et il je la le les ma mes mon ne nos notre ou par pas pour qu quand que quel quelle qui quoi sa se ses son sont sur un une vos votre vous",
  ].flatMap((words) => words.split(" "))
);

/**
 * One form for the singular and the plural of a word: "copy", "copies" and the
 * French "copie" all give "copi". The result is for comparing, not a real word.
 */
function singular(word: string): string {
  return word
    .replace(/(?<=..)s$|(?<=[ae]u)x$/, "")
    .replace(/(?<=..)(?:ie|y)$/, "i");
}

/**
 * The words of a text that carry its meaning, ready to compare: without
 * capitals, accents, elisions, plurals or little words, one space between them.
 */
export function searchWords(text: string): string {
  return foldForLookup(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length > 1 && !LITTLE_WORDS.has(word))
    .map(singular)
    .join(" ");
}

/** Whether each word begins one of the words of `text`, so that a word can be found before it is all typed. */
function holds(text: string, words: readonly string[]): boolean {
  const held = text.split(" ");
  return words.every((word) => held.some((other) => other.startsWith(word)));
}

function rankOf(
  names: readonly string[],
  headings: string,
  query: string
): Rank | null {
  if (names.includes(query)) return RANK.wholeName;
  const words = query.split(" ");
  const named = names.join(" ");
  if (holds(named, words)) return RANK.name;
  return holds(`${named} ${headings}`, words) ? RANK.headings : null;
}

/**
 * What answers a query, the best first; articles come before glossary words
 * that answer as well.
 *
 * @param query - what the player typed so far
 * @returns null when the query has no word to search, which is not the same as
 *   finding nothing
 */
export function findHelp(
  index: HelpSearchIndex,
  query: string
): readonly HelpFind[] | null {
  const wanted = searchWords(query);
  if (wanted === "") return null;

  const terms = index.terms.flatMap(({ term, names }) => {
    const rank = rankOf(names, "", wanted);
    return rank === null
      ? []
      : [{ rank, found: { kind: "term", term } as const }];
  });
  const foundNames = new Map(
    terms.map(({ found }) => [found.term.id, found.term.name])
  );
  const articles = index.articles.flatMap(
    ({ card, title, headings, termIds }) => {
      const rank = rankOf([title], headings, wanted);
      if (rank !== null) {
        return [{ rank, found: { kind: "article", card } as const }];
      }
      const through = termIds
        .map((id) => foundNames.get(id))
        .find((name) => name !== undefined);
      return through === undefined
        ? []
        : [
            {
              rank: RANK.throughTerm,
              found: { kind: "article", card, through } as const,
            },
          ];
    }
  );

  return [...articles, ...terms]
    .toSorted((left, right) => left.rank - right.rank)
    .map(({ found }) => found);
}
