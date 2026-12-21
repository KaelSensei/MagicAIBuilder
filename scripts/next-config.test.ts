// @vitest-environment node
/**
 * `next.config.ts` lets the image optimizer load the card images the app asks
 * for (I-05, docs/product/specs/i05-production-safety.md).
 *
 * Next.js answers 400 for a remote image that no `images.remotePatterns` entry
 * accepts, so a pattern narrowed to the JPEG-era paths would blank every card.
 * The check is the optimizer's own matcher
 * (`next/dist/server/image-optimizer.js`, Next 15.5.29).
 *
 * The test sits here because `src/` may not import a parent folder
 * (`eslint.config.mjs`, `parentRelative`).
 */
import { hasRemoteMatch } from "next/dist/shared/lib/match-remote-pattern";
import { describe, expect, it } from "vitest";
import { buildScryfallImageUrl } from "@/lib/scryfall/images";
import nextConfig from "../next.config";

const SOL_RING_ID = "fc817e07-c1f3-469f-9cf7-0945dea7400f";

/** True when the configured patterns let the optimizer fetch `url`. */
function isAccepted(url: string): boolean {
  return hasRemoteMatch(
    [],
    [...(nextConfig.images?.remotePatterns ?? [])],
    new URL(url)
  );
}

describe("images.remotePatterns", () => {
  it.each(["thumb", "grid", "display", "crop", "art"] as const)(
    "accepts the %s WebP of a card, with or without Scryfall's cache stamp",
    (size) => {
      const url = buildScryfallImageUrl(SOL_RING_ID, size, "back");

      expect(isAccepted(url)).toBe(true);
      expect(isAccepted(`${url}?1793021181`)).toBe(true);
    }
  );

  it("refuses the same path on another host", () => {
    const { pathname } = new URL(buildScryfallImageUrl(SOL_RING_ID));

    expect(isAccepted(`https://example.com${pathname}`)).toBe(false);
  });
});
