import { describe, expect, it } from "vitest";
import { isOutdatedTarget } from "./outdated-target";

describe("isOutdatedTarget", () => {
  it.each([
    { createdAt: "2026-12-13T23:59:59Z", outdated: true },
    { createdAt: "2026-12-14T00:00:00Z", outdated: false },
    { createdAt: "2027-01-05T12:00:00Z", outdated: false },
  ])(
    "a deck created at $createdAt has an older target: $outdated",
    ({ createdAt, outdated }) => {
      expect(isOutdatedTarget(new Date(createdAt))).toBe(outdated);
    }
  );
});
