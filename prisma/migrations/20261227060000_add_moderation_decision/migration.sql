-- Hiding and restoring public content (I-38 slice 9).
-- Additive: every existing row takes the default and stays visible.
ALTER TABLE "User" ADD COLUMN "moderationState" TEXT NOT NULL DEFAULT 'visible';
ALTER TABLE "Deck" ADD COLUMN "moderationState" TEXT NOT NULL DEFAULT 'visible';
ALTER TABLE "DeckComment" ADD COLUMN "moderationState" TEXT NOT NULL DEFAULT 'visible';
ALTER TABLE "DeckRating" ADD COLUMN "moderationState" TEXT NOT NULL DEFAULT 'visible';
ALTER TABLE "CardPackage" ADD COLUMN "moderationState" TEXT NOT NULL DEFAULT 'visible';

-- One row per action a moderator takes, never changed afterwards.
-- "targetId" has no foreign key and both accounts are set to null when they are
-- deleted, so that a decision outlives all three (I-38 requirement 3.5).
CREATE TABLE "Decision" (
    "id" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "authorId" TEXT,
    "action" TEXT NOT NULL,
    "origin" TEXT NOT NULL,
    "ground" TEXT,
    "facts" TEXT NOT NULL,
    "moderatorId" TEXT,
    "decidedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Decision_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Decision_authorId_decidedAt_idx" ON "Decision"("authorId", "decidedAt");
CREATE INDEX "Decision_targetType_targetId_decidedAt_idx" ON "Decision"("targetType", "targetId", "decidedAt");
CREATE INDEX "Decision_moderatorId_idx" ON "Decision"("moderatorId");

ALTER TABLE "Decision" ADD CONSTRAINT "Decision_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Decision" ADD CONSTRAINT "Decision_moderatorId_fkey" FOREIGN KEY ("moderatorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
