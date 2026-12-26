/**
 * Draws a link image to PNG, for the routes under `/og/`.
 *
 * @module components/og/draw-social-image
 */
import "server-only";
import type { ReactElement } from "react";
import { ImageResponse } from "next/og";
import { getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { logger } from "@/lib/logger";
import { DECK_IMAGE_SIZE } from "@/lib/seo/deck-image";
import { SiteSocialImage } from "./SocialImage";

/** A drawn image. */
export interface DrawnSocialImage {
  readonly png: ArrayBuffer;
  /** Whether it is the site's own image, for want of a subject or of a font. */
  readonly isGeneric: boolean;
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

/** The site's own image, in the default locale: no address may change it. */
async function drawGeneric(): Promise<DrawnSocialImage> {
  const t = await getTranslations({
    locale: routing.defaultLocale,
    namespace: "deck.socialImage",
  });
  return {
    png: await draw(<SiteSocialImage tagline={t("tagline")} />),
    isGeneric: true,
  };
}

/**
 * Draws a subject's image, or the site's own when there is no subject or its
 * text cannot be drawn: a chat app never gets a broken file.
 *
 * @param image - the subject's markup, or null without a subject to show
 * @param route - the route's name in the log, `GET /og/deck` for one
 * @returns the PNG, and whether it is the site's own
 */
export async function drawSocialImage(
  image: ReactElement | null,
  route: string
): Promise<DrawnSocialImage> {
  if (image === null) return drawGeneric();
  try {
    return { png: await draw(image), isGeneric: false };
  } catch (error) {
    logger.error("Could not draw a link image", route, error);
    return drawGeneric();
  }
}

/**
 * @param png - the bytes, from {@link drawSocialImage}
 * @param cacheControl - how long browsers, chat apps and the CDN may keep it
 * @returns the response of an `/og/` route
 */
export function pngResponse(png: ArrayBuffer, cacheControl: string): Response {
  return new Response(png, {
    headers: { "Content-Type": "image/png", "Cache-Control": cacheControl },
  });
}
