"use client";
/**
 * The cards the player skips in the Mana base check because they are not needed on curve (I-58
 * requirement 3.3).
 *
 * Context: deck analysis, mana base. The choice lives in the panel: it lasts until the player
 * leaves the deck's page, which the panel says. Requirement 1.4 plans a stored override per deck,
 * shared with Deck Lab (I-31 requirement 2.2), which does not exist yet.
 * Not responsible for: what a skipped card changes (`lib/deck/colour-source-targets.ts`).
 *
 * @module components/deck/use-cards-not-on-curve
 */
import { useCallback, useState } from "react";

/** The player's last choice, for the words a screen reader hears. */
export interface LastCurveChoice {
  readonly card: string;
  /** True when the card was skipped, false when it counts again */
  readonly skipped: boolean;
}

/** The skipped cards and the two ways to change them. */
export interface CardsNotOnCurve {
  /** Names of the skipped cards */
  readonly names: ReadonlySet<string>;
  /** Null until the player skips a card */
  readonly lastChoice: LastCurveChoice | null;
  /** Says the card is not needed on curve, so it drives no colour */
  readonly skip: (card: string) => void;
  /** Lets a skipped card drive again */
  readonly countAgain: (card: string) => void;
}

const NOTHING_SKIPPED: Pick<CardsNotOnCurve, "names" | "lastChoice"> = {
  names: new Set(),
  lastChoice: null,
};

/**
 * Keeps the cards the player skips until they leave the deck.
 *
 * @returns the skipped cards, the last choice and how to change it
 */
export function useCardsNotOnCurve(): CardsNotOnCurve {
  const [choice, setChoice] = useState(NOTHING_SKIPPED);
  const skip = useCallback((card: string) => {
    setChoice(({ names }) => ({
      names: new Set([...names, card]),
      lastChoice: { card, skipped: true },
    }));
  }, []);
  const countAgain = useCallback((card: string) => {
    setChoice(({ names }) => ({
      names: new Set([...names].filter((name) => name !== card)),
      lastChoice: { card, skipped: false },
    }));
  }, []);
  return { ...choice, skip, countAgain };
}
