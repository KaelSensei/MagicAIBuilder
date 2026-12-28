"use client";
/**
 * The builds of a deck, read again each time a dialog that lists them opens.
 *
 * Deck building (ui).
 *
 * @module builder/builds/use-deck-builds
 */
import { useQuery } from "@tanstack/react-query";
import { fetchDeckBuildCards, fetchDeckBuilds } from "@/lib/db/deck-build-api";
import { mainBuildSaved } from "./builds-on-page";

/** The query's key, to read the list again after a change. */
export const deckBuildsKey = (deckId: string): readonly string[] => [
  "deck-builds",
  deckId,
];

/** The cards of every build, under the list's own key: what changes a build has both read again. */
export const buildCardsKey = (deckId: string): readonly string[] => [
  ...deckBuildsKey(deckId),
  "cards",
];

/** @param isOpen - whether the dialog is on screen */
export const useDeckBuilds = (deckId: string, isOpen: boolean) =>
  useQuery({
    queryKey: deckBuildsKey(deckId),
    queryFn: async () => {
      // Else a creation would name a main build older than the one on screen.
      await mainBuildSaved();
      return fetchDeckBuilds(deckId);
    },
    enabled: isOpen,
    staleTime: 0,
  });

/** @param isAsked - whether something on screen needs the cards of every build */
export const useDeckBuildCards = (deckId: string, isAsked: boolean) =>
  useQuery({
    queryKey: buildCardsKey(deckId),
    queryFn: async () => {
      await mainBuildSaved();
      return fetchDeckBuildCards(deckId);
    },
    enabled: isAsked,
    staleTime: 0,
  });
