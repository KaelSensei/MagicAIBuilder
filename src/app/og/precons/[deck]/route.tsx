/**
 * GET /og/precons/{id} — a 1200×630 PNG of an official precon, for link
 * previews of its page (I-17).
 *
 * Beside `/og/deck/{id}` and for the same reasons: one signed-out address,
 * outside `/api/` and outside any locale. Everything printed comes from the
 * published catalogue; no database and no Scryfall request. It shows no card
 * art: the artist's name must stand beside a crop (I-36 requirement 3.2), and
 * the catalogue does not hold it. An unknown precon gets the site's image.
 */
import { preconSocialImage } from "@/components/og/precon-social-image";
import { SocialImage } from "@/components/og/SocialImage";
import { versionedImageResponse } from "@/components/og/versioned-image-response";
import { latestPrecon } from "@/lib/precon/precon-deck";
import { preconImageVersion } from "@/lib/precon/precon-path";
import { PUBLISHED_PRECONS } from "@/lib/precon/published-precons";

/** The runtime the deck image draws in. */
export const runtime = "nodejs";

interface Params {
  readonly params: Promise<{ readonly deck: string }>;
}

/**
 * @param request - its `?v=` decides how long the image is kept, never what it shows
 * @param context - route params holding the precon's id
 * @returns the PNG
 */
export async function GET(
  request: Request,
  { params }: Params
): Promise<Response> {
  const { deck } = await params;
  const precon = latestPrecon(PUBLISHED_PRECONS, deck);
  return versionedImageResponse({
    image: precon && <SocialImage {...await preconSocialImage(precon)} />,
    version: preconImageVersion(precon ? [precon] : []),
    request,
    route: "GET /og/precons",
  });
}
