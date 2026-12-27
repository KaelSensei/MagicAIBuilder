"use client";
/**
 * The figures of every build of a deck, for the dialog that lists them (I-55 3.1).
 *
 * Deck building (ui), loaded with `BuildsDialog`.
 *
 * @module builder/builds/use-builds-figures
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchDeckBuildCards } from "@/lib/db/deck-build-api";
import type { BuildCard } from "@/lib/deck/builds/build-rows";
import { buildView, cardsOfView } from "@/lib/deck/builds/build-view";
import type { DeckBuildCards } from "@/lib/deck/builds/deck-build-cards";
import type { DeckFormat } from "@/lib/deck/formats";
import { mainBuildSaved } from "./builds-on-page";
import { deckBuildsKey } from "./use-deck-builds";
import { useListFigures, type ListFigures } from "./use-list-figures";

const MAIN = "main";
const NO_LISTS: ReadonlyMap<string, readonly BuildCard[]> = new Map();

function listsOf({
  main,
  builds,
}: DeckBuildCards): ReadonlyMap<string, readonly BuildCard[]> {
  return new Map([
    [MAIN, main],
    ...builds.map(({ id, changes }): [string, readonly BuildCard[]] => [
      id,
      cardsOfView(buildView({ main, changes })),
    ]),
  ]);
}

/** The figures of the main build and of each build by its id, undefined until they are read. */
export interface BuildsFigures {
  readonly main: ListFigures | undefined;
  readonly of: (buildId: string) => ListFigures | undefined;
  /** Whether the cards of the builds could not be read. */
  readonly isFailed: boolean;
  readonly retry: () => void;
}

/** @param isOpen - whether the dialog is on screen */
export function useBuildsFigures(
  deckId: string,
  format: DeckFormat,
  isOpen: boolean
): BuildsFigures {
  const { data, isError, refetch } = useQuery({
    // Under the list's own key: what changes a build has both read again.
    queryKey: [...deckBuildsKey(deckId), "cards"],
    queryFn: async () => {
      await mainBuildSaved();
      return fetchDeckBuildCards(deckId);
    },
    enabled: isOpen,
    staleTime: 0,
  });
  const lists = useMemo(() => (data ? listsOf(data) : NO_LISTS), [data]);
  const cards = useMemo(() => [...lists.values()], [lists]);
  const { figures } = useListFigures(cards, format);
  const byId = useMemo(
    () => new Map([...lists.keys()].map((id, index) => [id, figures[index]])),
    [lists, figures]
  );
  return {
    main: byId.get(MAIN),
    of: (buildId) => byId.get(buildId),
    isFailed: isError && !data,
    retry: () => void refetch(),
  };
}
