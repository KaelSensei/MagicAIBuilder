"use client";
/**
 * One side of a comparison: the main build, a build or a saved version of the deck, with its cards
 * read once the player chooses it (I-55 3.8).
 *
 * Deck building (ui), loaded with `CompareBuildsDialog`. Every build is resolved against the main
 * build on screen, so that two lists read at different times still share one main build.
 *
 * @module builder/builds/use-compared-list
 */
import { useEffect, useMemo } from "react";
import { skipToken, useQuery } from "@tanstack/react-query";
import { fetchSnapshotCards } from "@/lib/db/snapshot-api";
import { shownBuild, type BuildAddress } from "@/lib/deck/builds/build-editor";
import type { EditableBuild } from "@/lib/deck/builds/build-edit";
import type { BuildCard } from "@/lib/deck/builds/build-rows";
import {
  buildView,
  cardsOfView,
  type BuildCards,
  type HeldChange,
} from "@/lib/deck/builds/build-view";
import { pageBuilds, useBuildEntry } from "./builds-on-page";
import { failureKind } from "./request-failure";

/** A list the player can choose. */
export type ComparedSide =
  | { readonly kind: "main" }
  | { readonly kind: "build"; readonly slug: string }
  | { readonly kind: "version"; readonly id: string };

/** The build on screen, whose main build every side shares. */
export interface ComparedFrom {
  readonly address: BuildAddress;
  /** Its cards as they show, the edits on their way included. */
  readonly cards: EditableBuild;
}

/** The cards of a side, or why there are none yet. */
export type ComparedList =
  | {
      readonly kind: "ready";
      readonly cards: readonly BuildCard[];
      /** The changes the build does not apply, for the player to check. */
      readonly held: readonly HeldChange[];
    }
  | { readonly kind: "loading" }
  | { readonly kind: "gone" }
  | {
      readonly kind: "failed";
      readonly reason: ReturnType<typeof failureKind>;
      readonly retry: () => void;
    };

const LOADING: ComparedList = { kind: "loading" };
const GONE: ComparedList = { kind: "gone" };

function resolved(build: BuildCards): ComparedList {
  const view = buildView(build);
  return { kind: "ready", cards: cardsOfView(view), held: view.held };
}

/** @param side - the list chosen; only its own request is sent */
export function useComparedList(
  { address, cards }: ComparedFrom,
  side: ComparedSide
): ComparedList {
  const other = useOtherBuild(
    address.deckId,
    side.kind === "build" && side.slug !== address.slug ? side.slug : null,
    cards.main
  );
  const version = useVersion(
    address.deckId,
    side.kind === "version" ? side.id : null
  );
  const own = useMemo(
    () => resolved(side.kind === "main" ? { ...cards, changes: [] } : cards),
    [cards, side.kind]
  );
  switch (side.kind) {
    case "main":
      return own;
    case "build":
      return side.slug === address.slug ? own : other;
    case "version":
      return version;
    default: {
      const unknown: never = side;
      return unknown;
    }
  }
}

/** Another build of the deck, through the page's own editor: its unsaved edits count too. */
function useOtherBuild(
  deckId: string,
  slug: string | null,
  main: readonly BuildCard[]
): ComparedList {
  const address = useMemo(() => ({ deckId, slug: slug ?? "" }), [deckId, slug]);
  const entry = useBuildEntry(address);
  useEffect(() => {
    if (address.slug !== "") void pageBuilds.open(address);
  }, [address]);
  return useMemo(() => {
    switch (entry?.kind) {
      case undefined:
      case "loading":
        return LOADING;
      case "gone":
        return GONE;
      case "failed":
        return {
          kind: "failed",
          reason: entry.isSignedOut ? "signedOut" : "other",
          retry: () => void pageBuilds.open(address),
        };
      case "open":
        return resolved(shownBuild({ ...entry.build, main }));
      default: {
        const unknown: never = entry;
        return unknown;
      }
    }
  }, [entry, main, address]);
}

/** A saved version, which never changes once stored. */
function useVersion(deckId: string, id: string | null): ComparedList {
  const { data, error, refetch } = useQuery({
    queryKey: ["deck-snapshot-cards", deckId, id],
    queryFn: id === null ? skipToken : () => fetchSnapshotCards(deckId, id),
    staleTime: Infinity,
  });
  return useMemo(() => {
    if (data) return { kind: "ready", cards: data, held: [] };
    if (data === null) return GONE;
    return error
      ? {
          kind: "failed",
          reason: failureKind(error),
          retry: () => void refetch(),
        }
      : LOADING;
  }, [data, error, refetch]);
}
