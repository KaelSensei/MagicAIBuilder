/**
 * Gift reservations in PostgreSQL: the `GiftReservation` rows (I-56 slice 4).
 *
 * Collection context, Prisma adapter of `gift-reservation-store.ts`. A giver's write runs in a
 * transaction that holds the list's settings row first, so two givers of one list take turns
 * (https://www.postgresql.org/docs/16/explicit-locking.html#LOCKING-ROWS, read 2026-12-29). What the
 * owner does to a card at that moment is not held back: `add` looks at the card again, and holds it.
 *
 * Not responsible for a missing table or column: before its migration every call rejects.
 *
 * @module collection/wanted/gifts/reservations/prisma-gift-reservation-store
 */
import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import { SHARED_BY_LINK } from "@/lib/collection/wanted/gifts/prisma-gift-settings-store";
import {
  MAX_HELD,
  type GiftReservationStore,
  type HeldReservation,
  type NewReservation,
  type ReservationBoard,
  type ReservationDesk,
  type ReservedList,
} from "./gift-reservation-store";
import {
  listOf,
  LIST_ROW,
  reservationOf,
  RESERVATION_ROW,
} from "./prisma-gift-reservation-rows";
import type { Giver } from "./reservation";

type Db = Prisma.TransactionClient;

const NOT_RELEASED = { state: { not: "released" } } as const;

/** The list whose link is on under a token. */
const under = (token: string) => ({ shareToken: token, ...SHARED_BY_LINK });

/** What a giver made on lists of others, or null for somebody who cannot have made any. */
function madeBy({
  accountId,
  keyHash,
}: Giver): Prisma.GiftReservationWhereInput | null {
  const makers: Prisma.GiftReservationWhereInput[] = [];
  if (accountId !== null) makers.push({ reserverUserId: accountId });
  if (keyHash !== null) makers.push({ manageKeyHash: keyHash });
  if (makers.length === 0) return null;
  return {
    OR: makers,
    ...(accountId !== null && { list: { userId: { not: accountId } } }),
  };
}

/**
 * Holds a list until the transaction ends. The owner's account comes first: a deletion holds it
 * before the rows it deletes, so the two wait for each other in one order only.
 */
async function holdList(tx: Db, id: string): Promise<void> {
  await tx.$executeRaw`
    SELECT 1 FROM "User"
    WHERE "id" = (SELECT "userId" FROM "WishlistSettings" WHERE "id" = ${id})
    FOR KEY SHARE`;
  await tx.$executeRaw`
    SELECT 1 FROM "WishlistSettings" WHERE "id" = ${id} FOR NO KEY UPDATE`;
}

async function boardOf(db: Db, list: ReservedList): Promise<ReservationBoard> {
  const gifts = await db.wantedItem.findMany({
    where: { userId: list.ownerId, forGifts: true },
    select: { id: true, cardName: true, quantity: true },
  });
  const made = await db.giftReservation.findMany({
    where: { listId: list.id, round: list.round, ...NOT_RELEASED },
    select: RESERVATION_ROW,
  });
  return {
    list,
    gifts: gifts.map(({ quantity, ...gift }) => ({
      ...gift,
      copies: quantity,
    })),
    made: made.map(reservationOf),
  };
}

/** Holds the card where it is, open to gifts, until the transaction ends. */
async function holdGift(
  tx: Db,
  { ownerId }: ReservedList,
  giftId: string
): Promise<boolean> {
  const held = await tx.$executeRaw`
    SELECT 1 FROM "WantedItem"
    WHERE "id" = ${giftId} AND "userId" = ${ownerId} AND "forGifts"
    FOR SHARE`;
  return held > 0;
}

async function addTo(tx: Db, list: ReservedList, wish: NewReservation) {
  if (!(await holdGift(tx, list, wish.giftId))) return null;
  const { giftId, reserverId, keyHash, ...said } = wish;
  const row = await tx.giftReservation.create({
    data: {
      ...said,
      listId: list.id,
      round: list.round,
      wantedItemId: giftId,
      reserverUserId: reserverId,
      manageKeyHash: keyHash,
    },
    select: RESERVATION_ROW,
  });
  return reservationOf(row);
}

const deskOf = async (
  tx: Db,
  list: ReservedList
): Promise<ReservationDesk> => ({
  ...(await boardOf(tx, list)),
  add: (wish) => addTo(tx, list, wish),
  update: async (id, change) => {
    await tx.giftReservation.updateMany({
      where: { id, listId: list.id },
      data: change,
    });
  },
});

async function heldIn(
  db: Db,
  where: Prisma.GiftReservationWhereInput
): Promise<readonly HeldReservation[]> {
  const rows = await db.giftReservation.findMany({
    where,
    select: { ...RESERVATION_ROW, list: { select: LIST_ROW } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: MAX_HELD,
  });
  return rows.map(({ list, ...row }) => ({
    list: listOf(list),
    reservation: reservationOf(row),
  }));
}

/** @param client - the application's Prisma client, or a test's */
export function prismaGiftReservationStore(
  client: PrismaClient
): GiftReservationStore {
  return {
    async read(token) {
      const row = await client.wishlistSettings.findUnique({
        where: under(token),
        select: LIST_ROW,
      });
      return row && boardOf(client, listOf(row));
    },

    atList: (token, work) =>
      client.$transaction(async (tx) => {
        const found = await tx.wishlistSettings.findUnique({
          where: under(token),
          select: { id: true },
        });
        if (!found) return null;
        await holdList(tx, found.id);
        // Read again: the link may have changed while the list was being waited for.
        const row = await tx.wishlistSettings.findUnique({
          where: under(token),
          select: LIST_ROW,
        });
        return row && work(await deskOf(tx, listOf(row)));
      }),

    async atReservation(id, giver, work) {
      const made = madeBy(giver);
      if (!made) return null;
      const theirs = { id, ...made };
      return client.$transaction(async (tx) => {
        const found = await tx.giftReservation.findFirst({
          where: theirs,
          select: { listId: true },
        });
        if (!found) return null;
        await holdList(tx, found.listId);
        const [held] = await heldIn(tx, theirs);
        return held ? work(await deskOf(tx, held.list), held) : null;
      });
    },

    async heldBy(giver) {
      const made = madeBy(giver);
      return made ? heldIn(client, { ...made, ...NOT_RELEASED }) : [];
    },
  };
}
