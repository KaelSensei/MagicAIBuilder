/**
 * The report use cases' ports over the shared Prisma client, for the routes.
 *
 * Community context, reports: the composition root, until the context moves to
 * `src/modules/community/` and this joins its `server.ts` (ADR 0002).
 *
 * @module community/reports/report-server
 */
import "server-only";
import { prisma } from "@/lib/db/prisma";
import { prismaReportStore } from "./prisma-report-store";
import { prismaReportTargets } from "./prisma-report-targets";
import type { ReportPorts } from "./report-use-cases";

/** One instance per server process. */
export const reportPorts: ReportPorts = {
  targets: prismaReportTargets(prisma),
  reports: prismaReportStore(prisma),
};
