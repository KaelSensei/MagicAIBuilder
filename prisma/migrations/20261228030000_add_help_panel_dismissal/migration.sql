-- The "What's this" panels each account dismissed (I-64 slice 8): one row per
-- account and panel. No row means the panel is shown, so no existing account
-- gets one here.
--
-- Additive: a new, empty table. No existing table is rewritten or read; the
-- foreign key takes a brief lock on "User". The previous version of the site does
-- not know the table, and this one works without it: until it exists, a dismissal
-- is kept in the browser. Deleting an account deletes its rows.

-- CreateTable
CREATE TABLE "HelpPanelDismissal" (
    "userId" TEXT NOT NULL,
    "panel" TEXT NOT NULL,

    CONSTRAINT "HelpPanelDismissal_pkey" PRIMARY KEY ("userId","panel")
);

-- AddForeignKey
ALTER TABLE "HelpPanelDismissal" ADD CONSTRAINT "HelpPanelDismissal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
