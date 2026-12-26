/**
 * The response of an `/og/` route whose picture depends on versioned data
 * only, so it may be kept for long.
 *
 * @module components/og/versioned-image-response
 */
import "server-only";
import type { ReactElement } from "react";
import { drawSocialImage, pngResponse } from "./draw-social-image";

/**
 * A week. The version does not change with the drawing itself, so a new design
 * reaches a browser or a chat app within that time.
 */
const KEPT = "public, max-age=604800, s-maxage=604800";

/** For an answer that a new version, or a second try, may replace. */
const BRIEF = "public, max-age=60, s-maxage=60";

/** One request for an image, and what answers it. */
export interface VersionedImage {
  /** The markup, or null when the address names nothing to show. */
  readonly image: ReactElement | null;
  /** The version drawn, compared with the address's `?v=`. */
  readonly version: string;
  readonly request: Request;
  /** The route's name in the log, `GET /og/precons` for one. */
  readonly route: string;
}

/**
 * Draws the image, or the site's own in its place.
 *
 * `?v=` never changes the picture. It only decides how long the answer is
 * kept: an address asked before its version exists must not hold the earlier
 * picture for a week.
 *
 * @returns the PNG, kept a week at the address of its current version and a
 *   minute otherwise
 */
export async function versionedImageResponse({
  image,
  version,
  request,
  route,
}: VersionedImage): Promise<Response> {
  const { png, isGeneric } = await drawSocialImage(image, route);
  const asked = new URL(request.url).searchParams.get("v");
  return pngResponse(png, !isGeneric && asked === version ? KEPT : BRIEF);
}
