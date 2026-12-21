"use client";
/**
 * What the completion page has written to the deck since its proposal was made, and the rule that
 * it sends one write at a time (I-76 slice 9).
 *
 * Deck building (client). The page adds cards one by one or all at once. Both tell this module, so
 * the add of everything left never writes a card twice and names the version those writes left.
 *
 * @module hooks/useCompletionWrites
 */
import { useIsMutating, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { CompletionBatch } from "@/lib/deck/add-completion";
import type { CompletionAnswer } from "@/lib/deck/completion-answer";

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

interface Progress {
  readonly version: number;
  readonly added: ReadonlySet<string>;
}

/**
 * The version to name next. Only the very next number shows that nobody else wrote in between;
 * otherwise the reviewed version stays, and the server refuses the add of everything left.
 */
const versionAfter = (known: number, answered: number | undefined) =>
  answered === known + 1 ? answered : known;

/** What is added so far, what is left, and how a button reports its write. */
export interface CompletionProgress {
  readonly isAdded: (item: string) => boolean;
  readonly left: CompletionBatch;
  readonly onAdded: (write: CompletionWrite) => void;
  readonly onTakenBack: (write: CompletionWrite) => void;
}

/**
 * @param answer - the proposal shown; a new one needs a new mount, with nothing added yet
 */
export function useCompletionProgress(
  answer: CompletionAnswer
): CompletionProgress {
  const [{ version, added }, setProgress] = useState<Progress>({
    version: answer.deckVersion,
    added: new Set(),
  });
  const isAdded = (item: string) => added.has(item);
  return {
    isAdded,
    left: {
      deckVersion: version,
      lines: answer.lines.filter(({ scryfallId }) => !isAdded(scryfallId)),
      basics: answer.basicLands.basics.filter(
        ({ name, count }) => count > 0 && !isAdded(name)
      ),
      heldBasics: answer.heldBasics,
    },
    onAdded: ({ items, version: answered }) =>
      setProgress((before) => ({
        version: versionAfter(before.version, answered),
        added: new Set([...before.added, ...items]),
      })),
    onTakenBack: ({ items, version: answered }) =>
      setProgress((before) => ({
        version: versionAfter(before.version, answered),
        added: new Set(
          [...before.added].filter((item) => !items.includes(item))
        ),
      })),
  };
}
