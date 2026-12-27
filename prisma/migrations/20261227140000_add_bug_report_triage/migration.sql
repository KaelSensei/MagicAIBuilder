-- What the team made of a problem report (I-52 slice 5): its state, the answer
-- its sender reads, and the number of the public GitHub issue that follows it.
--
-- Additive: five columns that may be null and have no default, so PostgreSQL
-- rewrites no row (https://www.postgresql.org/docs/16/sql-altertable.html,
-- read 2026-12-27). A null "status" reads as "new", so the code already in
-- production, which does not know the columns, keeps storing valid reports.

-- AlterTable
ALTER TABLE "BugReport" ADD COLUMN     "answer" TEXT,
ADD COLUMN     "closedAt" TIMESTAMP(3),
ADD COLUMN     "githubIssueNumber" INTEGER,
ADD COLUMN     "status" TEXT,
ADD COLUMN     "triagedAt" TIMESTAMP(3);
