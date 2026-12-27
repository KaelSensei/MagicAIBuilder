/**
 * `/api/community/card-packages`: reusable card packages. GET lists the public
 * ones, or the signed-in author's own with `?scope=mine`; POST creates one.
 *
 * Each package card is keyed on its printing, a Scryfall id: applying the
 * package copies it into deck rows, and a card keyed on anything else would
 * never match one. POST refuses such a package with 400 before it writes.
 *
 * @module api/community/card-packages
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { readJsonBody } from "@/lib/api/json-body";
import { rateLimitResponse } from "@/lib/api/route-kit";
import { requireAuth } from "@/lib/auth/helpers";
import {
  isHidden,
  PUBLIC_NAME_SELECT,
  PUBLIC_PACKAGE,
  publicNameOf,
} from "@/lib/community/moderation/public-content";
import { prisma } from "@/lib/db/prisma";
import { logger } from "@/lib/logger";
import { checkRateLimit } from "@/lib/rate-limit";
import { COLOR_SYMBOLS } from "@/lib/mana/colors";
import { scryfallIdSchema } from "@/lib/validation/scryfall-id";

const PackageCardSchema = z.object({
  scryfallId: scryfallIdSchema,
  name: z.string().trim().min(1).max(200),
  quantity: z.number().int().min(1).max(99),
  colorIdentity: z.array(z.enum(COLOR_SYMBOLS)).max(6),
  isBanned: z.boolean().optional().default(false),
  isBasicLand: z.boolean().optional().default(false),
  imageUri: z.url().or(z.literal("")).optional().default(""),
});

const CreatePackageSchema = z.object({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).optional().default(""),
  category: z.enum(["mana-base", "interaction", "tribal", "combo", "other"]),
  isPublic: z.boolean().optional().default(false),
  cards: z.array(PackageCardSchema).min(1).max(100),
});

type PackageCard = z.infer<typeof PackageCardSchema>;

/** Combine repeated printings while preserving the first card's metadata. */
function normalizeCards(cards: readonly PackageCard[]): readonly PackageCard[] {
  const normalized = new Map<string, PackageCard>();
  for (const card of cards) {
    const existing = normalized.get(card.scryfallId);
    normalized.set(
      card.scryfallId,
      existing ? { ...existing, quantity: existing.quantity + card.quantity } : card
    );
  }
  return [...normalized.values()];
}

/** List recently updated public packages with stable author attribution. */
export async function GET(request: Request) {
  try {
    const mine = new URL(request.url).searchParams.get("scope") === "mine";
    const authentication = mine ? await requireAuth() : null;
    if (authentication?.error) return authentication.error;
    const packages = await prisma.cardPackage.findMany({
      where: mine && authentication?.session
        ? { authorId: authentication.session.user.id }
        : PUBLIC_PACKAGE,
      orderBy: { updatedAt: "desc" },
      take: 50,
      select: {
        id: true,
        name: true,
        description: true,
        category: true,
        isPublic: true,
        moderationState: true,
        updatedAt: true,
        author: { select: PUBLIC_NAME_SELECT },
        cards: {
          orderBy: { name: "asc" },
          select: {
            scryfallId: true,
            name: true,
            quantity: true,
            colorIdentity: true,
            isBanned: true,
            isBasicLand: true,
            imageUri: true,
          },
        },
      },
    });
    return NextResponse.json(
      packages.map(({ moderationState, author, ...cardPackage }) => ({
        ...cardPackage,
        // Only the author's own list can hold a hidden one.
        isHidden: isHidden({ moderationState }),
        author: publicNameOf(author),
      }))
    );
  } catch (error) {
    logger.error("Unexpected error", "GET /api/community/card-packages", error);
    return NextResponse.json({ error: "Failed to load card packages" }, { status: 500 });
  }
}

/** Create a reusable package owned and attributed to the authenticated author. */
export async function POST(request: Request) {
  try {
    const authentication = await requireAuth();
    if (authentication.error) return authentication.error;

    const budget = await checkRateLimit(
      "community-package",
      authentication.session.user.id
    );
    if (!budget.allowed) return rateLimitResponse(budget, "Too many packages");

    const jsonBody = await readJsonBody(request);
    if (!jsonBody.ok) return jsonBody.response;
    const parsed = CreatePackageSchema.safeParse(jsonBody.value);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid card package" }, { status: 400 });
    }

    const cardPackage = await prisma.cardPackage.create({
      data: {
        authorId: authentication.session.user.id,
        name: parsed.data.name,
        description: parsed.data.description,
        category: parsed.data.category,
        isPublic: parsed.data.isPublic,
        cards: { create: [...normalizeCards(parsed.data.cards)] },
      },
      select: { id: true, name: true, category: true, isPublic: true, createdAt: true },
    });
    return NextResponse.json(cardPackage, { status: 201 });
  } catch (error) {
    logger.error("Unexpected error", "POST /api/community/card-packages", error);
    return NextResponse.json({ error: "Failed to create card package" }, { status: 500 });
  }
}
