/**
 * GET /embed/deck/{id}?theme=…&lang=… — a public deck as a light page for
 * another site's frame (I-36 requirement 2.2).
 *
 * A route handler rather than a page: a page would bring the framework's
 * scripts, and with the site's layout its session, measurements and error
 * recorder, into a frame that promises none of them. It is outside `[locale]`
 * and `src/middleware.ts` leaves it alone, so no session is read and no locale
 * cookie is set. It is the only address another site may frame
 * (`src/lib/security-headers.ts`).
 */
import { embedOptionsOf } from "@/lib/embed/embed-options";
import { embedResponse } from "@/lib/embed/embed-response";

/** Prisma needs Node.js. */
export const runtime = "nodejs";

interface Params {
  readonly params: Promise<{ readonly id: string }>;
}

/** Answers the deck's page, or the neutral page that stands in its place. */
export async function GET(
  request: Request,
  { params }: Params
): Promise<Response> {
  const { id } = await params;
  return embedResponse(id, embedOptionsOf(new URL(request.url).searchParams));
}
