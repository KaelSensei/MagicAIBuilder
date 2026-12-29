-- Scryfall's euro price of a deck card, beside its dollar price (I-96 slice 4).
--
-- NULL means that no euro price is stored: Scryfall sent none for the printing, or the row is
-- older than this column. Existing rows keep NULL: no amount is converted from the dollars, and
-- none is read for them here. A row gets its euros when it is added or takes another printing.
--
-- Additive: one nullable column without a default, which PostgreSQL adds without rewriting the
-- table (https://www.postgresql.org/docs/16/sql-altertable.html, "Notes", read 2026-12-29). The
-- ALTER takes a brief exclusive lock. The previous version of the site does not name the column and
-- keeps working: the rows it writes have no euros. One case is out of its reach: a row it moves to
-- another printing, once the new version has run, keeps the euros of the printing before.
-- Apply it BEFORE the code that comes with it: that code names the column in every read of a whole
-- deck card, so without it those requests fail.
--
-- Rollback, once the previous version of the site runs again. The stored euros are lost:
--   ALTER TABLE "DeckCard" DROP COLUMN "priceEur";

-- AlterTable
ALTER TABLE "DeckCard" ADD COLUMN "priceEur" DOUBLE PRECISION;
