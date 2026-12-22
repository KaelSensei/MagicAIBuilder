/** How a refused community write is told to the player (I-38 requirement 5.3). Pure. */
import { describe, expect, it } from "vitest";
import { CommunityApiError } from "@/lib/community/community-client-errors";
import { writeFailureOf } from "./write-failure";

describe("writeFailureOf", () => {
  it("tells a write sent too fast from the other refusals", () => {
    expect(writeFailureOf(new CommunityApiError("castVote", 429))).toBe(
      "rate-limited"
    );
    expect(writeFailureOf(new CommunityApiError("castVote", 500))).toBe(
      "failed"
    );
  });

  it("reads anything that is not a refusal as a plain failure", () => {
    expect(writeFailureOf(new TypeError("Failed to fetch"))).toBe("failed");
    expect(writeFailureOf({ status: 429 })).toBe("failed");
  });
});
