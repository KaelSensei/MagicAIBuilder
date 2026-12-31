import { NextResponse } from "next/server";
import { readMissingSchema } from "@/lib/db/missing-schema";
import { prisma } from "@/lib/db/prisma";
import { logger } from "@/lib/logger";

/**
 * GET /api/health
 * Returns the application and database health status: 503 when the database
 * does not answer, or lacks a table or a column the code reads.
 * Used by uptime monitors (UptimeRobot, etc.).
 *
 * The endpoint is unauthenticated, so a failure reports only that the database
 * is unreachable or behind the code — the driver's message can name hosts, users
 * and credentials. The detail goes to the logs and to Sentry instead.
 */
export async function GET() {
  const start = Date.now();

  try {
    const missing = await readMissingSchema(prisma);
    if (missing.length > 0) {
      logger.error(
        "The database lacks what the code reads: apply the pending migrations",
        "GET /api/health",
        { missing }
      );
      return NextResponse.json(
        { status: "degraded", db: "behind", latencyMs: Date.now() - start },
        { status: 503 }
      );
    }
    return NextResponse.json(
      {
        status: "ok",
        db: "ok",
        latencyMs: Date.now() - start,
      },
      { status: 200 }
    );
  } catch (error) {
    logger.error("Database health check failed", "GET /api/health", error);

    return NextResponse.json(
      {
        status: "degraded",
        db: "unreachable",
        latencyMs: Date.now() - start,
      },
      { status: 503 }
    );
  }
}
