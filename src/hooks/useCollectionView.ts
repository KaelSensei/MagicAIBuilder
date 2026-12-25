"use client";
/**
 * What the player asked the collection page to show: words, filter, set, order
 * and layout. The browser remembers the last two.
 *
 * Collection context, client hook.
 *
 * @module hooks/useCollectionView
 */
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  DEFAULT_COLLECTION_SORT,
  type CollectionFilter,
  type CollectionSort,
  type CollectionView,
} from "@/lib/collection/collection-view";
import type { ChosenSet } from "@/lib/collection/collection-sets";
import {
  storeCollectionLayout,
  storeCollectionSort,
  storedCollectionLayout,
  storedCollectionSort,
  type CollectionLayout,
} from "@/lib/collection/collection-view-preference";

/** The choices of the page's controls, and the handlers that change them. */
export interface CollectionViewChoices {
  /** The words as typed. `view` follows them once the browser has time to arrange the rows. */
  readonly query: string;
  /** The same object until the player asks for something else. */
  readonly view: CollectionView;
  readonly layout: CollectionLayout;
  readonly setQuery: (query: string) => void;
  readonly setFilter: (filter: CollectionFilter) => void;
  /** Shows one set alone, or every set with `null`. */
  readonly setCardSet: (set: ChosenSet | null) => void;
  readonly chooseSort: (sort: CollectionSort) => void;
  readonly chooseLayout: (layout: CollectionLayout) => void;
  /** Drops the words, the filter and the set; the order stays. */
  readonly showEveryCard: () => void;
}

/**
 * The first render uses the defaults, as the server's does; the remembered
 * layout and order apply right after hydration.
 */
export function useCollectionView(): CollectionViewChoices {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<CollectionFilter>("all");
  const [cardSet, setCardSet] = useState<ChosenSet | null>(null);
  const [sort, setSort] = useState(DEFAULT_COLLECTION_SORT);
  const [layout, setLayout] = useState<CollectionLayout>("list");

  useEffect(() => {
    const storedLayout = storedCollectionLayout();
    if (storedLayout) setLayout(storedLayout);
    const storedSort = storedCollectionSort();
    if (storedSort) setSort(storedSort);
  }, []);

  // A letter shows at once, even while 20,000 rows are being arranged.
  const settledQuery = useDeferredValue(query);
  const view = useMemo(
    () => ({ query: settledQuery, filter, set: cardSet, sort }),
    [settledQuery, filter, cardSet, sort]
  );

  const chooseSort = useCallback((chosen: CollectionSort) => {
    setSort(chosen);
    storeCollectionSort(chosen);
  }, []);

  const chooseLayout = useCallback((chosen: CollectionLayout) => {
    setLayout(chosen);
    storeCollectionLayout(chosen);
  }, []);

  const showEveryCard = useCallback(() => {
    setQuery("");
    setFilter("all");
    setCardSet(null);
  }, []);

  return {
    query,
    view,
    layout,
    setQuery,
    setFilter,
    setCardSet,
    chooseSort,
    chooseLayout,
    showEveryCard,
  };
}
