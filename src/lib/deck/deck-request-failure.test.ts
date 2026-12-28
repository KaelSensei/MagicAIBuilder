import { describe, expect, it } from "vitest";
import { DeckApiError } from "@/lib/db/deck-api-answer";
import {
  deckRequestFailureOf,
  forkFailureOf,
} from "@/lib/deck/deck-request-failure";

describe("deckRequestFailureOf", () => {
  it("reads a 401 answer as an ended session", () => {
    expect(
      deckRequestFailureOf(new DeckApiError("createDeck", 401, "Unauthorized"))
    ).toBe("signed-out");
  });

  it("reads a 404 answer as a deck that no longer exists", () => {
    expect(
      deckRequestFailureOf(
        new DeckApiError("duplicateDeck", 404, "Deck not found")
      )
    ).toBe("missing");
  });

  it.each([
    ["a malformed request (400)", new DeckApiError("createDeck", 400)],
    [
      "another account's deck (403)",
      new DeckApiError("duplicateDeck", 403, "Forbidden"),
    ],
    [
      "a server failure (500)",
      new DeckApiError("createDeck", 500, "Failed to create deck"),
    ],
    ["a network failure", new TypeError("Failed to fetch")],
    ["a thrown value that is not an error", "boom"],
  ])("reads %s as a failure the player can only retry", (_case, error) => {
    expect(deckRequestFailureOf(error)).toBe("failed");
  });
});

describe("forkFailureOf", () => {
  it("reads a 409 answer as a build that is not shown (I-55 9.5)", () => {
    expect(forkFailureOf(new DeckApiError("forkPublicDeck", 409))).toBe(
      "build-not-shown"
    );
  });

  it("reads any other failure as every deck action does", () => {
    expect(forkFailureOf(new DeckApiError("forkPublicDeck", 404))).toBe(
      "missing"
    );
    expect(forkFailureOf(new TypeError("Failed to fetch"))).toBe("failed");
  });
});
