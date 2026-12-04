/**
 * The card name a rejection rule or a correction carries, cut to a bounded length (I-02 slice 3).
 *
 * AI copilot, pure, shared by the server and the wizard. A name in a rule, or in the correction
 * that removes an unknown card, can come from the model, which may write any length. The server
 * cuts such a name once, where it builds the rule or the correction from the model's list
 * (`generated-deck-validation`, `generated-deck-legality`), so the build stream and the warn log
 * carry the same name. The wizard cuts every name it reads off the stream again
 * (`rejection-rule-wire`, `useAIDeckBuild`), since the stream is untrusted input; one limit and
 * one mark keep both cuts equal.
 * Not responsible for: refusing a blank name (`rejection-rule-wire`).
 *
 * @module ai/rejection-rule-card-name
 */

/** The most characters of a card name a rule or a correction keeps. The longest printed names run to about 40. */
export const CARD_NAME_LIMIT = 80;

/**
 * A card name as a rule or a correction carries it: as written when it fits, else its first `CARD_NAME_LIMIT`
 * characters then "…". Counted in code points, so a cut never splits a character in two.
 *
 * @param name - a card name, as the model or Scryfall wrote it
 * @returns the name, cut when longer than `CARD_NAME_LIMIT`
 */
export function cutCardName(name: string): string {
  const characters = Array.from(name);
  if (characters.length <= CARD_NAME_LIMIT) return name;
  return `${characters.slice(0, CARD_NAME_LIMIT).join("")}…`;
}

/**
 * A value that names a card, such as a correction read off the build stream, with that name
 * cut by `cutCardName`.
 *
 * @param named - any value with a card name; it is not changed
 * @returns a copy with the name cut and every other field as it was
 */
export function withCutCardName<Named extends { readonly name: string }>(
  named: Named
): Named {
  return { ...named, name: cutCardName(named.name) };
}
