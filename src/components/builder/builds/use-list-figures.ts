"use client";
/**
 * The bracket estimate, the legality and the price of several lists of one deck (I-55 6.1).
 *
 * Deck building (ui), loaded with the builds' dialogs or screen. The rules are in
 * `build-figures.ts`; this module reads what they need. One read of the printings from Scryfall
 * gives both the legality and the price, so both are of the same moment. Lists of one deck share
 * most cards: the first list's printings are one read, and what the others add is another, so
 * that an edit of a build does not read the main build again.
 *
 * @module builder/builds/use-list-figures
 */
import { useMemo } from "react";
import {
  useQueries,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query";
import type { BracketAssessment } from "@/lib/deck/bracket-assessment";
import {
  assessmentOf,
  checkedLegality,
  judgedCards,
  legalityMarkOf,
  playedDeckOf,
  priceOf,
  problemsOf,
  type LegalityMark,
} from "@/lib/deck/builds/build-figures";
import type { BuildCard } from "@/lib/deck/builds/build-rows";
import { comboDataOf } from "@/lib/deck/combo-data-of";
import type { ComboData } from "@/lib/deck/explain-bracket";
import type { DeckFormat } from "@/lib/deck/formats";
import type {
  DeckLegalityCheck,
  DeckProblemReport,
} from "@/lib/deck/legality-report";
import type { GroupPrice } from "@/lib/deck/price-breakdown";
import {
  printingIdsOf,
  printingsQuery,
  PRINTINGS_KEY,
} from "@/lib/deck/printings-query";
import type { Deck } from "@/lib/deck/types";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { Combo } from "@/modules/combos";
import { combosQuery } from "@/modules/combos/client";

/**
 * Lists looked up for combos at once. The combo route answers a player 30 times a minute, and the
 * builder needs its share; a list past it says that its combos were not checked.
 */
const MAX_COMBO_LOOKUPS = 8;

/** Where the read of the printings stands. */
export type PrintingsRead =
  | { readonly kind: "loading" }
  | { readonly kind: "failed" }
  | {
      readonly kind: "ready";
      readonly printings: readonly ScryfallCard[];
      /** When Scryfall answered, in epoch milliseconds, by the older of the two reads. */
      readonly at: number;
    };

/** The figures of one list. */
export interface ListFigures {
  /** Null in a format without brackets. */
  readonly assessment: BracketAssessment | null;
  readonly combos: ComboData["kind"];
  readonly check: DeckLegalityCheck;
  readonly problems: DeckProblemReport;
  readonly legality: LegalityMark;
  /** Null until the prices are read. */
  readonly price: GroupPrice | null;
}

/** The figures of each list, in the order asked, and the read behind them. */
export interface FiguresOfLists {
  readonly figures: readonly ListFigures[];
  readonly read: PrintingsRead;
  readonly retry: () => void;
}

/**
 * @param lists - every card of each list, the main build's first; keep the same array between
 *   renders while the lists do not change
 */
export function useListFigures(
  lists: readonly (readonly BuildCard[])[],
  format: DeckFormat
): FiguresOfLists {
  const decks = useMemo(
    () => lists.map((cards) => playedDeckOf(cards, format)),
    [lists, format]
  );
  const read = usePrintings(decks);
  const queries = useQueryClient();
  const combos = useCombosOf(decks);
  const figures = useMemo(
    () => decks.map((deck, index) => figuresOf(deck, combos[index], read)),
    [decks, combos, read]
  );
  const retry = () =>
    void queries.refetchQueries({
      type: "active",
      queryKey: PRINTINGS_KEY,
      predicate: ({ state }) => state.status === "error",
    });
  return { figures, read, retry };
}

function figuresOf(
  deck: Deck,
  combos: ComboData,
  read: PrintingsRead
): ListFigures {
  const check = checkOf(deck, read);
  const problems = problemsOf(deck, check);
  return {
    assessment: assessmentOf(deck, combos),
    combos: combos.kind,
    check,
    problems,
    legality: legalityMarkOf(check, problems),
    price: read.kind === "ready" ? priceOf(deck, read.printings) : null,
  };
}

function checkOf(deck: Deck, read: PrintingsRead): DeckLegalityCheck {
  switch (read.kind) {
    case "loading":
      return { status: "checking", previous: null };
    case "failed":
      return { status: "failed" };
    case "ready":
      return checkedLegality(deck, read.printings, new Date(read.at));
    default: {
      const unknown: never = read;
      return unknown;
    }
  }
}

/** Plain data only: TanStack Query then keeps the same object between renders. */
function printingsRead(
  results: readonly UseQueryResult<ScryfallCard[]>[]
): PrintingsRead {
  const answers = results.flatMap(({ data, dataUpdatedAt }) =>
    data ? [{ data, dataUpdatedAt }] : []
  );
  if (answers.length < results.length) {
    const isLoading = results.some(({ isFetching }) => isFetching);
    return { kind: isLoading ? "loading" : "failed" };
  }
  return {
    kind: "ready",
    printings: answers.flatMap(({ data }) => data),
    at: Math.min(...answers.map(({ dataUpdatedAt }) => dataUpdatedAt)),
  };
}

function usePrintings(decks: readonly Deck[]): PrintingsRead {
  const queries = useMemo(() => {
    const [main = [], ...others] = decks.map((deck) =>
      printingIdsOf(judgedCards(deck))
    );
    const known = new Set(main);
    const added = [...new Set(others.flat())].filter((id) => !known.has(id));
    return (added.length > 0 ? [main, added] : [main]).map(printingsQuery);
  }, [decks]);
  return useQueries({ queries, combine: printingsRead });
}

const lookupsRead = (results: readonly UseQueryResult<Combo[]>[]) =>
  results.map(({ data, isError, dataUpdatedAt: updatedAt }) => ({
    data,
    isError,
    updatedAt,
  }));

/** The combos of each list; two lists with the same cards are one lookup. */
function useCombosOf(decks: readonly Deck[]): readonly ComboData[] {
  const lookups = useMemo(() => {
    const places = new Map<string, number>();
    const queries: ReturnType<typeof combosQuery>[] = [];
    const placeOf = decks.map((deck) => {
      const query = combosQuery(deck);
      const key = JSON.stringify(query.queryKey);
      const place = places.get(key) ?? queries.length;
      if (place === queries.length) {
        places.set(key, place);
        queries.push(query);
      }
      return place;
    });
    return { queries, placeOf };
  }, [decks]);
  const states = useQueries({
    queries: lookups.queries.map((query, place) => ({
      ...query,
      enabled: query.enabled && place < MAX_COMBO_LOOKUPS,
    })),
    combine: lookupsRead,
  });
  return useMemo(
    () =>
      lookups.placeOf.map((place): ComboData => {
        const state = states[place];
        // A list past the limit keeps an answer it already had.
        if (place >= MAX_COMBO_LOOKUPS && !state.data) {
          return { kind: "unavailable" };
        }
        const isEnabled = lookups.queries[place].enabled !== false;
        return comboDataOf({ ...state, isEnabled });
      }),
    [lookups, states]
  );
}
