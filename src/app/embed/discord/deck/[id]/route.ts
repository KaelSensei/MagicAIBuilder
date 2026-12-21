/**
 * GET /embed/discord/deck/{id} — the Discord component embed of a public deck
 * (I-46 requirement 2.8), linked from the deck page's head.
 *
 * Outside `/api/`, which robots.txt disallows, and outside `[locale]`: Discord
 * needs one signed-out address, so `src/middleware.ts` leaves it alone, as it
 * does `/og/` and `/oembed`. The session is never read. Text is in the default
 * locale, since nothing in the URL may change the answer.
 *
 * A database failure is thrown, for Next.js to answer 500 and report it.
 */
import { routing } from "@/i18n/routing";
import { prisma } from "@/lib/db/prisma";
import { findDiscordEmbedDeck } from "@/lib/seo/discord-embed-deck";
import { discordEmbedResponse } from "@/lib/seo/discord-embed-response";
import { metadataTranslations } from "@/lib/seo/page-metadata";

/** Prisma needs Node.js. */
export const runtime = "nodejs";

interface Params {
  readonly params: Promise<{ readonly id: string }>;
}

/**
 * Answers the deck's component embed as JSON, or 404 for a private, missing
 * or unknown deck.
 */
export async function GET(
  _request: Request,
  { params }: Params
): Promise<Response> {
  const { id } = await params;
  const [deck, t] = await Promise.all([
    findDiscordEmbedDeck(prisma, id),
    metadataTranslations(routing.defaultLocale, "deck"),
  ]);
  return discordEmbedResponse(deck, t);
}
