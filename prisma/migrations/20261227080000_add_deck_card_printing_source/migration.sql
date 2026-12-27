-- Why a deck row holds its printing (I-57 slice 2, requirement 2.4): explicit,
-- source, pin, owned, rule, fallback or legacy. Existing rows are legacy: no
-- reason was recorded for them.
--
-- Additive: one column with a constant default. PostgreSQL 11 and later stores
-- such a default in the catalogue and does not rewrite the table
-- (https://www.postgresql.org/docs/16/sql-altertable.html, "Notes", read
-- 2026-12-27). The ALTER takes a brief exclusive lock. No existing column or
-- value changes, and the previous version of the site, which does not name the
-- column, keeps writing rows: they take the default.

-- AlterTable
ALTER TABLE "DeckCard" ADD COLUMN "printingSource" TEXT NOT NULL DEFAULT 'legacy';
