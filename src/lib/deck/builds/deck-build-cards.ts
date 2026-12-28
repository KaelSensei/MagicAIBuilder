/**
 * The cards of every list of a deck at once: to give each its figures (I-55 3.1), and to say which
 * build a change of the main build moved (4.5), or would move (5.2).
 *
 * Deck building, application: a read for the deck's owner, on the build store.
 *
 * @module deck/builds/deck-build-cards
 */
import {
  buildCardOf,
  type BuildCard,
  type BuildChangeWithCard,
} from "./build-rows";
import type {
  DeckBuildStore,
  DeckWithBuilds,
  PlayerDeck,
  StoredDeckLists,
} from "./deck-build-store";
import { listsFingerprint } from "./lists-fingerprint";

/** The main list once, and what each build changes in it. */
export interface DeckBuildCards {
  /** The deck's version with these cards; the restore of a snapshot names it. */
  readonly version: number;
  /** Of every list below; a move of the main build names it. */
  readonly listsFingerprint: string;
  readonly main: readonly BuildCard[];
  readonly builds: readonly {
    readonly id: string;
    readonly name: string;
    /** The bracket the player builds it for; null for none. */
    readonly targetBracket: number | null;
    readonly changes: readonly BuildChangeWithCard[];
  }[];
}

/** @returns null when the player has no such deck */
export async function readBuildCards(
  { userId, deckId }: PlayerDeck,
  store: Pick<DeckBuildStore, "readWhole">
): Promise<DeckBuildCards | null> {
  const [deck] = await store.readWhole(userId, [deckId]);
  return deck
    ? {
        version: deck.main.version,
        listsFingerprint: listsFingerprint(deck),
        main: deck.main.cards.map(buildCardOf),
        builds: deck.builds.map(({ summary, changes }) => ({
          id: summary.id,
          name: summary.name,
          targetBracket: summary.targetBracket,
          changes,
        })),
      }
    : null;
}

/** Every list of a deck as the rule of a rewrite of its main build reads them. */
export const storedListsOf = ({
  main: { format, targetBracket, manualBracket, cards },
  builds,
}: Pick<DeckWithBuilds, "main" | "builds">): StoredDeckLists => ({
  format,
  main: cards.map(buildCardOf),
  rows: cards,
  brackets: { targetBracket, manualBracket },
  builds: builds.map(({ summary, changes }) => ({
    id: summary.id,
    name: summary.name,
    targetBracket: summary.targetBracket,
    manualBracket: summary.manualBracket,
    changes,
  })),
});
