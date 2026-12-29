/**
 * `/api/user/profile`: the signed-in account's own profile. GET reads it,
 * PATCH changes the display name or avatar URL, DELETE deletes the account and
 * everything it owns once the caller has shown it is theirs, then signs the
 * calling browser out (`delete-account-handler.ts`).
 *
 * Identity context. Session only (`requireAuth`); no route reads another
 * account's profile here (the public profile is `/api/users/[username]`).
 * Every request logs one line with its status and duration, never the
 * account's details.
 *
 * @module api/user/profile
 */
import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { accountStore } from "@/lib/account-deletion/prisma-account-store";
import { prisma } from "@/lib/db/prisma";
import { requireAuth } from "@/lib/auth/helpers";
import { admitPasswordAttempt } from "@/lib/auth/password-attempt";
import { passwordHasher } from "@/lib/auth/password-hash";
import { secondStepRefusal } from "@/lib/auth/two-step/two-step-ports";
import { shareLinkCacheTag } from "@/lib/deck/share-link-cache";
import { logger } from "@/lib/logger";
import { readJsonBody } from "@/lib/api/json-body";
import { rateLimitResponse, withRequestLog } from "@/lib/api/route-kit";
import { checkRateLimit } from "@/lib/rate-limit";
import { deleteAccountHandler } from "./delete-account-handler";

const COMPLETED = "Profile request completed";

/** GET /api/user/profile — Get current user's profile */
export async function GET() {
  return withRequestLog(
    { message: COMPLETED, context: "GET /api/user/profile" },
    readProfile
  );
}

async function readProfile(): Promise<NextResponse> {
  try {
    const result = await requireAuth();
    if (result.error) return result.error;

    const { id, name, email, image, createdAt, onboardingDone } = result.session.user;
    return NextResponse.json({ id, name, email, image, createdAt, onboardingDone });
  } catch (error) {
    logger.error(error instanceof Error ? error.message : "unknown", "GET /api/user/profile");
    return NextResponse.json({ error: "Failed to fetch profile" }, { status: 500 });
  }
}

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

const updateProfileSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  image: z
    .string()
    .max(2048)
    .refine(isValidHttpUrl, { message: "Invalid image URL" })
    .nullable()
    .optional(),
});

/** PATCH /api/user/profile — Update current user's profile */
export async function PATCH(request: Request) {
  return withRequestLog(
    { message: COMPLETED, context: "PATCH /api/user/profile" },
    () => updateProfile(request)
  );
}

async function updateProfile(request: Request): Promise<NextResponse> {
  try {
    const result = await requireAuth();
    if (result.error) return result.error;

    const budget = await checkRateLimit(
      "profile-change",
      result.session.user.id
    );
    if (!budget.allowed) {
      return rateLimitResponse(budget, "Too many profile changes");
    }

    const jsonBody = await readJsonBody(request);

    if (!jsonBody.ok) return jsonBody.response;

    const body = jsonBody.value;
    const parsed = updateProfileSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.issues.map((i) => i.message) },
        { status: 400 }
      );
    }

    const user = await prisma.user.update({
      where: { id: result.session.user.id },
      data: parsed.data,
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        createdAt: true,
      },
    });

    return NextResponse.json(user);
  } catch (error) {
    logger.error(error instanceof Error ? error.message : "unknown", "PATCH /api/user/profile");
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}

const deleteAccount = deleteAccountHandler({
  requireAuth,
  store: accountStore,
  admitAttempt: admitPasswordAttempt,
  codeRefusal: secondStepRefusal,
  passwordMatches: passwordHasher.matches,
  closeShareLink: (token) => revalidateTag(shareLinkCacheTag(token)),
  now: Date.now,
});

/**
 * DELETE /api/user/profile — Delete the signed-in account. The body carries the
 * current password (`{ "password": "…" }`), with the `code` of an account whose
 * two-step sign-in is on, or `{}` for an account without a password, whose
 * session must come from a sign-in of the last ten minutes. A refused or failed
 * deletion keeps the account and the session.
 */
export async function DELETE(request: NextRequest) {
  return withRequestLog(
    { message: COMPLETED, context: "DELETE /api/user/profile" },
    () => deleteAccount(request)
  );
}
