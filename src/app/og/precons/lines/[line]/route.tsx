/**
 * GET /og/precons/lines/{set code} — a 1200×630 PNG of a precon line, for link
 * previews of its comparison (I-17, I-106).
 *
 * Same rules as one precon's image (`og/precons/[deck]/route.tsx`): the
 * published catalogue only, no card art, and the site's image for a line the
 * catalogue does not hold.
 */
import { preconLineSocialImage } from "@/components/og/precon-social-image";
import { SocialImage } from "@/components/og/SocialImage";
import { versionedImageResponse } from "@/components/og/versioned-image-response";
import { latestVersionsOf } from "@/lib/deck/precon-comparison";
import { preconImageVersion } from "@/lib/precon/precon-path";
import { PUBLISHED_PRECONS } from "@/lib/precon/published-precons";

/** The runtime the deck image draws in. */
export const runtime = "nodejs";

interface Params {
  readonly params: Promise<{ readonly line: string }>;
}

/**
 * @param request - its `?v=` decides how long the image is kept, never what it shows
 * @param context - route params holding the line's set code
 * @returns the PNG
 */
export async function GET(
  request: Request,
  { params }: Params
): Promise<Response> {
  const { line } = await params;
  const decks = latestVersionsOf(PUBLISHED_PRECONS, line);
  return versionedImageResponse({
    image:
      decks.length === 0 ? null : (
        <SocialImage {...await preconLineSocialImage(decks)} />
      ),
    version: preconImageVersion(decks),
    request,
    route: "GET /og/precons/lines",
  });
}
