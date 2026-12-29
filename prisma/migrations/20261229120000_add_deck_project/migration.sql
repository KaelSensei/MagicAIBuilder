-- A player's projects over their own decks (I-113 slice 2).
-- "DeckProject" names a grid of slots; "ProjectSlot" keeps only what the player decided for a slot:
-- a deck put there, a commander planned, or the slot set aside. What each slot holds is computed at
-- each read and never stored.
--
-- Additive: two new, empty tables. No existing table is rewritten or read; the foreign keys take a
-- brief lock on "User" and "Deck". The previous version of the site does not know the tables. Before
-- it is applied, the projects page says it is not open yet and the account archive holds none.
-- Deleting an account deletes its projects; deleting a deck only takes it out of its slot.

-- CreateTable
CREATE TABLE "DeckProject" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "template" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeckProject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectSlot" (
    "projectId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "pinnedDeckId" TEXT,
    "plannedOracleId" TEXT,
    "plannedCardName" TEXT,
    "planNote" TEXT,
    "skipped" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "ProjectSlot_pkey" PRIMARY KEY ("projectId","key")
);

-- CreateIndex
CREATE INDEX "DeckProject_userId_createdAt_idx" ON "DeckProject"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "ProjectSlot_pinnedDeckId_idx" ON "ProjectSlot"("pinnedDeckId");

-- AddForeignKey
ALTER TABLE "DeckProject" ADD CONSTRAINT "DeckProject_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectSlot" ADD CONSTRAINT "ProjectSlot_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "DeckProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectSlot" ADD CONSTRAINT "ProjectSlot_pinnedDeckId_fkey" FOREIGN KEY ("pinnedDeckId") REFERENCES "Deck"("id") ON DELETE SET NULL ON UPDATE CASCADE;
