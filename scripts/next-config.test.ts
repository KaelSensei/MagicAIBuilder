// @vitest-environment node
/**
 * `next.config.ts` gives crawlers the metadata in the head (I-34), and lets the image optimizer load the card images the app asks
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

describe("htmlLimitedBots", () => {
  /** How Next.js decides to send the metadata in the head, before the page. */
  const waitsForMetadata = (userAgent: string) =>
    nextConfig.htmlLimitedBots?.test(userAgent) ?? false;

  it("sends Google's crawler the description and the canonical in the head, where it reads them", () => {
    expect(
      waitsForMetadata(
        "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Googlebot/2.1; +http://www.google.com/bot.html) Chrome/140.0.0.0 Safari/537.36"
      )
    ).toBe(true);
  });

  it.each(["Bingbot/2.0", "Twitterbot/1.0", "Discordbot/2.0", "WhatsApp/2.23"])(
    "keeps %s, which Next.js lists by default",
    (userAgent) => {
      expect(waitsForMetadata(userAgent)).toBe(true);
    }
  );

  it("streams the page to a player's browser", () => {
    expect(
      waitsForMetadata(
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36"
      )
    ).toBe(false);
  });
});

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
