/**
 * GET /oembed?url={deck or profile URL}&format=json — who made the linked page,
 * for a chat app that shows an author line above a link (I-46 requirement 2.7).
 *
 * Outside `/api/`, which robots.txt disallows, and outside `[locale]`: chat apps
 * need one signed-out address, so `src/middleware.ts` leaves it alone as it does
 * the deck image. Public: the session is never read, so an owner asking about
 * their own private deck gets the stranger's answer.
 *
 * A database failure is thrown, for Next.js to answer 500 and report it
 * (`src/instrumentation.ts`): a 404 would say the page does not exist.
 */
import { prisma } from "@/lib/db/prisma";
import { prismaLinkAuthorLookup } from "@/lib/seo/link-author";
import { oembedResponse } from "@/lib/seo/oembed-response";

/** Prisma needs Node.js. */
export const runtime = "nodejs";

const findAuthor = prismaLinkAuthorLookup(prisma);

/**
 * Answers the author line of a public deck or a profile.
 *
 * @param request - its query string holds `url`, and optionally `format`
 * @returns the author line as JSON, 404, or 501 (see `oembedResponse`)
 */
export function GET(request: Request): Promise<Response> {
  return oembedResponse(new URL(request.url).searchParams, findAuthor);
}
