-- A build its owner shows with the deck (I-55 slice 11, requirement 9.1), and
-- the build a forked deck was copied from (requirement 9.5).
--
-- Additive: one column with a constant default, "private" for every build
-- there is, and one new table, empty. PostgreSQL stores such a default apart,
-- without rewriting the table; the statement holds "DeckBuild" for an instant
-- only (https://www.postgresql.org/docs/16/sql-altertable.html, read
-- 2026-12-28). The two foreign keys lock "Deck" and "DeckBuild" against writes
-- while they are added, and check no row, since the new table has none.
-- The version of the site before this one ignores both. This version reads
-- them apart from the rest of a deck: until the migration is applied, every
-- build is private, the switch says that it was not saved, no fork credits a
-- build, and everything else works, the creation of a build and the fork of a
-- main build included.

-- AlterTable
ALTER TABLE "DeckBuild" ADD COLUMN "visibility" TEXT NOT NULL DEFAULT 'private';

-- CreateTable
CREATE TABLE "DeckForkBuild" (
    "deckId" TEXT NOT NULL,
    "buildId" TEXT NOT NULL,

    CONSTRAINT "DeckForkBuild_pkey" PRIMARY KEY ("deckId")
);

-- CreateIndex
CREATE INDEX "DeckForkBuild_buildId_idx" ON "DeckForkBuild"("buildId");

-- AddForeignKey
ALTER TABLE "DeckForkBuild" ADD CONSTRAINT "DeckForkBuild_deckId_fkey" FOREIGN KEY ("deckId") REFERENCES "Deck"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeckForkBuild" ADD CONSTRAINT "DeckForkBuild_buildId_fkey" FOREIGN KEY ("buildId") REFERENCES "DeckBuild"("id") ON DELETE CASCADE ON UPDATE CASCADE;
