/**
 * The address of a video's player, which the page frames once the reader presses play (I-36
 * requirements 4.3 and 4.4).
 *
 * Community context, pure, and loaded with the player's code only. `frame-src` in
 * `lib/security-headers` lists the two origins used here; a test holds the two together.
 *
 * @module community/primer-video-player
 */
import { twitchTime, type PrimerVideo } from "./primer-video";

/** How the player opens. */
interface PlayerOptions {
  /** Where it starts, in seconds; 0 for the beginning. */
  readonly startSeconds: number;
  /** The host name of the page that shows it, which Twitch refuses to play without. */
  readonly siteHost: string;
}

/**
 * Builds the player's address. It starts by itself, because the reader has just asked for it.
 *
 * YouTube: the no-cookie host, `start` in whole seconds
 * (https://developers.google.com/youtube/player_parameters, read 2026-12-27). Twitch: `video`
 * with a `v` before the id, `parent`, and `time` as `1h2m3s`
 * (https://dev.twitch.tv/docs/embed/video-and-clips/, read 2026-12-27).
 *
 * @param video - the video, whose own start time is not read: the caller decides
 * @param options - the start and the page's host name
 * @returns an absolute https address on `www.youtube-nocookie.com` or `player.twitch.tv`
 */
export function primerVideoPlayerSrc(
  { host, id }: PrimerVideo,
  { startSeconds, siteHost }: PlayerOptions
): string {
  switch (host) {
    case "youtube": {
      const query = new URLSearchParams({ autoplay: "1" });
      if (startSeconds > 0) query.set("start", String(startSeconds));
      return `https://www.youtube-nocookie.com/embed/${id}?${query}`;
    }
    case "twitch": {
      const query = new URLSearchParams({
        video: `v${id}`,
        parent: siteHost,
        autoplay: "true",
      });
      if (startSeconds > 0) query.set("time", twitchTime(startSeconds));
      return `https://player.twitch.tv/?${query}`;
    }
    default: {
      const unhandled: never = host;
      return unhandled;
    }
  }
}
