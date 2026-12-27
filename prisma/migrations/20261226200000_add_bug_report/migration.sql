-- Problem reports: what a player tells the team about a bug, wrong data or an
-- idea (I-52 slice 3). One row per report; its id is the reference the sender
-- was given.
--
-- Additive: one new table, three indexes and two foreign keys. No existing
-- column or row changes. Adding the foreign keys takes a short lock on "User"
-- and "Deck" that blocks writes, with no row to check in the new table
-- (https://www.postgresql.org/docs/16/sql-altertable.html, read 2026-12-26).
--
-- Deleting an account deletes its reports. Deleting a deck keeps the report
-- and clears its deck.

-- CreateTable
CREATE TABLE "BugReport" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "kind" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "expected" TEXT,
    "deckId" TEXT,
    "page" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "build" TEXT NOT NULL,
    "browser" TEXT NOT NULL,
    "browserMajor" INTEGER,
    "os" TEXT NOT NULL,
    "viewport" TEXT NOT NULL,
    "errorDigest" TEXT,
    "errorEventId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BugReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BugReport_createdAt_idx" ON "BugReport"("createdAt");

-- CreateIndex
CREATE INDEX "BugReport_userId_idx" ON "BugReport"("userId");

-- CreateIndex
CREATE INDEX "BugReport_deckId_idx" ON "BugReport"("deckId");

-- AddForeignKey
ALTER TABLE "BugReport" ADD CONSTRAINT "BugReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BugReport" ADD CONSTRAINT "BugReport_deckId_fkey" FOREIGN KEY ("deckId") REFERENCES "Deck"("id") ON DELETE SET NULL ON UPDATE CASCADE;

