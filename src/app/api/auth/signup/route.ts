import { NextResponse } from "next/server";
import { z } from "zod";
import { leakedPasswords } from "@/lib/auth/leaked-passwords/check";
import { passwordHasher } from "@/lib/auth/password-hash";
import {
  hasNewPasswordLength,
  MAX_PASSWORD_CHARACTERS,
  MIN_PASSWORD_CHARACTERS,
} from "@/lib/auth/password-policy";
import { prisma } from "@/lib/db/prisma";
import { logger } from "@/lib/logger";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { readJsonBody } from "@/lib/api/json-body";
import { jsonError, rateLimitResponse } from "@/lib/api/route-kit";

const signupSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.email().max(255),
  password: z
    .string()
    .refine(
      hasNewPasswordLength,
      `A password has ${MIN_PASSWORD_CHARACTERS} to ${MAX_PASSWORD_CHARACTERS} characters`
    ),
});

/** POST /api/auth/signup — Register a new user with email + password */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit("signup", ip);
  if (!rl.allowed) {
    return rateLimitResponse(
      rl,
      "Too many signup attempts. Please try again later."
    );
  }

  try {
    const jsonBody = await readJsonBody(request);
    if (!jsonBody.ok) return jsonBody.response;
    const body = jsonBody.value;
    const parsed = signupSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.issues.map((i) => i.message) },
        { status: 400 }
      );
    }

    const { name, email, password } = parsed.data;

    // Before the account is looked up: the answer, and the time it takes, are
    // then the same whether or not the address has one (I-61 requirement 5.3).
    if (await leakedPasswords.includes(password)) {
      return jsonError(422, "This password is known from a public leak", {
        reason: "leaked-password",
      });
    }

    const existing = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }

    const hashedPassword = await passwordHasher.hash(password);

    const user = await prisma.user.create({
      data: {
        name,
        email: email.toLowerCase(),
        password: hashedPassword,
      },
    });

    return NextResponse.json(
      { id: user.id, name: user.name, email: user.email },
      { status: 201 }
    );
  } catch (error) {
    logger.error(error instanceof Error ? error.message : "unknown", "POST /api/auth/signup");
    return NextResponse.json(
      { error: "Failed to create account" },
      { status: 500 }
    );
  }
}
