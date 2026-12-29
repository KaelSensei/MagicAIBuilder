/**
 * The mark that says a saved version is the list of a build, not of the main build (I-55 7.6).
 *
 * Deck building, pure. A recorded playtest is filed under a snapshot. When a build was played, each
 * row of the snapshot's `cardList` also names that build, so the runs of a build are never counted
 * with the main build's. A mark in the stored list, rather than a foreign key, outlives the build:
 * once it is deleted, its runs still are not the main build's. `restoredDeckCards` passes over the
 * mark, so a version restored or compared is an ordinary list.
 *
 * Not responsible for: reading the marks of a whole deck at once (`prisma-played-builds.ts`).
 *
 * @module deck/played-build
 */
import { isNonEmptyString, isRecord } from "@/lib/guards";

/** A build that was played, as it was named when the version was saved. */
export interface PlayedBuild {
  readonly id: string;
  readonly name: string;
}

/** A row of a version saved for a build. */
interface MarkedRow {
  readonly build: PlayedBuild;
}

/** @returns the rows to store as the list of a build */
export const cardsPlayedAs = <Card extends object>(
  { id, name }: PlayedBuild,
  cards: readonly Card[]
): readonly (Card & MarkedRow)[] =>
  cards.map((card) => ({ ...card, build: { id, name } }));

/**
 * What stays of a build's version the player deletes: no card, only the build its runs were played
 * with. Without it, those runs would read as the main build's.
 */
export const versionKeptForRuns = ({
  id,
  name,
}: PlayedBuild): readonly MarkedRow[] => [{ build: { id, name } }];

/** Reads the mark itself; null when it is not one. */
export function playedBuildIn(mark: unknown): PlayedBuild | null {
  if (!isRecord(mark)) return null;
  const { id, name } = mark;
  return isNonEmptyString(id) && isNonEmptyString(name) ? { id, name } : null;
}

const firstRowOf = (cardList: unknown): Readonly<Record<string, unknown>> => {
  const first: unknown = Array.isArray(cardList) ? cardList[0] : null;
  return isRecord(first) ? first : {};
};

/**
 * @param cardList - `DeckSnapshot.cardList` JSON
 * @returns the build the version was played as; null for the main build's
 */
export const playedBuildOf = (cardList: unknown): PlayedBuild | null =>
  playedBuildIn(firstRowOf(cardList).build);

/** Whether the player deleted this version, and only its build's name is kept for its runs. */
export const isEmptiedVersion = (cardList: unknown): boolean =>
  playedBuildOf(cardList) !== null && firstRowOf(cardList).name === undefined;
