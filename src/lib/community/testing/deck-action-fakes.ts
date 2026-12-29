/**
 * In-memory fakes of the deck action ports, for the saved-deck use-case
 * tests (ADR 0005: owned ports get a hand-written fake).
 *
 * Community context, deck actions. Each fake keeps the guarantees its port
 * states in `deck-action-ports.ts`: one bookmark per user and deck,
 * idempotent removal. A test seeds the decks,
 * folders and rows it needs and reads the maps back for its assertions.
 *
 * @module community/testing/deck-action-fakes
 */
import type {
  DeckFactsReader,
  DeckFolderReader,
  SavedDeckDraft,
  SavedDeckStore,
  SaverOnDeck,
} from "@/lib/community/deck-action-ports";
import type { DeckVisibilityFacts } from "@/lib/community/deck-visibility-policy";

/** A reader over the given decks, keyed by id; any other id reads as null. */
export function inMemoryDeckFactsReader(
  decks: Readonly<Record<string, DeckVisibilityFacts>>
): DeckFactsReader {
  return {
    readDeckFacts: (deckId) => Promise.resolve(decks[deckId] ?? null),
  };
}

/** The one string a bookmark is keyed on: its user and its deck. */
export function saverKey({ userId, deckId }: SaverOnDeck): string {
  return `${deckId}:${userId}`;
}

/** The bookmark fake, with its rows exposed for seeding and assertions. */
export interface InMemorySavedDeckStore extends SavedDeckStore {
  readonly rows: Map<string, SavedDeckDraft>;
}

/** @returns a new bookmark store holding `seed`, independent of every other */
export function inMemorySavedDeckStore(
  seed: readonly SavedDeckDraft[] = []
): InMemorySavedDeckStore {
  const rows = new Map(seed.map((row) => [saverKey(row), row]));
  return {
    rows,
    save: (draft) => {
      rows.set(saverKey(draft), draft);
      return Promise.resolve();
    },
    remove: (saver) => {
      rows.delete(saverKey(saver));
      return Promise.resolve();
    },
  };
}

/** A folder as the fake knows it: its id and its owner. */
export interface FakeFolder {
  readonly id: string;
  readonly userId: string;
}

/** A reader over the given folders; a folder is owned by its `userId` only. */
export function inMemoryDeckFolderReader(
  folders: readonly FakeFolder[]
): DeckFolderReader {
  return {
    isOwnedBy: (folderId, userId) =>
      Promise.resolve(
        folders.some(
          (folder) => folder.id === folderId && folder.userId === userId
        )
      ),
  };
}
