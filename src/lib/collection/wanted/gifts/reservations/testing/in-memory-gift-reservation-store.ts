/**
 * Gift reservations in memory: the fake of `GiftReservationStore`, over the owner's settings and
 * wanted items in memory.
 *
 * @module collection/wanted/gifts/reservations/testing/in-memory-gift-reservation-store
 */
import {
  MAX_HELD,
  type GiftReservationStore,
  type HeldReservation,
  type ReservationBoard,
  type ReservationDesk,
  type ReservedList,
  type StoredReservation,
} from "@/lib/collection/wanted/gifts/reservations/gift-reservation-store";
import {
  isGiversOwn,
  type Giver,
} from "@/lib/collection/wanted/gifts/reservations/reservation";
import type { InMemoryGiftSettingsStore } from "@/lib/collection/wanted/gifts/testing/in-memory-gift-settings-store";
import type { WantedItemStore } from "@/lib/collection/wanted/wanted-item-store";

/** The fake, and what the database does to its rows. */
export interface InMemoryGiftReservationStore {
  readonly store: GiftReservationStore;
  /** What deleting a giver's account does here; an owner's rows leave with their settings. */
  readonly deleteAccount: (userId: string) => void;
}

type Row = Omit<StoredReservation, "isOnThePage"> & { readonly listId: string };

/** @param owners - where the owners keep their links and their wanted lists */
export function inMemoryGiftReservationStore(owners: {
  readonly settings: Pick<InMemoryGiftSettingsStore, "lists">;
  readonly items: Pick<WantedItemStore, "all">;
}): InMemoryGiftReservationStore {
  let rows: readonly Row[] = [];
  let added = 0;
  const turns = new Map<string, Promise<unknown>>();

  const giftsOf = async ({ ownerId }: ReservedList) =>
    (await owners.items.all(ownerId))
      .filter(({ forGifts }) => forGifts)
      .map(({ id, cardName, quantity }) => ({
        id,
        cardName,
        copies: quantity,
      }));

  /** A row as it is read: its item is null once it left the list, as the foreign key has it. */
  async function readRow(
    { listId: _, ...row }: Row,
    list: ReservedList
  ): Promise<StoredReservation> {
    const all = await owners.items.all(list.ownerId);
    const item = all.find(({ id }) => id === row.giftId);
    return {
      ...row,
      giftId: item?.id ?? null,
      isOnThePage: item?.forGifts ?? false,
    };
  }

  const under = (token: string) =>
    owners.settings.lists().find((list) => list.token === token);

  async function boardOf(list: ReservedList): Promise<ReservationBoard> {
    const present = rows.filter(
      ({ listId, round, state }) =>
        listId === list.id && round === list.round && state !== "released"
    );
    return {
      list,
      gifts: await giftsOf(list),
      made: await Promise.all(present.map((row) => readRow(row, list))),
    };
  }

  /** Runs works on one list one after the other, and undoes the rows of one that throws. */
  async function inTurn<T>(
    list: ReservedList,
    work: (desk: ReservationDesk) => Promise<T>
  ): Promise<T> {
    const run = async () => {
      const before = rows;
      try {
        return await work({ ...(await boardOf(list)), add, update });
      } catch (error) {
        rows = before;
        throw error;
      }
    };
    const add: ReservationDesk["add"] = async (wish) => {
      const isOpen = (await giftsOf(list)).some(({ id }) => id === wish.giftId);
      if (!isOpen) return null;
      added += 1;
      const row: Row = {
        ...wish,
        id: `reservation-${added}`,
        listId: list.id,
        state: "active",
        round: list.round,
        renewedAt: null,
      };
      rows = [...rows, row];
      return readRow(row, list);
    };
    const update: ReservationDesk["update"] = async (id, change) => {
      rows = rows.map((row) => (row.id === id ? { ...row, ...change } : row));
    };
    const turn = (turns.get(list.id) ?? Promise.resolve()).then(run);
    turns.set(
      list.id,
      turn.catch(() => undefined)
    );
    return turn;
  }

  /** What the giver made on lists of others. */
  async function madeBy(giver: Giver): Promise<readonly HeldReservation[]> {
    const lists = new Map(owners.settings.lists().map((one) => [one.id, one]));
    const theirs = rows.flatMap((row) => {
      const list = lists.get(row.listId);
      return list && list.ownerId !== giver.accountId && isGiversOwn(row, giver)
        ? [{ list, row }]
        : [];
    });
    return Promise.all(
      theirs.map(async ({ list, row }) => ({
        list,
        reservation: await readRow(row, list),
      }))
    );
  }

  return {
    store: {
      async read(token) {
        const list = under(token);
        return list ? boardOf(list) : null;
      },
      async atList(token, work) {
        const list = under(token);
        return list ? inTurn(list, work) : null;
      },
      async atReservation(id, giver, work) {
        const held = (await madeBy(giver)).find(
          ({ reservation }) => reservation.id === id
        );
        return held ? inTurn(held.list, (desk) => work(desk, held)) : null;
      },
      async heldBy(giver) {
        return (await madeBy(giver))
          .filter(({ reservation }) => reservation.state !== "released")
          .toSorted(
            (a, b) =>
              b.reservation.createdAt.getTime() -
              a.reservation.createdAt.getTime()
          )
          .slice(0, MAX_HELD);
      },
    },
    deleteAccount: (userId) => {
      rows = rows.map((row) =>
        row.reserverId === userId ? { ...row, reserverId: null } : row
      );
    },
  };
}
