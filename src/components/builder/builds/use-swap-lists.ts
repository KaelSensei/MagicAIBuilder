"use client";
/**
 * Every list of a deck with the cards it takes to play it, for the swap kit (I-55 7.4).
 *
 * Deck building (ui), loaded with `SwapKitDialog`. The lists are read as stored, once the edits of
 * this page are saved, and again when the player comes back from another tab.
 *
 * @module builder/builds/use-swap-lists
 */
import { useMemo } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import {
  fetchDeckBuildCards,
  fetchDeckBuilds,
  type DeckBuildsAnswer,
} from "@/lib/db/deck-build-api";
import { rowsInBuild } from "@/lib/deck/builds/build-copies";
import { buildKey } from "@/lib/deck/builds/build-editor";
import { buildView, type HeldChange } from "@/lib/deck/builds/build-view";
import type { DeckBuildCards } from "@/lib/deck/builds/deck-build-cards";
import type { KitBuild } from "@/lib/deck/builds/swap-kit";
import { mainBuildSaved, pageBuilds } from "./builds-on-page";
import { storedBuild } from "./stored-build";
import { deckBuildsKey } from "./use-deck-builds";

/** The main build's value among the lists; no id of a build is this. */
export const MAIN_LIST = "main";

/** One list of the deck. */
export interface SwapList extends KitBuild {
  /** The build's id, or {@link MAIN_LIST}. */
  readonly id: string;
  readonly slug: string | null;
  /** The changes that wait for the player's review: the list has the main build's cards there. */
  readonly held: readonly HeldChange[];
}

/** Every list of the deck. */
export interface SwapLists {
  readonly main: SwapList;
  readonly builds: readonly SwapList[];
  /** The builds whose last edits in this page could not be saved. */
  readonly unsaved: readonly string[];
}

interface StoredLists {
  readonly list: DeckBuildsAnswer;
  readonly cards: DeckBuildCards;
  readonly unsaved: readonly string[];
}

async function readStoredLists(deckId: string): Promise<StoredLists> {
  await mainBuildSaved();
  const list = await fetchDeckBuilds(deckId);
  await Promise.all(
    list.builds.map(({ slug }) => storedBuild({ deckId, slug }))
  );
  const entries = pageBuilds.entries.getState();
  const unsaved = list.builds.flatMap(({ slug, name }) => {
    const entry = entries[buildKey({ deckId, slug })];
    return entry?.kind === "open" && entry.build.waiting.length > 0
      ? [name]
      : [];
  });
  return { list, cards: await fetchDeckBuildCards(deckId), unsaved };
}

/** @returns the lists, null until they are read, and the read itself */
export function useSwapLists(deckId: string): {
  readonly lists: SwapLists | null;
  readonly query: Pick<UseQueryResult, "isError" | "error" | "refetch">;
} {
  const t = useTranslations("builder.builds");
  const mainName = t("main");
  const query = useQuery({
    queryKey: [...deckBuildsKey(deckId), "swap"],
    queryFn: () => readStoredLists(deckId),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  const { data, isFetchedAfterMount } = query;
  const lists = useMemo(() => {
    if (!data || !isFetchedAfterMount) return null;
    const { main } = data.cards;
    const changesOf = new Map(
      data.cards.builds.map(({ id, changes }) => [id, changes])
    );
    return {
      main: {
        id: MAIN_LIST,
        slug: null,
        name: mainName,
        cards: main,
        held: [],
        assembledSeparately: false,
      },
      builds: data.list.builds.flatMap(
        ({ id, slug, name, assembledSeparately }) => {
          // Deleted between the two reads.
          const changes = changesOf.get(id);
          if (!changes) return [];
          const cards = rowsInBuild(main, changes);
          const { held } = buildView({ main, changes });
          return [{ id, slug, name, assembledSeparately, cards, held }];
        }
      ),
      unsaved: data.unsaved,
    };
  }, [data, isFetchedAfterMount, mainName]);
  return { lists, query };
}
