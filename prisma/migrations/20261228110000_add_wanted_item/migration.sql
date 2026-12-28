-- The cards a player wants, in one private list (I-56 slice 1, requirements 1.1 to 1.3).
-- One row per wish: a card, how many copies, which of them will do, how much it matters, its
-- place in the owner's order, and two switches for gifts and trades that nothing reads yet.
-- "wishKey" says when two rows would be the same wish; the unique index keeps them one.
--
-- Additive: a new, empty table. No existing table is rewritten or read; the foreign key takes a
-- brief lock on "User". The previous version of the site does not know the table. Before it is
-- applied, the wanted list says it is not open yet and the account archive holds none. Deleting
-- an account deletes its rows.

-- CreateTable
CREATE TABLE "WantedItem" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "wishKey" TEXT NOT NULL,
    "oracleId" TEXT NOT NULL,
    "cardName" TEXT NOT NULL,
    "scryfallId" TEXT NOT NULL,
    "setCode" TEXT NOT NULL,
    "collectorNumber" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "strictness" TEXT NOT NULL,
    "finish" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "minCondition" TEXT NOT NULL,
    "priority" TEXT NOT NULL,
    "forGifts" BOOLEAN NOT NULL DEFAULT true,
    "forTrade" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WantedItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WantedItem_userId_position_idx" ON "WantedItem"("userId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "WantedItem_userId_wishKey_key" ON "WantedItem"("userId", "wishKey");

-- AddForeignKey
ALTER TABLE "WantedItem" ADD CONSTRAINT "WantedItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
