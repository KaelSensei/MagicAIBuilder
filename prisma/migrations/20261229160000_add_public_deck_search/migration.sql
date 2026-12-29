-- The projection deck search will read, and the author's listing choice (I-75 slice 1).
-- "PublicDeckSearch" holds one row per deck that is public, listed and hidden by no moderator, with
-- public facts only. The code rewrites the row in the transaction of each write of the deck.
-- "Deck"."listedInSearch" is "Show in deck search" (requirement 6.2). No page reads either yet.
--
-- Additive: one column with a constant default, which PostgreSQL 11 and later adds without rewriting
-- the table, and one new, empty table, whose foreign key takes a brief lock on "Deck". The previous
-- version of the site names neither.
-- Apply it BEFORE the code that comes with it: that code names the column in every read of a whole
-- deck and writes the table with every deck save, so without them those requests fail.
--
-- The default is the spec's, not an answer to D-84 (are existing public decks listed, or does each
-- author opt in?). If authors must opt in, before anything reads the table:
--   UPDATE "Deck" SET "listedInSearch" = false; DELETE FROM "PublicDeckSearch";
--   ALTER TABLE "Deck" ALTER COLUMN "listedInSearch" SET DEFAULT false;
--
-- Existing decks get their row at their next save, or all at once from
-- scripts/rebuild-public-deck-search.ts.
--
-- Rollback, once the previous version of the site runs again; every value can be computed anew but
-- "listedAt", which nothing shows yet:
--   DROP TABLE "PublicDeckSearch"; ALTER TABLE "Deck" DROP COLUMN "listedInSearch";

-- AlterTable
ALTER TABLE "Deck" ADD COLUMN "listedInSearch" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "PublicDeckSearch" (
    "deckId" TEXT NOT NULL,
    "ownerId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "commanderSlug" TEXT,
    "pairSlug" TEXT,
    "colorIdentity" INTEGER,
    "cardCount" INTEGER NOT NULL,
    "cardNames" TEXT[],
    "priceUsdCents" INTEGER,
    "declaredBracket" INTEGER NOT NULL,
    "hasPrimer" BOOLEAN NOT NULL,
    "seekingFeedback" BOOLEAN NOT NULL,
    "isAiGenerated" BOOLEAN NOT NULL,
    "isFork" BOOLEAN NOT NULL,
    "hasBanned" BOOLEAN NOT NULL,
    "listedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PublicDeckSearch_pkey" PRIMARY KEY ("deckId")
);

-- CreateIndex
CREATE INDEX "PublicDeckSearch_updatedAt_deckId_idx" ON "PublicDeckSearch"("updatedAt" DESC, "deckId");

-- CreateIndex
CREATE INDEX "PublicDeckSearch_commanderSlug_updatedAt_idx" ON "PublicDeckSearch"("commanderSlug", "updatedAt" DESC);

-- CreateIndex
CREATE INDEX "PublicDeckSearch_colorIdentity_idx" ON "PublicDeckSearch"("colorIdentity");

-- AddForeignKey
ALTER TABLE "PublicDeckSearch" ADD CONSTRAINT "PublicDeckSearch_deckId_fkey" FOREIGN KEY ("deckId") REFERENCES "Deck"("id") ON DELETE CASCADE ON UPDATE CASCADE;
