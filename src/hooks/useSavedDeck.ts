"use client";
/**
 * The deck saved on this device, opened for the offline page (I-19 slice 3),
 * with its pictures as `blob:` addresses, which need no connection.
 *
 * It checks again whenever the page comes back to the screen or another tab
 * changes the lease, so a sign-out elsewhere closes the deck here at once.
 *
 * @module hooks/useSavedDeck
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { OfflineCopy } from "@/lib/offline/copy-store";
import {
  pictureUrlsOf,
  withLocalPictures,
  type OfflineDeck,
} from "@/lib/offline/offline-deck";
import type { OpenedCopy, SavedCopy } from "@/lib/offline/saved-copy";

/** What the page shows. */
export type SavedDeckView =
  | { readonly kind: "opening" }
  | {
      readonly kind: "open";
      readonly copy: OfflineCopy;
      /** The copy's deck, its pictures read from the device. */
      readonly deck: OfflineDeck;
      readonly readableUntil: number;
    }
  | Exclude<OpenedCopy, { readonly kind: "open" }>;

/**
 * Opens the saved deck.
 *
 * @param savedCopy - the use case; keep it stable across renders
 * @returns the view, and the deletion of the copy
 */
export function useSavedDeck(savedCopy: SavedCopy): {
  readonly view: SavedDeckView;
  readonly remove: () => Promise<void>;
} {
  const [view, setView] = useState<SavedDeckView>({ kind: "opening" });
  // The copy on screen and the addresses its pictures hold in memory.
  const shown = useRef<{ copyId: string | null; addresses: string[] }>({
    copyId: null,
    addresses: [],
  });
  const lastCheck = useRef(0);

  const release = useCallback(() => {
    for (const address of shown.current.addresses) URL.revokeObjectURL(address);
    shown.current = { copyId: null, addresses: [] };
  }, []);

  const check = useCallback(async () => {
    const current = ++lastCheck.current;
    const isLatest = () => lastCheck.current === current;
    const opened = await savedCopy.open();
    if (!isLatest()) return;
    if (opened.kind !== "open") {
      release();
      setView(opened);
      return;
    }
    const { copy, readableUntil } = opened;
    if (shown.current.copyId === copy.copyId) {
      setView((held) =>
        held.kind === "open" ? { ...held, readableUntil } : held
      );
      return;
    }
    const pictures = await savedCopy.pictures(
      copy.copyId,
      pictureUrlsOf(copy.deck)
    );
    if (!isLatest()) return;
    release();
    const local = new Map(
      [...pictures].map(([url, blob]) => [url, URL.createObjectURL(blob)])
    );
    shown.current = { copyId: copy.copyId, addresses: [...local.values()] };
    setView({
      kind: "open",
      copy,
      deck: withLocalPictures(copy.deck, local),
      readableUntil,
    });
  }, [release, savedCopy]);

  useEffect(() => {
    const checkAgain = () => {
      if (document.visibilityState === "visible") void check();
    };
    void check();
    window.addEventListener("storage", checkAgain);
    window.addEventListener("pageshow", checkAgain);
    document.addEventListener("visibilitychange", checkAgain);
    return () => {
      lastCheck.current += 1;
      release();
      window.removeEventListener("storage", checkAgain);
      window.removeEventListener("pageshow", checkAgain);
      document.removeEventListener("visibilitychange", checkAgain);
    };
  }, [check, release]);

  const remove = useCallback(async () => {
    await savedCopy.remove();
    await check();
  }, [check, savedCopy]);

  return { view, remove };
}
