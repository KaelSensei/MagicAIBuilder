/**
 * How the search results are laid out, kept in this browser from one visit to
 * the next.
 *
 * Card catalog context, browser side. The deck store holds the current layout
 * (`searchViewMode`); this module only reads and writes the player's choice.
 *
 * @module search/search-view-preference
 */

/** Card images in a grid, or compact rows. */
export type SearchViewMode = "grid" | "list";

const SEARCH_VIEW_MODE_KEY = "mab-search-view-mode";

/**
 * @returns the layout this browser remembers, or `null` when it remembers none
 *   the results still have, or its storage is blocked
 */
export function storedSearchViewMode(): SearchViewMode | null {
  try {
    const stored = globalThis.localStorage.getItem(SEARCH_VIEW_MODE_KEY);
    return stored === "grid" || stored === "list" ? stored : null;
  } catch {
    // Blocked storage: the results keep their default layout.
    return null;
  }
}

/**
 * Remembers the layout in this browser. Blocked or full storage is ignored:
 * the layout still applies until the page closes.
 *
 * @param mode - the layout the player chose
 */
export function storeSearchViewMode(mode: SearchViewMode): void {
  try {
    globalThis.localStorage.setItem(SEARCH_VIEW_MODE_KEY, mode);
  } catch {
    // A preference that cannot be stored must not break the results.
  }
}
