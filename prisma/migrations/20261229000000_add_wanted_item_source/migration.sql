-- Where a wanted item came from (I-56 slice 2, requirement 2.2): "manual" for the player's own, or
-- "plan" for one filled from the acquisition plan and not edited since, which a refresh may follow.
--
-- Additive: one column with a constant default, which PostgreSQL 11 and later adds without
-- rewriting the table. Every item stored so far was asked for by the player, so "manual" is true of
-- it. The previous version of the site does not name the column, and its rows take the default.
-- Before it is applied, the wanted list says it is not open yet and no item is lost.

-- AlterTable
ALTER TABLE "WantedItem" ADD COLUMN "source" TEXT NOT NULL DEFAULT 'manual';
