"use client";
/**
 * The state of one comparison page: the line as last read, the rows and the
 * deck the visitor chose to see, and the retry of a row that failed to load.
 *
 * The first render shows everything, as the server's does; the device's
 * choices apply right after hydration.
 *
 * @module precon/use-line-comparison
 */
import { useEffect, useState } from "react";
import type {
  ComparisonRow,
  ComparisonRowKind,
  PreconColumn,
} from "@/lib/deck/precon-comparison";
import {
  focusedDeckOf,
  storedHiddenRows,
  storeFocusedDeck,
  storeHiddenRows,
} from "@/lib/precon/comparison-preference";
import type { LineComparison } from "@/lib/precon/line-comparison";
import { fetchLineComparison } from "@/lib/precon/line-comparison-client";

/** Where the last retry stands. */
export type RetryState = "idle" | "loading" | "failed" | "done";

const NOTHING_HIDDEN: ReadonlySet<ComparisonRowKind> = new Set();

/** What the page shows, and the handlers that change it. */
export interface LineComparisonState {
  readonly line: LineComparison;
  /** The decks shown: the focused one alone, or every deck. */
  readonly decks: readonly PreconColumn[];
  /** The rows shown, in the table's order. */
  readonly rows: readonly ComparisonRow[];
  /** The rows a visitor can show or hide: every row but the coming ones. */
  readonly availableRows: readonly ComparisonRow[];
  /** The rows no deck of the line has a value for yet. */
  readonly comingRows: readonly ComparisonRow[];
  readonly hiddenRows: ReadonlySet<ComparisonRowKind>;
  readonly focusedId: string | null;
  readonly retryState: RetryState;
  readonly toggleRow: (row: ComparisonRowKind) => void;
  /** Shows one deck alone, or every deck with `null`. */
  readonly focusDeck: (deckId: string | null) => void;
  /** Reads the line again; resolves to whether every row now has its figures. */
  readonly retry: () => Promise<boolean>;
}

/** @param initial - the comparison the server put in the page */
export function useLineComparison(
  initial: LineComparison
): LineComparisonState {
  const [line, setLine] = useState(initial);
  const [hiddenRows, setHiddenRows] = useState(NOTHING_HIDDEN);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [retryState, setRetryState] = useState<RetryState>("idle");
  const { line: lineCode, decks, rows } = line.comparison;

  useEffect(() => {
    setHiddenRows(storedHiddenRows());
    setChosenId(focusedDeckOf(lineCode));
  }, [lineCode]);

  const toggleRow = (row: ComparisonRowKind) => {
    const next = new Set(hiddenRows);
    if (!next.delete(row)) next.add(row);
    setHiddenRows(next);
    storeHiddenRows(next);
  };

  const focusDeck = (deckId: string | null) => {
    setChosenId(deckId);
    storeFocusedDeck(lineCode, deckId);
  };

  const retry = async (): Promise<boolean> => {
    setRetryState("loading");
    const answer = await fetchLineComparison(lineCode);
    if (answer !== null) setLine(answer);
    const isCleared = answer !== null && !hasFailedRow(answer);
    setRetryState(isCleared ? "done" : "failed");
    return isCleared;
  };

  const availableRows = rows.filter((row) => !isComingRow(row));
  const focused = decks.find((deck) => deck.id === chosenId);
  return {
    line,
    decks: focused ? [focused] : decks,
    rows: availableRows.filter(({ row }) => !hiddenRows.has(row)),
    availableRows,
    comingRows: rows.filter(isComingRow),
    hiddenRows,
    focusedId: focused?.id ?? null,
    retryState,
    toggleRow,
    focusDeck,
    retry,
  };
}

function hasFailedRow({ comparison }: LineComparison): boolean {
  return comparison.rows.some(isFailedRow);
}

/** A row that failed to load is not a coming one: it stays, with its retry. */
function isComingRow(row: ComparisonRow): boolean {
  return row.cells.every((cell) => cell.label === "notComputedYet");
}

/** @returns whether a deck's cell of this row could not be read */
export function isFailedRow(row: ComparisonRow): boolean {
  return row.cells.some((cell) => cell.label === "unavailable");
}
