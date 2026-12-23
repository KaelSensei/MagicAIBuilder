import { libraryBracket } from "@/lib/deck/library-bracket";
import type { Deck } from "@/lib/deck/types";

export type DecksViewMode = "grid" | "list";

/** What My Decks can be sorted by. */
export type DecksSortKey = "updatedAt" | "name" | "bracket";
export type DecksSortDir = "asc" | "desc";

const DECKS_VIEW_MODE_KEY = "mab-decks-view-mode";

function isDecksViewMode(value: string): value is DecksViewMode {
  return value === "grid" || value === "list";
}

export function getStoredDecksViewMode(): DecksViewMode | null {
  try {
    const raw = globalThis.localStorage?.getItem(DECKS_VIEW_MODE_KEY);
    if (raw === null) return null;
    if (isDecksViewMode(raw)) return raw;
    return null;
  } catch {
    return null;
  }
}

export function storeDecksViewMode(mode: DecksViewMode): void {
  try {
    globalThis.localStorage?.setItem(DECKS_VIEW_MODE_KEY, mode);
  } catch {
    // ignore: preference persistence should not break UI
  }
}

/** How My Decks is ordered: by what, and which way. */
export interface DecksSort {
  readonly key: DecksSortKey;
  readonly dir: DecksSortDir;
}

/** The orders My Decks offers, as its select lists them. */
const DECKS_SORTS: readonly DecksSort[] = [
  { key: "updatedAt", dir: "desc" },
  { key: "updatedAt", dir: "asc" },
  { key: "name", dir: "asc" },
  { key: "name", dir: "desc" },
  { key: "bracket", dir: "asc" },
  { key: "bracket", dir: "desc" },
];

/** Newest edit first, until the player chooses another order. */
export const DEFAULT_DECKS_SORT: DecksSort = { key: "updatedAt", dir: "desc" };

const DECKS_SORT_KEY = "mab-decks-sort";

/** A sort as one word, `name:asc`: the select's option values and the stored preference. */
export function formatDecksSort({ key, dir }: DecksSort): string {
  return `${key}:${dir}`;
}

/**
 * @param word - a sort as {@link formatDecksSort} writes it, unchecked
 * @returns the sort, or `null` when My Decks does not offer it
 */
export function parseDecksSort(word: string): DecksSort | null {
  return DECKS_SORTS.find((sort) => formatDecksSort(sort) === word) ?? null;
}

/**
 * @returns the sort this browser remembers for My Decks, or `null` when it
 *   remembers none or its storage is blocked
 */
export function getStoredDecksSort(): DecksSort | null {
  try {
    return parseDecksSort(
      globalThis.localStorage.getItem(DECKS_SORT_KEY) ?? ""
    );
  } catch {
    // Blocked storage: the page keeps its default order.
    return null;
  }
}

/**
 * Remembers the sort of My Decks in this browser. Blocked or full storage is
 * ignored: the order still applies until the page closes.
 *
 * @param sort - the order the player chose
 */
export function storeDecksSort(sort: DecksSort): void {
  try {
    globalThis.localStorage.setItem(DECKS_SORT_KEY, formatDecksSort(sort));
  } catch {
    // A preference that cannot be stored must not break the page.
  }
}

/** Fields the library search can match without loading the rest of a deck. */
interface DeckQueryTarget {
  readonly name: string;
  readonly commander: { readonly name: string } | null;
  readonly partner: { readonly name: string } | null;
}

/**
 * Filters a loaded deck library by deck, commander, or partner name.
 *
 * @param decks - decks already on the library page
 * @param query - the visitor's search text
 * @returns decks whose name or commander identity contains the query
 */
export function filterDecksByQuery<T extends DeckQueryTarget>(
  decks: readonly T[],
  query: string
): readonly T[] {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) return decks;

  return decks.filter((deck) => {
    const name = deck.name.toLowerCase();
    const commander = deck.commander?.name.toLowerCase() ?? "";
    const partner = deck.partner?.name.toLowerCase() ?? "";
    return name.includes(needle) || commander.includes(needle) || partner.includes(needle);
  });
}

export function sortDecks(
  decks: readonly Deck[],
  key: DecksSortKey,
  dir: DecksSortDir
): readonly Deck[] {
  const dirMul = dir === "asc" ? 1 : -1;
  const copy = [...decks];

  copy.sort((a, b) => {
    if (key === "updatedAt") {
      const av = a.updatedAt instanceof Date ? a.updatedAt.getTime() : new Date(a.updatedAt).getTime();
      const bv = b.updatedAt instanceof Date ? b.updatedAt.getTime() : new Date(b.updatedAt).getTime();
      return (av - bv) * dirMul;
    }

    if (key === "name") {
      return a.name.localeCompare(b.name) * dirMul;
    }

    if (key === "bracket") {
      // 0, below every bracket, for a deck whose format has none.
      const ab = libraryBracket(a)?.level ?? 0;
      const bb = libraryBracket(b)?.level ?? 0;
      return (ab - bb) * dirMul;
    }

    const _exhaustive: never = key;
    return _exhaustive;
  });

  return copy;
}

