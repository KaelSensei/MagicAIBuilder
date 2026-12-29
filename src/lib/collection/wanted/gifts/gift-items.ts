/**
 * The port the gift page reads a player's items through (I-56 slice 3): those open to gifts, and no
 * others.
 *
 * Collection context, application, types only. `prisma-gift-items.ts` is the adapter and
 * `testing/in-memory-gift-items.ts` the fake; both pass `testing/gift-items-contract.ts`.
 *
 * @module collection/wanted/gifts/gift-items
 */
import type { Priority, WantedItem } from "@/lib/collection/wanted/wanted-item";

/** How many items a list has of each priority. */
export type PriorityCounts = Readonly<Record<Priority, number>>;

/** Some items of one priority, by their rank in the owner's order. */
export interface PrioritySlice {
  readonly priority: Priority;
  readonly skip: number;
  readonly take: number;
}

/** Reads the items open to gifts. Every call rejects when the store fails. */
export interface GiftItems {
  readonly counts: (ownerId: string) => Promise<PriorityCounts>;
  /** @returns the items of the slice, in the owner's order */
  readonly read: (
    ownerId: string,
    slice: PrioritySlice
  ) => Promise<readonly WantedItem[]>;
}
