"use client";
/**
 * The server's legality verdict on the deck open in the builder (I-42 slice 2, requirement 2.2):
 * asked when the deck opens, and again once a change to its format or cards is saved.
 *
 * Deck building (client). The server judges the rows it has stored, so a change still on its way
 * is never checked: the answer would be about the deck before it. Changes close together ask once,
 * a new question aborts the request still running for the last one, and an answer counts only for
 * the question it was asked for. A failed request is a failed check, never a legal deck.
 *
 * Not responsible for: which surface names which card (`lib/deck/legality-report`).
 *
 * @module hooks/useDeckLegality
 */
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { isGuestDeckId } from "@/lib/deck/guest-deck";
import { fetchDeckLegality } from "@/lib/deck/legality-client";
import { legalityQuestionOf } from "@/lib/deck/legality-question";
import type { DeckLegalityVerdict } from "@/lib/deck/legality";
import type { DeckLegalityCheck } from "@/lib/deck/legality-report";
import type { Deck } from "@/lib/deck/types";

/**
 * How long the deck must stay unchanged and saved before the server is asked, in milliseconds: a
 * player who adds several cards in a row asks once, and the answer still follows the last card by
 * about a second.
 */
export const LEGALITY_CHECK_DELAY_MS = 600;

/** The check as a component reads it. */
export interface DeckLegality {
  readonly check: DeckLegalityCheck;
  /** The names of the cards on screen that count for legality. */
  readonly heldNames: ReadonlySet<string>;
  /** Asks again after a failed check. */
  readonly retry: () => void;
}

/**
 * Checks the open deck's legality with the server.
 *
 * @param input.deck - the deck on screen; mount the caller anew for another deck
 * @param input.isSaving - whether a change of the deck is still on its way to the server
 * @param input.delayMs - how long the deck must stay as it is first
 * @returns where the check stands; `off` for a guest deck, which the server does not hold
 */
export function useDeckLegality(input: {
  readonly deck: Deck;
  readonly isSaving: boolean;
  readonly delayMs?: number;
}): DeckLegality {
  const { deck, isSaving, delayMs = LEGALITY_CHECK_DELAY_MS } = input;
  const { key, heldNames } = useMemo(() => legalityQuestionOf(deck), [deck]);
  const isOff = key === null || isGuestDeckId(deck.id);
  const isSettled = useSettled({ key, isSaving, delayMs });
  const { data, isError, isPlaceholderData, refetch } = useQuery({
    queryKey: ["deck-legality", deck.id, key],
    queryFn: ({ signal }) => fetchDeckLegality(deck.id, signal),
    enabled: !isOff && isSettled,
    // One answer per question, however many saves follow that change no card; and none kept once
    // the question is gone, so that opening the deck again asks again (2.2).
    staleTime: Infinity,
    gcTime: 0,
    // A failure shows at once, with Try again, offline too: the app's default would keep the check
    // "running" through two more tries, or until the connection is back.
    retry: false,
    networkMode: "always",
    // The verdict on the deck before its last change, in the same format: a format has its own list.
    placeholderData: (previous) =>
      previous?.format === deck.format ? previous : undefined,
  });
  return {
    check: checkOf({ isOff, isError, isPlaceholderData, data }),
    heldNames,
    retry: () => void refetch(),
  };
}

/** Where the check stands, from what the query holds. */
function checkOf(query: {
  readonly isOff: boolean;
  readonly isError: boolean;
  /** Whether `data` judged the deck before its last change. */
  readonly isPlaceholderData: boolean;
  readonly data: DeckLegalityVerdict | undefined;
}): DeckLegalityCheck {
  const { isOff, isError, isPlaceholderData, data } = query;
  if (isOff) return { status: "off" };
  if (isError) return { status: "failed" };
  if (data && !isPlaceholderData) return { status: "checked", verdict: data };
  return {
    status: "checking",
    previous: data?.kind === "checked" ? data : null,
  };
}

/**
 * Whether `key` has stayed the same, with nothing being saved, for `delayMs`. Any change or save
 * starts the wait again, one that brings an earlier key back included: the store shows an undone
 * change just before it counts its write.
 */
function useSettled(input: {
  readonly key: string | null;
  readonly isSaving: boolean;
  readonly delayMs: number;
}): boolean {
  const { key, isSaving, delayMs } = input;
  const [settledKey, setSettledKey] = useState<string | null>(null);
  useEffect(() => {
    if (isSaving) return;
    const timer = setTimeout(() => setSettledKey(key), delayMs);
    return () => {
      clearTimeout(timer);
      setSettledKey(null);
    };
  }, [key, isSaving, delayMs]);
  return !isSaving && settledKey === key;
}
