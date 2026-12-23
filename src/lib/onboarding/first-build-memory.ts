/**
 * What this browser remembers for the first deck checklist (I-39 functional requirements 5.1 and
 * 5.2): how the player left it, and the last deck the playtest dealt a hand from.
 *
 * Identity, browser side. Storage is best effort: a value the browser refuses to keep holds until
 * the page is left, and a value nobody wrote reads as none. Only one dealt deck is kept, as only a
 * player with one deck sees the checklist.
 *
 * @module onboarding/first-build-memory
 */
import type { Deck } from "@/lib/deck/types";

/** The checklist unfolded, folded to its title, or gone for good. */
export type ChecklistView = "open" | "folded" | "hidden";

const VIEW_KEY = "mab-first-deck-checklist";
const DEALT_KEY = "mab-hand-dealt";

/** The values the browser refused to keep, for this visit. */
const refused = new Map<string, string>();
const listeners = new Set<() => void>();

function read(key: string): string | null {
  const held = refused.get(key);
  if (held !== undefined) return held;
  try {
    return globalThis.localStorage.getItem(key);
  } catch {
    // Blocked storage remembers nothing.
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    globalThis.localStorage.setItem(key, value);
    refused.delete(key);
  } catch {
    refused.set(key, value);
  }
  for (const listener of listeners) listener();
}

/** Calls `onChange` after each value stored from this page; returns the unsubscribe. */
export function subscribeToFirstBuildMemory(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

/** @returns how the player left the checklist, or `null` when this browser holds no such choice */
export function rememberedChecklistView(): ChecklistView | null {
  const stored = read(VIEW_KEY);
  return stored === "open" || stored === "folded" || stored === "hidden"
    ? stored
    : null;
}

/** Remembers how the player left the checklist. */
export function rememberChecklistView(view: ChecklistView): void {
  write(VIEW_KEY, view);
}

/**
 * The deck as the memory names it. Every guest deck has the same id, so its creation date tells a
 * new one from the one before it.
 */
function dealtDeckKey({ id, createdAt }: Pick<Deck, "id" | "createdAt">) {
  return `${id}@${createdAt.getTime()}`;
}

/** Records that the playtest dealt a hand from `deck`. */
export function rememberHandDealt(deck: Pick<Deck, "id" | "createdAt">): void {
  write(DEALT_KEY, dealtDeckKey(deck));
}

/** @returns whether `deck` is the last one the playtest dealt a hand from in this browser */
export function wasHandDealt(deck: Pick<Deck, "id" | "createdAt">): boolean {
  return read(DEALT_KEY) === dealtDeckKey(deck);
}
