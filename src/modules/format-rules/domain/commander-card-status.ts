/**
 * A stored card's Game Changer and banned status under the newest Commander rules this build knows
 * (I-48 slice 2).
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
  currentCommanderRules,
  type CommanderRulesList,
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
  if (deck.format !== "commander") return { ...deck, cards: [...deck.cards] };

  const gameChangers = movedCards("gameChangers");
  const banned = movedCards("banned");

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

/** The cards an announcement moved in or out of a list, and whether the list holds them today. */
function movedCards(list: CommanderRulesList): ReadonlyMap<string, boolean> {
  const held = new Set(currentCommanderRules()[list]);
  // The first announcement published the Game Changers; it moved no card.
  return new Map(
    COMMANDER_ANNOUNCEMENTS.slice(1)
      .flatMap(({ changes }) => changes)
      .filter((change) => change.list === list)
      .flatMap(({ added, removed }) => [...added, ...removed])
      .map((name) => [name, held.has(name)])
  );
}
