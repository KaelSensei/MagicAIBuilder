/**
 * The address of the player a press loads, as each host documents it, and that the site's policy
 * lets a page frame it.
 */
import { describe, expect, it } from "vitest";
import { buildContentSecurityPolicy } from "@/lib/security-headers";
import { primerVideoPlayerSrc } from "./primer-video-player";

const youtube = {
  host: "youtube",
  id: "dQw4w9WgXcQ",
  startSeconds: 0,
} as const;
const twitch = { host: "twitch", id: "40464143", startSeconds: 0 } as const;

describe("primerVideoPlayerSrc", () => {
  it.each([
    [
      youtube,
      0,
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1",
    ],
    [
      youtube,
      3723,
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&start=3723",
    ],
    [
      twitch,
      0,
      "https://player.twitch.tv/?video=v40464143&parent=decks.example&autoplay=true",
    ],
    [
      twitch,
      3723,
      "https://player.twitch.tv/?video=v40464143&parent=decks.example&autoplay=true&time=1h2m3s",
    ],
  ])("plays %o from second %i", (video, startSeconds, src) => {
    expect(
      primerVideoPlayerSrc(video, { startSeconds, siteHost: "decks.example" })
    ).toBe(src);
  });

  it("only uses hosts the site's policy lets a page frame, and the policy names no other", () => {
    const frameSrc = buildContentSecurityPolicy({ isDev: false })
      .split("; ")
      .find((directive) => directive.startsWith("frame-src "));
    const origins = [youtube, twitch].map(
      (video) =>
        new URL(
          primerVideoPlayerSrc(video, {
            startSeconds: 0,
            siteHost: "localhost",
          })
        ).origin
    );

    expect(frameSrc).toBe(`frame-src 'self' ${origins.join(" ")}`);
  });
});
