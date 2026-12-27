-- The session registry (I-61 slice 2): one row per sign-in, which every server
-- read of the session checks. It holds no IP address, no user agent and no
-- cookie. Rows go with their account, or 30 days after their absolute limit.
--
-- Additive: one new table with its indexes and one foreign key to "User". No
-- existing table, column or row changes; adding the key takes a brief lock on
-- "User" that blocks its writes, not its reads. The version of the site before
-- this one ignores the table. This version also runs without it: until the
-- migration is applied, every session is accepted as before.

-- CreateTable
CREATE TABLE "UserSession" (
    "id" TEXT NOT NULL,
    "sid" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "method" TEXT,
    "browser" TEXT,
    "os" TEXT,
    "country" TEXT,
    "deviceId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reauthenticatedAt" TIMESTAMP(3),
    "absoluteExpiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "revokedReason" TEXT,

    CONSTRAINT "UserSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UserSession_sid_key" ON "UserSession"("sid");

-- CreateIndex
CREATE INDEX "UserSession_userId_idx" ON "UserSession"("userId");

-- CreateIndex
CREATE INDEX "UserSession_absoluteExpiresAt_idx" ON "UserSession"("absoluteExpiresAt");

-- AddForeignKey
ALTER TABLE "UserSession" ADD CONSTRAINT "UserSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
