/**
 * Which card takes over from one that left a list of cards.
 *
 * Deck building (ui), pure.
 *
 * @module deck/card-neighbours
 */

/**
 * The other cards, nearest first: those after `id` in reading order, then
 * those before it from the last.
 *
 * @param id - the card that left
 * @param ids - the cards as they stood before, `id` among them
 */
export function neighboursOf(
  id: string,
  ids: readonly string[]
): readonly string[] {
  const place = ids.indexOf(id);
  return [...ids.slice(place + 1), ...ids.slice(0, place).reverse()];
}
