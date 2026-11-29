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
 * Not responsible for running the query or teaching the syntax.
 *
 * @module search/flavour-text-query
 */
import {
  buildTranslationPrompt,
  prepareExecutableQuery,
  type NaturalLanguageSearchContext,
  type PreparedScryfallQuery,
  type SearchDescriptionLocale,
  type TranslationPrompt,
} from "./natural-language-query";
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

/**
 * Whether a description asks for cards by their flavour text.
 *
 * @param description - the player's words, already length-bounded by the route
 * @returns true for the English or French flavour-text phrase
 */
export function describesFlavourText(description: string): boolean {
  return ENGLISH_FLAVOUR_TEXT.test(description) || FRENCH_FLAVOUR_TEXT.test(description);
}

/**
 * The prompt sentence that names the flavour operator in the player's language.
 *
 * @param locale - English or French, the language the description is tagged with
 * @returns one sentence the provider prompt includes for that locale
 */
export function flavourPromptClause(locale: SearchDescriptionLocale): string {
  switch (locale) {
    case "en":
      return 'When the description asks for flavour text ("flavour text" or "flavor text") or French "texte d\'ambiance", the query must contain ft: or flavor:. Do not answer that request with oracle text (o:).';
    case "fr":
      return 'When the description asks for French "texte d\'ambiance" or English flavour text ("flavour text" or "flavor text"), the query must contain ft: or flavor:. Do not answer that request with oracle text (o:).';
  }
  const exhaustive: never = locale;
  return exhaustive;
}

/** Scryfall's flavour keywords. `flavour` is not one of them. */
const FLAVOUR_KEYWORDS: ReadonlySet<string> = new Set(["ft", "flavor"]);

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
  return readSearchKeywords(query).some((keyword) => FLAVOUR_KEYWORDS.has(keyword));
}

/**
 * The provider prompt, including the flavour-operator sentence for the locale.
 *
 * @param rawDescription - text the player typed
 * @param locale - whether that text is English or French
 * @returns the prompt, or invalid_description when nothing usable remains
 */
export function translationPrompt(
  rawDescription: string,
  locale: SearchDescriptionLocale
): TranslationPrompt {
  const built = buildTranslationPrompt(rawDescription, locale);
  if (!built.ok) return built;
  return { ...built, prompt: `${built.prompt}\n${flavourPromptClause(locale)}` };
}

/**
 * Turns model text into the query for one description.
 *
 * A flavour-text description is refused when the query has neither `ft:` nor
 * `flavor:`. Any other description is unchanged from `prepareExecutableQuery`.
 * A reply that is not a query is refused before that flavour check. The
 * description's locale plays no part: the phrase is read in either language.
 *
 * @param input - the description, the model completion and the deck context
 * @returns the query to display, or why the completion was refused
 */
export function prepareDescribedQuery(input: {
  readonly description: string;
  readonly modelText: string;
  readonly context: NaturalLanguageSearchContext;
}): PreparedScryfallQuery {
  const prepared = prepareExecutableQuery(input.modelText, input.context);
  if (!prepared.ok) return prepared;
  if (!describesFlavourText(input.description)) return prepared;
  if (queryHasFlavourOperator(prepared.query)) return prepared;
  return { ok: false, reason: "invalid" };
}
