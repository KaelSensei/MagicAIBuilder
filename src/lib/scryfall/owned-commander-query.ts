/**
 * The Scryfall query behind the deck wizard's "commanders you own" list (I-54 slice 17).
 *
 * Card catalog context, pure. The AI build asks for a commander of exactly the chosen colours
 * (`app/api/ai/build/route.ts`), so the list does too: `id=`, not the `id<=` of the builder's
 * commander search.
 * Not responsible for ownership: the browser keeps the owned cards (`useCardSearchResults`).
 *
 * @module scryfall/owned-commander-query
 */

/** Wizard colour keys in WUBRG order; `C` is colourless, so it is not a colour of an identity. */
const IDENTITY_COLOURS = ["W", "U", "B", "R", "G"] as const;

/**
 * Every commander legal in Commander whose colour identity is exactly the chosen colours.
 *
 * @param colours - the wizard's colour keys, in any order; `C` beside a colour is ignored, as the
 *   build ignores it, and no colour at all means colourless
 * @returns the same query for the same set of colours, so the shared search cache is hit
 */
export function commanderIdentityQuery(colours: readonly string[]): string {
  const identity = IDENTITY_COLOURS.filter((colour) =>
    colours.includes(colour)
  ).join("");
  return `is:commander legal:commander id=${identity || "C"}`;
}
