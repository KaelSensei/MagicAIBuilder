import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { isUniqueViolation } from "@/lib/db/prisma-errors";
import { requireAuth } from "@/lib/auth/helpers";
import { logger } from "@/lib/logger";
import { readJsonBody } from "@/lib/api/json-body";
import { rateLimitResponse, withRequestLog } from "@/lib/api/route-kit";
import { checkRateLimit } from "@/lib/rate-limit";
import { readOwnUsername } from "@/lib/social/own-username";
import { usernameFilter } from "@/lib/social/username-filter";
import {
  USERNAME_CHARACTERS,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
} from "@/lib/social/username-rule";

const usernameSchema = z.object({
  username: z
    .string()
    .min(USERNAME_MIN_LENGTH)
    .max(USERNAME_MAX_LENGTH)
    .regex(USERNAME_CHARACTERS, {
      message: "Username can only contain letters, numbers, hyphens and underscores",
    }),
});

/** GET /api/user/username — the signed-in player's username, null while none is chosen. */
export async function GET() {
  return withRequestLog(
    { message: "Username read completed", context: "GET /api/user/username" },
    readUsername
  );
}

async function readUsername(): Promise<NextResponse> {
  try {
    const result = await requireAuth();
    if (result.error) return result.error;

    const account = await readOwnUsername(result.session.user.id);
    return NextResponse.json({ username: account?.username ?? null });
  } catch (error) {
    logger.error(
      error instanceof Error ? error : String(error),
      "GET /api/user/username"
    );
    return NextResponse.json({ error: "Failed to read username" }, { status: 500 });
  }
}

// PATCH /api/user/username — claim or update username
export async function PATCH(request: Request) {
  return withRequestLog(
    {
      message: "Username update completed",
      context: "PATCH /api/user/username",
    },
    () => updateUsername(request)
  );
}

const usernameTaken = (): NextResponse =>
  NextResponse.json({ error: "Username already taken" }, { status: 409 });

/**
 * Validates and stores a unique, lowercase username for the signed-in user.
 *
 * @param request Incoming request with a `{ username }` JSON body.
 * @returns The updated user, or a JSON error with the matching status.
 */
async function updateUsername(request: Request): Promise<NextResponse> {
  try {
    const result = await requireAuth();
    if (result.error) return result.error;

    const budget = await checkRateLimit(
      "username-change",
      result.session.user.id
    );
    if (!budget.allowed) {
      return rateLimitResponse(budget, "Too many username changes");
    }

    const jsonBody = await readJsonBody(request);

    if (!jsonBody.ok) return jsonBody.response;

    const body = jsonBody.value;
    const parsed = usernameSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid username", details: parsed.error.issues.map((i) => i.message) },
        { status: 400 }
      );
    }

    // Normalize to lowercase for consistent storage — /u/Kael and /u/kael are the same
    const username = parsed.data.username.toLowerCase();

    // Check uniqueness (case-insensitive)
    const existing = await prisma.user.findFirst({
      where: {
        username: usernameFilter(username),
        NOT: { id: result.session.user.id },
      },
      select: { id: true },
    });

    if (existing) return usernameTaken();

    const user = await prisma.user.update({
      where: { id: result.session.user.id },
      data: { username },
      select: { id: true, username: true },
    });

    return NextResponse.json(user);
  } catch (error) {
    // Two players can pass the check at the same moment: the unique index lets one write through.
    if (isUniqueViolation(error)) return usernameTaken();
    logger.error(
      error instanceof Error ? error.message : "unknown",
      "PATCH /api/user/username"
    );
    return NextResponse.json({ error: "Failed to update username" }, { status: 500 });
  }
}
