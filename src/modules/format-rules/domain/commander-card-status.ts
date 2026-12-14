/**
 * A stored card's Game Changer and banned status under the newest Commander rules this build knows
 * (I-48 slice 2), or under the ones they replaced (slice 5).
 *
 * Format-rules context, pure. A deck row keeps the status its card had on the day it was added, so
 * it goes stale when an announcement moves the card. Only the cards an announcement moved are
 * answered from the history. Every other card keeps its stored status, which came from Scryfall and
 * may be newer than this build.
 *
 * Known limit: a card that moved once, and that a newer announcement moves again, is wrong until
 * that announcement is added to `COMMANDER_ANNOUNCEMENTS`.
 *
 * @module format-rules/domain/commander-card-status
 */
import {
  COMMANDER_ANNOUNCEMENTS,
  commanderRulesOn,
  currentCommanderRules,
  type CommanderRulesList,
  type CommanderRulesVersion,
} from "@/modules/format-rules/domain/commander-rules-versions";

/** What a deck row stores about its card's status. Some reads leave `isBanned` out. */
export interface StoredCardStatus {
  /** The exact Oracle name. */
  readonly name: string;
  readonly isGameChanger: boolean;
  readonly isBanned?: boolean;
}

/**
 * The same deck, each card with its status under today's rules.
 *
 * @param deck - a deck as read from the database; one in another format is returned as it is, since
 *   its banned list is another one
 */
export function withCurrentCommanderStatus<
  Card extends StoredCardStatus,
  Deck extends { readonly format: string; readonly cards: readonly Card[] },
>(deck: Deck): Deck & { cards: Card[] } {
  return withStatusUnder<Card, Deck>(deck, currentCommanderRules());
}

/**
 * The same deck, each card with its status just before the newest announcement.
 *
 * @param deck - a deck as read from the database; one in another format is returned as it is
 */
export function withPreviousCommanderStatus<
  Card extends StoredCardStatus,
  Deck extends { readonly format: string; readonly cards: readonly Card[] },
>(deck: Deck): Deck & { cards: Card[] } {
  const replaced = COMMANDER_ANNOUNCEMENTS.at(-2);
  const rules = replaced && commanderRulesOn(replaced.date);
  return withStatusUnder<Card, Deck>(deck, rules ?? currentCommanderRules());
}

function withStatusUnder<
  Card extends StoredCardStatus,
  Deck extends { readonly format: string; readonly cards: readonly Card[] },
>(deck: Deck, rules: CommanderRulesVersion): Deck & { cards: Card[] } {
  if (deck.format !== "commander") return { ...deck, cards: [...deck.cards] };

  const gameChangers = movedCards("gameChangers", rules);
  const banned = movedCards("banned", rules);

  return {
    ...deck,
    cards: deck.cards.map((card) => ({
      ...card,
      isGameChanger: gameChangers.get(card.name) ?? card.isGameChanger,
      ...(card.isBanned === undefined
        ? {}
        : { isBanned: banned.get(card.name) ?? card.isBanned }),
    })),
  };
}

/** The cards any announcement moved in or out of a list, and whether `rules` hold them in it. */
function movedCards(
  list: CommanderRulesList,
  rules: CommanderRulesVersion
): ReadonlyMap<string, boolean> {
  const held = new Set(rules[list]);
  // The first announcement published the Game Changers; it moved no card.
  return new Map(
    COMMANDER_ANNOUNCEMENTS.slice(1)
      .flatMap(({ changes }) => changes)
      .filter((change) => change.list === list)
      .flatMap(({ added, removed }) => [...added, ...removed])
      .map((name) => [name, held.has(name)])
  );
}
