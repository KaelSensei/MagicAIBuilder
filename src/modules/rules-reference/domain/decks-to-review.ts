/**
 * Which of a player's Commander decks deserve another look: the ones that hold a banned card, and
 * the ones the newest announcement touched (I-48 slice 4). Of these, the ones worth a notice are
 * narrower (slice 5).
 *
 * Rules reference context, pure. An older announcement is left out, so a player is not told again
 * about a change they have lived with.
 *
 * @module rules-reference/domain/decks-to-review
 */
import {
  commanderListStanding,
  type CommanderListStanding,
  type CommanderRulesHistory,
} from "@/modules/rules-reference/domain/commander-list-standing";

/** One card a deck holds, as the deck stores it. */
export interface HeldCard {
  readonly deckId: string;
  readonly deckName: string;
  /** The exact Oracle name. */
  readonly name: string;
  readonly isCompanion: boolean;
}

/**
 * A deck's standing without its Game Changers: the read asks only for the cards worth a review, so
 * a list of them would be incomplete.
 */
export type ReviewStanding = Omit<CommanderListStanding, "gameChangers">;

/** A deck's estimated bracket on each side of the newest announcement, and the one it aims at. */
export interface ReviewBracket {
  readonly before: number;
  readonly now: number;
  readonly target: number | null;
}

/** A deck to look at again; `standing.changes` holds the newest announcement at most. */
export interface DeckToReview {
  readonly deckId: string;
  readonly deckName: string;
  readonly standing: ReviewStanding;
}

/** Every card name that can make a deck worth reviewing, so a read can ask for these alone. */
export function cardNamesToReview({
  rules,
  announcements,
}: CommanderRulesHistory): readonly string[] {
  const moved =
    announcements
      .at(-1)
      ?.changes.flatMap(({ added, removed }) => [...added, ...removed]) ?? [];
  return [...new Set([...rules.banned, ...rules.bannedAsCompanion, ...moved])];
}

/**
 * Reads each deck's cards against the rules.
 *
 * @param cards - the cards to judge, from any number of decks, in any order
 * @returns the decks to review, in the order their first card came
 */
export function decksToReview(
  cards: readonly HeldCard[],
  history: CommanderRulesHistory
): readonly DeckToReview[] {
  const newest = history.announcements.at(-1)?.date;

  return [...Map.groupBy(cards, ({ deckId }) => deckId)].flatMap(
    ([deckId, held]) => {
      const {
        banned,
        bannedAsCompanion,
        changes: allChanges,
      } = commanderListStanding(
        {
          cards: held.flatMap(({ name, isCompanion }) =>
            isCompanion ? [] : [name]
          ),
          companion: held.find(({ isCompanion }) => isCompanion)?.name,
        },
        history
      );
      const changes = allChanges.filter(({ date }) => date === newest);
      const concerned =
        banned.length + bannedAsCompanion.length + changes.length > 0;
      return concerned
        ? [
            {
              deckId,
              deckName: held[0]?.deckName ?? "",
              standing: { banned, bannedAsCompanion, changes },
            },
          ]
        : [];
    }
  );
}

/** A held card, with the moment its deck was created. */
export interface DatedHeldCard extends HeldCard {
  readonly deckCreatedAt: Date;
}

/**
 * The decks whose player is told that the rules changed: the newest announcement touched them, and
 * they existed that day. A deck made later was built under the rules it describes.
 *
 * A stored card has no date, so a moved card added to an older deck after the announcement still
 * counts. Days are compared in UTC, the announcement's own day included.
 *
 * @param cards - the cards to judge, from any number of decks, in any order
 * @returns the decks, in the order their first card came
 */
export function decksToNotify(
  cards: readonly DatedHeldCard[],
  history: CommanderRulesHistory
): readonly DeckToReview[] {
  const { announcedOn } = history.rules;
  return decksToReview(
    cards.filter(
      ({ deckCreatedAt }) =>
        deckCreatedAt.toISOString().slice(0, announcedOn.length) <= announcedOn
    ),
    history
  ).filter(({ standing }) => standing.changes.length > 0);
}
