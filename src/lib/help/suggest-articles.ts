/**
 * The help articles that speak of what a player describes in their own words
 * (I-64 requirement 7.2).
 *
 * Site context, pure. It reads the index of the help search in the player's
 * browser, and what they type goes nowhere. `findHelp` wants every word of a
 * query in the answer, which suits a few words; a description holds many that
 * no article has, so here one word can be enough, as long as it tells the
 * articles apart.
 *
 * @module help/suggest-articles
 */
import type { ArticleCard } from "./article";
import { searchWords, type HelpSearchIndex } from "./search";

/** More would be a page to read beside the form (I-64 requirement 7.2). */
const MOST_SUGGESTED = 3;

/** A word held by more than this share of the articles, such as "deck", says nothing of the subject. */
const COMMON_SHARE = 1 / 2;

/** What a word counts for in a title; it counts for one anywhere else. */
const TITLE_WEIGHT = 3;

/** The shortest word whose other forms are known: "share" in "shared", but not "hand" in "handle". */
const SHORTEST_STEM = 5;

/**
 * What any report says, whatever its subject, as {@link searchWords} leaves it.
 * The article on problems has these words in its title and would answer them all.
 */
const WORDS_OF_ANY_PROBLEM: ReadonlySet<string> = new Set(
  "goe not something wrong chose quelque va".split(" ")
);

type IndexedArticle = HelpSearchIndex["articles"][number];

/** Whether two words are the same, or one is the other with an ending, such as "import" and "imported". */
function sameWord(one: string, other: string): boolean {
  if (one === other) return true;
  const [stem, longer] =
    one.length < other.length ? [one, other] : [other, one];
  return stem.length >= SHORTEST_STEM && longer.startsWith(stem);
}

function holds(text: string, word: string): boolean {
  return text.split(" ").some((held) => sameWord(held, word));
}

/** What each article gains from one word: nothing when it does not hold it. */
function gainsFromWord(word: string) {
  return ({ title, headings }: IndexedArticle): number => {
    if (holds(title, word)) return TITLE_WEIGHT;
    return holds(headings, word) ? 1 : 0;
  };
}

/** What each article gains from a glossary word the player names. */
function gainsFromTerm(id: string) {
  return ({ termIds }: IndexedArticle): number =>
    termIds.includes(id) ? 1 : 0;
}

/**
 * The articles that may answer, the best first. A word counts for more in a
 * title, and the fewer articles hold it.
 *
 * @param description - the player's own words, as long as they like
 * @returns three articles at most; none when nothing tells them apart
 */
export function suggestArticles(
  { articles, terms }: HelpSearchIndex,
  description: string
): readonly ArticleCard[] {
  const told = searchWords(description);
  const named = terms.filter(({ names }) =>
    names.some((name) => ` ${told} `.includes(` ${name} `))
  );
  const words = new Set(
    told
      .split(" ")
      .filter((word) => word !== "" && !WORDS_OF_ANY_PROBLEM.has(word))
  );
  const clues = [
    ...[...words].map(gainsFromWord),
    ...named.map(({ term }) => gainsFromTerm(term.id)),
  ];

  const scores = articles.map(() => 0);
  for (const gainOf of clues) {
    const gains = articles.map(gainOf);
    const holders = gains.filter((gain) => gain > 0).length;
    if (holders > articles.length * COMMON_SHARE) continue;
    gains.forEach((gain, index) => {
      if (gain > 0) scores[index] = (scores[index] ?? 0) + gain / holders;
    });
  }

  return articles
    .map(({ card }, index) => ({ card, score: scores[index] ?? 0 }))
    .filter(({ score }) => score > 0)
    .toSorted((left, right) => right.score - left.score)
    .slice(0, MOST_SUGGESTED)
    .map(({ card }) => card);
}
