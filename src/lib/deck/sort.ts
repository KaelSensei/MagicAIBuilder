// Card sorting and grouping logic for the DeckEditor
import { CARD_CATEGORIES, type DeckCard } from "./types";

// ─── Types ─────────────────────────────────────────────────────────────────

/**
 * What the deck can be sorted by. The toolbar offers the first five; the Table
 * view's column headings also offer the others (I-37 requirement 2.5).
 */
export type SortField =
  | "cmc"
  | "name"
  | "price"
  | "color"
  | "type"
  | "quantity"
  | "manaCost"
  | "category"
  | "ownership";
export type SortDirection = "asc" | "desc";
export type GroupBy = "none" | "type" | "cmc" | "color";

export interface SortPreference {
  sortField: SortField;
  sortDirection: SortDirection;
  groupBy: GroupBy;
}

export const DEFAULT_SORT_PREFERENCE: SortPreference = {
  sortField: "cmc",
  sortDirection: "asc",
  groupBy: "type",
};

// ─── Color ordering (WUBRG) ───────────────────────────────────────────────

const COLOR_ORDER: Record<string, number> = { W: 0, U: 1, B: 2, R: 3, G: 4 };

/** Returns a numeric sort key for a set of colors (WUBRG, then multi, then colorless). */
function colorSortKey(colors: readonly string[]): number {
  if (colors.length === 0) return 6; // colorless last
  if (colors.length > 1) return 5;  // multicolor before colorless
  return COLOR_ORDER[colors[0]] ?? 4;
}

/**
 * Orders cards by the colors of their mana cost, then by mana value; a card
 * without a cost, such as a land (CR 202.1b), comes after the colorless ones.
 */
function manaCostSortKey({ manaCost }: DeckCard): number {
  if (!manaCost) return 7;
  return colorSortKey([...new Set(manaCost.match(/[WUBRG]/g))]);
}

/** The key of a card's color group. */
function colorGroupKey(card: DeckCard): string {
  const colors = card.colorIdentity;
  if (colors.length === 0) return "Colorless";
  if (colors.length > 1) return "Multicolor";
  const map: Record<string, string> = { W: "White", U: "Blue", B: "Black", R: "Red", G: "Green" };
  return map[colors[0]] ?? "Other";
}

const COLOR_GROUP_ORDER = ["White", "Blue", "Black", "Red", "Green", "Multicolor", "Colorless"];

// ─── Sorting ──────────────────────────────────────────────────────────────

type Comparator = (a: DeckCard, b: DeckCard) => number;

/** How many copies of a card the player's collection lacks. */
export type MissingCopies = (card: DeckCard) => number;

const SORT_COMPARATORS: Record<SortField, Comparator> = {
  cmc: (a, b) => a.cmc - b.cmc,
  name: (a, b) => a.name.localeCompare(b.name),
  price: (a, b) => (a.price ?? -1) - (b.price ?? -1),
  color: (a, b) => colorSortKey(a.colorIdentity) - colorSortKey(b.colorIdentity),
  type: (a, b) => a.typeLine.localeCompare(b.typeLine),
  quantity: (a, b) => a.quantity - b.quantity,
  manaCost: (a, b) =>
    manaCostSortKey(a) - manaCostSortKey(b) || a.cmc - b.cmc,
  category: (a, b) =>
    CARD_CATEGORIES.indexOf(a.category) - CARD_CATEGORIES.indexOf(b.category),
  // A card does not know the collection: `sortByMissingCopies` is told it.
  ownership: () => 0,
};

/** The cards in the comparator's order or its reverse; ties always go by name. */
function sortedWith(
  cards: readonly DeckCard[],
  comparator: Comparator,
  direction: SortDirection
): DeckCard[] {
  return [...cards].sort((a, b) => {
    const primary = comparator(a, b);
    if (primary !== 0) return direction === "asc" ? primary : -primary;
    return a.name.localeCompare(b.name);
  });
}

/**
 * Sorts a list of deck cards by the given field and direction. "ownership"
 * leaves them in the order of their names: {@link sortByMissingCopies} sorts by it.
 */
export function sortCards(
  cards: readonly DeckCard[],
  field: SortField,
  direction: SortDirection
): DeckCard[] {
  return sortedWith(cards, SORT_COMPARATORS[field], direction);
}

