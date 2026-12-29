-- Gift reservations (I-56 slice 4, requirements 4.1 to 4.9): somebody who opened a gift link says
-- that they are buying a card, so that nobody else buys the same one.
--
-- Additive: a new, empty table, and two columns on "WishlistSettings", one with a constant default
-- and one that may be null, which PostgreSQL 11 and later adds without rewriting the table. The
-- foreign keys take a brief lock on "WishlistSettings", "WantedItem" and "User". The previous version
-- of the site does not name any of this, and its rows take the defaults.
--
-- Apply it BEFORE the code that uses it is deployed. Between the two nothing changes for anybody.
-- Should the code run first, the gift page opens as before and says that reservations are not open
-- yet. Clearing the reservations, and turning a link on for the first time, say so too: Prisma writes
-- the new column's default itself. Links that are on already keep working.
--
-- Deleting the list's owner deletes the reservations made on their list. Removing a card, or deleting
-- a giver's account, keeps the row and empties the reference.
--
-- Nothing here names a giver: "manageKeyHash" and "linkHash" are SHA-256 hashes of random keys.
--
-- Rollback, once the previous version of the site is back; it deletes every reservation:
--   DROP TABLE "GiftReservation";
--   ALTER TABLE "WishlistSettings" DROP COLUMN "reservationRound", DROP COLUMN "reservationsResetAt";
--   DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261229180000_add_gift_reservations';

-- AlterTable
ALTER TABLE "WishlistSettings" ADD COLUMN "reservationRound" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "reservationsResetAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "GiftReservation" (
    "id" TEXT NOT NULL,
    "listId" TEXT NOT NULL,
    "wantedItemId" TEXT,
    "cardName" TEXT NOT NULL,
    "copies" INTEGER NOT NULL,
    "reserverUserId" TEXT,
    "manageKeyHash" TEXT,
    "linkHash" TEXT NOT NULL,
    "round" INTEGER NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "renewedAt" TIMESTAMP(3),

    CONSTRAINT "GiftReservation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GiftReservation_listId_round_idx" ON "GiftReservation"("listId", "round");

-- CreateIndex
CREATE INDEX "GiftReservation_wantedItemId_idx" ON "GiftReservation"("wantedItemId");

-- CreateIndex
CREATE INDEX "GiftReservation_reserverUserId_idx" ON "GiftReservation"("reserverUserId");

-- CreateIndex
CREATE INDEX "GiftReservation_manageKeyHash_idx" ON "GiftReservation"("manageKeyHash");

-- AddForeignKey
ALTER TABLE "GiftReservation" ADD CONSTRAINT "GiftReservation_listId_fkey" FOREIGN KEY ("listId") REFERENCES "WishlistSettings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GiftReservation" ADD CONSTRAINT "GiftReservation_wantedItemId_fkey" FOREIGN KEY ("wantedItemId") REFERENCES "WantedItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GiftReservation" ADD CONSTRAINT "GiftReservation_reserverUserId_fkey" FOREIGN KEY ("reserverUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

