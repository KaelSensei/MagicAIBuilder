"use client";
/**
 * Puts a printing of the card shown in the printing selector on the player's wanted list (I-56
 * slice 1, requirement 2.4).
 *
 * Collection context (client). The player pointed at one printing, so that exact one is wanted, one
 * copy, with the defaults for the rest. The request is loaded on the first press: the selector is
 * also part of a page that never needs it.
 *
 * @module hooks/useWantPrinting
 */
import { useCallback, useRef, useState } from "react";
import type { WantedRefusal } from "@/lib/collection/wanted/wanted-list-requests";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { useIsSignedIn } from "./useIsSignedIn";

/** What the last press came to. */
export type WantNews =
  | { readonly kind: "saving" }
  | {
      readonly kind: "added" | "listed";
      readonly printing: ScryfallCard;
    }
  | { readonly kind: "refused"; readonly why: WantedRefusal };

export interface WantPrintingControl {
  readonly news: WantNews | null;
  /** Adds a printing; a press during another does nothing. Undefined where nobody can want one. */
  readonly want: ((printing: ScryfallCard) => void) | undefined;
}

async function addExact(printing: ScryfallCard): Promise<WantNews> {
  try {
    const { addWanted } =
      await import("@/lib/collection/wanted/wanted-list-requests");
    const outcome = await addWanted({
      scryfallId: printing.id,
      strictness: "exact",
    });
    return outcome.kind === "refused"
      ? outcome
      : { kind: outcome.kind, printing };
  } catch {
    // The code of the request did not load.
    return { kind: "refused", why: "failed" };
  }
}

/** @param canWant - false where the list is already at hand */
export function useWantPrinting(canWant: boolean): WantPrintingControl {
  const isSignedIn = useIsSignedIn();
  const [news, setNews] = useState<WantNews | null>(null);
  const isSaving = useRef(false);

  const want = useCallback((printing: ScryfallCard) => {
    if (isSaving.current) return;
    isSaving.current = true;
    setNews({ kind: "saving" });
    void addExact(printing)
      .then(setNews)
      .finally(() => (isSaving.current = false));
  }, []);

  return { news, want: canWant && isSignedIn ? want : undefined };
}
