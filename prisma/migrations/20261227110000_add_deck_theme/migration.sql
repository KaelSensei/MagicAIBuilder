-- The theme a deck's owner named (I-102 slice 2): one to three handles, as the
-- JSON `DeckTheme`. NULL is a deck without a theme, so every existing deck has
-- none.
--
-- Additive: one nullable column without a default. PostgreSQL adds it in the
-- catalogue and does not rewrite the table
-- (https://www.postgresql.org/docs/16/sql-altertable.html, "Notes", read
-- 2026-12-27). The ALTER takes a brief exclusive lock. No existing column or
-- value changes, and the previous version of the site, which does not name the
-- column, keeps reading and writing decks.

-- AlterTable
ALTER TABLE "Deck" ADD COLUMN "theme" JSONB;
