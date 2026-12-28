-- A build the player keeps assembled beside the main build (I-55 slice 9,
-- requirement 8.2): its copies add to those the deck needs.
--
-- Additive: one column with a constant default, false for every build there is.
-- PostgreSQL stores such a default apart, without rewriting the table
-- (https://www.postgresql.org/docs/16/sql-altertable.html, read 2026-12-28).
-- The version of the site before this one ignores the column. This version
-- reads it apart from the rest of a build: until the migration is applied, no
-- build counts as assembled separately, the switch says that it was not saved,
-- and everything else works, the creation of a build included.

-- AlterTable
ALTER TABLE "DeckBuild" ADD COLUMN "assembledSeparately" BOOLEAN NOT NULL DEFAULT false;
