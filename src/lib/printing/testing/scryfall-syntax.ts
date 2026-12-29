/**
 * The passages of Scryfall's search syntax page that name the keywords a
 * printing rule compiles to (I-57, "Testing strategy").
 *
 * Copied from https://scryfall.com/docs/syntax on 2026-12-27, word for word,
 * with the page's spaces around keywords removed. When Scryfall changes the
 * page, copy them again: a keyword that is gone then fails the compiler's test.
 *
 * @module printing/testing/scryfall-syntax
 */

/** The passages, by the page's section. */
export const SCRYFALL_SYNTAX_PASSAGES = {
  "Extra Cards and Funny Cards":
    "Vanguard, plane, scheme, and phenomenon cards are hidden by default, as are cards from “memorabilia” sets. You must either search for their type (using the type: keyword) or a set that contains them (the set: keyword).",
  "Sets and Blocks":
    "more specialized types (st:alchemy, st:archenemy, st:masterpiece, st:memorabilia, st:planechase, st:promo, st:starter, st:token, st:treasure_chest, or st:vanguard.)",
  "Border, Frame, Foil & Resolution":
    "Use the border: keyword to find cards with a black, white, silver, or borderless border. You can find cards with full art using is:full. You can search for or exclude Universes Beyond cards with is:universesbeyond or not:universesbeyond. You can search for cards with the default Magic frame with is:default, or for atypical frame treatments with is:atypical. is:old t:artifact Artifacts in either the 1993 or 1997 variant of the 'classic' frame",
  "Games, Promos, & Spotlights":
    "You can find specific prints available in different Magic game environments with the game: keyword. The games paper, mtgo, and arena are supported. Find promotional cards (in any environment) with is:promo.",
  "Display Keywords":
    "Select what printings of cards to preferentially show with prefer:oldest, prefer:newest, prefer:usd-low or prefer:usd-high (and the equivalents for tix and eur), prefer:promo (promos), prefer:default (default Magic frame), prefer:atypical (atypical Magic frames), prefer:universesbeyond / prefer:ub (Universes Beyond prints), or prefer:notuniversesbeyond / prefer:notub (non-Universes Beyond prints).",
  "Negating Conditions":
    "All keywords except for include can be negated by prefixing them with a hyphen (-). The is: keyword has a convenient inverted mode not: which is the same as -is:.",
} as const;
