-- A player's printing rule (I-57 slice 4, requirement 1.1): which printing of a
-- card they want when nobody has named one. One row per account; no row means the
-- product's default (requirement 1.6), so no existing account gets one here.
--
-- Additive: a new, empty table. No existing table is rewritten or read; the
-- foreign key takes a brief lock on "User". The previous version of the site does
-- not know the table. Deleting an account deletes its row.

-- CreateTable
CREATE TABLE "PrintingPreference" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "order" TEXT NOT NULL,
    "frame" TEXT,
    "excludeUniversesBeyond" BOOLEAN NOT NULL,
    "excludeSecretLair" BOOLEAN NOT NULL,
    "excludeTheList" BOOLEAN NOT NULL,
    "excludePromo" BOOLEAN NOT NULL,
    "ownedFirst" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PrintingPreference_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PrintingPreference_userId_key" ON "PrintingPreference"("userId");

-- AddForeignKey
ALTER TABLE "PrintingPreference" ADD CONSTRAINT "PrintingPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
