/**
 * The words the site explains, at `/help/glossary` (I-64 requirement 2).
 *
 * To add or change one:
 *
 * 1. Check it against its source first: a game term in the bundled
 *    Comprehensive Rules, a bracket term in Wizards' text, a product term in
 *    the code that does it. Leave out what you cannot source.
 * 2. Write one or two plain sentences per language, 280 characters at most.
 *    French says "vous", with a no-break space before ; : ! ? and inside « ».
 *    A French speaker reads the French before players do (I-64 requirement 8.1).
 * 3. Quote a bracket's name or limit as a `{fact}` of
 *    `src/lib/glossary/bracket-facts.ts`, never as a number.
 * 4. Run `npx vitest run src/content/glossary`.
 *
 * @module content/glossary/terms
 */
import type { GlossaryTerm } from "@/lib/glossary/term";
import { BRACKET_TERMS } from "./bracket-terms";
import { FIGURE_TERMS } from "./figure-terms";
import { GAME_TERMS } from "./game-terms";
import { PRODUCT_TERMS } from "./product-terms";

/** Every term, in no order: the page sorts them in the reader's language. */
export const GLOSSARY_TERMS: readonly GlossaryTerm[] = [
  ...BRACKET_TERMS,
  ...FIGURE_TERMS,
  ...GAME_TERMS,
  ...PRODUCT_TERMS,
];
