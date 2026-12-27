/**
 * The shared contract suite of the account store port (ADR 0005: one suite per
 * owned port, run against the in-memory fake and the real adapter).
 *
 * Callers: `in-memory-account-store.test.ts` and
 * `prisma-account-store.prisma.test.ts`, which register one `it` per case.
 *
 * @module account-deletion/testing/account-store-contract
 */
import { expect } from "vitest";
import type { AccountStore } from "@/lib/account-deletion/account-store";
import type { AccountCredentials } from "@/lib/auth/reauthentication/credentials-store";

/** A deck to store. */
export interface SeededDeck {
  readonly ownerId: string;
  readonly shareToken?: string;
  /** The deck it copies, with the author's name as a copy stores it. */
  readonly copyOf?: { readonly deckId: string; readonly authorName: string };
}

/** A comment to store. */
export interface SeededComment {
  readonly deckId: string;
  readonly authorId: string;
  /** The comment it answers; left out, it opens a discussion. */
  readonly parentId?: string;
}

/** A stored comment, as the suite reads it back. */
export interface StoredComment {
  readonly id: string;
  readonly parentId: string | null;
  /** Whether the row's edit date moved since it was written. */
  readonly isMarkedEdited: boolean;
}

/** A stored deck, as the suite reads it back. */
export interface StoredDeck {
  readonly copiedFromAuthor: string | null;
  readonly isMarkedEdited: boolean;
}

/** One store under test, with the seeding and the reads the suite needs. */
export interface AccountStoreHarness {
  readonly store: AccountStore;
  /** Stores a new account. @returns its id */
  readonly seedAccount: (
    credentials?: Partial<AccountCredentials>
  ) => Promise<string>;
  /** @returns the deck's id */
  readonly seedDeck: (deck: SeededDeck) => Promise<string>;
  /** @returns the comment's id */
  readonly seedComment: (comment: SeededComment) => Promise<string>;
  /** Makes the store fail on the last step of deleting that account. */
  readonly failErasing: (userId: string) => Promise<void>;
  /** @returns the deck, or null once it is gone */
  readonly deck: (deckId: string) => Promise<StoredDeck | null>;
  /** @returns every comment left on the deck, by id */
  readonly commentsOn: (
    deckId: string
  ) => Promise<ReadonlyMap<string, StoredComment>>;
}

/** One expectation of the contract. */
export interface AccountStoreContractCase {
  readonly name: string;
  readonly run: (harness: AccountStoreHarness) => Promise<void>;
}

/** A comment that stayed, untouched but for its place in the discussion. */
function kept(id: string, parentId: string | null): StoredComment {
  return { id, parentId, isMarkedEdited: false };
}

