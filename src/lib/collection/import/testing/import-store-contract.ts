/**
 * The shared contract suite of the import store port (ADR 0005: one suite per
 * owned port, run against the in-memory fake and the real adapter).
 *
 * Callers: `in-memory-import-store.test.ts` and `prisma-import-store.prisma.test.ts`,
 * which register one `it` per case.
 *
 * @module collection/import/testing/import-store-contract
 */
import { expect } from "vitest";
import type { NewOwnedCard } from "@/lib/collection/import/import-changes";
import {
  CollectionChangedError,
  type CollectionImportStore,
  type StoredCount,
} from "@/lib/collection/import/import-store";

/** One store under test, with the seeding the suite needs. */
export interface ImportStoreHarness {
  readonly store: CollectionImportStore;
  /** Stores a new player. @returns their id */
  readonly seedPlayer: () => Promise<string>;
  /** Stores one row as any other write would, outside the store's transaction. */
  readonly seedCard: (userId: string, card: NewOwnedCard) => Promise<void>;
  /** Changes a row's count the same way. */
  readonly setCountElsewhere: (
    userId: string,
    card: StoredCount
  ) => Promise<void>;
}

/** One expectation of the contract. */
export interface ImportStoreContractCase {
  readonly name: string;
  readonly run: (harness: ImportStoreHarness) => Promise<void>;
}

/** Two non-foil near-mint copies of Sol Ring, unless the test says otherwise. */
export function aNewCard(overrides: Partial<NewOwnedCard> = {}): NewOwnedCard {
  return {
    scryfallId: "00000000-0000-4000-8000-000000000001",
    foil: false,
    quantity: 2,
    condition: "NM",
    name: "Sol Ring",
    price: 1.5,
    imageUri: "https://cards.scryfall.io/grid/front/0/0/sol-ring.webp",
    ...overrides,
  };
}

const OPT = aNewCard({
  scryfallId: "00000000-0000-4000-8000-000000000002",
  name: "Opt",
});

/** What a player holds, in an order that does not depend on the store. */
async function heldBy(
  { store }: ImportStoreHarness,
  userId: string
): Promise<readonly StoredCount[]> {
  const rows = await store.atomically(userId, (held) => held.read());
  return rows
    .map(({ scryfallId, foil, quantity }) => ({ scryfallId, foil, quantity }))
    .sort((a, b) =>
      `${a.scryfallId}${a.foil}`.localeCompare(`${b.scryfallId}${b.foil}`)
    );
}

function counts({ scryfallId, foil, quantity }: NewOwnedCard): StoredCount {
  return { scryfallId, foil, quantity };
}

