"use client";
/**
 * A move of the main build on its way, and the page brought up to date after it (I-55 slice 7).
 *
 * Deck building (ui), loaded with the dialogs that move the main build. A deck found changed by
 * another tab is read again as well, so that what the player confirms next is what they see.
 *
 * @module builder/builds/use-main-move
 */
import { useState } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import type { MainMoved } from "@/lib/db/deck-build-move-api";
import { snapshotListKey } from "@/lib/db/snapshot-api";
import type {
  BuildAddress,
  BuildSavingFailure,
} from "@/lib/deck/builds/build-editor";
import { failureOf } from "@/lib/deck/builds/open-build";
import { useDeckStore } from "@/lib/deck/store";
import { pageBuilds } from "./builds-on-page";
import { deckBuildsKey } from "./use-deck-builds";

/** What a dialog reads to draw itself, and what its buttons call. */
export interface MovingMain {
  readonly isBusy: boolean;
  /** Why the last try did nothing; null before one, and while a new one runs. */
  readonly failure: BuildSavingFailure | null;
  /**
   * Sends one move at a time. Never rejects.
   *
   * @param onMoved - runs once the move is stored, before the page is read again: the lists on
   *   screen change under the dialog, which has moved on by then
   */
  readonly send: (
    request: () => Promise<MainMoved>,
    onMoved: (moved: MainMoved) => void
  ) => Promise<void>;
}

/** The deck's own editor: its rows were written on the server, and its undo names the old ones. */
async function readDeckAgain(deckId: string): Promise<void> {
  const { activeDeckId, reloadActiveDeck, reloadDeckOnNextOpen } =
    useDeckStore.getState();
  if (activeDeckId === deckId) await reloadActiveDeck();
  else reloadDeckOnNextOpen(deckId);
}

const showStored = (address: BuildAddress, queries: QueryClient) =>
  Promise.all([
    pageBuilds.refresh(address),
    readDeckAgain(address.deckId),
    queries.invalidateQueries({ queryKey: deckBuildsKey(address.deckId) }),
    queries.invalidateQueries({ queryKey: snapshotListKey(address.deckId) }),
  ]);

/** @param address - the build on screen */
export function useMainMove(address: BuildAddress): MovingMain {
  const queries = useQueryClient();
  const [isBusy, setIsBusy] = useState(false);
  const [failure, setFailure] = useState<BuildSavingFailure | null>(null);

  const send: MovingMain["send"] = async (request, onMoved) => {
    if (isBusy) return;
    setIsBusy(true);
    setFailure(null);
    try {
      onMoved(await request());
      await showStored(address, queries);
    } catch (error) {
      const why = failureOf(error);
      if (why === "mainChanged" || why === "refused") {
        await showStored(address, queries);
      }
      setFailure(why);
    } finally {
      setIsBusy(false);
    }
  };
  return { isBusy, failure, send };
}

/** @returns why the last try did nothing, in the player's words; null when it did not fail */
export function useMoveFailureText({
  failure,
}: Pick<MovingMain, "failure">): string | null {
  const t = useTranslations("builder.builds");
  if (failure === null) return null;
  return failure === "signedOut" || failure === "tooMany"
    ? t(`dialog.${failure}`)
    : t(`move.failure.${failure}`);
}
