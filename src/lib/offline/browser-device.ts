/**
 * The offline use cases wired to the real browser and site (I-19). Loaded on
 * demand by the pages that need it; `purge.ts` is the part always loaded.
 *
 * @module offline/browser-device
 */
import { fetchDeck } from "@/lib/db/deck-api";
import { offlinePagePath } from "./cache-policy";
import { fetchPageFiles } from "./page-files";
import { createDeckSaver, type DeckSaver } from "./save-deck";
import { savedCopyDeps } from "./browser-copy";
import { startOfflineWorker } from "./start-worker";

/** Whether the browser has all three parts a saved page needs. Pages served without HTTPS have none. */
function isSupported(): boolean {
  return "serviceWorker" in navigator && "caches" in globalThis;
}

/**
 * One picture through the app's own copy of Scryfall's image host
 * (`/api/proxy-card-image`), which the content security policy allows a page
 * to fetch. A failed one is null: the card then shows as text.
 */
async function fetchPicture(
  url: string,
  signal: AbortSignal
): Promise<Blob | null> {
  try {
    const response = await fetch(
      `/api/proxy-card-image?url=${encodeURIComponent(url)}`,
      { signal }
    );
    if (!response.ok) return null;
    const picture = await response.blob();
    return picture.type.startsWith("image/") ? picture : null;
  } catch (error) {
    if (signal.aborted) throw error;
    return null;
  }
}

/** Saves decks on this device. */
export function browserDeckSaver(): DeckSaver {
  return createDeckSaver({
    ...savedCopyDeps(),
    isSupported,
    newCopyId: () => crypto.randomUUID(),
    fetchDeck,
    fetchPage: (locale, signal) =>
      fetchPageFiles(offlinePagePath(locale), (path) =>
        // The page as the site serves it now, so that its files exist.
        fetch(path, { signal, cache: "no-cache" })
      ),
    fetchPicture,
    startWorker: startOfflineWorker,
  });
}
