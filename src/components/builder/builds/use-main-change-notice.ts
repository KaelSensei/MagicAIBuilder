"use client";
/**
 * Tells the player which builds a change of the main build moved, once it is saved (I-55 4.5).
 *
 * Deck building (ui). Hung on `BuildsDialog`, which the builder already loads on demand and keeps
 * mounted while it is closed, so the builder's first load does not know of it. A deck without
 * another build is asked for once, then left alone.
 *
 * Not responsible for: which builds moved (`main-change-notice.ts`).
 *
 * @module builder/builds/use-main-change-notice
 */
import { useCallback, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useToastStore } from "@/hooks/useToast";
import { fetchDeckBuildCards } from "@/lib/db/deck-build-api";
import { buildListOf, type BuildCard } from "@/lib/deck/builds/build-rows";
import {
  mainCardsOf,
  movedBuilds,
  type MovedBuild,
} from "@/lib/deck/builds/main-change-notice";
import { diffBuild } from "@/lib/deck/deck-build";
import { useDeckStore } from "@/lib/deck/store";
import { isDeckStub } from "@/lib/deck/store-factories";
import type { Deck } from "@/lib/deck/types";
import { buildCardsKey } from "./use-deck-builds";

/** Edits this close together make one notice. */
const QUIET_MS = 1_000;

/** Builds told in full; the others are named. */
const TOLD_IN_FULL = 3;

/** The deck, once every edit of it is stored and its cards are loaded. */
function savedDeck(deckId: string): Deck | null {
  const { decks, isSyncing, isSavingPaused } = useDeckStore.getState();
  if (isSyncing || isSavingPaused) return null;
  const deck = Object.hasOwn(decks, deckId) ? decks[deckId] : null;
  return deck && !isDeckStub(deck) ? deck : null;
}

const hasOtherCards = (
  before: readonly BuildCard[],
  after: readonly BuildCard[]
): boolean => diffBuild(buildListOf(before), buildListOf(after)).length > 0;

/** @param isMainShown - whether the main build is the one on screen */
export function useMainChangeNotice(
  deckId: string,
  isMainShown: boolean
): void {
  const queries = useQueryClient();
  const textOf = useNoticeText();
  // Read when a notice is due: another language does not start the watch again.
  const words = useRef(textOf);
  useEffect(() => {
    words.current = textOf;
  }, [textOf]);

  useEffect(() => {
    if (!isMainShown) return;
    let last: readonly BuildCard[] | null = null;
    let isAlone = false;
    let isOver = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const tell = async (
      { format }: Deck,
      before: readonly BuildCard[],
      after: readonly BuildCard[]
    ) => {
      const { builds } = await queries.fetchQuery({
        queryKey: buildCardsKey(deckId),
        queryFn: () => fetchDeckBuildCards(deckId),
        staleTime: 0,
      });
      isAlone = builds.length === 0;
      const moved = movedBuilds({ format, before, after, builds });
      if (isOver || moved.length === 0) return;
      const type = moved.some(({ needsAttention }) => needsAttention)
        ? "warning"
        : "info";
      useToastStore.getState().add(type, words.current(moved));
    };
    const look = () => {
      const deck = savedDeck(deckId);
      if (!deck) return;
      const before = last;
      const after = mainCardsOf(deck);
      last = after;
      if (before === null || isAlone || !hasOtherCards(before, after)) return;
      // The builds could not be read: their list says so when the player opens it.
      tell(deck, before, after).catch(() => undefined);
    };

    look();
    const unsubscribe = useDeckStore.subscribe(() => {
      clearTimeout(timer);
      timer = setTimeout(look, QUIET_MS);
    });
    return () => {
      isOver = true;
      clearTimeout(timer);
      unsubscribe();
    };
  }, [deckId, isMainShown, queries]);
}

/** @returns the notice, one sentence per build */
function useNoticeText(): (moved: readonly MovedBuild[]) => string {
  const t = useTranslations("builder.builds.notice");
  return useCallback(
    (moved) => {
      const factsOf = (build: MovedBuild): string => {
        const { estimate, gameChangers, passedTarget, illegal, held } = build;
        return [
          gameChangers.length > 0
            ? t("gameChangers", {
                count: gameChangers.length,
                names: gameChangers.join(", "),
              })
            : null,
          estimate && t("estimate", { ...estimate }),
          passedTarget && t("aboveTarget", { target: passedTarget }),
          illegal && t("illegal", { count: illegal.after }),
          held && t("held", { count: held.after }),
        ]
          .filter((fact) => fact !== null)
          .join(t("separator"));
      };
      const others = moved.slice(TOLD_IN_FULL).map(({ name }) => name);
      return [
        t("title"),
        ...moved
          .slice(0, TOLD_IN_FULL)
          .map((build) =>
            t("build", { name: build.name, facts: factsOf(build) })
          ),
        ...(others.length > 0
          ? [t("others", { names: others.join(", ") })]
          : []),
      ].join(" ");
    },
    [t]
  );
}
