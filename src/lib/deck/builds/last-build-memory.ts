/**
 * The last build the player viewed, for each deck, in this browser (I-55 3.1): the deck opens on it
 * again. A deck without an entry opens on its main build.
 *
 * Deck building, browser only. In the builder's first load, so it stays this small. A build's
 * address comes from its name, which only its owner may see: the memory is emptied at sign-out.
 * Without storage, such as in a private window that refuses it, nothing is remembered.
 *
 * @module deck/builds/last-build-memory
 */
import { isRecord } from "@/lib/guards";

const KEY = "magic-ai-builder:last-builds:v1";

/** The decks viewed longest ago leave first. */
const MAX_DECKS = 50;

function read(): readonly (readonly [string, unknown])[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(stored)
      ? stored.flatMap((entry: unknown) =>
          isRecord(entry) && typeof entry.deck === "string"
            ? [[entry.deck, entry.build] as const]
            : []
        )
      : [];
  } catch {
    return [];
  }
}

/** @returns the address of the last build viewed, or null for the main build */
export function lastBuildOf(deckId: string): string | null {
  const slug = read().find(([deck]) => deck === deckId)?.[1];
  return typeof slug === "string" && slug !== "" ? slug : null;
}

/** @param slug - the build now viewed, or null for the main build */
export function rememberBuild(deckId: string, slug: string | null): void {
  if (lastBuildOf(deckId) === slug) return;
  const others = read().filter(([deck]) => deck !== deckId);
  const entries = (slug === null ? others : [[deckId, slug], ...others])
    .slice(0, MAX_DECKS)
    .map(([deck, build]) => ({ deck, build }));
  try {
    localStorage.setItem(KEY, JSON.stringify(entries));
  } catch {
    // The deck then opens on its main build.
  }
}

/** Forgets every deck's, when nobody is signed in any more. */
export function forgetLastBuilds(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing could be written either.
  }
}
