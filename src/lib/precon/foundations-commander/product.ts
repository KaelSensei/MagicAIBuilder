/**
 * What is said of the Foundations Commander decks as a product: their release,
 * where their lists were read and when. Apart from the lists, so a page can
 * name the source without loading them.
 *
 * @module precon/foundations-commander/product
 */

/** Days are `YYYY-MM-DD`; the source is Wizards' decklists page, which MTGJSON names as its own. */
export const FOUNDATIONS_COMMANDER = {
  setCode: "fdc",
  setName: "Foundations Commander",
  releaseDate: "2026-10-02",
  sourceUrl:
    "https://magic.wizards.com/en/news/announcements/foundations-commander-decklists",
  sourceReadAt: "2026-12-25",
} as const;
