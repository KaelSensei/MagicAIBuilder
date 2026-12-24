/**
 * How the reader of this browser looks at a deck someone else built, on its
 * public page and behind its share link (I-37 requirements 2.7 and 2.8): the
 * list, whole cards, stacks or text, one choice for every deck.
 *
 * Browser-only. Kept apart from the builder's view (`deck-view-preferences`),
 * whose grid, table, density and folds these pages do not have, and whose
 * default would open them on whole cards. The choice belongs to the reader: it
 * never reaches the deck or its author.
 *
 * Plain functions that fit React's `useSyncExternalStore`, and no Zustand store:
 * the share page loads no other one, and has a first-load budget. Storage is best
 * effort: a choice the browser refuses to keep holds until the page is left.
 *
 * @module ui/reader-view-preferences
 */
import { isNarrowScreen } from "@/lib/ui/narrow-screen";

/** localStorage key of the reader's choice. */
export const READER_VIEW_STORAGE_KEY = "magic-ai-builder-reader-view";

/** How the page lays the deck's cards out. */
export type ReaderView = "list" | "cards" | "stacks" | "text";

/** What is stored: the view, and whether the stacks were asked for on a narrow screen too. */
const READER_CHOICES = [
  "list",
  "cards",
  "stacks",
  "stacks-on-narrow",
  "text",
] as const;

/** What the reader asked for, as this browser stores it. */
export type ReaderChoice = (typeof READER_CHOICES)[number];

/** What a browser that stored nothing shows: the list the pages always opened on. */
export const DEFAULT_READER_CHOICE: ReaderChoice = "list";

/** The choice the browser refused to keep, for this visit. */
let refused: ReaderChoice | null = null;
const listeners = new Set<() => void>();

function storedChoice(): string | null {
  try {
    return globalThis.localStorage.getItem(READER_VIEW_STORAGE_KEY);
  } catch {
    // Blocked storage remembers nothing.
    return null;
  }
}

/** @returns the reader's last choice, or the list when there is none the page still offers */
export function rememberedReaderChoice(): ReaderChoice {
  if (refused) return refused;
  const stored = storedChoice();
  return (
    READER_CHOICES.find((choice) => choice === stored) ?? DEFAULT_READER_CHOICE
  );
}

/** Calls `onChange` after each choice made on this page; returns the unsubscribe. */
export function subscribeToReaderChoice(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

/** Shows decks in this view and remembers it; stacks once chosen on a narrow screen stay there. */
export function chooseReaderView(view: ReaderView): void {
  const isForNarrowToo =
    view === "stacks" &&
    (isNarrowScreen() || rememberedReaderChoice() === "stacks-on-narrow");
  const choice = isForNarrowToo ? "stacks-on-narrow" : view;
  try {
    globalThis.localStorage.setItem(READER_VIEW_STORAGE_KEY, choice);
    refused = null;
  } catch {
    refused = choice;
  }
  for (const listener of listeners) listener();
}

/**
 * The view a screen shows: the one the reader chose, but the list in place of
 * stacks chosen on a wider screen (I-37 requirement 2.7).
 *
 * @param choice - what this browser remembers
 * @param isNarrow - whether the screen is narrower than 768 px
 */
export function shownReaderView(
  choice: ReaderChoice,
  isNarrow: boolean
): ReaderView {
  if (choice === "stacks-on-narrow") return "stacks";
  return choice === "stacks" && isNarrow ? "list" : choice;
}
