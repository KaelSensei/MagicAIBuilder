"use client";
/**
 * The deck a reader exports from its page: the list on screen, named after the build it is, so that
 * the files of two builds do not have the same name (I-55 9.2, 9.3).
 *
 * Deck building (ui), for the public deck page and the share page.
 *
 * @module hooks/useExportedDeck
 */
import { useMemo } from "react";
import type { DeckWithShownBuilds } from "@/lib/deck/builds/shown-build-head";

/** @returns the deck itself on its main build; the same object until the deck changes */
export function useExportedDeck<
  Deck extends { readonly name: string } & Pick<
    DeckWithShownBuilds,
    "shownBuild"
  >,
>(deck: Deck): Deck {
  return useMemo(
    () =>
      deck.shownBuild
        ? { ...deck, name: `${deck.name} - ${deck.shownBuild.name}` }
        : deck,
    [deck]
  );
}
