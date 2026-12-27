-- The printing a player pinned for a card (I-57 slice 11, requirement 5.2). It
-- goes before their printing rule in every deck. One row per account and card,
-- the card being Scryfall's Oracle id: it does not change with the printing, the
-- language or the name.
--
-- Additive: a new, empty table. No existing table is rewritten or read; the
-- foreign key takes a brief lock on "User". The previous version of the site does
-- not know the table. Deleting an account deletes its rows.

-- CreateTable
CREATE TABLE "PrintingPin" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "oracleId" TEXT NOT NULL,
    "cardName" TEXT NOT NULL,
    "scryfallId" TEXT NOT NULL,
    "setCode" TEXT NOT NULL,
    "collectorNumber" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrintingPin_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PrintingPin_userId_oracleId_key" ON "PrintingPin"("userId", "oracleId");

-- AddForeignKey
ALTER TABLE "PrintingPin" ADD CONSTRAINT "PrintingPin_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
