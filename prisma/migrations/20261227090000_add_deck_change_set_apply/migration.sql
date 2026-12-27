-- Reviewed change sets: what a player applied to a deck in one press, kept so
-- that one press takes it back (I-58 slice 16, first used by I-76 slice 9).
--
-- Additive: one new table, two indexes and two foreign keys. No existing
-- column or row changes. Adding the foreign keys takes a short lock on "Deck"
-- and "DeckSnapshot" that blocks writes, with no row to check in the new table
-- (https://www.postgresql.org/docs/16/sql-altertable.html, read 2026-12-26).
--
-- Deleting a deck deletes its change sets. Deleting a snapshot keeps the
-- change set, which can still be taken back, and clears its link.

-- CreateTable
CREATE TABLE "DeckChangeSetApply" (
    "id" TEXT NOT NULL,
    "deckId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "reviewedVersion" INTEGER NOT NULL,
    "appliedVersion" INTEGER NOT NULL,
    "beforeSnapshotId" TEXT,
    "changeSet" JSONB NOT NULL,
    "inputsHash" TEXT NOT NULL,
    "appliedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revertedAt" TIMESTAMP(3),

    CONSTRAINT "DeckChangeSetApply_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DeckChangeSetApply_beforeSnapshotId_idx" ON "DeckChangeSetApply"("beforeSnapshotId");

-- CreateIndex
CREATE UNIQUE INDEX "DeckChangeSetApply_deckId_reviewedVersion_key" ON "DeckChangeSetApply"("deckId", "reviewedVersion");

-- AddForeignKey
ALTER TABLE "DeckChangeSetApply" ADD CONSTRAINT "DeckChangeSetApply_deckId_fkey" FOREIGN KEY ("deckId") REFERENCES "Deck"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeckChangeSetApply" ADD CONSTRAINT "DeckChangeSetApply_beforeSnapshotId_fkey" FOREIGN KEY ("beforeSnapshotId") REFERENCES "DeckSnapshot"("id") ON DELETE SET NULL ON UPDATE CASCADE;

