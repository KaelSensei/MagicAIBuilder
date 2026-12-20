/**
 * A stored card's Game Changer and banned status under the newest Commander rules this build knows
 * (I-48 slice 2), or under the ones they replaced (slice 5).
 *
 * Format-rules context, pure. A deck row keeps the status its card had on the day it was added, so
 * it goes stale when an announcement moves the card. The cards an announcement moved are answered
 * from the history. So is a card on a list whose row does not say so: until 2026-12-20 a partner, a
 * companion, a card under consideration or one added outside the builder was saved without its
 * mark. A row that is marked while this build lists nothing keeps its mark, which came from Scryfall
 * and may be newer than this build.
 *
 * Known limit: a card that a newer announcement takes off a list, or moves a second time, is wrong
 * until that announcement is added to `COMMANDER_ANNOUNCEMENTS`.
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
  /** The Oracle name, `Front // Back` for a card with two parts. */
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

  const isGameChanger = statusOn("gameChangers", rules);
  const isBanned = statusOn("banned", rules);

  return {
    ...deck,
    cards: deck.cards.map((card) => ({
      ...card,
      isGameChanger: isGameChanger(card.name, card.isGameChanger),
      ...(card.isBanned === undefined
        ? {}
        : { isBanned: isBanned(card.name, card.isBanned) }),
    })),
  };
}

/** Reads a card's place on a list under `rules`, from its name and the status its row stored. */
function statusOn(
  list: CommanderRulesList,
  rules: CommanderRulesVersion
): (name: string, stored: boolean) => boolean {
  const held = new Set(rules[list]);
  // The first announcement published the Game Changers; it moved no card.
  const moved = new Set(
    COMMANDER_ANNOUNCEMENTS.slice(1)
      .flatMap(({ changes }) => changes)
      .filter((change) => change.list === list)
      .flatMap(({ added, removed }) => [...added, ...removed])
  );
  return (name, stored) =>
    listedNames(name).some((listed) => held.has(listed)) ||
    (stored && !listedNames(name).some((listed) => moved.has(listed)));
}

/**
 * The names a list may hold a card under. Announcements name a double-faced or flip card by its
 * front alone ("Tergrid, God of Fright"), and a deck row by both parts.
 */
function listedNames(name: string): readonly string[] {
  const [front = name] = name.split(" // ", 1);
  return [name, front];
}