/** Sorts deck cards by the copies the player's collection lacks. */
export function sortByMissingCopies(
  cards: readonly DeckCard[],
  missingCopiesOf: MissingCopies,
  direction: SortDirection
): DeckCard[] {
  return sortedWith(
    cards,
    (a, b) => missingCopiesOf(a) - missingCopiesOf(b),
    direction
  );
}

// ─── Grouping ─────────────────────────────────────────────────────────────

/** The last mana value group, which also takes every higher mana value. */
export const TOP_MANA_VALUE_GROUP = 7;

/** A section of the deck, under the grouping the player chose. */
export interface CardGroup {
  /**
   * What the cards share: a category, a mana value, a color, or "all". It is
   * stored as the group's fold, so it never changes with the language;
   * `DeckCardGroup` names the group for the reader.
   */
  key: string;
  cards: DeckCard[];
  /**
   * Every card of the group, set only while the in-deck filter is on: `cards`
   * then holds the matches alone (`filterCardGroups`).
   */
  allCards?: DeckCard[];
}

function buildCmcGroups(cards: DeckCard[]): CardGroup[] {
  const buckets = new Map<number, DeckCard[]>();
  for (const card of cards) {
    const cmc = Math.min(card.cmc, TOP_MANA_VALUE_GROUP);
    const existing = buckets.get(cmc) ?? [];
    existing.push(card);
    buckets.set(cmc, existing);
  }
  return Array.from(buckets.entries())
    .sort(([a], [b]) => a - b)
    .map(([cmc, groupCards]) => ({
      key: String(cmc),
      cards: groupCards,
    }));
}

function buildColorGroups(cards: DeckCard[]): CardGroup[] {
  const buckets = new Map<string, DeckCard[]>();
  for (const card of cards) {
    const key = colorGroupKey(card);
    const existing = buckets.get(key) ?? [];
    existing.push(card);
    buckets.set(key, existing);
  }
  return COLOR_GROUP_ORDER
    .filter((key) => buckets.has(key))
    .map((key) => ({ key, cards: buckets.get(key) ?? [] }));
}

function buildTypeGroups(cards: DeckCard[]): CardGroup[] {
  const buckets = new Map<string, DeckCard[]>();
  for (const card of cards) {
    const key = card.category;
    const existing = buckets.get(key) ?? [];
    existing.push(card);
    buckets.set(key, existing);
  }
  return Array.from(buckets.entries()).map(([key, groupCards]) => ({
    key,
    cards: groupCards,
  }));
}

/**
 * Groups an already-sorted list of cards into sections.
 * Returns a single group when groupBy is "none".
 */
export function groupCards(cards: DeckCard[], groupBy: GroupBy): CardGroup[] {
  if (groupBy === "none") {
    return [{ key: "all", cards }];
  }
  if (groupBy === "cmc") return buildCmcGroups(cards);
  if (groupBy === "color") return buildColorGroups(cards);
  return buildTypeGroups(cards);
}

// ─── localStorage helpers ─────────────────────────────────────────────────

const LS_KEY = "deckSortPreference";

export function loadSortPreference(): SortPreference {
  if (globalThis.window === undefined) return DEFAULT_SORT_PREFERENCE;
  try {
    const raw = globalThis.window.localStorage.getItem(LS_KEY);
    if (!raw) return DEFAULT_SORT_PREFERENCE;
    const parsed = JSON.parse(raw) as Partial<SortPreference>;
    return {
      sortField: parsed.sortField ?? DEFAULT_SORT_PREFERENCE.sortField,
      sortDirection: parsed.sortDirection ?? DEFAULT_SORT_PREFERENCE.sortDirection,
      groupBy: parsed.groupBy ?? DEFAULT_SORT_PREFERENCE.groupBy,
    };
  } catch {
    return DEFAULT_SORT_PREFERENCE;
  }
}

export function saveSortPreference(pref: SortPreference): void {
  if (globalThis.window === undefined) return;
  try {
    globalThis.window.localStorage.setItem(LS_KEY, JSON.stringify(pref));
  } catch {
    // Storage quota exceeded or private mode — fail silently
  }
}
