"use client";
/**
 * Tells the first deck checklist that a hand was dealt from a deck (I-39 functional requirement
 * 5.1), when its cards are on the table: opening the playtest is not enough.
 *
 * Playtest (ui), called by the game and by the keep drill.
 *
 * @module playtest/useRememberHandDealt
 */
import { useEffect } from "react";
import type { Deck } from "@/lib/deck/types";
import { rememberHandDealt } from "@/lib/onboarding/first-build-memory";

/**
 * Remembers in this browser that `deck` dealt a hand.
 *
 * @param deck - the deck played
 * @param cardsInHand - the cards of the hand on the table; none before the deal, or from a deck
 *   with no card to deal
 */
export function useRememberHandDealt(deck: Deck, cardsInHand: number): void {
  const isDealt = cardsInHand > 0;
  useEffect(() => {
    if (isDealt) rememberHandDealt(deck);
  }, [deck, isDealt]);
}
