-- The printing rule of one deck (I-57 slice 10, requirement 5.1). It stands in
-- for its owner's rule ("PrintingPreference") in that deck. No row: the deck
-- follows its owner's rule.
--
-- A table of its own, not a column of "Deck": a query that names no columns
-- reads every column of "Deck", so a missing one would break opening a deck
-- until this migration is applied. A public read cannot return it by accident
-- either.
--
-- Additive: a new, empty table. No existing table is rewritten or read; the
-- foreign key takes a brief lock on "Deck". The previous version of the site
-- does not know the table. Deleting a deck, or its owner's account, deletes its
-- row.

-- CreateTable
CREATE TABLE "DeckPrintingRule" (
    "deckId" TEXT NOT NULL,
    "order" TEXT NOT NULL,
    "frame" TEXT,
    "excludeUniversesBeyond" BOOLEAN NOT NULL,
    "excludeSecretLair" BOOLEAN NOT NULL,
    "excludeTheList" BOOLEAN NOT NULL,
    "excludePromo" BOOLEAN NOT NULL,
    "ownedFirst" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeckPrintingRule_pkey" PRIMARY KEY ("deckId")
);

-- AddForeignKey
ALTER TABLE "DeckPrintingRule" ADD CONSTRAINT "DeckPrintingRule_deckId_fkey" FOREIGN KEY ("deckId") REFERENCES "Deck"("id") ON DELETE CASCADE ON UPDATE CASCADE;
