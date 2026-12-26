/**
 * The sample decks a new player can open (I-39 requirement 4.2): two of the
 * official Foundations Commander decks.
 *
 * Identity (first run). Their choice is ours, for plans that are quick to
 * follow; it is neither a measured level nor Wizards' advice. Names only: the
 * lists load with `open-sample-deck.ts`, on the press.
 *
 * @module onboarding/sample-decks
 */

/** One sample, by its id and its product's name. */
export interface SampleDeck {
  readonly id: "calling-all-angels" | "tramplesaurus-rex";
  readonly name: string;
}

/** Identifies a sample deck. */
export type SampleDeckId = SampleDeck["id"];

/** The sample a start opens where there is room for one. */
export const FIRST_SAMPLE_DECK: SampleDeck = {
  id: "calling-all-angels",
  name: "Calling All Angels",
};

/** Every sample, in the order they are offered. */
export const SAMPLE_DECKS: readonly SampleDeck[] = [
  FIRST_SAMPLE_DECK,
  { id: "tramplesaurus-rex", name: "Tramplesaurus Rex" },
];
