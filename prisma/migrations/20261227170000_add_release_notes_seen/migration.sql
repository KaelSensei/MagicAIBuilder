-- The newest release notes each account was shown (I-52 slice 7), so that
-- /whats-new can say what is new since. One row per account; no row means the
-- account never opened the page, and it is then told of the releases since it
-- joined, so no existing account gets a row here.
--
-- Additive: a new, empty table. No existing table is rewritten or read; the
-- foreign key takes a brief lock on "User". The previous version of the site does
-- not know the table, and this one works without it. Deleting an account deletes
-- its row.

-- CreateTable
CREATE TABLE "ReleaseNotesSeen" (
    "userId" TEXT NOT NULL,
    "version" TEXT NOT NULL,

    CONSTRAINT "ReleaseNotesSeen_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "ReleaseNotesSeen" ADD CONSTRAINT "ReleaseNotesSeen_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