/** Every case of the `CollectionImportStore` contract. */
export const IMPORT_STORE_CONTRACT_CASES: readonly ImportStoreContractCase[] = [
  {
    name: "stores new rows and new counts together, each finish on its own",
    run: async (harness) => {
      const player = await harness.seedPlayer();
      await harness.seedCard(player, aNewCard());
      await harness.seedCard(player, aNewCard({ foil: true, quantity: 5 }));

      await harness.store.atomically(player, async (rows) => {
        await rows.create([OPT]);
        const { scryfallId } = aNewCard();
        await rows.setCounts([{ scryfallId, foil: false, from: 2, to: 4 }]);
      });

      expect(await heldBy(harness, player)).toEqual([
        { ...counts(aNewCard()), quantity: 4 },
        { ...counts(aNewCard()), foil: true, quantity: 5 },
        counts(OPT),
      ]);
    },
  },
  {
    name: "never reads or writes another player's rows, even of the same printing",
    run: async (harness) => {
      const player = await harness.seedPlayer();
      const other = await harness.seedPlayer();
      await harness.seedCard(player, aNewCard({ quantity: 1 }));
      await harness.seedCard(other, aNewCard({ quantity: 7 }));

      const seen = await harness.store.atomically(player, async (rows) => {
        const { scryfallId } = aNewCard();
        await rows.setCounts([{ scryfallId, foil: false, from: 1, to: 3 }]);
        return rows.read();
      });

      expect(seen).toHaveLength(1);
      expect(await heldBy(harness, player)).toMatchObject([{ quantity: 3 }]);
      expect(await heldBy(harness, other)).toMatchObject([{ quantity: 7 }]);
    },
  },
  {
    name: "stores nothing when the work fails after its first write",
    run: async (harness) => {
      const player = await harness.seedPlayer();

      const failed = harness.store.atomically(player, async (rows) => {
        await rows.create([OPT]);
        throw new Error("the connection was lost");
      });

      await expect(failed).rejects.toThrow("the connection was lost");
      expect(await heldBy(harness, player)).toEqual([]);
    },
  },
  {
    name: "refuses to create a card that another write added meanwhile, and stores none of the others",
    run: async (harness) => {
      const player = await harness.seedPlayer();

      const refused = harness.store.atomically(player, async (rows) => {
        await rows.read();
        await harness.seedCard(player, aNewCard({ quantity: 1 }));
        await rows.create([OPT, aNewCard({ quantity: 9 })]);
      });

      await expect(refused).rejects.toBeInstanceOf(CollectionChangedError);
      expect(await heldBy(harness, player)).toMatchObject([{ quantity: 1 }]);
    },
  },
  {
    name: "refuses to set a count that another write changed meanwhile, and keeps that write",
    run: async (harness) => {
      const player = await harness.seedPlayer();
      await harness.seedCard(player, aNewCard({ quantity: 2 }));

      const refused = harness.store.atomically(player, async (rows) => {
        await rows.read();
        const card = counts(aNewCard({ quantity: 3 }));
        await harness.setCountElsewhere(player, card);
        const { scryfallId, foil } = card;
        await rows.setCounts([{ scryfallId, foil, from: 2, to: 8 }]);
      });

      await expect(refused).rejects.toBeInstanceOf(CollectionChangedError);
      expect(await heldBy(harness, player)).toMatchObject([{ quantity: 3 }]);
    },
  },
  {
    name: "refuses to set the count of a card the player does not hold",
    run: async (harness) => {
      const player = await harness.seedPlayer();
      const other = await harness.seedPlayer();
      await harness.seedCard(other, aNewCard({ quantity: 2 }));

      const refused = harness.store.atomically(player, (rows) => {
        const { scryfallId } = aNewCard();
        return rows.setCounts([{ scryfallId, foil: false, from: 2, to: 8 }]);
      });

      await expect(refused).rejects.toBeInstanceOf(CollectionChangedError);
      expect(await heldBy(harness, other)).toMatchObject([{ quantity: 2 }]);
    },
  },
  {
    name: "removes the player's own row in the finish asked for, and no other",
    run: async (harness) => {
      const player = await harness.seedPlayer();
      const other = await harness.seedPlayer();
      await harness.seedCard(player, aNewCard());
      await harness.seedCard(player, aNewCard({ foil: true }));
      await harness.seedCard(player, OPT);
      await harness.seedCard(other, aNewCard());

      await harness.store.atomically(player, (rows) =>
        rows.remove([counts(aNewCard())])
      );

      expect(await heldBy(harness, player)).toEqual([
        { ...counts(aNewCard()), foil: true },
        counts(OPT),
      ]);
      expect(await heldBy(harness, other)).toEqual([counts(aNewCard())]);
    },
  },
  {
    name: "refuses to remove a row that another write changed meanwhile, and keeps that write",
    run: async (harness) => {
      const player = await harness.seedPlayer();
      await harness.seedCard(player, aNewCard({ quantity: 1 }));

      const refused = harness.store.atomically(player, async (rows) => {
        const seen = await rows.read();
        await harness.setCountElsewhere(
          player,
          counts(aNewCard({ quantity: 3 }))
        );
        await rows.remove(seen);
      });

      await expect(refused).rejects.toBeInstanceOf(CollectionChangedError);
      expect(await heldBy(harness, player)).toMatchObject([{ quantity: 3 }]);
    },
  },
  {
    name: "refuses to remove a card the player does not hold, and keeps the others",
    run: async (harness) => {
      const player = await harness.seedPlayer();
      await harness.seedCard(player, OPT);

      const refused = harness.store.atomically(player, (rows) =>
        rows.remove([counts(OPT), counts(aNewCard())])
      );

      await expect(refused).rejects.toBeInstanceOf(CollectionChangedError);
      expect(await heldBy(harness, player)).toEqual([counts(OPT)]);
    },
  },
];
