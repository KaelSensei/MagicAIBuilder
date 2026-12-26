/** What a report says of the player's browser and screen (I-52 requirement 3.1). */
import { describe, expect, it } from "vitest";
import { summarizeDevice } from "./device-summary";

const SCREEN = { viewportWidth: 1280, touchPoints: 0 };

describe("the device a problem report describes", () => {
  it.each([
    [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
      ["chrome", 143, "windows"],
    ],
    [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.3650.66",
      ["edge", 143, "windows"],
    ],
    [
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36 OPR/127.0.0.0",
      ["opera", 127, "linux"],
    ],
    [
      "Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0",
      ["firefox", 146, "linux"],
    ],
    [
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15",
      ["safari", 26, "macos"],
    ],
    [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1",
      ["safari", 26, "ios"],
    ],
    [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0.7499.92 Mobile/15E148 Safari/604.1",
      ["chrome", 143, "ios"],
    ],
    [
      "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/29.0 Chrome/136.0.0.0 Mobile Safari/537.36",
      ["samsung", 29, "android"],
    ],
    [
      "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36",
      ["chrome", 143, "chromeos"],
    ],
    ["curl/8.5.0", ["other", null, "other"]],
    ["", ["other", null, "other"]],
  ])("reads %s", (userAgent, [browser, browserMajor, os]) => {
    expect(summarizeDevice({ userAgent, ...SCREEN })).toEqual({
      browser,
      browserMajor,
      os,
      viewport: "large",
    });
  });

  it("knows an iPad, which names itself a Mac, by its touch screen", () => {
    const userAgent =
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15";

    expect(
      summarizeDevice({ userAgent, viewportWidth: 820, touchPoints: 5 })
    ).toMatchObject({ os: "ios", viewport: "medium" });
  });

  it.each([
    [360, "small"],
    [639, "small"],
    [640, "medium"],
    [1024, "medium"],
    [1025, "large"],
  ])("puts a %i px wide page in the %s bucket", (viewportWidth, viewport) => {
    expect(
      summarizeDevice({ userAgent: "", viewportWidth, touchPoints: 0 }).viewport
    ).toBe(viewport);
  });
});
