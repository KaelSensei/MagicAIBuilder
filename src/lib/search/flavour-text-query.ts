/**
 * Flavour-text descriptions for natural-language search (I-14 slice 4).
 *
 * Scryfall's flavour operator is `ft:` or `flavor:` (syntax page, read
 * 2026-11-20, https://scryfall.com/docs/syntax). Oracle text (`o:`) is a
 * different request. English "flavour text" / "flavor text" and French
 * "texte(s) d'ambiance", in the written forms listed below, are the phrases
 * this slice treats as that request.
 * A description may be either language whichever locale the player has
 * selected, because the prompt already says so.
 *
 * Owns the policy only: the prompt builder and the query check in
 * `natural-language-query` apply it. Not responsible for running the query
 * or teaching the syntax.
 *
 * @module search/flavour-text-query
 */
import { readSearchKeywords } from "./scryfall-query-syntax";

/**
 * English "flavour text" or the American spelling, written with a space, a
 * hyphen ("flavor-text") or joined ("flavortext").
 */
const ENGLISH_FLAVOUR_TEXT = /flavou?r[\s-]?text/i;

/**
 * French "texte d'ambiance" or the plural "textes d'ambiance", with a
 * straight apostrophe, a right single quote (U+2019) or the modifier-letter
 * apostrophe (U+02BC) some French keyboards type.
 */
const FRENCH_FLAVOUR_TEXT = /textes? d['’ʼ]ambiance/i;

/** The prompt rule a flavour-text request adds, in the prompt's English. */
const FLAVOUR_TEXT_RULE =
  "Search flavour text (texte d'ambiance in French) with ft: or flavor:, never with oracle text (o:).";

/** Scryfall's flavour keywords. `flavour` is not one of them. */
const FLAVOUR_KEYWORDS: ReadonlySet<string> = new Set(["ft", "flavor"]);

/**
 * Whether a description asks for cards by their flavour text.
 *
 * @param description - the sanitised description the model reads
 * @returns true for the English or French flavour-text phrase
 */
export function describesFlavourText(description: string): boolean {
  return ENGLISH_FLAVOUR_TEXT.test(description) || FRENCH_FLAVOUR_TEXT.test(description);
}

/**
 * The prompt rules a description adds to the rule list.
 *
 * @param description - the sanitised description the model reads
 * @returns the flavour-operator rule for a flavour-text request, none otherwise
 */
export function flavourTextPromptRules(description: string): readonly string[] {
  return describesFlavourText(description) ? [FLAVOUR_TEXT_RULE] : [];
}

/**
 * Whether a query the player would see searches flavour text.
 *
 * Reads clauses with the lexer `isAcceptableScryfallQuery` uses, so a
 * negated (`-ft:`), grouped (`(ft:`) or `ft=` clause counts as it does there.
 *
 * @param query - a Scryfall query, after deck context has been applied
 * @returns true when a clause uses `ft` or `flavor`
 */
export function queryHasFlavourOperator(query: string): boolean {
  return readSearchKeywords(query).some((keyword) =>
    FLAVOUR_KEYWORDS.has(keyword)
  );
}
