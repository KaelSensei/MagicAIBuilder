/**
 * The guest decks this browser keeps beside the open one.
 *
 * Deck building. A guest has one open deck (`guest-deck.ts`). Opening another
 * in its place sets the first aside here, so a guest never loses cards to it.
 * They stay in this browser, like the guest deck, until the guest opens them
 * again or deletes them.
 *
 * @module deck/guest-decks-aside
 */
import { deserializeGuestDeck, serializeGuestDeck } from "./guest-deck";
import type { Deck } from "./types";

const DECKS_ASIDE_STORAGE_KEY = "magic-ai-builder:guest-decks-aside:v1";

/** Two decks are the same one when they were created at the same instant. */
function isSameDeck(one: Deck, other: Deck): boolean {
  return one.createdAt.getTime() === other.createdAt.getTime();
}

/** One stored entry, as it stands in storage, and its deck when this version can read it. */
interface StoredEntry {
  readonly raw: unknown;
  readonly deck: Deck | null;
}

/** The stored entries. Throws when the browser blocks storage or the value is not ours. */
function readStored(): readonly StoredEntry[] {
  const value = window.localStorage.getItem(DECKS_ASIDE_STORAGE_KEY);
  if (value === null) return [];
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed)) throw new TypeError("Not a list of guest decks");
  return parsed.map((raw: unknown) => ({
    raw,
    deck: typeof raw === "string" ? deserializeGuestDeck(raw) : null,
  }));
}

/** Every stored entry but `deck`'s, word for word: one this version cannot read stays too. */
function entriesWithout(deck: Deck): readonly unknown[] {
  return readStored()
    .filter((entry) => entry.deck === null || !isSameDeck(entry.deck, deck))
    .map(({ raw }) => raw);
}

function write(entries: readonly unknown[]): void {
  if (entries.length === 0) {
    window.localStorage.removeItem(DECKS_ASIDE_STORAGE_KEY);
    return;
  }
  window.localStorage.setItem(DECKS_ASIDE_STORAGE_KEY, JSON.stringify(entries));
}

/** @returns whether this browser holds a deck aside, without reading the decks */
export function hasDecksAside(): boolean {
  try {
    return window.localStorage.getItem(DECKS_ASIDE_STORAGE_KEY) !== null;
  } catch {
    return false;
  }
}

/** @returns the decks set aside, oldest first; none when they cannot be read */
export function readDecksAside(): readonly Deck[] {
  try {
    return readStored().flatMap(({ deck }) => deck ?? []);
  } catch {
    return [];
  }
}

/**
 * Keeps a guest deck beside the open one; a deck already there is replaced.
 *
 * @returns whether the browser kept it. When it did not, the caller must leave
 *   the open deck alone
 */
export function setDeckAside(deck: Deck): boolean {
  try {
    write([...entriesWithout(deck), serializeGuestDeck(deck)]);
    return true;
  } catch {
    return false;
  }
}

/** Drops one deck from those set aside. Does nothing when storage is blocked. */
export function forgetDeckAside(deck: Deck): void {
  try {
    write(entriesWithout(deck));
  } catch {
    // Unreadable storage: the deck stays listed, which loses nothing.
  }
}
