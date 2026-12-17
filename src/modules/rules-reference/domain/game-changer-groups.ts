/**
 * The Game Changers grouped under the categories Wizards gave them (#2127), as the Game Changers
 * tab of `/rules/game-changers` shows them.
 *
 * Rules reference context, pure. The categories are passed in (the server page reads them from the
 * format-rules context, so the list never reaches a browser bundle the builder shares); the cards
 * come from Scryfall, whose list can hold a card the announcement did not categorise (or lag
 * behind it), so such a card lands in a last group, `other`, instead of disappearing.
 *
 * @module rules-reference/domain/game-changer-groups
 */
import type {
  GameChangerCategory,
  GameChangerCategoryId,
} from "@/modules/format-rules";

/**
 * What the Game Changers tab needs from the format-rules context, handed over by the server page
 * so the lists never reach a browser chunk the builder shares.
 */
export interface GameChangerCatalogue {
  /** Wizards' categories, in Wizards' order. */
  readonly categories: readonly GameChangerCategory[];
  /** The announcement the categories come from: its day (`YYYY-MM-DD`) and address. */
  readonly source: { readonly announcedOn: string; readonly url: string };
}

/** A Wizards category, or `other` for a card in none of them. */
export type GameChangerGroupId = GameChangerCategoryId | "other";

/** One heading of the tab and its cards. */
export interface GameChangerGroup<T> {
  readonly id: GameChangerGroupId;
  /** Never empty, in the order the cards were given. */
  readonly cards: readonly T[];
}

/**
 * Groups `cards` by Wizards' category, in one pass.
 *
 * @param cards - the cards to group, in display order
 * @param nameOf - the card's exact Oracle name, the key Wizards' categories use
 * @param categories - Wizards' categories, in Wizards' order (`GAME_CHANGER_CATEGORIES`)
 * @returns the non-empty groups in Wizards' order, then `other`; inside a group the input order
 */
export function groupGameChangers<T>(
  cards: readonly T[],
  nameOf: (card: T) => string,
  categories: readonly GameChangerCategory[]
): readonly GameChangerGroup<T>[] {
  const categoryByName = new Map(
    categories.flatMap(({ id, cards: names }) =>
      names.map((name) => [name, id] as const)
    )
  );
  const byGroup = new Map<GameChangerGroupId, T[]>();
  for (const card of cards) {
    const id = categoryByName.get(nameOf(card)) ?? "other";
    const group = byGroup.get(id);
    if (group) group.push(card);
    else byGroup.set(id, [card]);
  }
  const order: readonly GameChangerGroupId[] = [
    ...categories.map(({ id }) => id),
    "other",
  ];
  return order.flatMap((id) => {
    const grouped = byGroup.get(id);
    return grouped ? [{ id, cards: grouped }] : [];
  });
}
