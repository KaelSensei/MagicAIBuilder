-- One table for the reports of every kind of public item (I-38 slice 8).
-- Additive: "DeckReport" keeps its rows and its columns; a later release drops it.
-- "targetId" has no foreign key and "reporterId" is set to null with the account,
-- so that a report outlives both (I-38 requirement 3.5).
CREATE TABLE "Report" (
    "id" TEXT NOT NULL,
    "reporterId" TEXT,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "explanation" TEXT NOT NULL DEFAULT '',
    "goodFaith" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Report_reporterId_targetType_targetId_key" ON "Report"("reporterId", "targetType", "targetId");
CREATE INDEX "Report_targetType_targetId_status_idx" ON "Report"("targetType", "targetId", "status");
CREATE INDEX "Report_status_createdAt_idx" ON "Report"("status", "createdAt");

ALTER TABLE "Report" ADD CONSTRAINT "Report_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Report" ADD CONSTRAINT "Report_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Copies every deck report under its own id, with its reason, status and dates.
-- Those reports asked for no explanation and no statement, so neither is claimed.
-- Safe to repeat: a row already copied is left as it is. The release that drops
-- "DeckReport" runs this statement again first, for a report filed in between.
INSERT INTO "Report" ("id", "reporterId", "targetType", "targetId", "reason", "explanation", "goodFaith", "status", "reviewedById", "reviewedAt", "createdAt", "updatedAt")
SELECT "id", "userId", 'deck', "deckId", "reason", '', false, "status", "reviewedById", "reviewedAt", "createdAt", "updatedAt"
FROM "DeckReport"
ON CONFLICT DO NOTHING;
