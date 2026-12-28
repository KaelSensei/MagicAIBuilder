-- The main build a player last reviewed a build against (I-55 slice 6,
-- requirement 4.6): a saved version of the deck.
--
-- Additive: one nullable column without a default, one index and one foreign
-- key. No existing row changes. The version of the site before this one ignores
-- the column. This version reads it on a build's own screen: until the
-- migration is applied that screen does not load, and the rest of the site
-- works. "DeckBuild" is small, so the index and the key take a short lock
-- (https://www.postgresql.org/docs/16/sql-altertable.html, read 2026-12-28).
--
-- Deleting the saved version clears the column: the build reads as not reviewed.

-- AlterTable
ALTER TABLE "DeckBuild" ADD COLUMN "reviewedSnapshotId" TEXT;

-- CreateIndex
CREATE INDEX "DeckBuild_reviewedSnapshotId_idx" ON "DeckBuild"("reviewedSnapshotId");

-- AddForeignKey
ALTER TABLE "DeckBuild" ADD CONSTRAINT "DeckBuild_reviewedSnapshotId_fkey" FOREIGN KEY ("reviewedSnapshotId") REFERENCES "DeckSnapshot"("id") ON DELETE SET NULL ON UPDATE CASCADE;
