/**
 * The videos a primer may play: YouTube videos and Twitch recordings, and no other host
 * (I-36 requirement 4.2).
 *
 * Community context, pure. The address an author writes is untrusted, so it is read with the
 * WHATWG URL parser, as `user-link` does, and only a host, an id of that host's shape and a start
 * time survive: every address the page uses later is built from those, never copied.
 * Not responsible for: finding the address in a primer (`primer-markdown`), or the player's own
 * address (`primer-video-player`), which only a press needs.
 *
 * @module community/primer-video
 */

/** One video of an allowed host. */
export interface PrimerVideo {
  readonly host: "youtube" | "twitch";
  /** The host's id: 11 URL-safe characters on YouTube, digits on Twitch. */
  readonly id: string;
  /** Where the author's address starts the video, in seconds; 0 for its beginning. */
  readonly startSeconds: number;
}

/** The hosts' names, which are the same in every language. */
export const PRIMER_VIDEO_HOST_NAMES: Readonly<
  Record<PrimerVideo["host"], string>
> = { youtube: "YouTube", twitch: "Twitch" };

const WEB_PROTOCOLS: ReadonlySet<string> = new Set(["http:", "https:"]);
const YOUTUBE_HOSTS: ReadonlySet<string> = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "www.youtube-nocookie.com",
]);
const YOUTUBE_SHORT_HOST = "youtu.be";
const TWITCH_HOSTS: ReadonlySet<string> = new Set([
  "twitch.tv",
  "www.twitch.tv",
  "m.twitch.tv",
]);

const YOUTUBE_ID = /^[\w-]{11}$/;
const YOUTUBE_PATH = /^\/(?:embed|live|shorts)\/([\w-]{11})\/?$/;
const YOUTUBE_SHORT_PATH = /^\/([\w-]{11})$/;
const TWITCH_PATH = /^\/videos\/(\d{1,20})\/?$/;
/** `90`, `90s`, `12m30s` or `1h2m3s`, as both hosts write a time in a shared link. */
const SHARED_TIME = /^(?:(\d{1,2})h)?(?:(\d{1,3})m)?(?:(\d{1,6})s?)?$/;

/**
 * Reads the video an address points at.
 *
 * @param address - an absolute address, as written
 * @returns the video, or `null` for another host, for a page of these hosts that is not one
 *   video (a channel, a playlist), and for an address with a user name or a port; never throws
 */
export function primerVideoFromAddress(address: string): PrimerVideo | null {
  const url = parsedAddress(address);
  if (url === null) return null;
  const id = youtubeId(url);
  if (id !== null) {
    const time = url.searchParams.get("t") ?? url.searchParams.get("start");
    return { host: "youtube", id, startSeconds: sharedSeconds(time) };
  }
  const recording = TWITCH_HOSTS.has(url.hostname)
    ? TWITCH_PATH.exec(url.pathname)
    : null;
  if (recording === null) return null;
  return {
    host: "twitch",
    id: recording[1],
    startSeconds: sharedSeconds(url.searchParams.get("t")),
  };
}

function parsedAddress(address: string): URL | null {
  try {
    const url = new URL(address);
    const isPlain =
      url.username === "" && url.password === "" && url.port === "";
    return isPlain && WEB_PROTOCOLS.has(url.protocol) ? url : null;
  } catch {
    // Not an address at all, as most lines of a primer are.
    return null;
  }
}

function youtubeId(url: URL): string | null {
  if (url.hostname === YOUTUBE_SHORT_HOST) {
    return YOUTUBE_SHORT_PATH.exec(url.pathname)?.[1] ?? null;
  }
  if (!YOUTUBE_HOSTS.has(url.hostname)) return null;
  if (url.pathname !== "/watch") {
    return YOUTUBE_PATH.exec(url.pathname)?.[1] ?? null;
  }
  const id = url.searchParams.get("v") ?? "";
  return YOUTUBE_ID.test(id) ? id : null;
}

/** The seconds of a shared link's time; 0 when it gives none or one that is no time. */
function sharedSeconds(time: string | null): number {
  const [, hours = 0, minutes = 0, seconds = 0] =
    SHARED_TIME.exec(time ?? "") ?? [];
  return Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
}

/**
 * A time as Twitch writes it in an address: 750 seconds is `0h12m30s`.
 *
 * @param totalSeconds - whole seconds, zero or more
 */
export function twitchTime(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  return `${Math.floor(minutes / 60)}h${minutes % 60}m${totalSeconds % 60}s`;
}

/**
 * The video's own page on its host, for a reader who prefers to watch it there.
 *
 * @param video - a video read by {@link primerVideoFromAddress}
 * @returns an absolute https address
 */
export function primerVideoPageHref(video: PrimerVideo): string {
  const { host, id, startSeconds } = video;
  switch (host) {
    case "youtube": {
      const start = startSeconds > 0 ? `&t=${startSeconds}s` : "";
      return `https://www.youtube.com/watch?v=${id}${start}`;
    }
    case "twitch": {
      const start = startSeconds > 0 ? `?t=${twitchTime(startSeconds)}` : "";
      return `https://www.twitch.tv/videos/${id}${start}`;
    }
    default: {
      const unhandled: never = host;
      return unhandled;
    }
  }
}
