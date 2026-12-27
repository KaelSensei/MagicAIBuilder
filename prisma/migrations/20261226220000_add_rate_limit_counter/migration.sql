-- Rate-limit counters shared by every server instance (I-05 slice 4, M2). One
-- row per limit and subject; the subject (an account id, a client address or an
-- e-mail) is stored as an HMAC, never in clear.
--
-- Additive: one new table and one index. No existing table, column or row
-- changes, and nothing refers to another table. Until it is applied, the site
-- counts in each instance's memory, as it did before.

-- CreateTable
CREATE TABLE "RateLimitCounter" (
    "id" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "blockedUntil" TIMESTAMPTZ(3) NOT NULL,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "RateLimitCounter_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RateLimitCounter_expiresAt_idx" ON "RateLimitCounter"("expiresAt");
