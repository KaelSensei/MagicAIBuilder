/**
 * Which releases are new for a player (I-52 slice 7): the ones after the last
 * they were shown, or, before their first visit, the ones that came out since
 * they joined.
 */
import { describe, expect, it } from "vitest";
import {
  isRecentRelease,
  newReleaseVersions,
  versionsBefore,
} from "./new-releases";

const RELEASES = [
  { version: "0.10.0", releasedOn: "2026-12-28" },
  { version: "0.9.0", releasedOn: "2026-12-26" },
  { version: "0.2.0", releasedOn: "2026-12-26" },
  { version: "0.1.0", releasedOn: "2026-03-20" },
];

const NOW = new Date("2026-12-28T09:00:00.000Z");

function newFor(seenVersion: string | null, joined: string, now = NOW) {
  return newReleaseVersions(
    RELEASES,
    { seenVersion, joinedAt: new Date(joined) },
    now
  );
}

describe("the releases new for a player who came before", () => {
  it("are those after the last one they were shown, whatever its day", () => {
    expect(newFor("0.2.0", "2026-01-01")).toEqual(["0.10.0", "0.9.0"]);
  });

  it("count versions as numbers: 0.10 comes after 0.9", () => {
    expect(newFor("0.9.0", "2026-01-01")).toEqual(["0.10.0"]);
    expect(newFor("0.10.0", "2026-01-01")).toEqual([]);
  });

  it("are none while the site is back on an older version than they saw", () => {
    expect(newFor("0.11.0", "2026-01-01")).toEqual([]);
  });
});

describe("the releases new for a player who never opened the page", () => {
  it("are none for a new account, whatever the site did before", () => {
    expect(newFor(null, "2026-12-28T08:59:00.000Z")).toEqual([]);
  });

  it("are those released after the day they joined", () => {
    expect(newFor(null, "2026-12-26T23:59:00.000Z")).toEqual(["0.10.0"]);
    expect(newFor(null, "2026-12-25T00:00:00.000Z")).toEqual([
      "0.10.0",
      "0.9.0",
      "0.2.0",
    ]);
  });

  it("leave out a release dated of a later day, live before it", () => {
    const dayBefore = new Date("2026-12-27T23:59:00.000Z");

    expect(newFor(null, "2026-12-27T08:00:00.000Z", dayBefore)).toEqual([]);
  });
});

describe("the versions before one", () => {
  it("are the older releases, compared as numbers", () => {
    expect(versionsBefore(RELEASES, "0.10.0")).toEqual([
      "0.9.0",
      "0.2.0",
      "0.1.0",
    ]);
    expect(versionsBefore(RELEASES, "0.1.0")).toEqual([]);
  });
});

describe("a recent release, for a guest", () => {
  it.each([
    ["2026-12-28", true],
    ["2026-12-14", true],
    ["2026-12-13", false],
    ["2026-12-29", false],
  ])("came out in the last 14 days: %s, %s", (releasedOn, expected) => {
    expect(isRecentRelease(releasedOn, NOW)).toBe(expected);
  });
});
