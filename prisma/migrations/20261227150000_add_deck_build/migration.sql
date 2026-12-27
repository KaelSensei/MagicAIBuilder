-- Builds of a deck: named sets of differences from the deck's own cards
-- (I-55 slice 2).
--
-- Additive: two new tables, three unique indexes and two foreign keys. No
-- existing column or row changes. Adding the foreign key on "Deck" takes a
-- short lock that blocks its writes, with no row to check in the new table
-- (https://www.postgresql.org/docs/16/sql-altertable.html, read 2026-12-27).
--
-- Deleting a deck deletes its builds; deleting a build deletes its changes.

-- CreateTable
CREATE TABLE "DeckBuild" (
    "id" TEXT NOT NULL,
    "deckId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "position" INTEGER NOT NULL,
    "targetBracket" INTEGER,
    "manualBracket" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DeckBuild_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeckBuildChange" (
    "id" TEXT NOT NULL,
    "buildId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "lineKey" TEXT NOT NULL,
    "zone" TEXT,
    "slot" TEXT,
    "cardName" TEXT NOT NULL,
    "expected" JSONB,
    "value" JSONB,

    CONSTRAINT "DeckBuildChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DeckBuild_deckId_slug_key" ON "DeckBuild"("deckId", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "DeckBuild_deckId_name_key" ON "DeckBuild"("deckId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "DeckBuildChange_buildId_lineKey_key" ON "DeckBuildChange"("buildId", "lineKey");

-- AddForeignKey
ALTER TABLE "DeckBuild" ADD CONSTRAINT "DeckBuild_deckId_fkey" FOREIGN KEY ("deckId") REFERENCES "Deck"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeckBuildChange" ADD CONSTRAINT "DeckBuildChange_buildId_fkey" FOREIGN KEY ("buildId") REFERENCES "DeckBuild"("id") ON DELETE CASCADE ON UPDATE CASCADE;
