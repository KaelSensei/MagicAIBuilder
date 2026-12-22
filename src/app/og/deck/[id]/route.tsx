import type { ReactElement } from "react";
import { ImageResponse } from "next/og";
import { getTranslations } from "next-intl/server";
import {
  DeckSocialImage,
  SiteSocialImage,
} from "@/components/og/DeckSocialImage";
import { deckSocialImageLabels } from "@/components/og/deck-social-image-labels";
import { routing } from "@/i18n/routing";
import { loadPublicDeckImage } from "@/lib/deck/social-image";
import { logger } from "@/lib/logger";
import { DECK_IMAGE_SIZE } from "@/lib/seo/deck-image";

/** Prisma needs Node.js; the free-text `/api/og` this replaces ran on the edge. */
export const runtime = "nodejs";

/**
 * One minute, so a deck turned private stops showing within a minute (I-36
 * requirement 1.3). The deck page's `?v=` key, not a long max-age, is what
 * lets a chat app keep an unchanged image.
 */
const CACHE_CONTROL = "public, max-age=60, s-maxage=60";

interface Params {
  readonly params: Promise<{ readonly id: string }>;
}

/**
 * Draws an image to the end, so a drawing that fails can still be replaced:
 * `ImageResponse` draws while it streams, once the status is already sent.
 *
 * @param image - the markup to draw
 * @returns the PNG's bytes
 * @throws what Satori throws for text it cannot shape, Arabic for one
 */
function draw(image: ReactElement): Promise<ArrayBuffer> {
  return new ImageResponse(image, DECK_IMAGE_SIZE).arrayBuffer();
}

/**
 * GET /og/deck/{id} — a 1200×630 PNG of a public deck, for link previews.
 *
 * It is a route handler rather than an `opengraph-image.tsx` beside the deck
 * page: that convention would serve the image under every locale prefix and
 * through the auth and locale middleware, while crawlers need one signed-out URL
 * outside `/api/`, which robots.txt disallows.
 *
 * Everything printed comes from the database; the query string is ignored. A
 * private, missing or malformed deck gets the generic site image, the same
 * bytes for each, so the image never tells a private deck from a missing one.
 * A public deck whose text the renderer cannot draw gets it too, not a broken
 * file. Text is in the default locale, since nothing in the URL may change the
 * image.
 *
 * @param _request - unused; no query parameter changes the image
 * @param context - route params holding the deck id
 * @returns the PNG
 */
export async function GET(
  _request: Request,
  { params }: Params
): Promise<Response> {
  const { id } = await params;
  const [deck, t] = await Promise.all([
    loadPublicDeckImage(id),
    getTranslations({
      locale: routing.defaultLocale,
      namespace: "deck.socialImage",
    }),
  ]);

  const generic = <SiteSocialImage tagline={t("tagline")} />;
  const png =
    deck === null
      ? await draw(generic)
      : await draw(
          <DeckSocialImage
            deck={deck}
            labels={deckSocialImageLabels(deck, t)}
          />
        ).catch((error: unknown) => {
          logger.error("Could not draw a deck image", "GET /og/deck", error);
          return draw(generic);
        });

  return new Response(png, {
    headers: { "Content-Type": "image/png", "Cache-Control": CACHE_CONTROL },
  });
}
