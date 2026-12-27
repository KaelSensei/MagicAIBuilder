"use client";
/**
 * What the completion page has written to the deck since its proposal was made, and the rule that
 * it sends one write at a time (I-76 slice 9).
 *
 * Deck building (client). The page adds cards one by one or all at once. Both tell this module, so
 * the add of everything left never writes a card twice and names the version those writes left.
 * What is left follows the player's swaps and skips; the basic lands stop following them once one is
 * written, or the page would give more lands than it has slots for.
 *
 * @module hooks/useCompletionWrites
 */
import { useIsMutating, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { CompletionBatch } from "@/lib/deck/add-completion";
import type { CompletionReview } from "@/lib/deck/completion-review";

/** The proposal's writes of one deck, as seen by each button of the page. */
export interface CompletionWriteTurn {
  /** Marks a mutation as one of the page's writes; every one of them must carry it. */
  readonly mutationKey: readonly unknown[];
  /** True while any of them runs. */
  readonly isBusy: boolean;
  /**
   * Starts a write unless one runs. It asks the cache, not `isBusy`: the second click of a double
   * click comes before the page has rendered the first.
   */
  readonly whenIdle: (write: () => void) => void;
}

/**
 * @param deckId - the deck the page completes
 * @returns the turn shared by every write button of that deck's page
 */
export function useCompletionWriteTurn(deckId: string): CompletionWriteTurn {
  const queryClient = useQueryClient();
  const mutationKey = ["deck-completion-write", deckId];
  return {
    mutationKey,
    isBusy: useIsMutating({ mutationKey }) > 0,
    whenIdle: (write) => {
      if (queryClient.isMutating({ mutationKey }) === 0) write();
    },
  };
}

/** One finished write: the lines (by printing) and basics (by name) it added or took back. */
export interface CompletionWrite {
  readonly items: readonly string[];
  /** The deck's version after it; absent when the answer carried none. */
  readonly version?: number;
}

/** The basic lands to give. */
type BasicsToGive = CompletionReview["basicLands"];

interface Progress {
  readonly version: number;
  readonly added: ReadonlySet<string>;
  /** The split a written basic land belongs to; null while none is written. */
  readonly writtenBasics: BasicsToGive | null;
}

const holdsABasic = (
  { basics }: BasicsToGive,
  items: Iterable<string>
): boolean => {
  const names = new Set<string>(basics.map(({ name }) => name));
  return [...items].some((item) => names.has(item));
};

/**
 * The version to name next. Only the very next number shows that nobody else wrote in between;
 * otherwise the reviewed version stays, and the server refuses the add of everything left.
 */
const versionAfter = (known: number, answered: number | undefined) =>
  answered === known + 1 ? answered : known;

/** The proposal the page shows, by what the server needs to know of it. */
type ReviewedProposal = Pick<CompletionBatch, "deckVersion" | "ruleVersion">;

/** What is added so far, what is left, and how a button reports its write. */
export interface CompletionProgress {
  readonly isAdded: (item: string) => boolean;
  /** The basic lands to show and to give. */
  readonly basicLands: CompletionReview["basicLands"];
  readonly left: CompletionBatch;
  readonly onAdded: (write: CompletionWrite) => void;
  readonly onTakenBack: (write: CompletionWrite) => void;
}

/**
 * @param proposal - the version it was made from and the rule that made it; a new proposal needs a
 *   new mount, with nothing added yet
 * @param review - the proposal with the player's choices
 */
export function useCompletionProgress(
  { deckVersion, ruleVersion }: ReviewedProposal,
  review: CompletionReview
): CompletionProgress {
  const [{ version, added, writtenBasics }, setProgress] = useState<Progress>({
    version: deckVersion,
    added: new Set(),
    writtenBasics: null,
  });
  const isAdded = (item: string) => added.has(item);
  const basicLands = writtenBasics ?? review.basicLands;
  return {
    isAdded,
    basicLands,
    left: {
      deckVersion: version,
      ruleVersion,
      lines: review.slots
        .filter(
          ({ card, isSkipped }) => !isSkipped && !isAdded(card.scryfallId)
        )
        .map(({ card }) => card),
      basics: basicLands.basics.filter(
        ({ name, count }) => count > 0 && !isAdded(name)
      ),
    },
    onAdded: ({ items, version: answered }) =>
      setProgress((before) => ({
        version: versionAfter(before.version, answered),
        added: new Set([...before.added, ...items]),
        writtenBasics:
          before.writtenBasics ??
          (holdsABasic(basicLands, items) ? basicLands : null),
      })),
    onTakenBack: ({ items, version: answered }) =>
      setProgress((before) => {
        const stays = [...before.added].filter((item) => !items.includes(item));
        const { writtenBasics: written } = before;
        return {
          version: versionAfter(before.version, answered),
          added: new Set(stays),
          writtenBasics:
            written && holdsABasic(written, stays) ? written : null,
        };
      }),
  };
}
