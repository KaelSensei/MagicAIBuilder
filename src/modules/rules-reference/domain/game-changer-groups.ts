/**
 * The Game Changers grouped under the categories Wizards gave them (#2127), as the Game Changers
 * tab of `/rules/game-changers` shows them.
 *
 * Rules reference context, pure. The categories come from the format-rules context; the cards
 * come from Scryfall, whose list can hold a card the announcement did not categorise (or lag
 * behind it), so such a card lands in a last group, `other`, instead of disappearing.
 *
 * @module rules-reference/domain/game-changer-groups
 */
import {
  GAME_CHANGER_CATEGORIES,
  type GameChangerCategoryId,
} from "@/modules/format-rules";

/** A Wizards category, or `other` for a card in none of them. */
export type GameChangerGroupId = GameChangerCategoryId | "other";

/** One heading of the tab and its cards. */
export interface GameChangerGroup<T> {
  readonly id: GameChangerGroupId;
  /** Never empty, in the order the cards were given. */
  readonly cards: readonly T[];
}

/** Each categorised Oracle name and its category, built once. */
const CATEGORY_BY_NAME: ReadonlyMap<string, GameChangerCategoryId> = new Map(
  GAME_CHANGER_CATEGORIES.flatMap(({ id, cards }) =>
    cards.map((name) => [name, id] as const)
  )
);

const GROUP_ORDER: readonly GameChangerGroupId[] = [
  ...GAME_CHANGER_CATEGORIES.map(({ id }) => id),
  "other",
];

/**
 * Groups `cards` by Wizards' category, in one pass.
 *
 * @param cards - the cards to group, in display order
 * @param nameOf - the card's exact Oracle name, the key Wizards' categories use
 * @returns the non-empty groups in Wizards' order, then `other`; inside a group the input order
 */
export function groupGameChangers<T>(
  cards: readonly T[],
  nameOf: (card: T) => string
): readonly GameChangerGroup<T>[] {
  const byGroup = new Map<GameChangerGroupId, T[]>();
  for (const card of cards) {
    const id = CATEGORY_BY_NAME.get(nameOf(card)) ?? "other";
    const group = byGroup.get(id);
    if (group) group.push(card);
    else byGroup.set(id, [card]);
  }
  return GROUP_ORDER.flatMap((id) => {
    const grouped = byGroup.get(id);
    return grouped ? [{ id, cards: grouped }] : [];
  });
}
