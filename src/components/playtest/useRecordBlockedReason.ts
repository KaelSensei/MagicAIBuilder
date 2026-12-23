"use client";
/**
 * Why the playtest's record bar cannot file the current game, if it cannot.
 *
 * Context: playtest, the UI. `PlaytestModal` passes the result to `RecordResultBar` as its
 * `blockedReason`; kept out of the modal so the modal grows no branch (its size and complexity
 * are under the lint ratchet). Not responsible for the record itself (`RecordResultBar`).
 *
 * @module components/playtest/useRecordBlockedReason
 */
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import type { Deck } from "@/lib/deck/types";
import { isDealtFrom, isRandomDeal } from "@/lib/playtest/deal";
import { usePlaytestStore } from "@/lib/playtest/store";

/**
 * The catalogue sentence that says why recording is blocked, or `undefined` when it is not.
 *
 * The server files a run of the current deck under the deck as it is when the run is recorded. A
 * resumed game may be older than the last change to the deck: it is not filed, since its result
 * would be counted for cards that were not played. A game of a saved version names its snapshot,
 * so it is always filed.
 *
 * A game dealt with chosen cards is never filed: its opening hand was not a random deal, so the
 * evidence a session stores (the mulligans, the cards seen) would misstate the deck. Otherwise
 * recording waits while a mulligan's bottom choice is pending, since the counts are not settled
 * until then (CR 103.5).
 *
 * @param choosingBottom - whether a mulligan waits for its bottom choice
 * @param currentDeck - the deck as it is now, whichever version the playtest was opened on
 */
export function useRecordBlockedReason(
  choosingBottom: boolean,
  currentDeck: Deck
): string | undefined {
  const t = useTranslations("playtest");
  const setup = usePlaytestStore((state) => state.setup);
  const isResumedFromCurrentDeck = usePlaytestStore(
    (state) => state.resumed !== null && state.resumed.version === null
  );
  const hasDeckChanged = useMemo(
    () =>
      isResumedFromCurrentDeck &&
      setup !== null &&
      !isDealtFrom(setup, currentDeck),
    [isResumedFromCurrentDeck, setup, currentDeck]
  );

  if (setup !== null && !isRandomDeal(setup))
    return t("trialCards.recordBlocked");
  if (hasDeckChanged) return t("savedGame.recordBlocked");
  if (choosingBottom) return t("recordBlockedByMulligan");
  return undefined;
}
