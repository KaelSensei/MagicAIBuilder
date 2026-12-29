/**
 * The in-memory fake of the account store port, for tests of the use case, the
 * route and anything else that deletes an account without PostgreSQL. It passes
 * the contract in `account-store-contract.ts`.
 *
 * @module account-deletion/testing/in-memory-account-store
 */
import type { AccountCredentials } from "@/lib/auth/reauthentication/credentials-store";
import type { AccountStoreHarness } from "./account-store-contract";

interface DeckRow {
  readonly ownerId: string;
  readonly shareToken: string | null;
  readonly copiedFromId: string | null;
  readonly copiedFromAuthor: string | null;
}

interface CommentRow {
  readonly deckId: string;
  readonly authorId: string;
  readonly parentId: string | null;
}

/** @returns an empty store with its seeding and reads */
export function inMemoryAccountStore(): AccountStoreHarness {
  const accounts = new Map<string, AccountCredentials>();
  const decks = new Map<string, DeckRow>();
  const comments = new Map<string, CommentRow>();
  const failing = new Set<string>();
  let lastId = 0;

  const nextId = (kind: string) => {
    lastId += 1;
    return `${kind}-${lastId}`;
  };

  /** The nearest comment at or above `commentId` that `leaver` did not write. */
  const stayingAncestor = (
    commentId: string | null,
    leaver: string
  ): string | null => {
    const row = commentId === null ? undefined : comments.get(commentId);
    if (!row) return null;
    return row.authorId === leaver
      ? stayingAncestor(row.parentId, leaver)
      : commentId;
  };

  const erase = (leaver: string) => {
    const owned = [...decks].filter(([, { ownerId }]) => ownerId === leaver);
    const ownedIds = new Set(owned.map(([id]) => id));
    for (const [id, row] of [...comments]) {
      if (row.authorId === leaver || ownedIds.has(row.deckId)) continue;
      const parentId = stayingAncestor(row.parentId, leaver);
      comments.set(id, { ...row, parentId });
    }
    for (const [id, row] of [...comments]) {
      if (row.authorId === leaver || ownedIds.has(row.deckId)) {
        comments.delete(id);
      }
    }
    for (const [id, row] of [...decks]) {
      if (ownedIds.has(id)) decks.delete(id);
      else if (row.copiedFromId !== null && ownedIds.has(row.copiedFromId)) {
        decks.set(id, { ...row, copiedFromAuthor: null });
      }
    }
    accounts.delete(leaver);
    return { shareTokens: owned.flatMap(([, row]) => row.shareToken ?? []) };
  };

  return {
    store: {
      credentialsOf: async (userId) => accounts.get(userId) ?? null,
      erase: async (userId) => {
        if (!accounts.has(userId)) return null;
        if (failing.has(userId)) throw new Error("the connection was lost");
        return erase(userId);
      },
    },
    seedAccount: async (credentials) => {
      const id = nextId("account");
      accounts.set(id, {
        email: `${id}@account-store.test`,
        passwordHash: null,
        ...credentials,
      });
      return id;
    },
    seedDeck: async ({ ownerId, shareToken, copyOf }) => {
      const id = nextId("deck");
      decks.set(id, {
        ownerId,
        shareToken: shareToken ?? null,
        copiedFromId: copyOf?.deckId ?? null,
        copiedFromAuthor: copyOf?.authorName ?? null,
      });
      return id;
    },
    seedComment: async ({ parentId = null, ...comment }) => {
      const id = nextId("comment");
      comments.set(id, { ...comment, parentId });
      return id;
    },
    failErasing: async (userId) => {
      failing.add(userId);
    },
    deck: async (deckId) => {
      const row = decks.get(deckId);
      if (!row) return null;
      return { copiedFromAuthor: row.copiedFromAuthor, isMarkedEdited: false };
    },
    commentsOn: async (deckId) =>
      new Map(
        [...comments]
          .filter(([, row]) => row.deckId === deckId)
          .map(([id, { parentId }]) => [
            id,
            { id, parentId, isMarkedEdited: false },
          ])
      ),
  };
}
