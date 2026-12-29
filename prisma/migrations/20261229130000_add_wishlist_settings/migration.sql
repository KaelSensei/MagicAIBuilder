-- Who a player lets see their wanted list as a gift page (I-56 slice 3, requirements 3.1, 3.5 and
-- 3.6): nobody ("private"), or whoever holds the link ("link"), and whether the page shows prices.
-- One row per player at most; a player without one shares nothing.
--
-- Additive: a new, empty table. No existing table is rewritten or read; the foreign key takes a
-- brief lock on "User". The previous version of the site does not know the table. Before it is
-- applied, the gift link says it is not open yet, a gift address answers as one that does not exist,
-- and the wanted list itself works as before. Deleting an account deletes its row.
--
-- "id" is what a report of the page is filed under: it must not tell whose page it is.

-- CreateTable
CREATE TABLE "WishlistSettings" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "giftAudience" TEXT NOT NULL DEFAULT 'private',
    "shareToken" TEXT,
    "showPrices" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WishlistSettings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WishlistSettings_userId_key" ON "WishlistSettings"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "WishlistSettings_shareToken_key" ON "WishlistSettings"("shareToken");

-- AddForeignKey
ALTER TABLE "WishlistSettings" ADD CONSTRAINT "WishlistSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