/** Every case of the `AccountStore` contract. */
export const ACCOUNT_STORE_CONTRACT_CASES: readonly AccountStoreContractCase[] =
  [
    {
      name: "reads the email and the password hash of an account, and null for an unknown one",
      run: async ({ store, seedAccount }) => {
        const withPassword = await seedAccount({ passwordHash: "a-hash" });
        const withGoogle = await seedAccount({ passwordHash: null });

        expect(await store.credentialsOf(withPassword)).toEqual({
          email: expect.stringContaining("@"),
          passwordHash: "a-hash",
        });
        expect(await store.credentialsOf(withGoogle)).toMatchObject({
          passwordHash: null,
        });
        expect(await store.credentialsOf("nobody")).toBeNull();
      },
    },
    {
      name: "deletes the account with its decks and comments, and nobody else's",
      run: async ({ store, seedAccount, seedDeck, seedComment, ...read }) => {
        const leaver = await seedAccount();
        const other = await seedAccount();
        const ownDeck = await seedDeck({ ownerId: leaver });
        const otherDeck = await seedDeck({ ownerId: other });
        await seedComment({ deckId: otherDeck, authorId: leaver });
        const stays = await seedComment({ deckId: otherDeck, authorId: other });

        await store.erase(leaver);

        expect(await store.credentialsOf(leaver)).toBeNull();
        expect(await read.deck(ownDeck)).toBeNull();
        expect(await store.credentialsOf(other)).not.toBeNull();
        expect(await read.deck(otherDeck)).not.toBeNull();
        expect(await read.commentsOn(otherDeck)).toEqual(
          new Map([[stays, kept(stays, null)]])
        );
      },
    },
    {
      name: "keeps another player's reply, and what was answered to it, at the top of the discussion",
      run: async ({ store, seedAccount, seedDeck, seedComment, ...read }) => {
        const leaver = await seedAccount();
        const other = await seedAccount();
        const deckId = await seedDeck({ ownerId: other });
        const opening = await seedComment({ deckId, authorId: leaver });
        const reply = await seedComment({
          deckId,
          authorId: other,
          parentId: opening,
        });
        const answer = await seedComment({
          deckId,
          authorId: other,
          parentId: reply,
        });

        await store.erase(leaver);

        expect(await read.commentsOn(deckId)).toEqual(
          new Map([
            [reply, kept(reply, null)],
            [answer, kept(answer, reply)],
          ])
        );
      },
    },
    {
      name: "moves a reply up past every deleted comment, to the nearest one that stays",
      run: async ({ store, seedAccount, seedDeck, seedComment, ...read }) => {
        const leaver = await seedAccount();
        const other = await seedAccount();
        const deckId = await seedDeck({ ownerId: other });
        const root = await seedComment({ deckId, authorId: other });
        const first = await seedComment({
          deckId,
          authorId: leaver,
          parentId: root,
        });
        const second = await seedComment({
          deckId,
          authorId: leaver,
          parentId: first,
        });
        const deep = await seedComment({
          deckId,
          authorId: other,
          parentId: second,
        });

        await store.erase(leaver);

        expect(await read.commentsOn(deckId)).toEqual(
          new Map([
            [root, kept(root, null)],
            [deep, kept(deep, root)],
          ])
        );
      },
    },
    {
      name: "takes the account's name off other players' copies of its decks, and off no other copy",
      run: async ({ store, seedAccount, seedDeck, ...read }) => {
        const leaver = await seedAccount();
        const other = await seedAccount();
        const original = await seedDeck({ ownerId: leaver });
        const unrelated = await seedDeck({ ownerId: other });
        const copy = await seedDeck({
          ownerId: other,
          copyOf: { deckId: original, authorName: "Ada" },
        });
        // A namesake: only the original's owner decides, never the name.
        const otherCopy = await seedDeck({
          ownerId: other,
          copyOf: { deckId: unrelated, authorName: "Ada" },
        });

        await store.erase(leaver);

        expect(await read.deck(copy)).toEqual({
          copiedFromAuthor: null,
          isMarkedEdited: false,
        });
        expect(await read.deck(otherCopy)).toEqual({
          copiedFromAuthor: "Ada",
          isMarkedEdited: false,
        });
      },
    },
    {
      name: "names the share links that went with the account",
      run: async ({ store, seedAccount, seedDeck }) => {
        const leaver = await seedAccount();
        const other = await seedAccount();
        const token = `t-${leaver}`.slice(0, 64);
        await seedDeck({ ownerId: leaver });
        await seedDeck({ ownerId: leaver, shareToken: token });
        await seedDeck({ ownerId: other, shareToken: `t-${other}` });

        expect(await store.erase(leaver)).toEqual({ shareTokens: [token] });
      },
    },
    {
      name: "answers null for an account already deleted",
      run: async ({ store, seedAccount }) => {
        const leaver = await seedAccount();
        await store.erase(leaver);

        expect(await store.erase(leaver)).toBeNull();
      },
    },
    {
      name: "changes nothing at all when the deletion fails at its last step",
      run: async (harness) => {
        const { store, seedAccount, seedDeck, seedComment } = harness;
        const leaver = await seedAccount();
        const other = await seedAccount();
        const original = await seedDeck({ ownerId: leaver });
        const copy = await seedDeck({
          ownerId: other,
          copyOf: { deckId: original, authorName: "Ada" },
        });
        const opening = await seedComment({ deckId: copy, authorId: leaver });
        const reply = await seedComment({
          deckId: copy,
          authorId: other,
          parentId: opening,
        });
        await harness.failErasing(leaver);

        await expect(store.erase(leaver)).rejects.toThrow();

        expect(await store.credentialsOf(leaver)).not.toBeNull();
        expect(await harness.deck(original)).not.toBeNull();
        expect(await harness.deck(copy)).toMatchObject({
          copiedFromAuthor: "Ada",
        });
        expect(await harness.commentsOn(copy)).toEqual(
          new Map([
            [opening, kept(opening, null)],
            [reply, kept(reply, opening)],
          ])
        );
      },
    },
  ];
