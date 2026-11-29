/**
 * Flavour-text descriptions for natural-language search (I-14 slice 4).
 *
 * Scryfall's flavour operator is `ft:` or `flavor:` (syntax page, read
 * 2026-11-20, https://scryfall.com/docs/syntax). Oracle text (`o:`) is a
 * different request. English "flavour text" / "flavor text" and French
 * "texte d'ambiance" are the phrases this slice treats as that request.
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

/** English or French, the two languages a description is tagged with. */
type DescriptionLocale = SearchDescriptionLocale;

/** English "flavour text" or the American spelling, as a whole phrase. */
const ENGLISH_FLAVOUR_TEXT = /flavou?r text/i;

/** French "texte d'ambiance", straight or curly apostrophe. */
const FRENCH_FLAVOUR_TEXT = /texte d['’]ambiance/iu;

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
export function flavourPromptClause(locale: DescriptionLocale): string {
  switch (locale) {
    case "en":
      return 'When the description asks for flavour text ("flavour text" or "flavor text") or French "texte d\'ambiance", the query must contain ft: or flavor:. Do not answer that request with oracle text (o:).';
    case "fr":
      return 'When the description asks for French "texte d\'ambiance" or English flavour text ("flavour text" or "flavor text"), the query must contain ft: or flavor:. Do not answer that request with oracle text (o:).';
  }
  const exhaustive: never = locale;
  return exhaustive;
}

/** Scryfall's flavour operators. `flavour:` is not one of them. */
const FLAVOUR_OPERATOR = /(?:^|\s)(?:ft|flavor):/i;

/**
 * Whether a query the player would see searches flavour text.
 *
 * @param query - a Scryfall query, after deck context has been applied
 * @returns true when it contains `ft:` or `flavor:`
 */
export function queryHasFlavourOperator(query: string): boolean {
  return FLAVOUR_OPERATOR.test(query);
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
 * A reply that is not a query is refused before that flavour check.
 *
 * @param input - the description, its locale, the model completion and the deck context
 * @returns the query to display, or why the completion was refused
 */
export function prepareDescribedQuery(input: {
  readonly description: string;
  readonly locale: SearchDescriptionLocale;
  readonly modelText: string;
  readonly context: NaturalLanguageSearchContext;
}): PreparedScryfallQuery {
  const prepared = prepareExecutableQuery(input.modelText, input.context);
  if (!prepared.ok) return prepared;
  if (!isFlavourRequest(input.description, input.locale)) return prepared;
  if (queryHasFlavourOperator(prepared.query)) return prepared;
  return { ok: false, reason: "invalid" };
}

/**
 * A flavour-text request in the tagged language, or in the other one.
 *
 * @param description - the player's words
 * @param locale - English or French
 * @returns whether the description asks for flavour text
 */
function isFlavourRequest(description: string, locale: SearchDescriptionLocale): boolean {
  switch (locale) {
    case "en":
    case "fr":
      return describesFlavourText(description);
  }
  const exhaustive: never = locale;
  return exhaustive;
}
