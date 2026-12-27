/**
 * Which addresses an author writes are a video of the two hosts a primer plays, and what is kept
 * of them: a host, an id and a start, never the address itself.
 */
import { describe, expect, it } from "vitest";
import {
  primerVideoFromAddress,
  primerVideoPageHref,
  type PrimerVideo,
} from "./primer-video";

const youtube = (startSeconds = 0): PrimerVideo => ({
  host: "youtube",
  id: "dQw4w9WgXcQ",
  startSeconds,
});
const twitch = (startSeconds = 0): PrimerVideo => ({
  host: "twitch",
  id: "40464143",
  startSeconds,
});

describe("primerVideoFromAddress", () => {
  it.each<[string, PrimerVideo]>([
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", youtube()],
    ["https://youtube.com/watch?list=PL1&v=dQw4w9WgXcQ", youtube()],
    ["http://m.youtube.com/watch?v=dQw4w9WgXcQ&t=90", youtube(90)],
    ["HTTPS://WWW.YOUTUBE.COM/watch?v=dQw4w9WgXcQ&t=1h2m3s", youtube(3723)],
    ["https://youtu.be/dQw4w9WgXcQ?si=share&t=90s", youtube(90)],
    ["https://www.youtube.com/shorts/dQw4w9WgXcQ", youtube()],
    ["https://www.youtube.com/live/dQw4w9WgXcQ/", youtube()],
    ["https://www.youtube.com/embed/dQw4w9WgXcQ?start=12", youtube(12)],
    ["https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ", youtube()],
    ["https://youtu.be/dQw4w9WgXcQ?t=soon", youtube()],
    ["https://youtu.be/dQw4w9WgXcQ?t=", youtube()],
    ["https://www.twitch.tv/videos/40464143", twitch()],
    ["https://twitch.tv/videos/40464143?t=0h12m30s", twitch(750)],
    ["https://m.twitch.tv/videos/40464143/", twitch()],
  ])("reads the video of %s", (address, video) => {
    expect(primerVideoFromAddress(address)).toEqual(video);
  });

  it.each([
    "https://vimeo.com/76979871",
    "https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ",
    "https://evil.example/www.youtube.com/watch?v=dQw4w9WgXcQ",
    "https://notyoutube.com/watch?v=dQw4w9WgXcQ",
    "https://www.youtube.com@evil.example/watch?v=dQw4w9WgXcQ",
    "https://user@www.youtube.com/watch?v=dQw4w9WgXcQ",
    "https://www.youtube.com:8443/watch?v=dQw4w9WgXcQ",
    "ftp://www.youtube.com/watch?v=dQw4w9WgXcQ",
    "javascript:alert('https://youtu.be/dQw4w9WgXcQ')",
    "https://www.youtube.com/watch",
    "https://www.youtube.com/watch?v=short",
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ%22%3E",
    "https://www.youtube.com/watch?v=dQw4w9WgXcQx",
    "https://www.youtube.com/@creator",
    "https://www.youtube.com/playlist?list=dQw4w9WgXcQ",
    "https://youtu.be/dQw4w9WgXcQ/more",
    "https://youtu.be/watch?v=dQw4w9WgXcQ",
    "https://www.twitch.tv/creator",
    "https://www.twitch.tv/videos/v40464143",
    "https://www.twitch.tv/videos/40464143/clip",
    "https://clips.twitch.tv/videos/40464143",
    "www.youtube.com/watch?v=dQw4w9WgXcQ",
    "youtube",
    "",
  ])("takes %j for no video", (address) => {
    expect(primerVideoFromAddress(address)).toBeNull();
  });
});

describe("primerVideoPageHref", () => {
  it.each<[PrimerVideo, string]>([
    [youtube(), "https://www.youtube.com/watch?v=dQw4w9WgXcQ"],
    [youtube(90), "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=90s"],
    [twitch(), "https://www.twitch.tv/videos/40464143"],
    [twitch(750), "https://www.twitch.tv/videos/40464143?t=0h12m30s"],
  ])("links %o to its page on the host", (video, href) => {
    expect(primerVideoPageHref(video)).toBe(href);
  });
});
