-- The security log of an account (I-61 slice 4): its sign-ins, and the sessions
-- its owner ended. It holds no IP address, no user agent and no name of a
-- session. Rows go after 90 days, or with their account.
--
-- Additive: one new table with its indexes and one foreign key to "User". No
-- existing table, column or row changes; adding the key takes a brief lock on
-- "User" that blocks its writes, not its reads. The version of the site before
-- this one ignores the table. This version also runs without it: until the
-- migration is applied, nothing is logged and the page says so.

-- CreateTable
CREATE TABLE "SecurityEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "method" TEXT,
    "browser" TEXT,
    "os" TEXT,
    "country" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SecurityEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SecurityEvent_userId_createdAt_idx" ON "SecurityEvent"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "SecurityEvent_createdAt_idx" ON "SecurityEvent"("createdAt");

-- AddForeignKey
ALTER TABLE "SecurityEvent" ADD CONSTRAINT "SecurityEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
