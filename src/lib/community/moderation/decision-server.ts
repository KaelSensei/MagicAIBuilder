/**
 * The decision use cases' ports over the shared Prisma client and Next's cache,
 * for the routes.
 *
 * Community context, moderation: the composition root, until the context moves
 * to `src/modules/community/` and this joins its `server.ts` (ADR 0002).
 *
 * @module community/moderation/decision-server
 */
import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import { prismaReportTargets } from "@/lib/community/reports/prisma-report-targets";
import { prisma } from "@/lib/db/prisma";
import type { DecisionPorts } from "./decision-use-cases";
import { prismaDecisionStore } from "./prisma-decision-store";
import { PUBLIC_CONTENT_TAG } from "./public-cache";

/** One instance per server process. */
export const decisionPorts: DecisionPorts = {
  targets: prismaReportTargets(prisma),
  decisions: prismaDecisionStore(prisma),
  cache: {
    purge() {
      revalidateTag(PUBLIC_CONTENT_TAG);
      // Next keeps the sitemap as a static route until it is told otherwise.
      revalidatePath("/sitemap.xml");
    },
  },
};
